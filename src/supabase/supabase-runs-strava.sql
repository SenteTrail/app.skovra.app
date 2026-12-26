-- Skovra: eigen opnames + Strava-koppeling. Eén keer uitvoeren in Supabase > SQL Editor.
alter table public.runs alter column route_id drop not null;
alter table public.runs add column if not exists title text;
alter table public.runs add column if not exists distance_m integer;
alter table public.runs add column if not exists duration_s integer;
alter table public.runs add column if not exists elev_gain_m integer;
alter table public.runs add column if not exists started_at timestamptz;
alter table public.runs add column if not exists track jsonb;
alter table public.runs add column if not exists strava_id bigint;

-- Strava-tokens: enkel leesbaar/schrijfbaar door de Edge Function (service role), nooit door de app zelf
create table if not exists public.strava_tokens (
  user_id uuid primary key references auth.users on delete cascade,
  athlete_id bigint,
  access_token text not null,
  refresh_token text not null,
  expires_at bigint not null,
  updated_at timestamptz not null default now()
);
alter table public.strava_tokens enable row level security;
revoke all on public.strava_tokens from anon, authenticated;
-- de app mag wel zien OF je gekoppeld bent (zonder de tokens)
drop policy if exists "eigen koppeling zien" on public.strava_tokens;
create policy "eigen koppeling zien" on public.strava_tokens for select to authenticated using (user_id = auth.uid());
grant select (user_id, athlete_id, updated_at) on public.strava_tokens to authenticated;
-- eigen opnames: zelf toevoegen, aanpassen en verwijderen
grant insert, update, delete on public.runs to authenticated;
