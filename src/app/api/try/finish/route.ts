import { z } from "zod";
import { finishTrial } from "@/lib/trial";
import { UserFacingError } from "@/lib/errors";

export const maxDuration = 60;

const bodySchema = z.object({ key: z.string().max(64), documentId: z.uuid() });

const fail = (status: number, error: string, message: string) => Response.json({ error, message }, { status });

// Step 2 of an upload: the file is in Storage, now read it and build the vectors.
export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "bad_request", "Invalid request.");

  try {
    const result = await finishTrial(parsed.data.key, parsed.data.documentId);
    return Response.json({ ok: true, ...result });
  } catch (e) {
    if (e instanceof UserFacingError) return fail(400, "invalid", e.message);
    console.error("trial finish failed", e instanceof Error ? e.message : e);
    return fail(500, "unavailable", "Something went wrong while reading this PDF. Please try again.");
  }
}
