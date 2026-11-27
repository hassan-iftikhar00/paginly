// Creates .env.local from .env.example and fills the random secrets.
// Never overwrites an existing .env.local. Run: npm run init-env
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

if (existsSync(".env.local")) {
  console.log(".env.local already exists, leaving it alone.");
  process.exit(0);
}

const hex = (bytes) => randomBytes(bytes).toString("hex");
const secrets = {
  ADMIN_PASSWORD: randomBytes(12).toString("base64url"),
  SESSION_SECRET: hex(32),
  IP_HASH_SALT: hex(16),
  CRON_SECRET: hex(16),
};

let text = readFileSync(".env.example", "utf8");
for (const [key, value] of Object.entries(secrets)) {
  text = text.replace(new RegExp(`^${key}=$`, "m"), `${key}=${value}`);
}
writeFileSync(".env.local", text);
console.log("Created .env.local with random secrets.");
console.log("Still empty, paste yours in: GEMINI_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY");
console.log("Your admin password is the ADMIN_PASSWORD line in .env.local.");
