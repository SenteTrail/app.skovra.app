-- Thuiszone: niemand anders ziet wat er binnen 500 m van de start of het einde van je loop ligt (staat zo in de privacyverklaring).
-- 1) runs.track en runs.photos worden bij het bewaren ingekort, ook als een oude app-versie het hele spoor stuurt.
-- 2) Het volledige spoor staat in run_tracks_full, enkel leesbaar voor de loper zelf (dus ook op een nieuw toestel).
-- 3) Bestaande loopjes worden één keer ingekort; er gaat niets verloren.
-- Mag voor of na de app-update, en mag opnieuw. Een ingekort spoor heeft een vierde waarde in het eerste punt ("al ingekort").
begin;
create table if not exists public.run_tracks_full(
  run_id text primary key,
  user_id uuid not null references auth.users on delete cascade,
  track jsonb not null);
alter table public.run_tracks_full enable row level security;
revoke all on public.run_tracks_full from anon, authenticated;
grant select, insert, delete on public.run_tracks_full to authenticated;
drop policy if exists "volledig spoor eigen lezen" on public.run_tracks_full;
create policy "volledig spoor eigen lezen" on public.run_tracks_full for select to authenticated using (user_id = auth.uid());
drop policy if exists "volledig spoor eigen bewaren" on public.run_tracks_full;
create policy "volledig spoor eigen bewaren" on public.run_tracks_full for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.runs r where r.id::text = run_id and r.user_id = auth.uid()));
drop policy if exists "volledig spoor eigen wissen" on public.run_tracks_full;
create policy "volledig spoor eigen wissen" on public.run_tracks_full for delete to authenticated using (user_id = auth.uid());

-- ligt dit punt binnen 500 m van het begin of einde van spoor t?
create or replace function public.in_thuiszone(la float8, lo float8, t jsonb) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(bool_or(12742 * asin(least(1, sqrt(sin(radians((e->>0)::float8 - la)/2)^2
    + cos(radians(la)) * cos(radians((e->>0)::float8)) * sin(radians((e->>1)::float8 - lo)/2)^2))) < 0.5), false)
  from (values (t->0), (t->-1)) v(e) $$;

create or replace function public.run_thuiszone() returns trigger language plpgsql security definer set search_path = '' as $$
declare vol jsonb;
begin
  if coalesce(new.strava_api, false) then return new; end if;
  if jsonb_typeof(new.track) = 'array' and jsonb_array_length(new.track) > 0 and jsonb_array_length(new.track->0) < 4 then
    vol := new.track;
    insert into public.run_tracks_full(run_id, user_id, track) values (new.id::text, new.user_id, vol)
      on conflict (run_id) do nothing;
    select case when count(*) < 10 then null else jsonb_agg(p.v order by p.n) end into new.track
      from jsonb_array_elements(vol) with ordinality p(v, n)
      where not public.in_thuiszone((p.v->>0)::float8, (p.v->>1)::float8, vol);
    if new.track is not null then
      new.track := jsonb_set(new.track, '{0}', jsonb_build_array(new.track->0->0, new.track->0->1, new.track->0->2, 1));
    end if;
  else
    select f.track into vol from public.run_tracks_full f where f.run_id = new.id::text;
  end if;
  if vol is not null and jsonb_typeof(new.photos) = 'array' then
    select coalesce(jsonb_agg(case when jsonb_typeof(q.v->'la') = 'number' and jsonb_typeof(q.v->'lo') = 'number'
        and public.in_thuiszone((q.v->>'la')::float8, (q.v->>'lo')::float8, vol) then q.v - 'la' - 'lo' else q.v end order by q.n), '[]'::jsonb)
      into new.photos from jsonb_array_elements(new.photos) with ordinality q(v, n);
  end if;
  return new;
end $$;
revoke all on function public.run_thuiszone() from public, anon, authenticated;
drop trigger if exists run_thuiszone on public.runs;
create trigger run_thuiszone before insert or update of track, photos on public.runs for each row execute function public.run_thuiszone();

-- een loop wissen wist ook het volledige spoor
create or replace function public.run_full_weg() returns trigger language plpgsql security definer set search_path = '' as $$
begin delete from public.run_tracks_full where run_id = old.id::text; return old; end $$;
revoke all on function public.run_full_weg() from public, anon, authenticated;
drop trigger if exists run_full_weg on public.runs;
create trigger run_full_weg after delete on public.runs for each row execute function public.run_full_weg();

-- bestaande loopjes
update public.runs set track = track
  where jsonb_typeof(track) = 'array' and jsonb_array_length(track) > 0 and jsonb_array_length(track->0) < 4 and not coalesce(strava_api, false);
commit;
-- controle: 'nog_open' moet 0 zijn
select (select count(*) from public.run_tracks_full) as volledig_bewaard,
  (select count(*) from public.runs where jsonb_typeof(track) = 'array' and jsonb_array_length(track) > 0
    and jsonb_array_length(track->0) < 4 and not coalesce(strava_api, false)) as nog_open;
