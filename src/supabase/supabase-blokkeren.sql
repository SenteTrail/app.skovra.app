-- Skovra: lopers blokkeren en ongepaste woorden weren (eis van Apple 1.2 en Google Play voor apps met inhoud van gebruikers).
-- Wist geen gegevens. Veilig om opnieuw te draaien. Uitvoeren in Supabase > SQL Editor.

-- 1. Wie blokkeert wie. Enkel de blokkeerder ziet zijn eigen lijst.
create table if not exists public.blocks (
  blocker uuid not null references auth.users on delete cascade,
  blocked uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;
grant select, delete on public.blocks to authenticated;
drop policy if exists "blocks eigen lezen" on public.blocks;
create policy "blocks eigen lezen" on public.blocks for select to authenticated using (blocker = auth.uid());
drop policy if exists "blocks eigen wissen" on public.blocks;
create policy "blocks eigen wissen" on public.blocks for delete to authenticated using (blocker = auth.uid());

-- 2. Blokkeren stopt het volgen in beide richtingen, dus loopjes "voor volgers" zijn meteen niet meer te zien.
create or replace function public.block_user(u uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or u = auth.uid() then raise exception 'niet toegestaan'; end if;
  insert into public.blocks(blocker, blocked) values (auth.uid(), u) on conflict do nothing;
  delete from public.follows where (follower = auth.uid() and followee = u) or (follower = u and followee = auth.uid());
end $$;
revoke execute on function public.block_user(uuid) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;

-- 3. Zolang er een blokkering is, kan geen van beiden de ander volgen.
create or replace function public.follows_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.blocks where (blocker = new.follower and blocked = new.followee) or (blocker = new.followee and blocked = new.follower)) then
    raise exception 'volgen kan niet';
  end if;
  return new;
end $$;
revoke execute on function public.follows_guard() from public, anon, authenticated;
drop trigger if exists follows_guard on public.follows;
create trigger follows_guard before insert on public.follows for each row execute function public.follows_guard();

-- 4. Scheldwoorden en haat in namen, publieke routes en meldingen over paden worden geweigerd. Hele woorden, NL/FR/EN/DE.
create or replace function public.tekst_ok(t text) returns boolean language sql immutable set search_path = public as $$
  select coalesce(t, '') !~* '\m(kankerlijer|kankerhoer|hoerenjong|klootzak|nikker|flikker|connard|connasse|salope|encul[ée]|nique ta m[èe]re|pédé|fuck|fucker|motherfucker|cunt|nigger|nigga|faggot|whore|hurensohn|fotze|schlampe|arschloch|wichser|heil hitler|sieg heil|porno?)\M';
$$;
create or replace function public.tekst_guard() returns trigger language plpgsql set search_path = public as $$
declare j jsonb := to_jsonb(new);
begin
  if not (public.tekst_ok(j->>'name') and public.tekst_ok(j->>'bio') and public.tekst_ok(j->>'place') and public.tekst_ok(j->>'note') and public.tekst_ok(j->>'body')) then
    raise exception 'ongepaste tekst';
  end if;
  return new;
end $$;
drop trigger if exists tekst_guard on public.profiles;
create trigger tekst_guard before insert or update on public.profiles for each row execute function public.tekst_guard();
drop trigger if exists tekst_guard on public.community_routes;
create trigger tekst_guard before insert or update on public.community_routes for each row execute function public.tekst_guard();
drop trigger if exists tekst_guard on public.route_status;
create trigger tekst_guard before insert or update on public.route_status for each row execute function public.tekst_guard();
drop trigger if exists tekst_guard on public.reviews;
create trigger tekst_guard before insert or update on public.reviews for each row execute function public.tekst_guard();

-- 5. Een gemelde loper of route komt meteen in de meldingen van de oprichter, zodat hij binnen 24 uur kan reageren.
create or replace function public.ev_reports() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.body like '[INHOUD]%' then perform public.ev_add('report', new.user_id, null, new.route_id, new.body); end if;
  return new;
end $$;
revoke execute on function public.ev_reports() from public, anon, authenticated;
drop trigger if exists ev_reports on public.reports;
create trigger ev_reports after insert on public.reports for each row execute function public.ev_reports();
