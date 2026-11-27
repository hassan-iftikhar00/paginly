// Sanity check for Supabase + Gemini setup. Run: npm run verify
import { createClient } from "@supabase/supabase-js";

const need = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`${k} is empty in .env.local`);
  return v;
};

const origin = new URL(need("SUPABASE_URL")).origin;
const supabase = createClient(origin, need("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});

let failed = 0;
const ok = (name: string, detail = "") => console.log(`PASS  ${name}${detail ? "  " + detail : ""}`);
const bad = (name: string, detail: string) => {
  failed++;
  console.log(`FAIL  ${name}  ${detail}`);
};

async function main() {
  // 1. tables
  for (const table of ["tenants", "documents", "chunks", "rate_limits"]) {
    const { error } = await supabase.from(table).select("*", { head: true, count: "exact" });
    error ? bad(`table ${table}`, error.message) : ok(`table ${table}`);
  }

  // 2. tenant 1 present
  const t = await supabase.from("tenants").select("slug, widget_key, kind").eq("slug", "brightside-dental").single();
  t.error ? bad("tenant brightside-dental", t.error.message) : ok("tenant brightside-dental", t.data.kind);

  // 3. rate limit function: limit 2 -> allow, allow, deny
  const results: boolean[] = [];
  for (let i = 0; i < 3; i++) {
    const r = await supabase.rpc("increment_usage", { p_ip_hash: "verify-script", p_kind: "verify", p_limit: 2 });
    if (r.error) {
      bad("increment_usage", r.error.message);
      break;
    }
    results.push(r.data[0].allowed);
  }
  if (results.length === 3) {
    results.join() === "true,true,false"
      ? ok("increment_usage", "allow, allow, deny")
      : bad("increment_usage", `got ${results.join()}`);
  }
  await supabase.from("rate_limits").delete().eq("ip_hash", "verify-script");

  // 4. vector search function (empty tenant, zero-ish vector, must return no rows and no error)
  if (t.data) {
    const tenant = await supabase.from("tenants").select("id").eq("slug", "brightside-dental").single();
    const vec = JSON.stringify(Array.from({ length: 768 }, (_, i) => (i === 0 ? 1 : 0)));
    const m = await supabase.rpc("match_chunks", { p_tenant_id: tenant.data!.id, p_embedding: vec, p_k: 3 });
    m.error ? bad("match_chunks", m.error.message) : ok("match_chunks", `${m.data.length} rows`);
  }

  // 5. storage bucket
  const b = await supabase.storage.getBucket("documents");
  if (b.error) bad("bucket documents", b.error.message);
  else
    b.data.public === false && b.data.file_size_limit === 5242880
      ? ok("bucket documents", "private, 5 MB limit")
      : bad("bucket documents", `public=${b.data.public} limit=${b.data.file_size_limit}`);

  // 6. Gemini embedding (768 dims) and chat model id
  const gkey = need("GEMINI_API_KEY");
  const base = "https://generativelanguage.googleapis.com/v1beta/models";
  const embModel = process.env.EMBEDDING_MODEL || "gemini-embedding-001";
  const e = await fetch(`${base}/${embModel}:embedContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": gkey },
    body: JSON.stringify({ content: { parts: [{ text: "hello" }] }, outputDimensionality: 768 }),
  });
  if (!e.ok) bad(`gemini embed ${embModel}`, `${e.status} ${(await e.text()).slice(0, 200)}`);
  else {
    const j = (await e.json()) as { embedding: { values: number[] } };
    j.embedding.values.length === 768
      ? ok(`gemini embed ${embModel}`, "768 dims")
      : bad(`gemini embed ${embModel}`, `got ${j.embedding.values.length} dims`);
  }

  const chat = (process.env.CHAT_MODEL || "google:gemini-3.5-flash-lite").replace(/^google:/, "");
  const c = await fetch(`${base}/${chat}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": gkey },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: "Reply with the single word: ready" }] }],
      generationConfig: { maxOutputTokens: 20 },
    }),
  });
  if (!c.ok) bad(`gemini chat ${chat}`, `${c.status} ${(await c.text()).slice(0, 200)}`);
  else {
    const j = (await c.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    ok(`gemini chat ${chat}`, JSON.stringify(j.candidates?.[0]?.content?.parts?.[0]?.text ?? "").slice(0, 40));
  }

  console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
