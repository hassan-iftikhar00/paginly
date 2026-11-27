// Clears all rate-limit counters. Handy after local testing. Run: npm run limits:reset
import { createClient } from "@supabase/supabase-js";

async function main() {
  const s = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const r = await s.from("rate_limits").delete().gte("day", "2000-01-01").select("ip_hash");
  if (r.error) throw r.error;
  console.log(`Cleared ${r.data.length} rate limit row(s).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
