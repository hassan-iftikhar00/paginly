import "server-only";
import { db } from "@/lib/supabase";
import { DOCUMENTS_BUCKET } from "@/lib/ingest";

// Daily housekeeping, called by /api/cron/cleanup. Everything here is safe to run twice
// and safe to run while visitors upload: nothing young is touched.
//
// 1. Expired trial businesses that pg_cron has not removed yet (backup for the hourly job).
// 2. Uploads stuck half-way (pending or processing for hours) in permanent businesses.
// 3. Orphan files in Storage: no business, or a file no document row points to.
// 4. Old rate limit counters.
// Reading the database also keeps a free Supabase project from pausing.

const STUCK_AFTER_MS = 2 * 3600 * 1000;
const ORPHAN_MIN_AGE_MS = 3600 * 1000;
const MAX_EXPIRED_PER_RUN = 200;
const MAX_FOLDERS_PER_RUN = 500;
const FILES_PER_FOLDER = 1000;
const RATE_LIMIT_KEEP_DAYS = 3;

export type CleanupReport = {
  expiredTrials: number;
  stuckDocuments: number;
  orphanFolders: number;
  orphanFiles: number;
  rateLimitRows: number;
  errors: string[];
};

type StorageEntry = { name: string; id: string | null; created_at?: string | null };

async function listFolder(prefix: string, limit: number, offset = 0): Promise<StorageEntry[]> {
  const res = await db().storage.from(DOCUMENTS_BUCKET).list(prefix, {
    limit,
    offset,
    sortBy: { column: "name", order: "asc" },
  });
  if (res.error) throw new Error(`Storage list failed: ${res.error.message}`);
  return (res.data ?? []) as StorageEntry[];
}

async function removeFiles(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const res = await db().storage.from(DOCUMENTS_BUCKET).remove(paths);
  if (res.error) throw new Error(`Storage remove failed: ${res.error.message}`);
}

// Runs one step. A failing step is reported but never stops the others.
async function step(report: CleanupReport, name: string, fn: () => Promise<void>) {
  try {
    await fn();
  } catch (e) {
    report.errors.push(`${name}: ${(e as Error).message}`);
  }
}

export async function runCleanup(): Promise<CleanupReport> {
  const supabase = db();
  const now = Date.now();
  const report: CleanupReport = {
    expiredTrials: 0,
    stuckDocuments: 0,
    orphanFolders: 0,
    orphanFiles: 0,
    rateLimitRows: 0,
    errors: [],
  };

  // 1. Expired trials: files first, then the tenant (the cascade removes documents and vectors).
  await step(report, "expired trials", async () => {
    const expired = await supabase
      .from("tenants")
      .select("id")
      .eq("kind", "temporary")
      .lt("expires_at", new Date(now).toISOString())
      .limit(MAX_EXPIRED_PER_RUN);
    if (expired.error) throw new Error(expired.error.message);
    for (const t of expired.data ?? []) {
      const id = t.id as string;
      const docs = await supabase.from("documents").select("storage_path").eq("tenant_id", id);
      await removeFiles((docs.data ?? []).map((d) => d.storage_path as string));
      const del = await supabase.from("tenants").delete().eq("id", id);
      if (del.error) throw new Error(del.error.message);
      report.expiredTrials++;
    }
  });

  // 2. Uploads that never finished in permanent businesses. The admin can simply upload again.
  await step(report, "stuck documents", async () => {
    const cutoff = new Date(now - STUCK_AFTER_MS).toISOString();
    const stuck = await supabase
      .from("documents")
      .select("id, storage_path, tenants!inner(kind)")
      .in("status", ["pending", "processing", "failed"])
      .lt("created_at", cutoff)
      .eq("tenants.kind", "permanent")
      .limit(200);
    if (stuck.error) throw new Error(stuck.error.message);
    for (const d of stuck.data ?? []) {
      await removeFiles([d.storage_path as string]);
      const del = await supabase.from("documents").delete().eq("id", d.id as string);
      if (del.error) throw new Error(del.error.message);
      report.stuckDocuments++;
    }
  });

  // 3. Orphans in Storage. Top level entries are one folder per business id.
  await step(report, "orphan files", async () => {
    const folders = (await listFolder("", MAX_FOLDERS_PER_RUN)).filter((e) => e.id === null).map((e) => e.name);
    if (folders.length === 0) return;

    const known = await supabase.from("tenants").select("id").in("id", folders.filter((f) => /^[0-9a-f-]{36}$/.test(f)));
    if (known.error) throw new Error(known.error.message);
    const alive = new Set((known.data ?? []).map((t) => t.id as string));

    for (const folder of folders) {
      const files = (await listFolder(folder, FILES_PER_FOLDER)).filter((e) => e.id !== null);
      if (files.length === 0) continue;

      if (!alive.has(folder)) {
        await removeFiles(files.map((f) => `${folder}/${f.name}`));
        report.orphanFolders++;
        report.orphanFiles += files.length;
        continue;
      }

      const rows = await supabase.from("documents").select("storage_path").eq("tenant_id", folder);
      if (rows.error) throw new Error(rows.error.message);
      const referenced = new Set((rows.data ?? []).map((r) => r.storage_path as string));
      const stray = files
        .filter((f) => !referenced.has(`${folder}/${f.name}`))
        // Young files may be an upload in flight whose row is about to be saved.
        .filter((f) => !f.created_at || now - Date.parse(f.created_at) > ORPHAN_MIN_AGE_MS)
        .map((f) => `${folder}/${f.name}`);
      await removeFiles(stray);
      report.orphanFiles += stray.length;
    }
  });

  // 4. Old rate limit counters (the hourly pg_cron job does this too).
  await step(report, "rate limits", async () => {
    const oldest = new Date(now - RATE_LIMIT_KEEP_DAYS * 86400 * 1000).toISOString().slice(0, 10);
    const del = await supabase.from("rate_limits").delete({ count: "exact" }).lt("day", oldest);
    if (del.error) throw new Error(del.error.message);
    report.rateLimitRows = del.count ?? 0;
  });

  return report;
}
