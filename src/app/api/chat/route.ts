import { z } from "zod";
import { getEnv } from "@/lib/env";
import { getTenantByKey } from "@/lib/tenants";
import { clientIp, consume, hashIp } from "@/lib/rate-limit";
import { answerQuestion } from "@/lib/answer";

export const maxDuration = 60;

const MAX_QUESTION_CHARS = 500;

const bodySchema = z.object({
  key: z.string().max(64),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(1500) }))
    .min(1)
    .max(12),
});

const fail = (status: number, error: string, message: string) => Response.json({ error, message }, { status });

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return fail(400, "bad_request", "Invalid request.");
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return fail(400, "bad_request", "Invalid request.");
  const { key, messages } = parsed.data;

  const last = messages.at(-1)!;
  if (last.role !== "user") return fail(400, "bad_request", "Invalid request.");
  if (last.content.length > MAX_QUESTION_CHARS) {
    return fail(400, "too_long", `Please keep your question under ${MAX_QUESTION_CHARS} characters.`);
  }
  if (messages.reduce((n, m) => n + m.content.length, 0) > 6000) {
    return fail(400, "too_long", "This conversation is too long. Please start a new one.");
  }

  const tenant = await getTenantByKey(key);
  if (!tenant) return fail(404, "not_found", "This chat is not available.");

  const env = getEnv();
  const ipHash = hashIp(clientIp(req));

  const mine = await consume(ipHash, "message", env.DAILY_MESSAGE_LIMIT);
  if (!mine.allowed) {
    return fail(
      429,
      "limit",
      `You have reached today's limit of ${env.DAILY_MESSAGE_LIMIT} messages. Please come back tomorrow.`,
    );
  }
  // Cost kill switch across all visitors.
  const all = await consume("global", "message", env.GLOBAL_DAILY_MESSAGE_CAP);
  if (!all.allowed) {
    return fail(429, "busy", "The assistant is very busy today. Please try again tomorrow.");
  }

  try {
    const result = await answerQuestion(tenant, messages);
    return Response.json({
      answer: result.answer,
      sources: result.sources,
      grounded: result.grounded,
      remaining: Math.max(0, env.DAILY_MESSAGE_LIMIT - mine.used),
    });
  } catch (e) {
    console.error("chat failed", e instanceof Error ? e.message : e);
    return fail(502, "unavailable", "The assistant is having trouble right now. Please try again in a moment.");
  }
}
