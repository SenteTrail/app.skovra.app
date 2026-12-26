-- Vrienden taggen op een run (Jonah 26/12): "met Emma". Nog NIET uitgevoerd op de echte server.
-- 1) Taggen kan enkel op je eigen run, enkel met wie je elkaar volgt, hoogstens 10 lopers per run, nooit op runs van Strava.
-- 2) De ander krijgt een vraag. Tot die ja zegt, zien enkel jullie twee de tag.
-- 3) Na de ja ziet wie de run mag zien de tag, maar enkel als die jou of de getagde volgt. Een vreemde ziet op een openbare run dus nooit met wie je liep.
-- 4) Nee zeggen of jezelf later weghalen kan altijd en geldt voor goed: opnieuw vragen op dezelfde run doet niets. Wie tagde, ziet enkel dat de tag er niet meer staat.
-- 5) Blokkeren, je run wissen of je account wissen haalt de tag meteen weg.
-- Wist geen gegevens en mag opnieuw. Vereist: supabase-meldingen, -blokkeren, -strava-review, -volgverzoeken en -lopers.
begin;

create table if not exists public.run_tags (
  run_id bigint not null references public.runs(id) on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  s smallint not null default 0 check (s in (-1, 0, 1)), -- 0 gevraagd, 1 ja, -1 nee
  created_at timestamptz not null default now(),
  primary key (run_id, user_id)
);
create index if not exists run_tags_user on public.run_tags (user_id);
alter table public.run_tags enable row level security;
revoke all on public.run_tags from public, anon, authenticated;
grant select, delete on public.run_tags to authenticated;

-- de voorwaarde op runs gebruikt de regels van runs zelf: zie je de run niet, dan zie je ook geen tag. Een "nee" ziet niemand, ook de getagde niet meer.
drop policy if exists "tag zien" on public.run_tags;
create policy "tag zien" on public.run_tags for select to authenticated using (s >= 0 and (
  user_id = auth.uid()
  or exists (select 1 from public.runs r where r.id = run_id and (r.user_id = auth.uid()
    or (s = 1 and exists (select 1 from public.follows f where f.follower = auth.uid() and f.followee in (r.user_id, run_tags.user_id)))))));
-- wie tagde, haalt zijn eigen tag weg. De getagde gebruikt run_tag_antw, zodat de nee onthouden wordt.
drop policy if exists "tag weghalen" on public.run_tags;
create policy "tag weghalen" on public.run_tags for delete to authenticated using (exists (select 1 from public.runs r where r.id = run_id and r.user_id = auth.uid()));

-- iemand taggen: geeft altijd true als de vraag mocht, ook als die loper al nee zei (dat verklappen we niet)
create or replace function public.run_tag(r bigint, u uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t text; n int;
begin
  if me is null or u is null or u = me then raise exception 'niet toegestaan'; end if;
  select title into t from public.runs where id = r and user_id = me and not coalesce(strava_api, false) for update;
  if not found then raise exception 'niet toegestaan'; end if;
  if not exists (select 1 from public.follows where follower = me and followee = u) or not exists (select 1 from public.follows where follower = u and followee = me)
    or exists (select 1 from public.blocks where (blocker = me and blocked = u) or (blocker = u and blocked = me)) then raise exception 'niet toegestaan'; end if;
  if exists (select 1 from public.run_tags where run_id = r and user_id = u) then return true; end if;
  if (select count(*) from public.run_tags where run_id = r) >= 10 then raise exception 'te veel lopers'; end if;
  insert into public.run_tags(run_id, user_id) values (r, u);
  -- hoogstens één melding per run en per loper, ook na weghalen en opnieuw taggen
  if not exists (select 1 from public.events where kind = 'tag' and actor = me and target = u and ref = 'run:' || r) then
    perform public.ev_add('tag', me, u, 'run:' || r, coalesce(t, 'Trailrun'));
  end if;
  return true;
end $$;
revoke execute on function public.run_tag(bigint, uuid) from public, anon;
grant execute on function public.run_tag(bigint, uuid) to authenticated;

-- antwoorden: ja, of nee (ook later nog). Na een nee is er geen weg terug op deze run.
create or replace function public.run_tag_antw(r bigint, ja boolean) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or ja is null then raise exception 'niet toegestaan'; end if;
  update public.run_tags set s = case when ja then 1 else -1 end where run_id = r and user_id = auth.uid() and s >= 0;
  return found;
end $$;
revoke execute on function public.run_tag_antw(bigint, boolean) from public, anon;
grant execute on function public.run_tag_antw(bigint, boolean) to authenticated;

-- blokkeren haalt de tags bij elkaar weg
create or replace function public.blocks_tags() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.run_tags t using public.runs r where r.id = t.run_id and ((t.user_id = new.blocked and r.user_id = new.blocker) or (t.user_id = new.blocker and r.user_id = new.blocked));
  return new;
end $$;
revoke execute on function public.blocks_tags() from public, anon, authenticated;
drop trigger if exists blocks_tags on public.blocks;
create trigger blocks_tags after insert on public.blocks for each row execute function public.blocks_tags();
commit;
-- controle: moet 0 zijn na de eerste keer
select count(*) as tags from public.run_tags;
