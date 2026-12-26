-- Skovra: Gratis/Premium (proef, pioniers), club- en influencercodes, routelabels.
-- Eén keer uitvoeren in Supabase > SQL Editor. Veilig om opnieuw te draaien.

-- 1. Premium op het profiel. Alleen de server zet dit (gebruikers kunnen deze kolommen niet zelf wijzigen).
alter table public.profiles add column if not exists premium_until timestamptz;
alter table public.profiles add column if not exists pioneer boolean not null default false;
alter table public.profiles add column if not exists via_code text;
-- Nieuwe accounts: 3 maanden Premium gratis, zonder kaartgegevens.
alter table public.profiles alter column premium_until set default (now() + interval '3 months');
-- Pioniers = iedereen met een account vóór de lancering van Premium: 6 maanden + later een vaste lage prijs.
update public.profiles set pioneer = true,
  premium_until = greatest(coalesce(premium_until, now()), now() + interval '6 months')
  where created_at < now() and pioneer = false;

-- 2. Codes (clubs, influencers, partners). Alleen de oprichter beheert ze.
create table if not exists public.promo_codes (
  code text primary key check (code ~ '^[A-Z0-9-]{3,24}$'),
  kind text not null check (kind in ('club','influencer','partner')),
  name text not null check (char_length(name) between 2 and 60),
  handle text check (handle is null or char_length(handle) <= 40),
  months int not null default 12 check (months between 1 and 24),
  max_uses int check (max_uses is null or max_uses > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.promo_redemptions (
  user_id uuid primary key references auth.users on delete cascade,
  code text not null references public.promo_codes on update cascade,
  redeemed_at timestamptz not null default now()
);
alter table public.promo_codes enable row level security;
alter table public.promo_redemptions enable row level security;
drop policy if exists "codes oprichter" on public.promo_codes;
create policy "codes oprichter" on public.promo_codes for all to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and founder))
  with check (exists (select 1 from public.profiles where id = auth.uid() and founder));
drop policy if exists "inwisseling eigen of oprichter" on public.promo_redemptions;
create policy "inwisseling eigen of oprichter" on public.promo_redemptions for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.profiles where id = auth.uid() and founder));

-- Code bekijken zonder account (welkomstscherm "Welkom via ...").
create or replace function public.code_info(c text) returns json
language sql security definer set search_path = public stable as $$
  select json_build_object('code', code, 'kind', kind, 'name', name, 'handle', handle, 'months', months)
  from promo_codes where code = upper(trim(c)) and active
$$;
grant execute on function public.code_info(text) to anon, authenticated;

-- Code inwisselen (één code per account).
create or replace function public.redeem_code(c text) returns json
language plpgsql security definer set search_path = public as $$
declare pc promo_codes; n int; u timestamptz;
begin
  if auth.uid() is null then return json_build_object('ok', false, 'why', 'login'); end if;
  select * into pc from promo_codes where code = upper(trim(c)) and active;
  if not found then return json_build_object('ok', false, 'why', 'unknown'); end if;
  if exists (select 1 from promo_redemptions where user_id = auth.uid()) then return json_build_object('ok', false, 'why', 'used'); end if;
  select count(*) into n from promo_redemptions where code = pc.code;
  if pc.max_uses is not null and n >= pc.max_uses then return json_build_object('ok', false, 'why', 'full'); end if;
  insert into promo_redemptions (user_id, code) values (auth.uid(), pc.code);
  update profiles set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(months => pc.months), via_code = pc.code
    where id = auth.uid() returning premium_until into u;
  return json_build_object('ok', true, 'name', pc.name, 'kind', pc.kind, 'months', pc.months, 'until', u);
end $$;
grant execute on function public.redeem_code(text) to authenticated;

-- Telling per code (alleen oprichter).
create or replace function public.code_stats() returns table (code text, kind text, name text, handle text, months int, max_uses int, active boolean, uses bigint, last_use timestamptz)
language sql security definer set search_path = public stable as $$
  select c.code, c.kind, c.name, c.handle, c.months, c.max_uses, c.active, count(r.user_id), max(r.redeemed_at)
  from promo_codes c left join promo_redemptions r on r.code = c.code
  where exists (select 1 from profiles where id = auth.uid() and founder)
  group by c.code order by count(r.user_id) desc, c.created_at desc
$$;
grant execute on function public.code_stats() to authenticated;

-- 3. Routelabels: "[Club]-ronde" of "Gemaakt door @naam". Iedereen leest, alleen de oprichter schrijft.
create table if not exists public.route_labels (
  route_id text primary key,
  kind text not null check (kind in ('club','maker')),
  name text not null check (char_length(name) between 2 and 60),
  code text references public.promo_codes on update cascade on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.route_labels enable row level security;
drop policy if exists "labels lezen" on public.route_labels;
create policy "labels lezen" on public.route_labels for select to anon, authenticated using (true);
drop policy if exists "labels oprichter" on public.route_labels;
create policy "labels oprichter" on public.route_labels for all to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and founder))
  with check (exists (select 1 from public.profiles where id = auth.uid() and founder));
grant select on public.route_labels to anon, authenticated;
grant insert, update, delete on public.route_labels, public.promo_codes to authenticated;
grant select on public.promo_codes, public.promo_redemptions to authenticated;
