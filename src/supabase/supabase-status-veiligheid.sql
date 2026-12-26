-- Skovra: routestatus door lopers + veilig onderweg (noodcontacten). Eén keer uitvoeren in Supabase > SQL Editor.

-- 1) Routestatus: iedereen kan lezen (ook zonder account), ingelogde lopers kunnen melden.
create table if not exists public.route_status (
  id bigint generated always as identity primary key,
  route_id text not null,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  kind text not null check (kind in ('goed','modder','boom','afgesloten','overstroomd','jacht','werken','gevaarlijk')),
  note text check (char_length(note) <= 300),
  km numeric,
  created_at timestamptz not null default now()
);
create index if not exists route_status_route on public.route_status (route_id, created_at desc);
alter table public.route_status enable row level security;
drop policy if exists "status lezen" on public.route_status;
create policy "status lezen" on public.route_status for select to anon, authenticated using (created_at > now() - interval '60 days');
drop policy if exists "status melden" on public.route_status;
create policy "status melden" on public.route_status for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "status eigen wissen" on public.route_status;
create policy "status eigen wissen" on public.route_status for delete to authenticated using (user_id = auth.uid());
grant select on public.route_status to anon, authenticated;
grant insert, delete on public.route_status to authenticated;

-- 2) Noodcontacten: enkel de eigenaar.
create table if not exists public.emergency_contacts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 1 and 60),
  phone text check (char_length(phone) <= 30),
  email text check (char_length(email) <= 120),
  created_at timestamptz not null default now()
);
alter table public.emergency_contacts enable row level security;
drop policy if exists "contacten eigen" on public.emergency_contacts;
create policy "contacten eigen" on public.emergency_contacts for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.emergency_contacts to authenticated;

-- 3) Veilig onderweg: een lopende tocht met verwachte terugkeer en laatst bekende positie (opt-in).
--    Noodcontacten bekijken die via een geheime link (Edge Function "safety"), niet rechtstreeks.
create table if not exists public.safety_trips (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  token text not null unique,
  runner_name text,
  route_id text,
  route_name text,
  started_at timestamptz not null default now(),
  expected_back timestamptz not null,
  last_lat double precision,
  last_lon double precision,
  last_seen timestamptz,
  status text not null default 'actief' check (status in ('actief','veilig','alarm')),
  alerted_at timestamptz
);
alter table public.safety_trips enable row level security;
drop policy if exists "tocht eigen" on public.safety_trips;
create policy "tocht eigen" on public.safety_trips for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.safety_trips to authenticated;

-- 4) Automatische controle elke 5 minuten (pas uitvoeren NADAT de Edge Function "safety" gedeployed is en
--    het secret CRON_SECRET is ingesteld; vervang hieronder JOUW_CRON_SECRET door dezelfde waarde).
-- create extension if not exists pg_cron; create extension if not exists pg_net;
-- select cron.schedule('sente-safety', '*/5 * * * *', $$ select net.http_post(
--   url := 'https://usewnqqhvswypxiotiih.supabase.co/functions/v1/safety',
--   headers := '{"Content-Type":"application/json","x-cron-secret":"JOUW_CRON_SECRET"}'::jsonb,
--   body := '{"action":"cron"}'::jsonb) $$);
