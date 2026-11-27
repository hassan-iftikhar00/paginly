import { getTenantByKey, publicConfig } from "@/lib/tenants";

// Public settings the widget needs to draw itself (name, colour, welcome text). No secrets.
// widget.js runs on other people's websites, so this one route allows cross-origin reads.
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get("key") ?? "";
  const tenant = await getTenantByKey(key);
  if (!tenant) {
    return Response.json({ error: "not_found" }, { status: 404, headers: { "Access-Control-Allow-Origin": "*" } });
  }
  return Response.json(publicConfig(tenant), {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
    },
  });
}
