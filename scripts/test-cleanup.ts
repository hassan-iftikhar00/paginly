// Tests the daily cleanup against the real database and Storage, with scratch data only.
// Run: npm run test:cleanup. The HTTP route and its secret check are tested over real HTTP separately.
import { randomUUID } from "node:crypto";
import { db } from "@/lib/supabase";
import { runCleanup } from "@/lib/cleanup";

let failures = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`);
};

const BUCKET = "documents";
const bytes = new TextEncoder().encode("%PDF-1.4 scratch");
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

async function main() {
  const supabase = db();
  const slug = `test-cleanup-${randomUUID().slice(0, 8)}`;
  const ids: string[] = [];
  const orphanFolder = randomUUID();
  const oldDay = new Date(Date.now() - 10 * 86400_000).toISOString().slice(0, 10);

  const put = async (path: string) => {
    const r = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: "application/pdf" });
    if (r.error) throw new Error(r.error.message);
  };
  const exists = async (folder: string, name: string) =>
    ((await supabase.storage.from(BUCKET).list(folder)).data ?? []).some((f) => f.name === name);

  try {
    // Expired trial with a leftover file and a document row
    const trial = await supabase
      .from("tenants")
      .insert({ slug: `try-${randomUUID().slice(0, 8)}`, name: "Old trial", kind: "temporary", expires_at: hoursAgo(1) })
      .select("id")
      .single();
    const trialId = trial.data!.id as string;
    ids.push(trialId);
    await put(`${trialId}/left.pdf`);
    await supabase.from("documents").insert({ tenant_id: trialId, filename: "left.pdf", storage_path: `${trialId}/left.pdf`, status: "pending" });

    // A trial that is still valid must survive
    const live = await supabase
      .from("tenants")
      .insert({ slug: `try-${randomUUID().slice(0, 8)}`, name: "Live trial", kind: "temporary", expires_at: hoursAgo(-5) })
      .select("id")
      .single();
    const liveId = live.data!.id as string;
    ids.push(liveId);

    // Permanent business: ready doc, old stuck doc, young pending doc, young stray file
    const perm = await supabase.from("tenants").insert({ slug, name: "Cleanup Test Co", kind: "permanent" }).select("id").single();
    const permId = perm.data!.id as string;
    ids.push(permId);
    const mk = async (name: string, status: string, createdAt?: string) => {
      const path = `${permId}/${name}.pdf`;
      await put(path);
      await supabase.from("documents").insert({
        tenant_id: permId,
        filename: `${name}.pdf`,
        storage_path: path,
        status,
        ...(createdAt ? { created_at: createdAt } : {}),
      });
    };
    await mk("ready", "ready", hoursAgo(50));
    await mk("stuck", "processing", hoursAgo(5));
    await mk("young", "pending");
    await put(`${permId}/stray.pdf`);

    // Orphan folder with no business, and an old rate limit row
    await put(`${orphanFolder}/ghost.pdf`);
    await supabase.from("rate_limits").insert({ ip_hash: `test-cleanup-${slug}`, day: oldDay, kind: "message", hits: 1 });

    const r = await runCleanup();
    console.log(JSON.stringify(r));

    check("no step failed", r.errors.length === 0, r.errors.join("; "));
    check("expired trial removed", ((await supabase.from("tenants").select("id").eq("id", trialId)).data ?? []).length === 0);
    check("expired trial file removed", !(await exists(trialId, "left.pdf")));
    check("live trial untouched", ((await supabase.from("tenants").select("id").eq("id", liveId)).data ?? []).length === 1);
    check("ready document and file kept", (await exists(permId, "ready.pdf")) && ((await supabase.from("documents").select("id").eq("tenant_id", permId).eq("filename", "ready.pdf")).data ?? []).length === 1);
    check("stuck document row and file removed", !(await exists(permId, "stuck.pdf")) && ((await supabase.from("documents").select("id").eq("tenant_id", permId).eq("filename", "stuck.pdf")).data ?? []).length === 0);
    check("young pending upload kept", (await exists(permId, "young.pdf")) && ((await supabase.from("documents").select("id").eq("tenant_id", permId).eq("filename", "young.pdf")).data ?? []).length === 1);
    check("young stray file kept (could be in flight)", await exists(permId, "stray.pdf"));
    check("orphan folder file removed", !(await exists(orphanFolder, "ghost.pdf")));
    check("old rate limit row removed", ((await supabase.from("rate_limits").select("ip_hash").eq("ip_hash", `test-cleanup-${slug}`)).data ?? []).length === 0);
    check("report counts match", r.expiredTrials >= 1 && r.stuckDocuments >= 1 && r.orphanFolders >= 1 && r.orphanFiles >= 1 && r.rateLimitRows >= 1);

    const again = await runCleanup();
    check("second run is a no-op and still clean", again.errors.length === 0 && again.expiredTrials === 0 && again.stuckDocuments === 0 && again.orphanFiles === 0, JSON.stringify(again));
  } finally {
    for (const id of ids) {
      const files = await supabase.storage.from(BUCKET).list(id);
      const paths = (files.data ?? []).map((f) => `${id}/${f.name}`);
      if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
      await supabase.from("tenants").delete().eq("id", id);
    }
    const ghost = await supabase.storage.from(BUCKET).list(orphanFolder);
    if ((ghost.data ?? []).length) await supabase.storage.from(BUCKET).remove((ghost.data ?? []).map((f) => `${orphanFolder}/${f.name}`));
    await supabase.from("rate_limits").delete().like("ip_hash", "test-cleanup-%");
    const left = await supabase.from("tenants").select("id", { count: "exact", head: true }).like("slug", "test-cleanup-%");
    console.log(`Scratch businesses left: ${left.count}`);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
