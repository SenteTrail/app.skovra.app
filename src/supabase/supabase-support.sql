-- Skovra klantenservice (AI-assistent). Eén keer uitvoeren in Supabase > SQL Editor.
-- Alleen de Edge Function "support" (service role) leest en schrijft deze tabellen. Gebruikers kunnen er niet rechtstreeks aan.

create table if not exists public.support_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade,
  anon_id text,
  channel text not null default 'app',          -- app | site
  lang text,
  status text not null default 'open',          -- open | doorgestuurd | afgehandeld
  rating smallint,                              -- 1 = duim omhoog, -1 = duim omlaag
  staff_unread boolean not null default false,  -- antwoord van Sente dat de gebruiker nog niet zag
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_conv_user on public.support_conversations (user_id);
create index if not exists support_conv_anon on public.support_conversations (anon_id);

create table if not exists public.support_messages (
  id bigint generated always as identity primary key,
  conv_id uuid not null references public.support_conversations on delete cascade,
  role text not null,                           -- user | assistant | staff
  content jsonb not null,                       -- precies wat de API terugstuurde (voor assistant), of tekst
  who text,                                     -- user-id of anoniem id (voor de limieten)
  ip text,                                      -- gehasht IP-adres (voor de limieten), nooit het echte adres
  created_at timestamptz not null default now()
);
create index if not exists support_msg_conv on public.support_messages (conv_id, id);
create index if not exists support_msg_limit on public.support_messages (created_at, role);

create table if not exists public.support_tickets (
  id bigint generated always as identity primary key,
  conv_id uuid references public.support_conversations on delete cascade,
  user_id uuid references auth.users on delete cascade,
  kind text not null,                           -- bug | idee | route | mens | kennis | privacy
  title text not null,
  details text,
  contact_email text,
  context jsonb,
  github_url text,
  status text not null default 'open',          -- open | afgehandeld
  created_at timestamptz not null default now()
);
create index if not exists support_tickets_open on public.support_tickets (status, kind);

alter table public.support_conversations enable row level security;
alter table public.support_messages enable row level security;
alter table public.support_tickets enable row level security;
-- Bewust geen policies: alleen de Edge Function (service role) mag erin.
revoke all on public.support_conversations, public.support_messages, public.support_tickets from anon, authenticated;

-- Bewaartermijn: gesprekken en tickets na 180 dagen automatisch wissen (staat zo in het privacybeleid).
create extension if not exists pg_cron;
select cron.unschedule('sente-support-opruimen') where exists (select 1 from cron.job where jobname = 'sente-support-opruimen');
select cron.schedule('sente-support-opruimen', '17 3 * * *', $$
  delete from public.support_conversations where updated_at < now() - interval '180 days';
  delete from public.support_tickets where created_at < now() - interval '180 days';
$$);
