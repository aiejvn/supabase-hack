-- Schedules the collector every 15 minutes. Run once in the SQL editor after deploying the function.
-- 1. Set the same secret on the function:  supabase secrets set CRON_SECRET=<random string>
-- 2. Store it in Vault:                    select vault.create_secret('<random string>', 'collect_cron_secret');
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('collect-osint', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://sintfptswkataerilngk.supabase.co/functions/v1/collect',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'collect_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000);
$$);
