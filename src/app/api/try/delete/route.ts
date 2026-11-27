import { z } from "zod";
import { deleteTrial } from "@/lib/trial";

const bodySchema = z.object({ key: z.string().max(64) });

// "Delete now": the visitor removes their own trial before the 24 hours are up.
export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad_request" }, { status: 400 });
  await deleteTrial(parsed.data.key);
  return Response.json({ ok: true });
}
