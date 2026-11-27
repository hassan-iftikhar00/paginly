import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/supabase";
import { DOCUMENTS_BUCKET, ingestDocument } from "@/lib/ingest";
import { MAX_UPLOAD_BYTES } from "@/lib/limits";
import { UserFacingError } from "@/lib/errors";

// Adds a PDF to a tenant from bytes already on the server: upload to Storage, register, ingest.
export async function addDocument(
  tenantId: string,
  filename: string,
  bytes: Uint8Array,
): Promise<{ documentId: string; pages: number; chunks: number }> {
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new UserFacingError("This file is larger than 5 MB.");

  const supabase = db();
  const documentId = randomUUID();
  const path = `${tenantId}/${documentId}.pdf`;

  const up = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(path, bytes, { contentType: "application/pdf" });
  if (up.error) throw new Error(`Upload failed: ${up.error.message}`);

  const ins = await supabase.from("documents").insert({
    id: documentId,
    tenant_id: tenantId,
    filename,
    storage_path: path,
    byte_size: bytes.byteLength,
  });
  if (ins.error) {
    await supabase.storage.from(DOCUMENTS_BUCKET).remove([path]);
    throw new Error(`Saving document failed: ${ins.error.message}`);
  }

  const result = await ingestDocument(documentId);
  return { documentId, ...result };
}

// Removes a document, its file and (by cascade) all of its vectors.
export async function removeDocument(documentId: string): Promise<void> {
  const supabase = db();
  const row = await supabase.from("documents").select("storage_path").eq("id", documentId).maybeSingle();
  if (row.data?.storage_path) {
    await supabase.storage.from(DOCUMENTS_BUCKET).remove([row.data.storage_path]);
  }
  const del = await supabase.from("documents").delete().eq("id", documentId);
  if (del.error) throw new Error(`Delete failed: ${del.error.message}`);
}
