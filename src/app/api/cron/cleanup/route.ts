import { createHash, timingSafeEqual } from "node:crypto";
import { runCleanup } from "@/lib/cleanup";
import { getEnv } from "@/lib/env";

// A cleanup run can list many Storage folders.
export const maxDuration = 60;

function sha(s: string) {
  return createHash("sha256").update(s).digest();
}

// Vercel Cron sends "Authorization: Bearer <CRON_SECRET>" on every call. Anyone else gets 401.
export async function GET(req: Request) {
  const given = req.headers.get("authorization") ?? "";
  if (!timingSafeEqual(sha(given), sha(`Bearer ${getEnv().CRON_SECRET}`))) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const report = await runCleanup();
  if (report.errors.length > 0) console.error("[cleanup] finished with errors", report.errors);
  else console.log("[cleanup] ok", report);
  // 500 when a step failed, so the run shows as failed in Vercel's cron log.
  return Response.json(report, { status: report.errors.length > 0 ? 500 : 200 });
}
