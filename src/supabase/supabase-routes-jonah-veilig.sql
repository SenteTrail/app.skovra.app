-- Skovra: Jonah's eigen routes (Garmin-opnames) kunnen nooit als Strava-API-data gemarkeerd worden en dus nooit door de 7-dagen-opruiming of ontkoppelen gewist.
-- Strava-API-runs hebben altijd een eigen spoor (track); Jonah's ingebouwde runs hebben track = null. Veilig om opnieuw te draaien.
alter table public.runs drop constraint if exists runs_strava_api_track;
alter table public.runs add constraint runs_strava_api_track check (not strava_api or track is not null);
alter table public.runs add column if not exists bron text;
update public.runs set bron = 'eigen opname (Garmin)' where strava_id is not null and track is null and not strava_api;
select count(*) filter (where strava_api) as strava_api_runs, count(*) filter (where bron = 'eigen opname (Garmin)') as jonah_routes, count(*) as totaal from public.runs;
