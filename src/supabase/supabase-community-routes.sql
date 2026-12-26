-- Skovra: publieke routes van lopers (uit Skovra-opnames of eigen GPX), enkel na offroad-check in de app.
-- Strava-imports komen hier nooit in (Strava API-voorwaarden). Eén keer uitvoeren in Supabase > SQL Editor.
create table if not exists public.community_routes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  place text check (char_length(place) <= 80),
  country text check (char_length(country) <= 40),
  track jsonb not null,
  distance_km numeric not null check (distance_km >= 3),
  elev_m integer not null default 0,
  offroad numeric not null check (offroad >= 0.6 and offroad <= 1),
  source text not null check (source in ('sente','gpx')),
  status text not null default 'live' check (status in ('live','hidden')),
  created_at timestamptz not null default now()
);
alter table public.community_routes enable row level security;
drop policy if exists "routes lezen" on public.community_routes;
create policy "routes lezen" on public.community_routes for select to anon, authenticated using (status = 'live' or user_id = auth.uid());
drop policy if exists "routes delen" on public.community_routes;
create policy "routes delen" on public.community_routes for insert to authenticated with check (user_id = auth.uid() and status = 'live');
drop policy if exists "routes eigen aanpassen" on public.community_routes;
create policy "routes eigen aanpassen" on public.community_routes for update to authenticated using (user_id = auth.uid() or exists (select 1 from public.profiles p where p.id = auth.uid() and p.founder));
drop policy if exists "routes eigen verwijderen" on public.community_routes;
create policy "routes eigen verwijderen" on public.community_routes for delete to authenticated using (user_id = auth.uid() or exists (select 1 from public.profiles p where p.id = auth.uid() and p.founder));
grant select on public.community_routes to anon, authenticated;
grant insert, update, delete on public.community_routes to authenticated;
