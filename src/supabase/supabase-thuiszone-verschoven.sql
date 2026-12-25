-- Thuiszone, sterker: we knipten telkens precies 500 m rond de echte start weg. Wie enkele runs van iemand ziet, kan zo het huis uitrekenen (het middelpunt van de cirkel).
-- Nu knippen we een cirkel van 1 km rond een VERSCHOVEN middelpunt: 100 tot 300 m naast de echte start, willekeurig, en vast per loper en per startplek.
-- Alles binnen 500 m van start en einde blijft gegarandeerd verborgen. Het middelpunt van de cirkel is niet meer het huis.
-- 1) Nieuwe tabel thuiszones (enkel leesbaar voor de loper zelf). 2) De server knipt zelf, ook voor oude app-versies. 3) Bestaande runs worden één keer opnieuw ingekort.
-- Er gaat niets verloren: het volledige spoor blijft in run_tracks_full (enkel voor de loper zelf). Mag opnieuw.
-- Vereist: supabase-thuiszone.sql (staat live). Mag voor of na supabase-fotoplaats.sql en voor of na de app-update.
begin;
create table if not exists public.thuiszones(
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  la float8 not null, lo float8 not null,      -- eerste start op deze plek
  cla float8 not null, clo float8 not null);   -- verschoven middelpunt
create index if not exists thuiszones_user on public.thuiszones(user_id);
alter table public.thuiszones enable row level security;
revoke all on public.thuiszones from public, anon, authenticated;
grant select (la, lo, cla, clo, user_id) on public.thuiszones to authenticated;
drop policy if exists "thuiszone eigen lezen" on public.thuiszones;
create policy "thuiszone eigen lezen" on public.thuiszones for select to authenticated using (user_id = auth.uid());

create or replace function public.km(a float8, b float8, c float8, d float8) returns float8 language sql immutable parallel safe set search_path = '' as $$
  select 12742 * asin(least(1, sqrt(sin(radians(c - a)/2)^2 + cos(radians(a)) * cos(radians(c)) * sin(radians(d - b)/2)^2))) $$;

-- het vaste middelpunt voor deze startplek; bestaat er nog geen binnen 200 m, dan komt er een willekeurig bij
create or replace function public.zone_voor(uid uuid, pla float8, plo float8) returns float8[] language plpgsql volatile security definer set search_path = '' as $$
declare z record; hoek float8; ver float8; c float8[];
begin
  if uid is null or pla is null or plo is null or abs(pla) > 89 then return null; end if;
  perform pg_advisory_xact_lock(hashtext('thuiszone' || uid::text));
  select t.cla, t.clo into z from public.thuiszones t where t.user_id = uid and public.km(t.la, t.lo, pla, plo) < 0.2
    order by public.km(t.la, t.lo, pla, plo), t.id limit 1;
  if found then return array[z.cla, z.clo]; end if;
  hoek := random() * 2 * pi(); ver := sqrt(0.01 + random() * 0.08);  -- 0,1 tot 0,3 km, gelijk verdeeld over de ring
  c := array[pla + ver * cos(hoek) / 111.195, plo + ver * sin(hoek) / (111.195 * cos(radians(pla)))];
  insert into public.thuiszones(user_id, la, lo, cla, clo) values (uid, pla, plo, c[1], c[2]);
  return c;
end $$;
revoke all on function public.zone_voor(uuid, float8, float8) from public, anon, authenticated;

-- voor de app: je eigen zone rond een start (publieke route, deelbeeld)
create or replace function public.mijn_zone(la float8, lo float8) returns float8[] language sql volatile security definer set search_path = '' as $$
  select case when auth.uid() is null or (select count(*) from public.thuiszones t where t.user_id = auth.uid()) > 3000 then null
    else public.zone_voor(auth.uid(), la, lo) end $$;
revoke all on function public.mijn_zone(float8, float8) from public, anon;
grant execute on function public.mijn_zone(float8, float8) to authenticated;

create or replace function public.run_thuiszone() returns trigger language plpgsql security definer set search_path = '' as $$
declare vol jsonb; a float8[]; b float8[]; n int; merk int := 0;
begin
  if coalesce(new.strava_api, false) then return new; end if;
  if jsonb_typeof(new.track) = 'array' and jsonb_array_length(new.track) > 0 then
    merk := case when jsonb_array_length(new.track->0) < 4 then 0 when new.track->0->>3 = '2' then 2 else 1 end;
    if merk = 0 then
      insert into public.run_tracks_full(run_id, user_id, track) values (new.id::text, new.user_id, new.track) on conflict (run_id) do nothing;
      vol := new.track;
    end if;
  end if;
  if vol is null then select f.track into vol from public.run_tracks_full f where f.run_id = new.id::text; end if;
  n := case when jsonb_typeof(vol) = 'array' then jsonb_array_length(vol) else 0 end;
  if n > 0 then
    a := public.zone_voor(new.user_id, (vol->0->>0)::float8, (vol->0->>1)::float8);
    b := public.zone_voor(new.user_id, (vol->(n-1)->>0)::float8, (vol->(n-1)->>1)::float8);
    select case when count(*) < 10 then null else jsonb_agg(p.v order by p.n) end into new.track
      from jsonb_array_elements(vol) with ordinality p(v, n)
      where public.km(a[1], a[2], (p.v->>0)::float8, (p.v->>1)::float8) >= 1 and public.km(b[1], b[2], (p.v->>0)::float8, (p.v->>1)::float8) >= 1;
  elsif merk = 1 then
    -- het volledige spoor is er (nog) niet: voorzichtig 700 m extra van beide uiteinden; komt het volledige spoor binnen, dan rekenen we opnieuw
    vol := new.track; n := jsonb_array_length(vol);
    a := array[(vol->0->>0)::float8, (vol->0->>1)::float8]; b := array[(vol->(n-1)->>0)::float8, (vol->(n-1)->>1)::float8];
    select case when count(*) < 10 then null else jsonb_agg(p.v order by p.n) end into new.track
      from jsonb_array_elements(vol) with ordinality p(v, n)
      where public.km(a[1], a[2], (p.v->>0)::float8, (p.v->>1)::float8) >= 0.7 and public.km(b[1], b[2], (p.v->>0)::float8, (p.v->>1)::float8) >= 0.7;
  end if;
  if new.track is not null and (n > 0) then
    new.track := jsonb_set(new.track, '{0}', jsonb_build_array(new.track->0->0, new.track->0->1, new.track->0->2, 2));
  end if;
  -- foto's in de zone: de plaats weg, de foto blijft
  if a is not null and jsonb_typeof(new.photos) = 'array' then
    select coalesce(jsonb_agg(case when g.la is not null and g.lo is not null
        and (public.km(a[1], a[2], g.la, g.lo) < 1 or public.km(b[1], b[2], g.la, g.lo) < 1) then q.v - 'la' - 'lo' else q.v end order by q.n), '[]'::jsonb)
      into new.photos from jsonb_array_elements(new.photos) with ordinality q(v, n)
      cross join lateral (select case when jsonb_typeof(q.v->'la') = 'number' then (q.v->>'la')::float8 end as la,
        case when jsonb_typeof(q.v->'lo') = 'number' then (q.v->>'lo')::float8 end as lo) g;
  end if;
  return new;
end $$;
revoke all on function public.run_thuiszone() from public, anon, authenticated;
drop trigger if exists run_thuiszone on public.runs;
create trigger run_thuiszone before insert or update of track, photos on public.runs for each row execute function public.run_thuiszone();

-- de app stuurt eerst het ingekorte spoor en daarna het volledige naar run_tracks_full: dan het online spoor juist knippen
create or replace function public.run_full_knip() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 then return new; end if;  -- kwam van run_thuiszone zelf
  update public.runs set track = track where id::text = new.run_id and user_id = new.user_id and not coalesce(strava_api, false);
  return new;
end $$;
revoke all on function public.run_full_knip() from public, anon, authenticated;
drop trigger if exists run_full_knip on public.run_tracks_full;
create trigger run_full_knip after insert on public.run_tracks_full for each row execute function public.run_full_knip();

-- bestaande runs, oudste eerst; al verschoven geknipte runs slaan we over
do $$ declare r record; begin
  for r in select x.id from public.runs x where not coalesce(x.strava_api, false) and (jsonb_typeof(x.track) = 'array' or jsonb_typeof(x.photos) = 'array')
      and coalesce(x.track->0->>3, '') <> '2' order by x.started_at nulls last loop
    update public.runs set track = track where id = r.id;
  end loop;
end $$;
commit;
-- controle (enkel aantallen): nog_oud moet 0 zijn
select (select count(*) from public.thuiszones) as zones,
  (select count(*) from public.runs where track->0->>3 = '2') as opnieuw_geknipt,
  (select count(*) from public.runs where jsonb_typeof(track) = 'array' and jsonb_array_length(track) > 0 and coalesce(track->0->>3, '') <> '2' and not coalesce(strava_api, false)) as nog_oud;
