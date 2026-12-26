-- Publieke routes: niemand kan opvragen wie ze liep of op welke dag. Jonah moet dit zelf goedkeuren voor het draait.
-- Vervangt supabase-publiek-maand.sql (nooit uitgevoerd).
--
-- 1. De tabel heet voortaan community_routes_echt en is dicht voor de app. Op de oude naam staat een venster (view) met dezelfde kolommen.
--    In user_id staat daar je eigen account bij je eigen routes, en bij alle andere een willekeurige code per route.
--    Oude versies van de app blijven dus gewoon werken: laden, delen, eigen route weghalen, melden en blokkeren.
-- 2. Enkel de maand wordt bewaard, ook van bestaande routes. De exacte datums zijn daarna niet terug te halen.
-- 3. Blokkeer je iemand via een route, dan zie je geen enkele route van die loper meer. Wie het is, zegt de server niet: ook het volgen verandert niet, want daaruit zou je het kunnen afleiden.
--    Een loper blokkeren op zijn profiel werkt zoals voorheen. Zijn naamloze routes blijven dan staan, om dezelfde reden.
-- 4. route_anoniem() zegt aan de app dat dit actief is. Pas dan verschijnt de vraag "Mogen je trails als route op de kaart?".
--
-- Eén keer uitvoeren in Supabase > SQL Editor. Mag opnieuw. Eerst supabase-community-routes.sql, supabase-meldingen.sql, supabase-blokkeren.sql en supabase-volgverzoeken.sql.
-- Draai je een van die vier later toch nog eens, draai dan dit bestand er opnieuw achter. De eerste drie stoppen met een fout omdat ze de nieuwe tabelnaam niet kennen; volgverzoeken zet de oude block_user terug.
begin;

do $$ begin
  if exists (select 1 from pg_class where oid = to_regclass('public.community_routes') and relkind = 'r') then
    alter table public.community_routes rename to community_routes_echt;
  end if;
end $$;
revoke all on public.community_routes_echt from public, anon, authenticated;
alter table public.community_routes_echt add column if not exists code uuid not null default gen_random_uuid();
create unique index if not exists community_routes_code on public.community_routes_echt (code);

-- enkel de maand
create or replace function public.enkel_maand() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.created_at := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
  else new.created_at := old.created_at; end if;
  return new;
end $$;
revoke all on function public.enkel_maand() from public, anon, authenticated;
drop trigger if exists enkel_maand on public.community_routes_echt;
update public.community_routes_echt set created_at = date_trunc('month', created_at at time zone 'utc') at time zone 'utc'
  where created_at <> date_trunc('month', created_at at time zone 'utc') at time zone 'utc';
create trigger enkel_maand before insert or update on public.community_routes_echt for each row execute function public.enkel_maand();

-- geblokkeerd via een route: enkel via de functies hieronder te bereiken
create table if not exists public.route_blokkades (
  id uuid primary key default gen_random_uuid(),
  blocker uuid not null references auth.users on delete cascade,
  loper uuid not null references auth.users on delete cascade,
  route text not null,
  unique (blocker, loper)
);
alter table public.route_blokkades enable row level security;
revoke all on public.route_blokkades from public, anon, authenticated;

-- wie vroeger geblokkeerd werd, blijft ook met zijn routes weg. Zonder naam van een route, en ze verdwijnt mee als je het profiel deblokkeert
insert into public.route_blokkades (blocker, loper, route)
  select b.blocker, b.blocked, '' from public.blocks b
  where to_regprocedure('public.route_anoniem()') is null and exists (select 1 from public.community_routes_echt c where c.user_id = b.blocked)
  on conflict do nothing;
create or replace function public.blokkade_weg() returns trigger language plpgsql security definer set search_path = '' as $$
begin delete from public.route_blokkades r where r.blocker = old.blocker and r.loper = old.blocked and r.route = ''; return old; end $$;
revoke all on function public.blokkade_weg() from public, anon, authenticated;
drop trigger if exists blokkade_weg on public.blocks;
create trigger blokkade_weg after delete on public.blocks for each row execute function public.blokkade_weg();

-- het venster. De server zelf (service_role, SQL Editor) ziet de echte loper, voor "Download mijn gegevens" en om een melding te behandelen
create or replace view public.community_routes with (security_barrier = true) as
  select c.id,
    case when c.user_id = auth.uid() or current_user in ('service_role', 'postgres') then c.user_id else c.code end as user_id,
    c.name, c.place, c.country, c.track, c.distance_km, c.elev_m, c.offroad, c.source, c.status, c.created_at
  from public.community_routes_echt c
  where current_user in ('service_role', 'postgres') or c.user_id = auth.uid() or (c.status = 'live' and not exists (select 1 from public.route_blokkades b where b.blocker = auth.uid() and b.loper = c.user_id));
revoke all on public.community_routes from public, anon, authenticated;
grant select on public.community_routes to anon, authenticated, service_role;
grant insert, update, delete on public.community_routes to authenticated;

-- schrijven door het venster: dezelfde regels als voorheen (eigen route, of de oprichter)
create or replace function public.community_routes_schrijf() returns trigger language plpgsql security definer set search_path = '' as $$
declare ik uuid := auth.uid(); echt public.community_routes_echt; mag boolean := session_user = 'postgres';
begin
  if tg_op = 'INSERT' then
    if ik is null or new.user_id is distinct from ik or coalesce(new.status, 'live') <> 'live' then raise exception 'niet toegestaan' using errcode = '42501'; end if;
    insert into public.community_routes_echt (user_id, name, place, country, track, distance_km, elev_m, offroad, source)
      values (ik, new.name, new.place, new.country, new.track, new.distance_km, coalesce(new.elev_m, 0), new.offroad, new.source)
      returning id, status, created_at into new.id, new.status, new.created_at;
    return new;
  end if;
  select * into echt from public.community_routes_echt where id = old.id;
  if not found or not (mag or coalesce(echt.user_id = ik, false) or exists (select 1 from public.profiles p where p.id = ik and p.founder)) then return null; end if;
  if tg_op = 'DELETE' then delete from public.community_routes_echt where id = old.id; return old; end if;
  update public.community_routes_echt set name = new.name, place = new.place, country = new.country, track = new.track, distance_km = new.distance_km,
    elev_m = new.elev_m, offroad = new.offroad, status = new.status where id = old.id;
  new.id := old.id; new.user_id := old.user_id; new.source := old.source; new.created_at := old.created_at;
  return new;
end $$;
revoke all on function public.community_routes_schrijf() from public, anon, authenticated;
drop trigger if exists schrijf on public.community_routes;
create trigger schrijf instead of insert or update or delete on public.community_routes for each row execute function public.community_routes_schrijf();

-- blokkeren: is het de code van een route, dan blokkeer je de onbekende loper erachter. Anders zoals voorheen
create or replace function public.block_user(u uuid) returns void language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if auth.uid() is null or u = auth.uid() then raise exception 'niet toegestaan'; end if;
  select c.user_id, c.name into r from public.community_routes_echt c where c.code = u;
  if found then
    if r.user_id = auth.uid() then raise exception 'niet toegestaan'; end if;
    insert into public.route_blokkades (blocker, loper, route) values (auth.uid(), r.user_id, r.name) on conflict (blocker, loper) do update set route = excluded.route where public.route_blokkades.route = '';
    return;
  end if;
  insert into public.blocks (blocker, blocked) values (auth.uid(), u) on conflict do nothing;
  delete from public.follows where (follower = auth.uid() and followee = u) or (follower = u and followee = auth.uid());
  delete from public.follow_requests where (follower = auth.uid() and followee = u) or (follower = u and followee = auth.uid());
end $$;
revoke execute on function public.block_user(uuid) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;

create or replace function public.mijn_route_blokkades() returns table (id uuid, route text) language sql stable security definer set search_path = '' as $$
  select b.id, b.route from public.route_blokkades b where b.blocker = auth.uid() and b.route <> '' order by b.route;
$$;
create or replace function public.route_deblokkeer(b uuid) returns void language sql security definer set search_path = '' as $$
  delete from public.route_blokkades r where r.id = b and r.blocker = auth.uid();
$$;
revoke all on function public.mijn_route_blokkades(), public.route_deblokkeer(uuid) from public, anon;
grant execute on function public.mijn_route_blokkades(), public.route_deblokkeer(uuid) to authenticated;

create or replace function public.route_anoniem() returns boolean language sql stable set search_path = '' as $$ select true $$;
revoke all on function public.route_anoniem() from public;
grant execute on function public.route_anoniem() to anon, authenticated;
notify pgrst, 'reload schema';
commit;
-- controle: moet 0 zijn
select count(*) as nog_met_dag from public.community_routes_echt where created_at <> date_trunc('month', created_at at time zone 'utc') at time zone 'utc';
