# Paginly (a Rouj product)

Last updated: 2026-11-27

Multi-tenant RAG chatbot. A business uploads PDFs, gets an embeddable widget that answers only from those documents and cites file and page under every answer. Out-of-scope questions get a fixed "I do not know". Parent company is Rouj (roujinc.com), widget footer says "Powered by Rouj". Product name lives only in `src/config/product.ts`.

@AGENTS.md

## Status

- [x] Step 1: scaffold, schema SQL (run in Supabase, us-east-1), config, env validation, tenant 1 seeded. `npm run verify` checks DB + Gemini. pg_cron job not verified from code, confirm in the Supabase dashboard.
- [x] Step 2: ingestion done and tested (`npm run test:ingest`): parse by page, chunk, embed 768 dims, store, retrieval by tenant.
- [x] Step 3: chat API done. `POST /api/chat`, `GET /api/config`. Tested: 28/28 answer-quality cases (`npm run test:chat`), 19 route checks (`npm run test:api`, `npm run test:api:global`), verified over real HTTP on a production build.
- [x] Step 4 (pulled forward): 5 sample PDFs generated into `sample-docs/` and loaded into tenant 1 (18 chunks). Regenerate with `npm run docs:generate`, reload with `npm run docs:load`.
- [x] Step 5: landing page, `public/widget.js`, `/embed/[key]` done and checked in a real browser at 1440 and 390 px (answer + source chip + "I do not know", full-screen chat on phones, no horizontal overflow). Migration 0003 (suggested questions) run, starter chips set on tenant 1.
- [x] Step 6: `/try` upload flow done. Browser PUT to a Supabase signed upload URL, `/api/try/start` (limits + temp tenant), `/api/try/finish` (ingest), `/api/try/delete` ("Delete now"). `npm run test:try` 23 checks pass (real DB + Storage). Checked in a real browser at 1440 and 390 px (upload, cited answer, reload resume, Delete now, non-PDF rejected).
- [x] Step 7: `/admin` done. Password from `ADMIN_PASSWORD`, signed httpOnly cookie (12 h), 20 login attempts/IP/day. Per business: upload/remove PDFs, edit settings (name, colour, welcome, I-do-not-know text, up to 4 starter questions), copy install snippet. `npm run test:admin` 37 checks pass. Checked in a real browser at 1440 and 390 px (wrong password, login, upload, save, remove, sign out).
- [x] Step 8: daily cleanup done. `GET /api/cron/cleanup` (needs `Authorization: Bearer CRON_SECRET`, else 401) runs `src/lib/cleanup.ts`; `vercel.json` schedules it daily at 04:17 UTC (legacy `crons`, which sends the Bearer header itself; confirm in the Vercel Cron log at deploy). `npm run test:cleanup` 11 checks pass (real DB + Storage, scratch data). Route 401/200/405 checked over HTTP on a production build.
- [~] Step 9: deployed to Vercel Hobby (project `paginly`, team hassan-iftikhar00s-projects, iad1), production build passed, 15 env vars set (Production only, secrets sensitive). Live at https://paginly.roujinc.com. DNS is on Cloudflare: `A paginly 76.76.21.21` (DNS only). The TLS cert did not auto-issue, it needed `vercel certs issue paginly.roujinc.com`. Tested in a real browser on production at 1440 and 390 px: landing, widget cited answer, "I do not know", `/try` upload + cited answer + Delete now, admin wrong password, cron route 401 without Bearer, no horizontal overflow. Cron "Run" in the Vercel dashboard returned 200 (Bearer works). TODO: admin real login on prod. Redeploy: `vercel deploy --prod --yes`. Env push helper: `npm run push-env -- https://paginly.roujinc.com` (skips `VERCEL_*`). `vercel link` writes `VERCEL_OIDC_TOKEN` into `.env.local`, harmless and ignored by git.

## Architecture

- Tenant = one business. Own id, widget_key, documents, chunks, settings (name, brand color, welcome message, fallback text). Tenant 1 is `brightside-dental`. "Try your PDF" creates a `temporary` tenant that expires in 24h.
- Widget: `<script src=".../widget.js" data-key="wk_...">` injects a button and an iframe of `/embed/<widget_key>`. Same script for any tenant.
- Chat: embed question, `match_chunks(tenant_id)`, if best similarity is below `SIMILARITY_THRESHOLD` return tenant `fallback_text` without calling the LLM, else LLM with a strict prompt. Citations come from retrieved chunks, never from the model.
- Rate limits via `increment_usage()` in Postgres, keyed by salted IP hash. Plus a global daily cap as a cost kill switch.
- Uploads go browser to Supabase Storage by signed URL (Vercel body limit is 4.5 MB, our cap is 5 MB). Server then validates `%PDF`, 30 pages, parses.
- Temporary tenant PDFs are deleted from storage right after processing. pg_cron deletes expired tenants hourly (cascade removes vectors). Daily Vercel cron sweeps leftovers and keeps Supabase awake.
- All DB access is server-side with the service role key. RLS is on with no policies.

## Key files

- `supabase/migrations/0001_init.sql` schema, functions, bucket. `0002_expiry_cron.sql` hourly cleanup.
- `src/config/product.ts` product name, tagline, "Powered by" link.
- `src/lib/env.ts` zod-validated env (lazy). `src/lib/supabase.ts` service-role client.
- `src/lib/ingest.ts` PDF in Storage to vectors (any tenant). `pdf.ts` page-wise parse + validation, `chunk.ts` page-bound chunking, `models.ts` Gemini embeddings + `getChatModel()` provider switch, `limits.ts` upload limits, `errors.ts` user-safe errors.
- `src/lib/answer.ts` the answer engine: embed question, `match_chunks`, threshold (no LLM call below it), strict prompt with structured output `{found, answer, sources}`, citations mapped from excerpt numbers to real file + page. `tenants.ts` lookup by widget key (expired trial = not found) + `publicConfig`. `rate-limit.ts` IP hash + atomic `consume()`. `documents.ts` `addDocument` / `removeDocument` (reuse for admin).
- Front end: `src/app/page.tsx` landing (sections in `src/components/landing/sections.tsx`, art in `Brand.tsx`, `DemoWidget.tsx` is the real script-tag install, `AskButton.tsx` opens the widget with a question), `src/app/embed/[key]/page.tsx` + `src/components/chat/ChatPanel.tsx` (the chat UI, reused by `/try` in step 6 with `variant="page"`), `public/widget.js` (vanilla JS, Shadow DOM launcher + iframe, page API `window.Paginly.open/close/toggle/ask`), `src/app/globals.css` design tokens, `src/lib/demo.ts` cached demo widget key, `src/lib/color.ts` readable text colour for any tenant brand colour.
- Trials: `src/lib/trial.ts` (`startTrial`, `finishTrial` claims the document pending to processing so it runs once, `deleteTrial`; failed trials are deleted at once), `src/app/api/try/{start,finish,delete}/route.ts`, `src/app/try/page.tsx` + `src/components/try/TryFlow.tsx` (state machine idle/uploading/chat, localStorage `paginly-trial` to resume after reload, XHR for upload progress). Upload quota is consumed at `start`, even if the file is later rejected. `GLOBAL_DAILY_UPLOAD_CAP` (100) in `limits.ts`. `ChatPanel` says "this document" when the tenant has `expiresAt`.
- Admin: `src/lib/admin-auth.ts` (constant-time password check, HMAC-signed cookie `paginly_admin`, `isAdmin`/`requireAdmin`; `isAdmin` calls `connection()` first because it reads the clock), `src/lib/admin.ts` (permanent tenants only: list, settings with zod, `beginUpload` / `completeUpload` / `abandonUpload` / `deleteDocument`, duplicate name and 25-doc cap), `src/app/admin/actions.ts` (server actions, each checks the cookie itself), `src/app/admin/page.tsx`, `src/components/admin/{LoginForm,SettingsForm,Documents}.tsx`, `src/lib/put-file.ts` (browser PUT helper shared with `/try`). `?t=<slug>` picks the business. Settings reach the widget within about a minute (`/api/config` is CDN cached 30 s).
- Cleanup: `src/lib/cleanup.ts` `runCleanup()` does 4 independent steps (a failing step is reported, others still run): delete expired trials (files first), delete permanent-tenant documents stuck pending/processing/failed over 2 h, remove Storage files whose folder has no tenant or that no document row points to (only if older than 1 h, so in-flight uploads survive), delete rate_limits older than 3 days. Route `src/app/api/cron/cleanup/route.ts` returns 500 if any step failed. `vercel.json` also pins region `iad1`.
- `next.config.ts` headers: all pages `frame-ancestors 'self'`, only `/embed/*` may be framed by anyone. `/api/config` allows cross-origin GET (widget.js runs on other sites).
- `src/app/api/chat/route.ts` (validation, per-IP + global limits, 502 on model failure), `src/app/api/config/route.ts` (public widget settings).
- `scripts/sample-docs/content.ts` text of the sample PDFs (silent on implants, braces, veneers, dentures, parking on purpose), `generate-sample-docs.ts`, `load-sample-docs.ts`, `test-chat.ts`, `test-api.ts`, `reset-limits.ts` (`npm run limits:reset`).
- `scripts/verify-setup.ts`, `scripts/test-ingest.ts` (run with `--conditions=react-server` so `server-only` imports work under tsx).
- `scripts/push-env.mjs` copies `.env.local` to Vercel Production over stdin (never argv), overriding `SITE_URL`.
- `scripts/seed-tenant.ts` creates tenant 1 (`npm run seed`). `scripts/init-env.mjs` creates `.env.local` with random secrets (`npm run init-env`).
- `.env.example` documents every variable.

## Decisions

- AI SDK 7 with `@ai-sdk/google` and `@ai-sdk/anthropic`. `CHAT_MODEL=google:<id>` or `anthropic:<id>`. Embeddings always Gemini (`gemini-embedding-001`, 768 dims), because changing the embedding model means re-indexing.
- Hosting on Vercel Hobby for now. Hobby is non-commercial, revisit before paying customers. No Vercel-only APIs, keep code portable.
- Supabase region us-east-1, match Vercel functions to `iad1`.
- Single admin password from env, no user accounts. Tenant creation is via seed script, no UI yet.
- Next.js 16: read `node_modules/next/dist/docs/` before writing Next code. AI SDK 7: read `node_modules/ai/docs/`.

## Findings

- Similarity scores measured with gemini-embedding-001 at 768 dims (3 chunk test doc): in-scope questions 0.60 to 0.71, totally unrelated 0.48 to 0.52, same-topic-but-not-in-docs (e.g. "root canal" when docs lack it) 0.58 to 0.59. So the threshold (default 0.55) only removes unrelated questions. Same-topic misses must be caught by the strict LLM prompt + "NOT_IN_DOCS" sentinel. Retune `SIMILARITY_THRESHOLD` against the real sample docs.

- Answers are NOT streamed: structured output makes "I do not know" and citations exact. UI shows a typing indicator. Revisit only if latency feels slow (answers took about 1 to 2 s in tests).
- Same-topic misses (implants, parking, etc.) have similarity 0.61 to 0.69, above the 0.55 threshold, and are correctly caught by the model's `found: false`. Unrelated questions (0.50) are cut by the threshold with no LLM call.
- Windows: npm scripts run in cmd, so no `VAR=x cmd` prefixes. Set env overrides inside scripts.
- Next 16.4 has Cache Components enabled by default in this scaffold. Reading request data (searchParams, headers) in pages needs `<Suspense>`. Read `node_modules/next/dist/docs/` before building pages in step 5.

- Demo site look: teal `#0F766E` with sunrise amber accent, Bricolage Grotesque (display) + Figtree (body), light theme, no stock photos (none can be verified). Design skill used for craft rules and detector only, the full concept-tournament process was skipped because the brief pinned the direction.
- Base CSS lives in `@layer base` on purpose: unlayered rules beat Tailwind utilities and caused a double focus outline.
- To replace before real use: team "photos" are initials in circles (no real people), all clinic names, prices and contacts are invented.
- Cache Components: never read `Date.now()` during render in a client component (build fails on prerender). Start state at 0 and set it in effects or handlers. In server code, a clock read after `cookies()` logs a prerender error at runtime unless `await connection()` comes first.
- Admin has no UI to create a business yet (use `npm run seed` style scripts). Do not put `key=` on a form that shows `useActionState` messages and changes after save: the remount wipes the message.
- Headless-browser captures: entrance animations may not tick, so inject `*{animation:none!important}` before screenshots.

## Conventions

- User-facing copy: no em dashes, no emojis, plain human wording.
- Never `git push` or merge remotes. Hand the user the commands.
- Secrets never go in chat or git. `.env.local` is ignored, `.env.example` is committed.
