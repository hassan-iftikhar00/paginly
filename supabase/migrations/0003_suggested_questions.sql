-- Per-tenant starter questions shown as tappable chips in the chat widget (max 4).
-- Run in the Supabase SQL editor after 0001 and 0002.

alter table tenants
  add column if not exists suggested_questions text[] not null default '{}'
  check (cardinality(suggested_questions) <= 4);
