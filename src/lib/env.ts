import "server-only";
import { z } from "zod";

const schema = z.object({
  GEMINI_API_KEY: z.string().min(1),
  ANTHROPIC_API_KEY: z.string().optional(),
  // "<provider>:<model id>", provider is google or anthropic
  CHAT_MODEL: z
    .string()
    .regex(/^(google|anthropic):.+$/, 'Use "google:<model>" or "anthropic:<model>"')
    .default("google:gemini-3.5-flash-lite"),
  EMBEDDING_MODEL: z.string().default("gemini-embedding-001"),

  SUPABASE_URL: z.url().transform((u) => new URL(u).origin),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),

  ADMIN_PASSWORD: z.string().min(12),
  SESSION_SECRET: z.string().min(32),
  IP_HASH_SALT: z.string().min(16),
  CRON_SECRET: z.string().min(16),
  SITE_URL: z.url(),

  MAX_OUTPUT_TOKENS: z.coerce.number().int().positive().default(400),
  SIMILARITY_THRESHOLD: z.coerce.number().min(0).max(1).default(0.55),
  DAILY_MESSAGE_LIMIT: z.coerce.number().int().positive().default(20),
  DAILY_UPLOAD_LIMIT: z.coerce.number().int().positive().default(3),
  GLOBAL_DAILY_MESSAGE_CAP: z.coerce.number().int().positive().default(1500),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

// Lazy, so `next build` does not fail when env vars are only set at runtime.
export function getEnv(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ");
      throw new Error(`Invalid environment: ${issues}`);
    }
    cached = parsed.data;
  }
  return cached;
}
