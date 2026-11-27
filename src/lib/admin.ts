import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/supabase";
import { DOCUMENTS_BUCKET, ingestDocument } from "@/lib/ingest";
import { MAX_DOCS_PER_TENANT, MAX_UPLOAD_BYTES } from "@/lib/limits";
import { UserFacingError } from "@/lib/errors";
import { removeDocument } from "@/lib/documents";
import { cleanFilename } from "@/lib/trial";
import type { Tenant } from "@/lib/tenants";

// Everything the admin page does to a business (tenant). Only permanent tenants are touched,
// so this can never edit or delete a visitor's trial.

export type AdminTenant = Pick<Tenant, "id" | "slug" | "widget_key" | "name" | "brand_color">;
export type AdminTenantFull = Tenant;

export type AdminDocument = {
  id: string;
  filename: string;
  status: "pending" | "processing" | "ready" | "failed";
  page_count: number | null;
  byte_size: number | null;
  error: string | null;
  created_at: string;
};

export async function listBusinesses(): Promise<AdminTenant[]> {
  const { data, error } = await db()
    .from("tenants")
    .select("id, slug, widget_key, name, brand_color")
    .eq("kind", "permanent")
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not list businesses: ${error.message}`);
  return (data ?? []) as AdminTenant[];
}

export async function getBusiness(id: string): Promise<AdminTenantFull | null> {
  const { data } = await db().from("tenants").select("*").eq("id", id).eq("kind", "permanent").maybeSingle();
  return (data as AdminTenantFull | null) ?? null;
}

export async function listDocuments(tenantId: string): Promise<AdminDocument[]> {
  const { data, error } = await db()
    .from("documents")
    .select("id, filename, status, page_count, byte_size, error, created_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not list documents: ${error.message}`);
  return (data ?? []) as AdminDocument[];
}

// ---- Settings ----

const text = (max: number, label: string) =>
  z
    .string()
    .transform((s) => s.trim())
    .pipe(z.string().min(1, `${label} cannot be empty.`).max(max, `${label} can be at most ${max} characters.`));

export const settingsSchema = z.object({
  name: text(80, "Business name"),
  brand_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Pick a colour from the colour box."),
  welcome_message: text(300, "Welcome message"),
  fallback_text: text(300, "Fallback text"),
  suggested_questions: z
    .array(z.string().transform((s) => s.trim()))
    .transform((qs) => qs.filter((q) => q.length > 0))
    .pipe(
      z
        .array(z.string().max(120, "Each starter question can be at most 120 characters."))
        .max(4, "Use at most 4 starter questions."),
    ),
});
export type SettingsInput = z.infer<typeof settingsSchema>;

export async function saveSettings(tenantId: string, input: unknown): Promise<void> {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check the form.");
  const { error, data } = await db()
    .from("tenants")
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq("id", tenantId)
    .eq("kind", "permanent")
    .select("id");
  if (error) throw new Error(`Saving settings failed: ${error.message}`);
  if (!data || data.length === 0) throw new UserFacingError("This business was not found.");
}

// ---- Documents ----

// Step 1 of an upload: check, register a pending row, hand back a one-time upload link.
export async function beginUpload(tenantId: string, rawFilename: string, size: number) {
  if (!Number.isFinite(size) || size <= 0) throw new UserFacingError("This file looks empty.");
  if (size > MAX_UPLOAD_BYTES) throw new UserFacingError("This file is larger than 5 MB.");
  const filename = cleanFilename(rawFilename);
  if (!/\.pdf$/i.test(filename)) throw new UserFacingError("Please choose a PDF file.");
  if (!(await getBusiness(tenantId))) throw new UserFacingError("This business was not found.");

  const supabase = db();
  const existing = await listDocuments(tenantId);
  if (existing.length >= MAX_DOCS_PER_TENANT) {
    throw new UserFacingError(`A business can hold up to ${MAX_DOCS_PER_TENANT} documents. Remove one first.`);
  }
  if (existing.some((d) => d.filename.toLowerCase() === filename.toLowerCase())) {
    throw new UserFacingError(`"${filename}" is already uploaded. Remove the old one first, then upload again.`);
  }

  const documentId = randomUUID();
  const path = `${tenantId}/${documentId}.pdf`;
  const ins = await supabase.from("documents").insert({
    id: documentId,
    tenant_id: tenantId,
    filename,
    storage_path: path,
    byte_size: size,
    status: "pending",
  });
  if (ins.error) throw new Error(`Could not register document: ${ins.error.message}`);

  const signed = await supabase.storage.from(DOCUMENTS_BUCKET).createSignedUploadUrl(path);
  if (signed.error || !signed.data) {
    await supabase.from("documents").delete().eq("id", documentId);
    throw new Error(`Could not create upload link: ${signed.error?.message}`);
  }
  return { documentId, url: signed.data.signedUrl, filename };
}

// Step 2: the browser finished the upload. Claim the row once, then read the PDF and build vectors.
export async function completeUpload(tenantId: string, documentId: string) {
  const claim = await db()
    .from("documents")
    .update({ status: "processing" })
    .eq("id", documentId)
    .eq("tenant_id", tenantId)
    .eq("status", "pending")
    .select("id");
  if (claim.error || !claim.data || claim.data.length === 0) {
    throw new UserFacingError("This file was already processed. Please upload it again.");
  }
  try {
    return await ingestDocument(documentId);
  } catch (e) {
    // A failed upload is removed so the list only shows documents that work.
    await removeDocument(documentId).catch(() => undefined);
    throw e;
  }
}

// Throws away an upload that never reached Storage (the browser PUT failed).
export async function abandonUpload(tenantId: string, documentId: string): Promise<void> {
  const row = await db()
    .from("documents")
    .select("id, status")
    .eq("id", documentId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (row.data && row.data.status === "pending") await removeDocument(documentId);
}

export async function deleteDocument(tenantId: string, documentId: string): Promise<void> {
  const row = await db().from("documents").select("id").eq("id", documentId).eq("tenant_id", tenantId).maybeSingle();
  if (!row.data) throw new UserFacingError("That document was not found.");
  await removeDocument(documentId);
}
