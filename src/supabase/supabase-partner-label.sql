-- Skovra: partnertoegang. Wist niets. Veilig om opnieuw te draaien. Uitvoeren in Supabase > SQL Editor, na supabase-premium-codes.sql en supabase-beveiliging.sql.
-- 1. label "Partner" op het profiel van het team van een partner (teamcode), niet bij klanten met een klantencode
-- 2. een code gaat niet meer verloren als het profiel nog niet af is (login via Google, Facebook of Apple)
-- 3. niemand kan het label of een code zelf op zijn profiel zetten
begin;
alter table public.profiles add column if not exists partner boolean not null default false;
alter table public.promo_codes add column if not exists badge boolean not null default false;

create or replace function public.profiles_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if coalesce(auth.role(),'') <> 'service_role' and current_user not in ('postgres','supabase_admin') then
    if tg_op = 'INSERT' then
      new.founder := false;
      new.pioneer := false;
      new.premium_until := now() + interval '3 months';  -- gewone proefperiode, zoals de standaardwaarde
      new.partner := false;
      new.via_code := null;
    else
      new.founder := old.founder;
      new.premium_until := old.premium_until;
      new.pioneer := old.pioneer;
      new.partner := old.partner;
      new.via_code := old.via_code;
    end if;
  end if;
  return new;
end $$;

-- Welkomstscherm: zegt vooraf dat het label er komt.
create or replace function public.code_info(c text) returns json
language sql security definer set search_path = public stable as $$
  select json_build_object('code', code, 'kind', kind, 'name', name, 'handle', handle, 'months', months, 'partner', badge)
  from promo_codes where code = upper(trim(c)) and active
$$;

create or replace function public.redeem_code(c text) returns json
language plpgsql security definer set search_path = public as $$
declare pc promo_codes; n int; u timestamptz;
begin
  if auth.uid() is null then return json_build_object('ok', false, 'why', 'login'); end if;
  -- eerst het profiel: anders is de code gebruikt en krijgt niemand Premium
  perform 1 from profiles where id = auth.uid() for update;
  if not found then return json_build_object('ok', false, 'why', 'profile'); end if;
  -- "for update": twee mensen tegelijk kunnen niet samen de laatste plaats nemen
  select * into pc from promo_codes where code = upper(trim(c)) and active for update;
  if not found then return json_build_object('ok', false, 'why', 'unknown'); end if;
  if exists (select 1 from promo_redemptions where user_id = auth.uid()) then return json_build_object('ok', false, 'why', 'used'); end if;
  select count(*) into n from promo_redemptions where code = pc.code;
  if pc.max_uses is not null and n >= pc.max_uses then return json_build_object('ok', false, 'why', 'full'); end if;
  insert into promo_redemptions (user_id, code) values (auth.uid(), pc.code);
  update profiles set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(months => pc.months), via_code = pc.code, partner = pc.badge
    where id = auth.uid() returning premium_until into u;
  return json_build_object('ok', true, 'name', pc.name, 'kind', pc.kind, 'months', pc.months, 'until', u, 'partner', pc.badge);
end $$;

-- Stopt een partner, of lekt een teamcode? Code stoppen haalt het label weg bij het hele team. Premium loopt gewoon door.
create or replace function public.promo_badge() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update profiles p set partner = (new.active and new.badge) from promo_redemptions r
    where r.user_id = p.id and r.code = new.code and p.partner is distinct from (new.active and new.badge);
  return new;
end $$;
revoke execute on function public.promo_badge() from public, anon, authenticated;
drop trigger if exists promo_badge on public.promo_codes;
create trigger promo_badge after update of active, badge on public.promo_codes for each row execute function public.promo_badge();

-- Telling per code, nu ook met teamcode ja/nee.
drop function if exists public.code_stats();
create function public.code_stats() returns table (code text, kind text, name text, handle text, months int, max_uses int, active boolean, badge boolean, uses bigint, last_use timestamptz)
language sql security definer set search_path = public stable as $$
  select c.code, c.kind, c.name, c.handle, c.months, c.max_uses, c.active, c.badge, count(r.user_id), max(r.redeemed_at)
  from promo_codes c left join promo_redemptions r on r.code = c.code
  where exists (select 1 from profiles where id = auth.uid() and founder)
  group by c.code order by count(r.user_id) desc, c.created_at desc
$$;
revoke execute on function public.code_stats() from public, anon;
grant execute on function public.code_stats() to authenticated;

-- Routelabel op naam van een partner.
alter table public.route_labels drop constraint if exists route_labels_kind_check;
alter table public.route_labels add constraint route_labels_kind_check check (kind in ('club','maker','partner'));

-- Herstel: codes die al gebruikt waren zonder dat Premium aanging.
update public.profiles p set via_code = c.code, partner = c.badge and c.active,
  premium_until = greatest(coalesce(p.premium_until, now()), now()) + make_interval(months => c.months)
  from public.promo_redemptions r join public.promo_codes c on c.code = r.code
  where r.user_id = p.id and p.via_code is null;
commit;
notify pgrst, 'reload schema';
