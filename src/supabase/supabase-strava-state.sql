-- Skovra: Strava-koppeling die ook werkt als Strava terugkeert in Safari i.p.v. de beginschermapp.
-- Eén keer uitvoeren in Supabase > SQL Editor. Alleen de Edge Function (service role) mag aan deze tabel.
create table if not exists public.strava_states (
  state text primary key,
  user_id uuid not null references auth.users on delete cascade,
  want_avatar boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.strava_states enable row level security;
revoke all on public.strava_states from anon, authenticated;
