import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/lib/supabase";
import { getEnv } from "@/lib/env";

export type LimitKind = "message" | "upload" | "admin_login";

// On Vercel these headers carry the real client IP (the platform overwrites any value the
// client sends). Locally everything shares one bucket called "unknown", which is fine.
export function clientIp(req: { headers: Headers }): string {
  const h = req.headers;
  return h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

// We store a salted hash, never the raw IP.
export function hashIp(ip: string): string {
  return createHash("sha256").update(`${getEnv().IP_HASH_SALT}:${ip}`).digest("hex").slice(0, 32);
}

// Counts one use and says whether it was allowed. The counting happens inside Postgres
// in one atomic step, so parallel requests cannot sneak past the limit.
export async function consume(
  ipHash: string,
  kind: LimitKind,
  limit: number,
): Promise<{ allowed: boolean; used: number }> {
  const { data, error } = await db().rpc("increment_usage", {
    p_ip_hash: ipHash,
    p_kind: kind,
    p_limit: limit,
  });
  if (error || !data?.[0]) throw new Error(`Rate limit check failed: ${error?.message ?? "no data"}`);
  return { allowed: data[0].allowed as boolean, used: data[0].used as number };
}
