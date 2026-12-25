-- Probleem melden met schermafbeelding (Jonah 25/12, tijdelijk voor testers). Eén keer uitvoeren in de Supabase SQL-editor. Veilig om opnieuw te draaien.
-- Nodig: supabase-meldingen.sql en supabase-beveiliging.sql. Verandert niets aan bestaande meldingen en wist niets.
-- Zolang dit niet gedraaid is, vertrekt enkel de tekst en wacht het beeld op de telefoon van de tester.

-- kenmerk van de telefoon: dezelfde melding die twee keer aankomt (zwak bereik) telt één keer
alter table public.ideas add column if not exists kenmerk text;
create unique index if not exists ideas_kenmerk on public.ideas (kenmerk) where kenmerk is not null;

-- Beelden apart van de tekst. Op een beeld kan iemands plaats staan: enkel de oprichter leest, niemand schrijft rechtstreeks.
create table if not exists public.meld_beelden (
  idea_id bigint primary key references public.ideas(id) on delete cascade,
  jpeg text not null check (char_length(jpeg) <= 500000),
  created_at timestamptz not null default now()
);
alter table public.meld_beelden enable row level security;
revoke all on public.meld_beelden from anon, authenticated;
grant select on public.meld_beelden to authenticated;
drop policy if exists "beelden lezen" on public.meld_beelden;
create policy "beelden lezen" on public.meld_beelden for select to authenticated using (exists (select 1 from public.profiles where id = auth.uid() and founder));

-- Ideeën: 5 per dag blijft. Wie test meldt veel meer op een dag: problemen 40 per dag, apart geteld. Zonder account samen 50.
create or replace function public.ideas_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare pb boolean := new.text like '[Probleem]%';
  lim int := case when new.user_id is null then 50 when pb then 40 else 5 end;
begin
  if (select count(*) from public.ideas where created_at > now() - interval '1 day'
      and ((new.user_id is not null and user_id = new.user_id and (text like '[Probleem]%') = pb) or (new.user_id is null and user_id is null))) >= lim then
    raise exception 'te veel ideeën vandaag';
  end if;
  return new;
end $$;
revoke execute on function public.ideas_limit() from public, anon, authenticated;

-- k = kenmerk, t = tekst, l = taal, b = jpeg in base64 (mag leeg). Een beeld telt enkel met een account, en er staan er nooit meer dan 300 tegelijk.
create or replace function public.meld_probleem(k text, t text, l text default null, b text default null) returns void language plpgsql security definer set search_path = public as $$
declare i bigint;
begin
  if k is null or char_length(k) not between 8 and 40 then raise exception 'kenmerk ontbreekt'; end if;
  insert into public.ideas (text, lang, user_id, kenmerk) values (t, left(l, 5), auth.uid(), k)
    on conflict (kenmerk) where kenmerk is not null do nothing returning id into i;
  if i is null then return; end if;
  if b is not null and auth.uid() is not null and char_length(b) <= 500000 and b ~ '^/9j/[A-Za-z0-9+/]+=*$'
     and (select count(*) from public.meld_beelden) < 300 then
    insert into public.meld_beelden (idea_id, jpeg) values (i, b);
  end if;
end $$;
revoke execute on function public.meld_probleem(text, text, text, text) from public;
grant execute on function public.meld_probleem(text, text, text, text) to anon, authenticated;

-- Bewaartermijn: beelden na 30 dagen vanzelf weg (staat zo in de app en in het privacybeleid). De tekst blijft.
create extension if not exists pg_cron;
select cron.unschedule('skovra-meldbeelden') where exists (select 1 from cron.job where jobname = 'skovra-meldbeelden');
select cron.schedule('skovra-meldbeelden', '37 3 * * *', $$delete from public.meld_beelden where created_at < now() - interval '30 days'$$);
