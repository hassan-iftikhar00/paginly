// Calls the route handlers directly (no dev server) to test validation, limits and expiry.
// Run: npm run test:api          (per-IP limit, uses DAILY_MESSAGE_LIMIT=3)
//      npm run test:api:global   (global cap, uses GLOBAL_DAILY_MESSAGE_CAP=1)
import { randomUUID } from "node:crypto";
import { db } from "@/lib/supabase";
import { hashIp } from "@/lib/rate-limit";
import { POST as chat } from "@/app/api/chat/route";
import { GET as config } from "@/app/api/config/route";
import { product } from "@/config/product";

// Config is read lazily, so these overrides are applied before the first request.
const MODE = process.argv[2] ?? "ip";
if (MODE === "global") process.env.GLOBAL_DAILY_MESSAGE_CAP = "1";
else process.env.DAILY_MESSAGE_LIMIT = "3";

let failures = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`);
};

const post = (body: unknown, ip: string, raw = false) =>
  chat(
    new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": ip },
      body: raw ? (body as string) : JSON.stringify(body),
    }),
  );
const ask = (key: string, q: string, ip: string) => post({ key, messages: [{ role: "user", content: q }] }, ip);

async function main() {
  const mode = MODE;
  const supabase = db();
  const t = await supabase.from("tenants").select("widget_key").eq("slug", product.demoTenantSlug).single();
  const key = t.data!.widget_key as string;
  const ips = [`test-a-${randomUUID()}`, `test-b-${randomUUID()}`];

  try {
    if (mode === "global") {
      const r1 = await ask(key, "What is the capital of France?", ips[0]);
      check("global cap: first message allowed", r1.status === 200, String(r1.status));
      const r2 = await ask(key, "What is the capital of France?", ips[1]);
      const j2 = await r2.json();
      check("global cap: second message from another IP blocked", r2.status === 429 && j2.error === "busy", `${r2.status} ${j2.error}`);
    } else {
      // config
      const c1 = await config(new Request(`http://localhost/api/config?key=${key}`));
      const cj = await c1.json();
      check("config returns public settings", c1.status === 200 && cj.name === "Brightside Dental" && cj.brandColor);
      check("config leaks no ids or keys", !("id" in cj) && !("widget_key" in cj) && !JSON.stringify(cj).includes(key));
      const c2 = await config(new Request("http://localhost/api/config?key=wk_nope"));
      check("config unknown key -> 404", c2.status === 404);

      // validation
      check("malformed JSON -> 400", (await post("{not json", ips[0], true)).status === 400);
      check("missing messages -> 400", (await post({ key }, ips[0])).status === 400);
      check(
        "last message from assistant -> 400",
        (await post({ key, messages: [{ role: "assistant", content: "hi" }] }, ips[0])).status === 400,
      );
      const long = await ask(key, "x".repeat(501), ips[0]);
      check("question over 500 chars -> 400", long.status === 400 && (await long.json()).error === "too_long");
      check("bad key format -> 404", (await ask("hello", "hi", ips[0])).status === 404);
      check("unknown valid-format key -> 404", (await ask("wk_" + "0".repeat(32), "hi", ips[0])).status === 404);

      // expired trial tenant is unusable at once
      const slug = `tmp-test-${randomUUID().slice(0, 8)}`;
      const exp = await supabase
        .from("tenants")
        .insert({ slug, kind: "temporary", name: "Expired", expires_at: new Date(Date.now() - 60_000).toISOString() })
        .select("id, widget_key")
        .single();
      try {
        const re = await ask(exp.data!.widget_key, "hi", ips[0]);
        const rc = await config(new Request(`http://localhost/api/config?key=${exp.data!.widget_key}`));
        check("expired tenant chat -> 404", re.status === 404);
        check("expired tenant config -> 404", rc.status === 404);
      } finally {
        await supabase.from("tenants").delete().eq("id", exp.data!.id);
      }

      // real answers + per-IP limit of 3 (validation failures above do not count)
      const a1 = await ask(key, "How much is a teeth cleaning?", ips[0]);
      const aj = await a1.json();
      check(
        "answer with sources",
        a1.status === 200 && aj.grounded === true && /\$110/.test(aj.answer) && aj.sources?.[0]?.filename === "brightside-pricing.pdf" && aj.sources?.[0]?.page === 1,
        JSON.stringify(aj.sources),
      );
      check("remaining counts down", aj.remaining === 2, `remaining ${aj.remaining}`);
      const a2 = await ask(key, "Do you do dental implants?", ips[0]);
      const a2j = await a2.json();
      check("out of scope -> I do not know, no sources", a2.status === 200 && a2j.grounded === false && a2j.sources.length === 0 && /do not know/i.test(a2j.answer));
      const a3 = await ask(key, "What is the capital of France?", ips[0]);
      check("third message allowed", a3.status === 200);
      const a4 = await ask(key, "How much is a teeth cleaning?", ips[0]);
      const a4j = await a4.json();
      check("fourth message blocked with 429", a4.status === 429 && a4j.error === "limit", `${a4.status} ${a4j.message}`);
      const b1 = await ask(key, "What is the capital of France?", ips[1]);
      check("another IP is not affected", b1.status === 200);
    }
  } finally {
    const hashes = [...ips.map(hashIp), "global"];
    await supabase.from("rate_limits").delete().in("ip_hash", hashes);
  }

  console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
