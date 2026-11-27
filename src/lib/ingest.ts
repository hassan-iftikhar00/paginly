import "server-only";
import { db } from "@/lib/supabase";
import { parsePdf } from "@/lib/pdf";
import { chunkPages } from "@/lib/chunk";
import { embedDocuments } from "@/lib/models";
import { UserFacingError } from "@/lib/errors";

export const DOCUMENTS_BUCKET = "documents";

const INSERT_BATCH = 50;

// Turns an uploaded PDF (already in Storage, with a `documents` row) into searchable vectors.
// Works for any tenant. Search ignores the document until status becomes 'ready'.
export async function ingestDocument(documentId: string): Promise<{ pages: number; chunks: number }> {
  const supabase = db();

  const docRes = await supabase
    .from("documents")
    .select("id, tenant_id, filename, storage_path")
    .eq("id", documentId)
    .single();
  if (docRes.error || !docRes.data) throw new Error(`Document ${documentId} not found`);
  const doc = docRes.data as { id: string; tenant_id: string; filename: string; storage_path: string };

  const tenantRes = await supabase.from("tenants").select("kind").eq("id", doc.tenant_id).single();
  const isTemporary = tenantRes.data?.kind === "temporary";

  await supabase.from("documents").update({ status: "processing", error: null }).eq("id", doc.id);

  // Trial uploads are deleted from Storage as soon as we have the text. Only chunks remain.
  const removeFileIfTemporary = async () => {
    if (isTemporary) await supabase.storage.from(DOCUMENTS_BUCKET).remove([doc.storage_path]);
  };

  try {
    const file = await supabase.storage.from(DOCUMENTS_BUCKET).download(doc.storage_path);
    if (file.error || !file.data) {
      throw new UserFacingError("The uploaded file could not be found. Please upload it again.");
    }
    const bytes = new Uint8Array(await file.data.arrayBuffer());

    const { pageCount, pages } = await parsePdf(bytes);
    const chunks = chunkPages(pages);
    if (chunks.length === 0) {
      throw new UserFacingError("No readable text was found in this PDF.");
    }

    // The file name and page go into the embedded text so questions that mention them match better.
    const vectors = await embedDocuments(
      chunks.map((c) => `${doc.filename}, page ${c.page}\n${c.content}`),
    );

    await supabase.from("chunks").delete().eq("document_id", doc.id); // safe to re-run
    const rows = chunks.map((c, i) => ({
      tenant_id: doc.tenant_id,
      document_id: doc.id,
      page: c.page,
      chunk_index: c.chunkIndex,
      content: c.content,
      embedding: JSON.stringify(vectors[i]),
    }));
    for (let i = 0; i < rows.length; i += INSERT_BATCH) {
      const { error } = await supabase.from("chunks").insert(rows.slice(i, i + INSERT_BATCH));
      if (error) throw new Error(`Saving chunks failed: ${error.message}`);
    }

    await supabase
      .from("documents")
      .update({ status: "ready", page_count: pageCount, byte_size: bytes.byteLength, error: null })
      .eq("id", doc.id);
    await removeFileIfTemporary();
    return { pages: pageCount, chunks: chunks.length };
  } catch (e) {
    await supabase.from("chunks").delete().eq("document_id", doc.id);
    const message =
      e instanceof UserFacingError
        ? e.message
        : "Something went wrong while reading this PDF. Please try again.";
    await supabase.from("documents").update({ status: "failed", error: message }).eq("id", doc.id);
    await removeFileIfTemporary();
    throw e;
  }
}
