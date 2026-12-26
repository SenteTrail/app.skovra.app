-- Pagina Lopers (Jonah 25/12, kaart "Ja, reacties iets later"): duimen, zelf kiezen wie je runs ziet, de drie bijzonderste dingen van een run, en een uitnodigingslink.
-- 1) kudos: een duim op een run die je mag zien. Dezelfde regel als de run zelf: wie de run niet ziet, ziet ook de duimen niet.
-- 2) profiles.runs_zien: jij, je volgers of iedereen op Skovra. Standaard je volgers, dus voor bestaande lopers verandert er niets.
-- 3) runs.hl: hoogstens drie dingen als [{"k":soort,"n":naam,"v":getal}], zonder taal en zonder plaats op de kaart.
-- 4) invites: jouw link. Wie erop tikt en ja zegt: jullie volgen elkaar. 30 dagen geldig, hoogstens 20 lopers.
-- Wist geen gegevens. Mag voor of na de app-update, en mag opnieuw. Vereist: supabase-meldingen, -blokkeren, -strava-review en -volgverzoeken.
begin;

-- 1. Duimen
create table if not exists public.kudos (
  run_id bigint not null references public.runs(id) on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (run_id, user_id)
);
create index if not exists kudos_user on public.kudos (user_id);
alter table public.kudos enable row level security;
revoke all on public.kudos from public, anon, authenticated;
grant select, delete on public.kudos to authenticated;
grant insert (run_id, user_id) on public.kudos to authenticated;
drop policy if exists "duim zien" on public.kudos;
create policy "duim zien" on public.kudos for select to authenticated using (exists (select 1 from public.runs r where r.id = run_id));
drop policy if exists "duim geven" on public.kudos;
create policy "duim geven" on public.kudos for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from public.runs r where r.id = run_id and r.user_id <> auth.uid()));
drop policy if exists "duim weghalen" on public.kudos;
create policy "duim weghalen" on public.kudos for delete to authenticated using (user_id = auth.uid());

-- geblokkeerd: geen duim (de tabel blocks is enkel voor de blokkeerder leesbaar, daarom hier)
create or replace function public.kudos_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.runs r join public.blocks b on (b.blocker = r.user_id and b.blocked = new.user_id) or (b.blocker = new.user_id and b.blocked = r.user_id) where r.id = new.run_id) then
    raise exception 'duim kan niet';
  end if;
  return new;
end $$;
revoke execute on function public.kudos_guard() from public, anon, authenticated;
drop trigger if exists kudos_guard on public.kudos;
create trigger kudos_guard before insert on public.kudos for each row execute function public.kudos_guard();

-- melding voor de loper van de run: aan en uit tikken geeft hoogstens één melding per run en per loper
create or replace function public.ev_kudos() returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid; t text;
begin
  select user_id, title into o, t from public.runs where id = new.run_id;
  if o is null or exists (select 1 from public.events where kind = 'kudos' and actor = new.user_id and target = o and ref = 'run:' || new.run_id) then return new; end if;
  perform public.ev_add('kudos', new.user_id, o, 'run:' || new.run_id, coalesce(t, 'Trailrun'));
  return new;
end $$;
revoke execute on function public.ev_kudos() from public, anon, authenticated;
drop trigger if exists ev_kudos on public.kudos;
create trigger ev_kudos after insert on public.kudos for each row execute function public.ev_kudos();

-- blokkeren haalt ook de duimen bij elkaar weg
create or replace function public.blocks_kudos() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.kudos k using public.runs r where r.id = k.run_id and ((k.user_id = new.blocked and r.user_id = new.blocker) or (k.user_id = new.blocker and r.user_id = new.blocked));
  return new;
end $$;
revoke execute on function public.blocks_kudos() from public, anon, authenticated;
drop trigger if exists blocks_kudos on public.blocks;
create trigger blocks_kudos after insert on public.blocks for each row execute function public.blocks_kudos();

-- 2. Wie ziet je runs
alter table public.profiles add column if not exists runs_zien text not null default 'followers';
alter table public.profiles drop constraint if exists profiles_runs_zien;
alter table public.profiles add constraint profiles_runs_zien check (runs_zien in ('private', 'followers', 'public'));

-- 3. De drie bijzonderste dingen
alter table public.runs add column if not exists hl jsonb; -- dezelfde kolom als in supabase-run-hoogtepunten.sql, de volgorde maakt niet uit
create or replace function public.bijz_ok(j jsonb) returns boolean language plpgsql immutable set search_path = public as $$
begin
  if j is null then return true; end if;
  if jsonb_typeof(j) <> 'array' or jsonb_array_length(j) > 3 or length(j::text) > 400 then return false; end if;
  return not exists (select 1 from jsonb_array_elements(j) e where jsonb_typeof(e) <> 'object' or coalesce(e->>'k', '') !~ '^[a-z_]{2,20}$'
    or exists (select 1 from jsonb_object_keys(e) s where s not in ('k', 'n', 'v'))
    or (e ? 'n' and (jsonb_typeof(e->'n') <> 'string' or char_length(e->>'n') > 80)) or (e ? 'v' and jsonb_typeof(e->'v') <> 'number'));
end $$;

-- Een run weigeren we nooit om een tekst of een keuze: dan ging een opname verloren. We maken ze gewoon in orde.
create or replace function public.runs_lopers() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and not coalesce(new.strava_api, false) then
    new.visibility := coalesce((select runs_zien from public.profiles where id = new.user_id), 'followers');
  end if;
  if not public.tekst_ok(new.title) then new.title := 'Trailrun'; end if;
  if not public.bijz_ok(new.hl) or not public.tekst_ok(new.hl::text) then new.hl := null; end if;
  return new;
end $$;
revoke execute on function public.runs_lopers() from public, anon, authenticated;
drop trigger if exists runs_lopers on public.runs;
create trigger runs_lopers before insert or update of title, hl on public.runs for each row execute function public.runs_lopers();

-- de keuze geldt meteen voor al je runs, ook de oude. Runs van Strava blijven altijd enkel voor jezelf.
create or replace function public.runs_zien_zet(z text) returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or z is null or z not in ('private', 'followers', 'public') then raise exception 'niet toegestaan'; end if;
  update public.profiles set runs_zien = z where id = auth.uid();
  if not found then raise exception 'geen profiel'; end if;
  update public.runs set visibility = z where user_id = auth.uid() and not coalesce(strava_api, false) and visibility is distinct from z;
  return z;
end $$;
revoke execute on function public.runs_zien_zet(text) from public, anon;
grant execute on function public.runs_zien_zet(text) to authenticated;

-- 4. Uitnodigen met een link
create table if not exists public.invites (
  token text primary key,
  user_id uuid not null references auth.users on delete cascade,
  uses int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists invites_user on public.invites (user_id);
alter table public.invites enable row level security;
revoke all on public.invites from public, anon, authenticated;

-- je huidige link; is die bijna op of bijna verlopen, dan een nieuwe
create or replace function public.invite_make() returns text language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if auth.uid() is null or not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'niet toegestaan'; end if;
  perform pg_advisory_xact_lock(hashtext('invite' || auth.uid()::text));
  delete from public.invites where user_id = auth.uid() and created_at < now() - interval '30 days';
  select token into t from public.invites where user_id = auth.uid() and uses < 15 and created_at > now() - interval '20 days' order by created_at desc limit 1;
  if t is null then
    if (select count(*) from public.invites where user_id = auth.uid()) >= 20 then raise exception 'te veel uitnodigingen'; end if;
    t := substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 24);
    insert into public.invites(token, user_id) values (t, auth.uid());
  end if;
  return t;
end $$;
revoke execute on function public.invite_make() from public, anon;
grant execute on function public.invite_make() to authenticated;

-- wie nodigt je uit: enkel de naam, ook voor wie nog geen account heeft
create or replace function public.invite_info(t text) returns json language sql stable security definer set search_path = public as $$
  select json_build_object('id', case when auth.uid() is null then null else p.id end, 'name', p.name) from public.invites i join public.profiles p on p.id = i.user_id
    where i.token = t and i.uses < 20 and i.created_at > now() - interval '30 days';
$$;
revoke execute on function public.invite_info(text) from public;
grant execute on function public.invite_info(text) to anon, authenticated;

-- ja gezegd: jullie volgen elkaar. De uitnodiger gaf toestemming met de link, jij met deze tik, dus geen verzoek meer nodig.
create or replace function public.invite_accept(t text) returns uuid language plpgsql security definer set search_path = public as $$
declare o uuid; me uuid := auth.uid(); nieuw boolean;
begin
  if me is null or not exists (select 1 from public.profiles where id = me) then raise exception 'niet toegestaan'; end if;
  select user_id into o from public.invites where token = t and uses < 20 and created_at > now() - interval '30 days' for update;
  if o is null then return null; end if;
  if o = me then return o; end if;
  if exists (select 1 from public.blocks where (blocker = me and blocked = o) or (blocker = o and blocked = me)) then return null; end if;
  nieuw := not (exists (select 1 from public.follows where follower = me and followee = o) and exists (select 1 from public.follows where follower = o and followee = me));
  if not nieuw then return o; end if;
  -- via een goedgekeurd verzoek, zodat follows_guard ongewijzigd blijft
  insert into public.follow_requests(follower, followee, ok) values (me, o, true), (o, me, true) on conflict (follower, followee) do update set ok = true;
  insert into public.follows(follower, followee) values (me, o), (o, me) on conflict do nothing;
  delete from public.follow_requests where (follower = me and followee = o) or (follower = o and followee = me);
  -- één duidelijke melding in plaats van twee keer "je mag deze loper volgen"
  delete from public.events where kind = 'follow_ok' and created_at = now() and ((actor = me and target = o) or (actor = o and target = me));
  perform public.ev_add('invite', me, o, null, (select name from public.profiles where id = me));
  update public.invites set uses = uses + 1 where token = t;
  return o;
end $$;
revoke execute on function public.invite_accept(text) from public, anon;
grant execute on function public.invite_accept(text) to authenticated;
commit;
-- controle: na de eerste keer staat iedereen op 'followers' (anders = 0) en zijn er nog geen duimen
select (select count(*) from public.profiles where runs_zien <> 'followers') as anders, (select count(*) from public.kudos) as duimen;
