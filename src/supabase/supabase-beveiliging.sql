-- Skovra: beveiliging aanscherpen (Jonah akkoord 22/12, kaart "Ja, voer uit"). Enkel dit, geen gegevens gewist:
-- 1. niemand kan zichzelf oprichter, Premium of pionier maken, ook niet door een nieuw profiel aan te maken
-- 2. niemand kan nepmeldingen aanmaken (ev_add enkel nog via de triggers)
-- 3. "nieuw deze week" telt op de aanmaakdatum van het profiel
-- Veilig om opnieuw te draaien.

-- 1. bewaking ook bij INSERT (en UPDATE zoals voorheen). Geen security definer: current_user is de echte aanroeper.
create or replace function public.profiles_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if coalesce(auth.role(),'') <> 'service_role' and current_user not in ('postgres','supabase_admin') then
    if tg_op = 'INSERT' then
      new.founder := false;
      new.pioneer := false;
      new.premium_until := now() + interval '3 months';  -- gewone proefperiode, zoals de standaardwaarde
    else
      new.founder := old.founder;
      new.premium_until := old.premium_until;
      new.pioneer := old.pioneer;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before insert or update on public.profiles for each row execute function public.profiles_guard();

-- 2. meldingen enkel via de triggers (die draaien als eigenaar en mogen ev_add wel gebruiken)
revoke execute on function public.ev_add(text, uuid, uuid, text, text) from public, anon, authenticated;
revoke execute on function public.ev_profiles(), public.ev_follows(), public.ev_checks(), public.ev_status(),
  public.ev_routes(), public.ev_support(), public.ev_ideas(), public.ideas_limit() from public, anon, authenticated;

-- 3. eigenaarsoverzicht: nieuwe accounts op aanmaakdatum
create or replace function public.owner_stats() returns json language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and founder) then raise exception 'alleen voor de oprichter'; end if;
  return json_build_object(
    'accounts', (select count(*) from public.profiles),
    'new7', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'active7', (select count(distinct user_id) from public.runs where coalesce(ran_on::timestamptz, now()) > now() - interval '7 days'),
    'ideas7', (select count(*) from public.ideas where created_at > now() - interval '7 days'));
end $$;
revoke execute on function public.owner_stats() from public, anon;
grant execute on function public.owner_stats() to authenticated;
