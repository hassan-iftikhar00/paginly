// Renders the sample PDFs into ./sample-docs. Run: npm run docs:generate
import { createWriteStream, mkdirSync } from "node:fs";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { clinic, sampleDocs, type SampleDoc } from "./sample-docs/content";

const OUT = join(process.cwd(), "sample-docs");
const TEAL = "#0F766E";
const INK = "#1f2937";
const MUTED = "#6b7280";
const M = 56;

function render(doc: SampleDoc): Promise<void> {
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({
      size: "A4",
      margin: M,
      info: { Title: `${clinic.name} - ${doc.title}`, Author: clinic.name },
    });
    const stream = createWriteStream(join(OUT, doc.file));
    pdf.pipe(stream);
    stream.on("finish", resolve);
    stream.on("error", reject);

    const width = pdf.page.width - M * 2;

    pdf.font("Helvetica-Bold").fontSize(20).fillColor(TEAL).text(clinic.name.toUpperCase());
    pdf
      .font("Helvetica")
      .fontSize(9.5)
      .fillColor(MUTED)
      .text(`${clinic.address}  |  ${clinic.phone}  |  ${clinic.email}`);
    pdf.moveDown(0.8);
    pdf.moveTo(M, pdf.y).lineTo(M + width, pdf.y).strokeColor(TEAL).lineWidth(1.2).stroke();
    pdf.moveDown(0.9);
    pdf.font("Helvetica-Bold").fontSize(16).fillColor(INK).text(doc.title);
    pdf.moveDown(0.7);

    for (const block of doc.blocks) {
      if ("h" in block) {
        pdf.moveDown(0.5);
        pdf.font("Helvetica-Bold").fontSize(12.5).fillColor(TEAL).text(block.h);
        pdf.moveDown(0.25);
      } else if ("p" in block) {
        pdf.font("Helvetica").fontSize(10.5).fillColor(INK).text(block.p, { lineGap: 2.5 });
        pdf.moveDown(0.5);
      } else if ("li" in block) {
        for (const item of block.li) {
          pdf.font("Helvetica").fontSize(10.5).fillColor(INK).text(`- ${item}`, { indent: 8, lineGap: 2.5 });
        }
        pdf.moveDown(0.5);
      } else {
        for (const [label, price] of block.rows) {
          if (pdf.y > pdf.page.height - M - 24) pdf.addPage();
          const y = pdf.y;
          pdf.font("Helvetica").fontSize(10.5).fillColor(INK).text(label, M, y, { width: width - 90, lineBreak: false });
          pdf.font("Helvetica-Bold").text(price, M + width - 90, y, { width: 90, align: "right", lineBreak: false });
          pdf.y = y + 17;
          pdf.moveTo(M, pdf.y - 3).lineTo(M + width, pdf.y - 3).strokeColor("#e5e7eb").lineWidth(0.5).stroke();
        }
        pdf.moveDown(0.5);
        pdf.x = M;
      }
    }
    pdf.end();
  });
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  for (const d of sampleDocs) {
    await render(d);
    console.log(`wrote sample-docs/${d.file}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
