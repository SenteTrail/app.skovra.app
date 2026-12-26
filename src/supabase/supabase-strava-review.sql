-- Skovra: Strava API-regels (API Policy 2026) afdwingen in de database. Eén keer uitvoeren in Supabase > SQL Editor. Veilig om opnieuw te draaien.
-- 1) Runs die via de Strava API binnenkomen krijgen een vlag. Ze zijn altijd privé (enkel de loper zelf ziet ze, §2.3/§6.1)
--    en blijven hoogstens 7 dagen bewaard (cache-regel §6.2 en §5.7).
alter table public.runs add column if not exists strava_api boolean not null default false;
update public.runs set strava_api = true where strava_id is not null and track is not null and not strava_api;
update public.runs set visibility = 'private' where strava_api and visibility <> 'private';
alter table public.runs drop constraint if exists runs_strava_api_private;
alter table public.runs add constraint runs_strava_api_private check (not strava_api or visibility = 'private');

-- 2) Strava-cache opruimen: alles ouder dan 7 dagen weg, elk uur.
create extension if not exists pg_cron;
select cron.unschedule('sente-strava-cache') where exists (select 1 from cron.job where jobname = 'sente-strava-cache');
select cron.schedule('sente-strava-cache', '17 * * * *', $$delete from public.runs where strava_api and created_at < now() - interval '7 days'$$);
delete from public.runs where strava_api and created_at < now() - interval '7 days';

-- 3) Profielfoto's die van Strava kwamen niet meer tonen aan anderen (Strava-data enkel voor de loper zelf).
update public.profiles set avatar_url = null where avatar_url ~ '(cloudfront\.net|strava\.com)';

-- 4) Ontkoppelen of account verwijderen: Strava-runs gaan mee weg (ook via de Edge Function).
create or replace function public.sente_strava_unlink() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.runs where user_id = old.user_id and strava_api;
  return old;
end $$;
drop trigger if exists sente_strava_unlink on public.strava_tokens;
create trigger sente_strava_unlink after delete on public.strava_tokens for each row execute function public.sente_strava_unlink();
