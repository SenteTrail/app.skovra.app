-- Skovra: SOS-meldingen (knop en valdetectie). Eén keer uitvoeren in Supabase > SQL Editor, VOOR de nieuwe versie van de functie "safety" online gaat.
-- Alleen de functie "safety" schrijft hierin. De loper kan zijn eigen meldingen lezen. Na 30 dagen wist de functie ze (actie cron).
create table if not exists public.sos_alerts (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade,
  trip_id bigint references public.safety_trips on delete cascade,
  kind text not null check (kind in ('knop','val')),
  lat double precision,
  lon double precision,
  acc real,
  seen_at timestamptz,
  own_trip boolean not null default false,
  emails int not null default 0,
  sms int not null default 0,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
create index if not exists sos_alerts_user on public.sos_alerts (user_id, created_at desc);
create index if not exists sos_alerts_trip on public.sos_alerts (trip_id, created_at desc);
alter table public.sos_alerts enable row level security;
revoke all on public.sos_alerts from anon, authenticated;
grant select on public.sos_alerts to authenticated;
drop policy if exists "sos eigen lezen" on public.sos_alerts;
create policy "sos eigen lezen" on public.sos_alerts for select to authenticated using (user_id = auth.uid());
