-- Skovra: meldingen (v121). Jonah 21/12: "van alles wat er gebeurt een melding", lopers krijgen een melding bij een nieuwe volger,
-- en een knop "Idee of suggestie". Eén keer uitvoeren in de Supabase SQL-editor. Veilig om opnieuw te draaien.

-- 1. Gebeurtenissen. Geen inhoud of locatie van privéloopjes: enkel soort, wie, en een korte neutrale tekst.
create table if not exists public.events (
  id bigserial primary key,
  kind text not null,            -- account | follow | check | report | route | support | idea
  actor uuid,                    -- wie het deed (mag leeg)
  target uuid,                   -- voor wie de melding is (bv. wie gevolgd wordt); leeg = enkel voor de oprichter
  ref text,                      -- route-id of ander kenmerk
  summary text,
  created_at timestamptz not null default now()
);
create index if not exists events_target_time on public.events (target, created_at desc);
create index if not exists events_time on public.events (created_at desc);
alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;
grant select on public.events to authenticated;
drop policy if exists "events lezen" on public.events;
create policy "events lezen" on public.events for select to authenticated
  using (target = auth.uid() or exists (select 1 from public.profiles where id = auth.uid() and founder));

-- 2. Ideeën en suggesties: iedereen mag er één sturen (ook zonder account), max 2000 tekens, max 5 per dag per account.
create table if not exists public.ideas (
  id bigserial primary key,
  user_id uuid default auth.uid(),
  text text not null check (char_length(text) between 3 and 2000),
  lang text,
  created_at timestamptz not null default now()
);
alter table public.ideas enable row level security;
revoke all on public.ideas from anon, authenticated;
grant insert on public.ideas to anon, authenticated;
grant usage, select on sequence public.ideas_id_seq to anon, authenticated;
drop policy if exists "idee sturen" on public.ideas;
create policy "idee sturen" on public.ideas for insert to anon, authenticated with check (user_id is null or user_id = auth.uid());
drop policy if exists "ideeen lezen" on public.ideas;
create policy "ideeen lezen" on public.ideas for select to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and founder));
grant select on public.ideas to authenticated;

create or replace function public.ideas_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare lim int := case when new.user_id is null then 50 else 5 end;
begin
  if (select count(*) from public.ideas where created_at > now() - interval '1 day'
      and ((new.user_id is not null and user_id = new.user_id) or (new.user_id is null and user_id is null))) >= lim then
    raise exception 'te veel ideeën vandaag';
  end if;
  return new;
end $$;
drop trigger if exists ideas_limit on public.ideas;
create trigger ideas_limit before insert on public.ideas for each row execute function public.ideas_limit();

-- 3. Triggers die gebeurtenissen maken
create or replace function public.ev_add(k text, a uuid, t uuid, r text, s text) returns void language sql security definer set search_path = public as $$
  insert into public.events(kind, actor, target, ref, summary) values (k, a, t, r, left(s, 200));
$$;

create or replace function public.ev_profiles() returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.ev_add('account', new.id, null, null, coalesce(nullif(new.name,''),'Nieuwe loper')); return new; end $$;
drop trigger if exists ev_profiles on public.profiles;
create trigger ev_profiles after insert on public.profiles for each row execute function public.ev_profiles();

create or replace function public.ev_follows() returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.ev_add('follow', new.follower, new.followee, null,
  coalesce((select name from public.profiles where id = new.follower),'Een loper')); return new; end $$;
drop trigger if exists ev_follows on public.follows;
create trigger ev_follows after insert on public.follows for each row execute function public.ev_follows();

create or replace function public.ev_checks() returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.ev_add('check', new.user_id, null, new.route_id, case when new.ok then 'Route goed bevonden' else 'Route met opmerkingen' end); return new; end $$;
drop trigger if exists ev_checks on public.route_checks;
create trigger ev_checks after insert on public.route_checks for each row execute function public.ev_checks();

create or replace function public.ev_status() returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.ev_add('report', null, null, new.route_id, 'Melding: ' || coalesce(new.kind::text,'probleem')); return new; end $$;
drop trigger if exists ev_status on public.route_status;
create trigger ev_status after insert on public.route_status for each row execute function public.ev_status();

create or replace function public.ev_routes() returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.ev_add('route', new.user_id, null, new.id::text, coalesce(new.name,'Nieuwe publieke route')); return new; end $$;
drop trigger if exists ev_routes on public.community_routes;
create trigger ev_routes after insert on public.community_routes for each row execute function public.ev_routes();

create or replace function public.ev_support() returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.ev_add('support', null, null, new.kind, 'Supportvraag: ' || new.kind); return new; end $$;
drop trigger if exists ev_support on public.support_tickets;
create trigger ev_support after insert on public.support_tickets for each row execute function public.ev_support();

create or replace function public.ev_ideas() returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.ev_add('idea', new.user_id, null, null, new.text); return new; end $$;
drop trigger if exists ev_ideas on public.ideas;
create trigger ev_ideas after insert on public.ideas for each row execute function public.ev_ideas();

-- 4. Oprichter en Premium kunnen niet door de gebruiker zelf aangezet worden (Jonah: koppelen aan zijn account, niet aan een vlag)
-- bewust GEEN security definer: dan is current_user de echte aanroeper (authenticated), en mogen enkel postgres/service_role of security-definer-functies (zoals redeem_code) deze velden zetten
create or replace function public.profiles_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if coalesce(auth.role(),'') <> 'service_role' and current_user not in ('postgres','supabase_admin') then
    new.founder := old.founder;
    new.premium_until := old.premium_until;
    new.pioneer := old.pioneer;
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles for each row execute function public.profiles_guard();

-- 5. Kort overzicht voor de oprichter: nieuwe accounts en actieve lopers per week
create or replace function public.owner_stats() returns json language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and founder) then raise exception 'alleen voor de oprichter'; end if;
  return json_build_object(
    'accounts', (select count(*) from public.profiles),
    'new7', (select count(*) from public.events where kind='account' and created_at > now() - interval '7 days'),
    'active7', (select count(distinct user_id) from public.runs where coalesce(ran_on::timestamptz, now()) > now() - interval '7 days'),
    'ideas7', (select count(*) from public.ideas where created_at > now() - interval '7 days'));
end $$;
grant execute on function public.owner_stats() to authenticated;
