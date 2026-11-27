// Loads ./sample-docs/*.pdf into tenant 1, replacing documents with the same file name.
// Run: npm run docs:load
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { db } from "@/lib/supabase";
import { addDocument, removeDocument } from "@/lib/documents";
import { product } from "@/config/product";

async function main() {
  const supabase = db();
  const tenant = await supabase.from("tenants").select("id").eq("slug", product.demoTenantSlug).single();
  if (tenant.error) throw new Error(`Tenant ${product.demoTenantSlug} not found. Run npm run seed first.`);
  const tenantId = tenant.data.id as string;

  const dir = join(process.cwd(), "sample-docs");
  const files = readdirSync(dir).filter((f) => f.endsWith(".pdf"));
  if (files.length === 0) throw new Error("No PDFs in sample-docs. Run npm run docs:generate first.");

  for (const file of files) {
    const existing = await supabase.from("documents").select("id").eq("tenant_id", tenantId).eq("filename", file);
    for (const d of existing.data ?? []) await removeDocument(d.id as string);

    const bytes = new Uint8Array(readFileSync(join(dir, file)));
    const r = await addDocument(tenantId, file, bytes);
    console.log(`${file}: ${r.pages} pages, ${r.chunks} chunks`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
