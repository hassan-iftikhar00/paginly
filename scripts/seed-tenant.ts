// Creates tenant 1 (Brightside Dental, a made-up clinic) if it does not exist yet, and makes
// sure it has starter questions. Safe to re-run. Run: npm run seed   (reads .env.local)
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
  process.exit(1);
}

const supabase = createClient(new URL(url).origin, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const SLUG = "brightside-dental";
const SUGGESTIONS = [
  "How much is a cleaning?",
  "Are you open on Saturday?",
  "Do you take Northwind Dental PPO?",
  "What should I bring to a first visit?",
];

async function main() {
  const existing = await supabase.from("tenants").select("id, widget_key").eq("slug", SLUG).maybeSingle();
  if (existing.error) throw existing.error;

  let widgetKey: string;
  if (existing.data) {
    widgetKey = existing.data.widget_key as string;
    console.log(`Tenant already exists. widget_key = ${widgetKey}`);
  } else {
    const created = await supabase
      .from("tenants")
      .insert({
        slug: SLUG,
        kind: "permanent",
        name: "Brightside Dental",
        brand_color: "#0F766E",
        welcome_message:
          "Hi, I am the Brightside Dental assistant. Ask me about prices, opening hours, insurance or booking.",
        fallback_text:
          "I do not know that one, it is not in our documents. Please call the clinic on (555) 010-0142 or email hello@brightsidedental.example.",
      })
      .select("id, widget_key")
      .single();
    if (created.error) throw created.error;
    widgetKey = created.data.widget_key as string;
    console.log(`Created tenant ${created.data.id}`);
    console.log(`widget_key = ${widgetKey}`);
  }

  // Needs migration 0003. Only fills the questions in when the tenant has none yet.
  const probe = await supabase.from("tenants").select("suggested_questions").eq("slug", SLUG).single();
  if (probe.error) {
    console.log("Skipped suggested questions: run supabase/migrations/0003_suggested_questions.sql first.");
    return;
  }
  if ((probe.data.suggested_questions as string[]).length === 0) {
    const up = await supabase.from("tenants").update({ suggested_questions: SUGGESTIONS }).eq("slug", SLUG);
    if (up.error) throw up.error;
    console.log("Set starter questions.");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
