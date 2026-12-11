-- Cron auth for the `collect` Edge Function. The secret is generated here, stored in Vault and never leaves Postgres:
-- pg_cron reads it into the x-cron-secret header, and the function asks collect_secret_ok() to check it.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'collect_cron_secret')
where not exists (select 1 from vault.secrets where name = 'collect_cron_secret');

create or replace function public.collect_secret_ok(s text) returns boolean
language sql security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'collect_cron_secret' and decrypted_secret = s);
$$;
revoke execute on function public.collect_secret_ok(text) from public, anon, authenticated;
grant execute on function public.collect_secret_ok(text) to service_role;
