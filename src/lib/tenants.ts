import "server-only";
import { db } from "@/lib/supabase";
import { product } from "@/config/product";
import type { PublicConfig } from "@/lib/public-config";

export type Tenant = {
  id: string;
  slug: string;
  widget_key: string;
  kind: "permanent" | "temporary";
  name: string;
  brand_color: string;
  welcome_message: string;
  fallback_text: string;
  suggested_questions?: string[] | null;
  expires_at: string | null;
  updated_at?: string;
};

const KEY_RE = /^wk_[a-f0-9]{32}$/;

// Finds the tenant for a widget key. Expired trial tenants are treated as not found, so a
// trial is unusable the moment its 24 hours are up, even before the cleanup job deletes it.
export async function getTenantByKey(key: string): Promise<Tenant | null> {
  if (!KEY_RE.test(key)) return null;
  // select("*") so the app still works on a database that has not run migration 0003 yet.
  const { data, error } = await db().from("tenants").select("*").eq("widget_key", key).maybeSingle();
  if (error || !data) return null;
  const tenant = data as Tenant;
  if (tenant.expires_at && Date.parse(tenant.expires_at) <= Date.now()) return null;
  return tenant;
}

// Safe to send to browsers: no ids, no keys.
export function publicConfig(t: Tenant): PublicConfig {
  return {
    name: t.name,
    brandColor: t.brand_color,
    welcomeMessage: t.welcome_message,
    suggestedQuestions: (t.suggested_questions ?? []).filter((q) => typeof q === "string" && q.length > 0).slice(0, 4),
    expiresAt: t.expires_at,
    poweredBy: product.poweredBy,
  };
}
