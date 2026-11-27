import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import { MAX_PDF_PAGES, MAX_UPLOAD_BYTES, MIN_TOTAL_TEXT_CHARS } from "@/lib/limits";
import { UserFacingError } from "@/lib/errors";

export type PdfPage = { page: number; text: string };

// Reads a PDF page by page so every chunk keeps its real page number for citations.
export async function parsePdf(bytes: Uint8Array): Promise<{ pageCount: number; pages: PdfPage[] }> {
  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new UserFacingError("This file is larger than 5 MB.");
  }
  // A real PDF starts with "%PDF-". Checks the content, not the file name.
  const magic = String.fromCharCode(...bytes.slice(0, 5));
  if (magic !== "%PDF-") {
    throw new UserFacingError("This file is not a PDF.");
  }

  let pageTexts: string[];
  try {
    const pdf = await getDocumentProxy(bytes);
    if (pdf.numPages > MAX_PDF_PAGES) {
      throw new UserFacingError(`This PDF has ${pdf.numPages} pages. The limit is ${MAX_PDF_PAGES}.`);
    }
    const result = await extractText(pdf, { mergePages: false });
    pageTexts = result.text;
  } catch (e) {
    if (e instanceof UserFacingError) throw e;
    throw new UserFacingError("Could not read this PDF. It may be damaged or password protected.");
  }

  const pages = pageTexts.map((text, i) => ({ page: i + 1, text }));
  const total = pages.reduce((n, p) => n + p.text.trim().length, 0);
  if (total < MIN_TOTAL_TEXT_CHARS) {
    throw new UserFacingError(
      "This PDF has no selectable text. It looks like a scan. Please upload a text-based PDF.",
    );
  }
  return { pageCount: pages.length, pages };
}
