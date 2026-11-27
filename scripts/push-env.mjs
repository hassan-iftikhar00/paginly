// Copies .env.local to the linked Vercel project (Production only), with SITE_URL set to the real URL.
// Values go to Vercel over stdin, never into argv or the terminal. Empty values are skipped.
// Run once the project is linked: npm run push-env -- https://paginly.roujinc.com
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const siteUrl = (process.argv[2] ?? "").replace(/\/+$/, "");
if (!/^https:\/\/[a-z0-9.-]+$/i.test(siteUrl)) {
  console.error("Usage: npm run push-env -- https://paginly.roujinc.com");
  process.exit(1);
}

const vars = {};
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line);
  // VERCEL_* lines are written by `vercel link` for local use only (short-lived tokens). Never push them.
  if (m && !m[1].startsWith("VERCEL_") && m[2].trim() !== "") vars[m[1]] = m[2].trim();
}
vars.SITE_URL = siteUrl;

let failed = 0;
for (const [name, value] of Object.entries(vars)) {
  // Public tuning values are not secret, everything else is stored as sensitive.
  const secret = /KEY|SECRET|SALT|PASSWORD/.test(name);
  const args = ["env", "add", name, "production", "--force", "--yes", secret ? "--sensitive" : "--no-sensitive"];
  const r = spawnSync("vercel", args, { input: value, encoding: "utf8", shell: true });
  const ok = r.status === 0;
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${secret ? " (sensitive)" : ""}`);
  if (!ok) console.log((r.stderr || r.stdout || "").split("\n").filter((l) => !l.includes("claude-code-hint")).slice(0, 4).join("\n"));
}
console.log(failed === 0 ? `\nPushed ${Object.keys(vars).length} variables.` : `\n${failed} failed.`);
process.exit(failed === 0 ? 0 : 1);
