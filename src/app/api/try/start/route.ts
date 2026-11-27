import { z } from "zod";
import { getEnv } from "@/lib/env";
import { clientIp, consume, hashIp } from "@/lib/rate-limit";
import { startTrial } from "@/lib/trial";
import { GLOBAL_DAILY_UPLOAD_CAP } from "@/lib/limits";
import { UserFacingError } from "@/lib/errors";

const bodySchema = z.object({ filename: z.string().min(1).max(300), size: z.number().int().positive() });

const fail = (status: number, error: string, message: string) => Response.json({ error, message }, { status });

// Step 1 of an upload: check limits, make the temporary tenant, hand back a signed upload link.
export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "bad_request", "Invalid request.");

  const env = getEnv();
  const mine = await consume(hashIp(clientIp(req)), "upload", env.DAILY_UPLOAD_LIMIT);
  if (!mine.allowed) {
    return fail(
      429,
      "limit",
      `You have used today's ${env.DAILY_UPLOAD_LIMIT} uploads. Please come back tomorrow.`,
    );
  }
  const all = await consume("global", "upload", GLOBAL_DAILY_UPLOAD_CAP);
  if (!all.allowed) return fail(429, "busy", "The demo is very busy today. Please try again tomorrow.");

  try {
    const trial = await startTrial(parsed.data.filename, parsed.data.size);
    return Response.json({ ...trial, uploadsLeft: Math.max(0, env.DAILY_UPLOAD_LIMIT - mine.used) });
  } catch (e) {
    if (e instanceof UserFacingError) return fail(400, "invalid", e.message);
    console.error("trial start failed", e instanceof Error ? e.message : e);
    return fail(500, "unavailable", "Could not start the upload. Please try again.");
  }
}
