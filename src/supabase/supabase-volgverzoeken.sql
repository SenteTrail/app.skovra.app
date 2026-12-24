-- Volgers eerst goedkeuren (Jonah 24/12, kaart "Elke loper kiest zelf").
-- 1) profiles.follow_ask: bestaande lopers uit (niets verandert), nieuwe lopers standaard aan.
-- 2) Staat het aan, dan wordt volgen een verzoek in follow_requests. Pas na goedkeuring komt er een rij in follows,
--    dus de bestaande regel "runs voor volgers" blijft ongewijzigd en klopt meteen. Ook een oude app-versie kan er niet omheen.
-- 3) Je kan zelf een volger verwijderen. Bestaande volgers blijven. Wist geen gegevens. Mag voor of na de app-update, en mag opnieuw.
begin;
alter table public.profiles add column if not exists follow_ask boolean not null default false;
alter table public.profiles alter column follow_ask set default true;
grant update (follow_ask) on public.profiles to authenticated;

create table if not exists public.follow_requests (
  follower uuid not null references auth.users on delete cascade,
  followee uuid not null references auth.users on delete cascade,
  ok boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);
create index if not exists follow_requests_followee on public.follow_requests (followee);
alter table public.follow_requests enable row level security;
revoke all on public.follow_requests from anon, authenticated;
grant select, delete on public.follow_requests to authenticated;
drop policy if exists "verzoek zien" on public.follow_requests;
create policy "verzoek zien" on public.follow_requests for select to authenticated using (follower = auth.uid() or followee = auth.uid());
drop policy if exists "verzoek wissen" on public.follow_requests;
create policy "verzoek wissen" on public.follow_requests for delete to authenticated using (follower = auth.uid() or followee = auth.uid());

-- je mag je eigen volgers verwijderen
drop policy if exists "volger verwijderen" on public.follows;
create policy "volger verwijderen" on public.follows for delete to authenticated using (followee = auth.uid());

-- volgen: geblokkeerd = weigeren (zoals voorheen), goedkeuring nodig = verzoek in plaats van volgen
create or replace function public.follows_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.blocks where (blocker = new.follower and blocked = new.followee) or (blocker = new.followee and blocked = new.follower)) then
    raise exception 'volgen kan niet';
  end if;
  if exists (select 1 from public.profiles where id = new.followee and follow_ask)
    and not exists (select 1 from public.follows where follower = new.follower and followee = new.followee)
    and not exists (select 1 from public.follow_requests where follower = new.follower and followee = new.followee and ok) then
    insert into public.follow_requests(follower, followee) values (new.follower, new.followee) on conflict do nothing;
    if found and not exists (select 1 from public.events where kind = 'follow_ask' and actor = new.follower and target = new.followee and created_at > now() - interval '1 day') then
      perform public.ev_add('follow_ask', new.follower, new.followee, null, coalesce((select name from public.profiles where id = new.follower), 'Een loper'));
    end if;
    return null;
  end if;
  return new;
end $$;
revoke execute on function public.follows_guard() from public, anon, authenticated;
drop trigger if exists follows_guard on public.follows;
create trigger follows_guard before insert on public.follows for each row execute function public.follows_guard();

-- goedgekeurd: wie het vroeg krijgt een melding; anders krijgt de gevolgde loper er een, zoals voorheen
create or replace function public.ev_follows() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.follow_requests where follower = new.follower and followee = new.followee and ok) then
    perform public.ev_add('follow_ok', new.followee, new.follower, null, coalesce((select name from public.profiles where id = new.followee), 'Een loper'));
  else
    perform public.ev_add('follow', new.follower, new.followee, null, coalesce((select name from public.profiles where id = new.follower), 'Een loper'));
  end if;
  return new;
end $$;
revoke execute on function public.ev_follows() from public, anon, authenticated;

-- goedkeuren kan enkel de loper die gevolgd wordt, en enkel als er een verzoek is
create or replace function public.follow_accept(u uuid) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'niet toegestaan'; end if;
  update public.follow_requests set ok = true where follower = u and followee = auth.uid();
  if not found then return false; end if;
  insert into public.follows(follower, followee) values (u, auth.uid()) on conflict do nothing;
  delete from public.follow_requests where follower = u and followee = auth.uid();
  return true;
end $$;
revoke execute on function public.follow_accept(uuid) from public, anon;
grant execute on function public.follow_accept(uuid) to authenticated;

-- blokkeren wist ook openstaande verzoeken
create or replace function public.block_user(u uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or u = auth.uid() then raise exception 'niet toegestaan'; end if;
  insert into public.blocks(blocker, blocked) values (auth.uid(), u) on conflict do nothing;
  delete from public.follows where (follower = auth.uid() and followee = u) or (follower = u and followee = auth.uid());
  delete from public.follow_requests where (follower = auth.uid() and followee = u) or (follower = u and followee = auth.uid());
end $$;
revoke execute on function public.block_user(uuid) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;
commit;
-- controle: 'staat_aan' is 0 vlak na de eerste keer; 'volgers' is hetzelfde aantal als voordien
select (select count(*) from public.profiles where follow_ask) as staat_aan, (select count(*) from public.follows) as volgers;
