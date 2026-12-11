-- Schedules the collector every 15 minutes. Run once after deploying the function and applying the migrations
-- (20261211000100_collect_auth.sql creates the Vault secret this reads).
select cron.schedule('collect-osint', '*/15 * * * *', $$
  select net.http_post(
    url := 'https://sintfptswkataerilngk.supabase.co/functions/v1/collect',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'collect_cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000);
$$);

-- Turns newly collected items into crew-attributed events, a few minutes after each collector run.
select cron.schedule('promote-osint', '7-59/15 * * * *', 'select public.promote_raw_items()');
