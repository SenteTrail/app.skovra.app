-- Veilig onderweg: elke 5 minuten nakijken wie te laat terug is, zodat de functie "safety" (actie cron) de noodcontacten mailt.
-- Enkel nodig als er live nog geen taak bestaat. Eerst kijken (leest alleen):
--   select jobid, jobname, schedule, active from cron.job order by 1;
--   select count(*) from public.app_secrets where name = 'cron';
-- Het geheim wordt hier in de database gemaakt en nergens getoond. Bestaat het al, dan blijft het. Mag twee keer gedraaid worden.
-- Let op: staat bij de functie een secret CRON_SECRET, dan wint dat en antwoordt ze hieronder 401. Verwijder dan dat secret of maak de waarden gelijk.
create extension if not exists pg_cron;
create extension if not exists pg_net;
begin;
create table if not exists public.app_secrets (name text primary key, value text not null);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from public, anon, authenticated;
insert into public.app_secrets (name, value)
  select 'cron', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
  where not exists (select 1 from public.app_secrets where name = 'cron');
do $$ begin
  -- een taak met een andere naam die al hetzelfde doet: niet dubbel inplannen
  if exists (select 1 from cron.job where jobname is distinct from 'sente-safety' and command like '%/functions/v1/safety%') then
    raise exception 'Er bestaat al een taak die de functie safety oproept: kijk eerst in cron.job';
  end if;
end $$;
select cron.unschedule('sente-safety') where exists (select 1 from cron.job where jobname = 'sente-safety');
select cron.schedule('sente-safety', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://usewnqqhvswypxiotiih.supabase.co/functions/v1/safety',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select value from public.app_secrets where name = 'cron')),
    body := '{"action":"cron"}'::jsonb,
    timeout_milliseconds := 20000)
$job$);
commit;
-- Na ongeveer 6 minuten controleren: status_code hoort 200 te zijn en content begint met {"ok":true
--   select status_code, left(content, 80), created from net._http_response order by created desc limit 3;
