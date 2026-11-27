import "server-only";
import { cacheLife } from "next/cache";
import { db } from "@/lib/supabase";
import { product } from "@/config/product";

// Widget key of the demo clinic, cached so the landing page can be prerendered.
export async function getDemoWidgetKey(): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  const { data } = await db()
    .from("tenants")
    .select("widget_key")
    .eq("slug", product.demoTenantSlug)
    .maybeSingle();
  return (data?.widget_key as string | undefined) ?? null;
}
