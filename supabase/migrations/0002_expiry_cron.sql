-- Hourly cleanup inside Postgres (pg_cron). Run AFTER 0001_init.sql.
-- Deleting a temporary tenant cascades to its documents and chunks (the vectors).
-- Storage files of temporary tenants are removed by the app right after processing;
-- the daily Vercel cron (/api/cron/cleanup) sweeps any leftovers.

create extension if not exists pg_cron;

select cron.schedule(
  'paginly-expire-temp-tenants',
  '0 * * * *',
  $$
    delete from public.tenants where kind = 'temporary' and expires_at < now();
    delete from public.rate_limits where day < current_date - 3;
  $$
);
