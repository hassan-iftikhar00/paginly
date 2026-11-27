import { CHUNK_OVERLAP_CHARS, CHUNK_TARGET_CHARS } from "@/lib/limits";
import type { PdfPage } from "@/lib/pdf";

export type Chunk = { page: number; chunkIndex: number; content: string };

const BREAKS = [". ", "? ", "! ", "; ", ": ", ", ", " "];

// Splits one page of text into overlapping pieces, preferring sentence ends over mid-word cuts.
export function splitText(raw: string, target = CHUNK_TARGET_CHARS, overlap = CHUNK_OVERLAP_CHARS): string[] {
  const text = raw.replace(/\s+/g, " ").trim();
  if (text.length === 0) return [];
  if (text.length <= target) return [text];

  const out: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + target, text.length);
    if (end < text.length) {
      const floor = start + Math.floor(target * 0.6);
      let cut = -1;
      for (const b of BREAKS) {
        const idx = text.lastIndexOf(b, end - 1);
        if (idx >= floor) {
          cut = idx + b.length;
          break;
        }
      }
      if (cut > 0) end = cut;
    }
    const piece = text.slice(start, end).trim();
    if (piece) out.push(piece);
    if (end >= text.length) break;

    // Step back for overlap, then forward to a word start so chunks do not begin mid-word.
    let next = Math.max(end - overlap, start + 1);
    const space = text.indexOf(" ", next);
    if (space !== -1 && space < end) next = space + 1;
    start = next;
  }
  return out;
}

// Chunks never cross a page boundary, so the cited page is always correct.
export function chunkPages(pages: PdfPage[]): Chunk[] {
  const chunks: Chunk[] = [];
  let chunkIndex = 0;
  for (const p of pages) {
    for (const content of splitText(p.text)) {
      if (content.length < 20) continue; // page numbers, stray headers
      chunks.push({ page: p.page, chunkIndex: chunkIndex++, content });
    }
  }
  return chunks;
}
