// Tests the "try your own PDF" flow end to end against the real database and Storage.
// Calls the route handlers directly. Run: npm run test:try   (uses DAILY_UPLOAD_LIMIT=3)
import { randomUUID } from "node:crypto";
import PDFDocument from "pdfkit";
import { db } from "@/lib/supabase";
import { POST as start } from "@/app/api/try/start/route";
import { POST as finish } from "@/app/api/try/finish/route";
import { POST as del } from "@/app/api/try/delete/route";
import { POST as chat } from "@/app/api/chat/route";

process.env.DAILY_UPLOAD_LIMIT = "3";

let failures = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`);
};

const json = (url: string, body: unknown, ip: string) =>
  new Request(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": ip },
    body: JSON.stringify(body),
  });

// Makes a PDF with the given number of pages, each with some real sentences.
function makePdf(pages: number): Promise<Uint8Array> {
  return new Promise((resolve) => {
    const doc = new PDFDocument();
    const parts: Buffer[] = [];
    doc.on("data", (c: Buffer) => parts.push(c));
    doc.on("end", () => resolve(new Uint8Array(Buffer.concat(parts))));
    for (let i = 1; i <= pages; i++) {
      if (i > 1) doc.addPage();
      doc.fontSize(14).text(
        `Page ${i}. The Harbour Cafe opens at 7 am on weekdays and 9 am on weekends. Our signature drink is the cardamom latte, which costs 5 dollars. Dogs are welcome on the patio but not inside.`,
      );
    }
    doc.end();
  });
}

async function upload(url: string, bytes: Uint8Array) {
  const res = await fetch(url, {
    method: "PUT",
    headers: { "content-type": "application/pdf", "cache-control": "max-age=3600" },
    body: bytes as BodyInit,
  });
  return res.status;
}

async function runTrial(ip: string, filename: string, bytes: Uint8Array) {
  const s = await start(json("/api/try/start", { filename, size: bytes.byteLength }, ip));
  const sj = await s.json();
  if (s.status !== 200) return { s, sj };
  const putStatus = await upload(sj.upload.url, bytes);
  const f = await finish(json("/api/try/finish", { key: sj.widgetKey, documentId: sj.documentId }, ip));
  const fj = await f.json();
  return { s, sj, putStatus, f, fj };
}

async function main() {
  const supabase = db();
  const created: string[] = [];
  const ipA = `try-a-${randomUUID()}`;

  try {
    // 1. Happy path: real PDF, ask a question from it, ask something outside it, delete.
    const good = await makePdf(2);
    const r = await runTrial(ipA, "harbour-cafe.pdf", good);
    check("start returns 200", r.s.status === 200, String(r.s.status));
    check("signed upload accepted", r.putStatus === 200, String(r.putStatus));
    check("finish returns ok with page and chunk counts", r.f?.status === 200 && r.fj?.pages === 2 && r.fj?.chunks >= 1, JSON.stringify(r.fj));
    const key = r.sj.widgetKey as string;
    created.push(key);

    const t = await supabase.from("tenants").select("id, kind, expires_at").eq("widget_key", key).single();
    const hours = (Date.parse(t.data!.expires_at as string) - Date.now()) / 3_600_000;
    check("tenant is temporary and expires in about 24 h", t.data!.kind === "temporary" && hours > 23.9 && hours <= 24, hours.toFixed(2));

    const files = await supabase.storage.from("documents").list(t.data!.id as string);
    check("PDF file removed from Storage after processing", (files.data ?? []).length === 0, `${files.data?.length} file(s)`);

    const ask = async (q: string) =>
      (await chat(json("/api/chat", { key, messages: [{ role: "user", content: q }] }, ipA))).json();
    const a1 = await ask("What time does the cafe open on weekends?");
    check("in-doc question answered with a citation", a1.grounded === true && a1.sources?.[0]?.filename === "harbour-cafe.pdf" && /9/.test(a1.answer), JSON.stringify(a1).slice(0, 200));
    const a2 = await ask("Who won the 2018 football world cup?");
    check("out-of-doc question gets I do not know, no sources", a2.grounded === false && a2.sources?.length === 0, a2.answer);

    // 2. Finish twice: second call must be refused.
    const again = await finish(json("/api/try/finish", { key, documentId: r.sj.documentId }, ipA));
    check("finishing the same document twice is refused", again.status === 400, String(again.status));

    // 3. Delete now removes the tenant, vectors and answers 404 afterwards.
    await del(json("/api/try/delete", { key }, ipA));
    const gone = await supabase.from("tenants").select("id").eq("widget_key", key).maybeSingle();
    const chunksLeft = await supabase.from("chunks").select("id", { count: "exact", head: true }).eq("tenant_id", t.data!.id);
    check("delete now removes tenant and vectors", !gone.data && (chunksLeft.count ?? 0) === 0);
    const after = await chat(json("/api/chat", { key, messages: [{ role: "user", content: "hi" }] }, ipA));
    check("chat after delete -> 404", after.status === 404, String(after.status));

    // 4. Delete never touches permanent tenants.
    const demo = await supabase.from("tenants").select("widget_key").eq("slug", "brightside-dental").single();
    await del(json("/api/try/delete", { key: demo.data!.widget_key }, ipA));
    const stillThere = await supabase.from("tenants").select("id").eq("slug", "brightside-dental").maybeSingle();
    check("delete refuses permanent tenants", !!stillThere.data);

    // 5. Bad input, each from a fresh IP so limits do not interfere.
    const ip = () => `try-${randomUUID()}`;
    const big = await start(json("/api/try/start", { filename: "big.pdf", size: 6 * 1024 * 1024 }, ip()));
    check("over 5 MB -> 400", big.status === 400, String(big.status));
    const notPdfName = await start(json("/api/try/start", { filename: "notes.txt", size: 1000 }, ip()));
    check("non-.pdf name -> 400", notPdfName.status === 400, String(notPdfName.status));
    const badBody = await start(json("/api/try/start", { filename: "x.pdf" }, ip()));
    check("missing size -> 400", badBody.status === 400);

    const fake = await runTrial(ip(), "fake.pdf", new TextEncoder().encode("this is a text file pretending to be a pdf ".repeat(20)));
    check("text file renamed .pdf rejected on finish", fake.f?.status === 400 && /not a PDF/i.test(fake.fj?.message ?? ""), fake.fj?.message);
    const fakeLeft = await supabase.from("tenants").select("id").eq("widget_key", fake.sj.widgetKey).maybeSingle();
    check("failed trial is cleaned up", !fakeLeft.data);

    const long = await runTrial(ip(), "long.pdf", await makePdf(31));
    check("31 pages rejected with the limit named", long.f?.status === 400 && /31 pages/.test(long.fj?.message ?? ""), long.fj?.message);

    // 6. Per-IP upload limit (3 per day), then a different IP still works.
    const ipB = ip();
    for (let i = 1; i <= 3; i++) {
      const x = await start(json("/api/try/start", { filename: `a${i}.pdf`, size: 1000 }, ipB));
      const xj = await x.json();
      if (xj.widgetKey) created.push(xj.widgetKey);
      check(`upload ${i} of 3 allowed`, x.status === 200, String(x.status));
    }
    const fourth = await start(json("/api/try/start", { filename: "a4.pdf", size: 1000 }, ipB));
    check("4th upload from same IP -> 429", fourth.status === 429, String(fourth.status));
    const other = await start(json("/api/try/start", { filename: "b1.pdf", size: 1000 }, ip()));
    const oj = await other.json();
    if (oj.widgetKey) created.push(oj.widgetKey);
    check("other IP still allowed", other.status === 200, String(other.status));

    // 7. A forged key and a made-up document id do nothing.
    const forged = await finish(json("/api/try/finish", { key: "wk_" + "0".repeat(32), documentId: randomUUID() }, ipA));
    check("finish with unknown key -> 400", forged.status === 400, String(forged.status));
  } finally {
    // Remove anything this run created.
    for (const key of created) {
      await del(json("/api/try/delete", { key }, "cleanup"));
    }
    const left = await supabase.from("tenants").select("id", { count: "exact", head: true }).eq("kind", "temporary");
    console.log(`Temporary tenants left in database: ${left.count}`);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
