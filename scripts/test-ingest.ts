// End-to-end check of ingestion + retrieval using a throwaway temporary tenant.
// Run: npm run test:ingest   (costs a few embedding calls, cleans up after itself)
import { randomUUID } from "node:crypto";
import PDFDocument from "pdfkit";
import { db } from "@/lib/supabase";
import { ingestDocument, DOCUMENTS_BUCKET } from "@/lib/ingest";
import { embedQuery } from "@/lib/models";
import { parsePdf } from "@/lib/pdf";
import { splitText } from "@/lib/chunk";

function makePdf(pages: string[][]): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: 56 });
  const bufs: Buffer[] = [];
  doc.on("data", (b: Buffer) => bufs.push(b));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(bufs))));
  pages.forEach((lines, i) => {
    if (i > 0) doc.addPage();
    for (const line of lines) doc.fontSize(12).text(line).moveDown(0.6);
  });
  doc.end();
  return done;
}

let failed = 0;
const check = (name: string, pass: boolean, detail = "") => {
  if (!pass) failed++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`);
};

async function main() {
  const supabase = db();

  // --- pure checks, no network ---
  const longText = "Sentence about teeth. ".repeat(200);
  const pieces = splitText(longText);
  check("splitText splits long text", pieces.length > 3, `${pieces.length} chunks`);
  check("splitText respects size", pieces.every((p) => p.length <= 900));

  const notPdf = new TextEncoder().encode("hello, I am not a pdf at all, just some text ".repeat(5));
  const r1 = await parsePdf(notPdf).then(() => "accepted", (e: Error) => e.message);
  check("rejects non-PDF content", r1 === "This file is not a PDF.", r1);

  const many = await makePdf(Array.from({ length: 31 }, (_, i) => [`Page ${i + 1}. ${"Some real sentence here. ".repeat(8)}`]));
  const r2 = await parsePdf(new Uint8Array(many)).then(() => "accepted", (e: Error) => e.message);
  check("rejects 31 pages", r2.includes("31 pages"), r2);

  const blank = await makePdf([["."]]);
  const r3 = await parsePdf(new Uint8Array(blank)).then(() => "accepted", (e: Error) => e.message);
  check("rejects PDF with no text", r3.includes("no selectable text"), r3);

  // --- real ingestion into a throwaway temporary tenant ---
  const slug = `tmp-test-${randomUUID().slice(0, 8)}`;
  const tenant = await supabase
    .from("tenants")
    .insert({
      slug,
      kind: "temporary",
      name: "Ingest test",
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    })
    .select("id")
    .single();
  if (tenant.error) throw tenant.error;
  const tenantId = tenant.data.id as string;

  try {
    const pdf = await makePdf([
      [
        "Test Clinic price list",
        "A routine teeth cleaning costs $95 for adults and $65 for children under twelve.",
        "Teeth whitening in the chair costs $320 and takes about an hour.",
        "A standard dental filling costs $140 per tooth.",
      ],
      [
        "Opening hours",
        "We are open Monday to Friday from 8am to 5pm and on Saturday from 9am to 1pm.",
        "The clinic is closed on Sundays and on public holidays.",
      ],
      [
        "Cancellation policy",
        "Please cancel at least 24 hours before your appointment. Late cancellations are charged a $40 fee.",
        "We accept Visa, Mastercard and cash. We do not accept cheques.",
      ],
    ]);

    const documentId = randomUUID();
    const path = `${tenantId}/${documentId}.pdf`;
    const up = await supabase.storage.from(DOCUMENTS_BUCKET).upload(path, pdf, { contentType: "application/pdf" });
    if (up.error) throw up.error;
    const ins = await supabase
      .from("documents")
      .insert({ id: documentId, tenant_id: tenantId, filename: "test-clinic.pdf", storage_path: path, byte_size: pdf.length });
    if (ins.error) throw ins.error;

    const result = await ingestDocument(documentId);
    check("ingest finished", result.pages === 3 && result.chunks >= 3, JSON.stringify(result));

    const row = await supabase.from("documents").select("status, page_count").eq("id", documentId).single();
    check("document marked ready", row.data?.status === "ready" && row.data?.page_count === 3);

    const listing = await supabase.storage.from(DOCUMENTS_BUCKET).list(tenantId);
    check("trial file removed from storage", (listing.data ?? []).length === 0);

    // --- retrieval ---
    async function search(q: string) {
      const vec = await embedQuery(q);
      const m = await supabase.rpc("match_chunks", { p_tenant_id: tenantId, p_embedding: JSON.stringify(vec), p_k: 3 });
      if (m.error) throw m.error;
      return m.data as { page: number; similarity: number; content: string }[];
    }

    const inScope: [string, number][] = [
      ["How much does a cleaning cost?", 1],
      ["what time do you open on saturday", 2],
      ["Do you charge if I cancel late?", 3],
      ["Can I pay by cheque?", 3],
    ];
    const inScores: number[] = [];
    for (const [q, page] of inScope) {
      const hits = await search(q);
      inScores.push(hits[0].similarity);
      check(`in scope -> page ${page}: "${q}"`, hits[0].page === page, `top page ${hits[0].page}, sim ${hits[0].similarity.toFixed(3)}`);
    }

    const outScope = [
      "Who won the football world cup in 2018?",
      "What is the capital of France?",
      "Write me a poem about the sea",
      "Do you offer root canal treatment?", // same topic, but not in the documents
      "Do you offer Invisalign?", // same topic, but not in the documents
    ];
    const outScores: number[] = [];
    for (const q of outScope) {
      const hits = await search(q);
      outScores.push(hits[0].similarity);
      console.log(`INFO  out of scope: "${q}"  top sim ${hits[0].similarity.toFixed(3)} (page ${hits[0].page})`);
    }
    console.log(
      `\nINFO  in-scope similarity:  min ${Math.min(...inScores).toFixed(3)}  max ${Math.max(...inScores).toFixed(3)}`,
    );
    console.log(
      `INFO  out-of-scope similarity: min ${Math.min(...outScores).toFixed(3)}  max ${Math.max(...outScores).toFixed(3)}`,
    );
  } finally {
    await supabase.from("tenants").delete().eq("id", tenantId); // cascades to documents + chunks
    const left = await supabase.storage.from(DOCUMENTS_BUCKET).list(tenantId);
    if ((left.data ?? []).length) {
      await supabase.storage.from(DOCUMENTS_BUCKET).remove(left.data!.map((f) => `${tenantId}/${f.name}`));
    }
    const gone = await supabase.from("chunks").select("id", { head: true, count: "exact" }).eq("tenant_id", tenantId);
    check("cleanup removed vectors", gone.count === 0);
  }

  console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
