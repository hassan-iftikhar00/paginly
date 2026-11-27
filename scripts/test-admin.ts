// Tests the admin logic against the real database and Storage: cookie signing, settings
// validation, upload flow, duplicate and cross-business guards. Run: npm run test:admin
// (The server actions themselves are checked over real HTTP and in a browser.)
import { randomUUID } from "node:crypto";
import PDFDocument from "pdfkit";
import { db } from "@/lib/supabase";
import { newSessionValue, passwordMatches, sessionValueIsValid } from "@/lib/admin-auth";
import {
  abandonUpload,
  beginUpload,
  completeUpload,
  deleteDocument,
  getBusiness,
  listBusinesses,
  listDocuments,
  saveSettings,
} from "@/lib/admin";
import { getEnv } from "@/lib/env";

let failures = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`);
};
const rejects = async (p: Promise<unknown>) => {
  try {
    await p;
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};

function makePdf(text: string): Promise<Uint8Array> {
  return new Promise((resolve) => {
    const doc = new PDFDocument();
    const parts: Buffer[] = [];
    doc.on("data", (c: Buffer) => parts.push(c));
    doc.on("end", () => resolve(new Uint8Array(Buffer.concat(parts))));
    doc.fontSize(14).text(text);
    doc.end();
  });
}

async function put(url: string, bytes: Uint8Array) {
  const res = await fetch(url, {
    method: "PUT",
    headers: { "content-type": "application/pdf", "cache-control": "max-age=3600" },
    body: bytes as BodyInit,
  });
  return res.status;
}

async function main() {
  const supabase = db();
  const slug = `test-admin-${randomUUID().slice(0, 8)}`;
  let tenantId = "";
  let trialId = "";

  try {
    // 1. Password and session cookie
    check("right password accepted", passwordMatches(getEnv().ADMIN_PASSWORD));
    check("wrong password refused", !passwordMatches("not-the-password"));
    check("empty password refused", !passwordMatches(""));
    const good = newSessionValue();
    check("fresh session cookie is valid", sessionValueIsValid(good));
    check("missing cookie refused", !sessionValueIsValid(undefined) && !sessionValueIsValid(""));
    const [v, , sig] = good.split(".");
    check("tampered expiry refused", !sessionValueIsValid(`${v}.${Date.now() + 10 ** 9}.${sig}`));
    check("tampered signature refused", !sessionValueIsValid(good.slice(0, -2) + "xx"));
    check("expired cookie refused", !sessionValueIsValid(`${v}.${Date.now() - 1000}.${sig}`));
    check("garbage cookie refused", !sessionValueIsValid("a.b.c") && !sessionValueIsValid("v1.1.2.3"));

    // 2. Two businesses: a scratch permanent one, and a temporary one admin must never touch
    const t = await supabase
      .from("tenants")
      .insert({ slug, name: "Admin Test Co", kind: "permanent" })
      .select("id")
      .single();
    tenantId = t.data!.id as string;
    const tr = await supabase
      .from("tenants")
      .insert({
        slug: `try-${randomUUID().slice(0, 8)}`,
        name: "Trial",
        kind: "temporary",
        expires_at: new Date(Date.now() + 3600_000).toISOString(),
      })
      .select("id")
      .single();
    trialId = tr.data!.id as string;

    const list = await listBusinesses();
    check("list shows permanent businesses only", list.some((b) => b.id === tenantId) && !list.some((b) => b.id === trialId));
    check("getBusiness refuses a trial", (await getBusiness(trialId)) === null);

    // 3. Settings
    await saveSettings(tenantId, {
      name: "  Renamed Co ",
      brand_color: "#112233",
      welcome_message: "Hello there",
      fallback_text: "Not in our files.",
      suggested_questions: ["What are your hours?", "  ", "Do you take cards?", ""],
    });
    const after = await getBusiness(tenantId);
    check(
      "settings saved, trimmed, blank questions dropped",
      after?.name === "Renamed Co" &&
        after.brand_color === "#112233" &&
        after.suggested_questions?.length === 2 &&
        after.suggested_questions[1] === "Do you take cards?",
    );
    const base = { name: "X", brand_color: "#112233", welcome_message: "hi", fallback_text: "no", suggested_questions: [] };
    check("bad colour refused", (await rejects(saveSettings(tenantId, { ...base, brand_color: "red" }))) !== null);
    check("empty name refused", (await rejects(saveSettings(tenantId, { ...base, name: "   " }))) !== null);
    check("welcome over 300 refused", (await rejects(saveSettings(tenantId, { ...base, welcome_message: "a".repeat(301) }))) !== null);
    check("5 starter questions refused", (await rejects(saveSettings(tenantId, { ...base, suggested_questions: ["a", "b", "c", "d", "e"] }))) !== null);
    check("long starter question refused", (await rejects(saveSettings(tenantId, { ...base, suggested_questions: ["q".repeat(121)] }))) !== null);
    check("settings refuse a trial tenant", (await rejects(saveSettings(trialId, base))) !== null);
    const unchanged = await getBusiness(tenantId);
    check("failed saves changed nothing", unchanged?.name === "Renamed Co");

    // 4. Upload flow
    const pdf = await makePdf("The Admin Test Company is open from 8 am to 4 pm on weekdays and closed on weekends. Parking is free behind the building for all customers. Our phone number is 555 0100 and we reply to emails within one day.");
    const begin = await beginUpload(tenantId, "..\\folder/hours.pdf", pdf.byteLength);
    check("begin cleans the file name", begin.filename === "hours.pdf", begin.filename);
    check("signed upload accepted", (await put(begin.url, pdf)) === 200);
    const done = await completeUpload(tenantId, begin.documentId);
    check("complete reads the PDF", done.pages === 1 && done.chunks >= 1, JSON.stringify(done));
    const docs = await listDocuments(tenantId);
    check("document listed as ready", docs.length === 1 && docs[0].status === "ready" && docs[0].page_count === 1);
    check("permanent tenant keeps its PDF in Storage", ((await supabase.storage.from("documents").list(tenantId)).data ?? []).length === 1);

    check("finishing twice refused", (await rejects(completeUpload(tenantId, begin.documentId))) !== null);
    check("duplicate name refused (any case)", /already uploaded/.test((await rejects(beginUpload(tenantId, "HOURS.PDF", 1000))) ?? ""));
    check("over 5 MB refused", (await rejects(beginUpload(tenantId, "big.pdf", 6 * 1024 * 1024))) !== null);
    check("non-PDF name refused", (await rejects(beginUpload(tenantId, "notes.txt", 1000))) !== null);
    check("zero size refused", (await rejects(beginUpload(tenantId, "empty.pdf", 0))) !== null);
    check("upload to a trial refused", (await rejects(beginUpload(trialId, "x.pdf", 1000))) !== null);

    // Fake PDF: ingestion fails, row removed, message is readable
    const fakeBytes = new TextEncoder().encode("plain text pretending to be a pdf ".repeat(20));
    const fake = await beginUpload(tenantId, "fake.pdf", fakeBytes.byteLength);
    await put(fake.url, fakeBytes);
    const fakeErr = await rejects(completeUpload(tenantId, fake.documentId));
    check("fake PDF rejected with a clear message", /not a PDF/i.test(fakeErr ?? ""), fakeErr ?? "");
    check("failed upload leaves no row", (await listDocuments(tenantId)).every((d) => d.filename !== "fake.pdf"));

    // Browser upload that never arrived
    const lost = await beginUpload(tenantId, "lost.pdf", 1000);
    await abandonUpload(tenantId, lost.documentId);
    check("abandoned upload removed", (await listDocuments(tenantId)).every((d) => d.filename !== "lost.pdf"));
    await abandonUpload(tenantId, docs[0].id);
    check("abandon never removes a ready document", (await listDocuments(tenantId)).length === 1);

    // 5. Chat sees it, then remove
    const chunksBefore = await supabase.from("chunks").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId);
    check("vectors stored for the tenant", (chunksBefore.count ?? 0) >= 1);

    // Cross-business: another tenant id cannot delete this document
    check("delete with wrong business refused", (await rejects(deleteDocument(trialId, docs[0].id))) !== null);
    check("document still there after refused delete", (await listDocuments(tenantId)).length === 1);

    await deleteDocument(tenantId, docs[0].id);
    const chunksAfter = await supabase.from("chunks").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId);
    check("remove deletes row, file and vectors", (await listDocuments(tenantId)).length === 0 && (chunksAfter.count ?? 0) === 0 && ((await supabase.storage.from("documents").list(tenantId)).data ?? []).length === 0);

    // 6. Document cap
    const rows = Array.from({ length: 25 }, (_, i) => ({
      tenant_id: tenantId,
      filename: `f${i}.pdf`,
      storage_path: `${tenantId}/${randomUUID()}.pdf`,
      status: "ready",
    }));
    await supabase.from("documents").insert(rows);
    check("26th document refused", /up to 25/.test((await rejects(beginUpload(tenantId, "one-more.pdf", 1000))) ?? ""));
  } finally {
    for (const id of [tenantId, trialId].filter(Boolean)) {
      const files = await supabase.storage.from("documents").list(id);
      const paths = (files.data ?? []).map((f) => `${id}/${f.name}`);
      if (paths.length) await supabase.storage.from("documents").remove(paths);
      await supabase.from("tenants").delete().eq("id", id);
    }
    const left = await supabase.from("tenants").select("id", { count: "exact", head: true }).like("slug", "test-admin-%");
    console.log(`Scratch businesses left: ${left.count}`);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
