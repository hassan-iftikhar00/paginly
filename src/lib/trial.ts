import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { db } from "@/lib/supabase";
import { DOCUMENTS_BUCKET, ingestDocument } from "@/lib/ingest";
import { MAX_UPLOAD_BYTES, TEMP_TENANT_TTL_HOURS } from "@/lib/limits";
import { UserFacingError } from "@/lib/errors";

// "Try it with your own PDF": every visitor gets a temporary tenant that expires in 24 hours.
// pg_cron deletes expired tenants hourly, and the cascade removes documents and vectors.

const WIDGET_KEY_RE = /^wk_[a-f0-9]{32}$/;

// Keep only the file name: no folders, no control characters, sane length.
export function cleanFilename(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
  return cleaned.slice(0, 120) || "document.pdf";
}

export type TrialStart = {
  widgetKey: string;
  documentId: string;
  upload: { url: string };
  expiresAt: string;
  filename: string;
};

export async function startTrial(rawFilename: string, size: number): Promise<TrialStart> {
  if (!Number.isFinite(size) || size <= 0) throw new UserFacingError("This file looks empty.");
  if (size > MAX_UPLOAD_BYTES) throw new UserFacingError("This file is larger than 5 MB.");

  const filename = cleanFilename(rawFilename);
  if (!/\.pdf$/i.test(filename)) throw new UserFacingError("Please choose a PDF file.");
  const title = filename.replace(/\.pdf$/i, "").slice(0, 60) || "Your PDF";

  const supabase = db();
  const expiresAt = new Date(Date.now() + TEMP_TENANT_TTL_HOURS * 3600 * 1000).toISOString();

  const tenant = await supabase
    .from("tenants")
    .insert({
      slug: `try-${randomBytes(6).toString("hex")}`,
      kind: "temporary",
      name: title,
      brand_color: "#0F766E",
      welcome_message: `Hi, ask me anything about ${filename}. I answer only from this document.`.slice(0, 300),
      fallback_text: "I do not know that one, it is not in this document.",
      expires_at: expiresAt,
    })
    .select("id, widget_key")
    .single();
  if (tenant.error || !tenant.data) throw new Error(`Could not create trial: ${tenant.error?.message}`);
  const tenantId = tenant.data.id as string;

  const documentId = randomUUID();
  const path = `${tenantId}/${documentId}.pdf`;
  const doc = await supabase.from("documents").insert({
    id: documentId,
    tenant_id: tenantId,
    filename,
    storage_path: path,
    byte_size: size,
    status: "pending",
  });
  if (doc.error) {
    await supabase.from("tenants").delete().eq("id", tenantId);
    throw new Error(`Could not register document: ${doc.error.message}`);
  }

  const signed = await supabase.storage.from(DOCUMENTS_BUCKET).createSignedUploadUrl(path);
  if (signed.error || !signed.data) {
    await supabase.from("tenants").delete().eq("id", tenantId);
    throw new Error(`Could not create upload link: ${signed.error?.message}`);
  }

  return {
    widgetKey: tenant.data.widget_key as string,
    documentId,
    upload: { url: signed.data.signedUrl },
    expiresAt,
    filename,
  };
}

// Called by the browser once the file is in Storage. Reads the PDF and builds the vectors.
export async function finishTrial(
  widgetKey: string,
  documentId: string,
): Promise<{ pages: number; chunks: number }> {
  if (!WIDGET_KEY_RE.test(widgetKey)) throw new UserFacingError("This trial is not available.");
  const supabase = db();

  const tenant = await supabase
    .from("tenants")
    .select("id, expires_at")
    .eq("widget_key", widgetKey)
    .eq("kind", "temporary")
    .maybeSingle();
  if (!tenant.data || (tenant.data.expires_at && Date.parse(tenant.data.expires_at) <= Date.now())) {
    throw new UserFacingError("This trial has expired. Please upload your PDF again.");
  }

  // Claim the document: only one request may move it from pending to processing.
  const claim = await supabase
    .from("documents")
    .update({ status: "processing" })
    .eq("id", documentId)
    .eq("tenant_id", tenant.data.id)
    .eq("status", "pending")
    .select("id");
  if (claim.error || !claim.data || claim.data.length === 0) {
    throw new UserFacingError("This file was already processed. Please upload it again.");
  }

  try {
    return await ingestDocument(documentId);
  } catch (e) {
    // A failed trial is useless, so remove it. The visitor starts over with a clear message.
    await deleteTrial(widgetKey);
    throw e;
  }
}

// Deletes a trial right away: tenant, vectors and any file still in Storage.
export async function deleteTrial(widgetKey: string): Promise<boolean> {
  if (!WIDGET_KEY_RE.test(widgetKey)) return false;
  const supabase = db();
  const tenant = await supabase
    .from("tenants")
    .select("id")
    .eq("widget_key", widgetKey)
    .eq("kind", "temporary")
    .maybeSingle();
  if (!tenant.data) return false;

  const docs = await supabase.from("documents").select("storage_path").eq("tenant_id", tenant.data.id);
  const paths = (docs.data ?? []).map((d) => d.storage_path as string);
  if (paths.length > 0) await supabase.storage.from(DOCUMENTS_BUCKET).remove(paths);
  await supabase.from("tenants").delete().eq("id", tenant.data.id);
  return true;
}
