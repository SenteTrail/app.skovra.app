-- Claude leest de probleemmeldingen van de oprichter mee (Jonah 25/12). Eén keer uitvoeren in de Supabase SQL-editor, na supabase-meldbeeld.sql. Veilig om opnieuw te draaien.
-- Wat opengaat: enkel lezen, enkel meldingen die met [Probleem] beginnen, enkel die van de oprichter die de sleutel maakte, hoogstens 30 dagen oud, met hun beeld.
-- Niet: meldingen van andere testers (de app belooft hen dat enkel Jonah het beeld ziet), ideeën, runs, accounts of iets anders.
-- Zolang de oprichter in de app geen sleutel maakt, kan niemand iets lezen. Van de sleutel bewaren we enkel een hash.
-- Weer weg: drop function meld_lees(text, bigint), meld_sleutel(boolean), meld_lezer_stand(); drop table meld_lezer;

create table if not exists public.meld_lezer (
  id int primary key default 1 check (id = 1),              -- er is hoogstens één sleutel; een nieuwe vervangt de oude
  eigenaar uuid not null references public.profiles(id) on delete cascade,
  hash text not null,
  sinds timestamptz not null default now(),
  gelezen timestamptz                                       -- laatste keer dat er iets gelezen werd, zichtbaar in de app
);
alter table public.meld_lezer enable row level security;
revoke all on public.meld_lezer from public, anon, authenticated;

-- Oprichter: nieuwe sleutel maken (één keer zichtbaar) of, met weg = true, het meelezen stoppen.
create or replace function public.meld_sleutel(weg boolean default false) returns text language plpgsql security definer set search_path = public as $$
declare s text;
begin
  if not exists (select 1 from profiles where id = auth.uid() and founder) then raise exception 'enkel voor de oprichter'; end if;
  if weg then delete from meld_lezer where id = 1; return null; end if;
  s := 'skm_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into meld_lezer (id, eigenaar, hash) values (1, auth.uid(), encode(sha256(convert_to(s, 'UTF8')), 'hex'))
    on conflict (id) do update set eigenaar = excluded.eigenaar, hash = excluded.hash, sinds = now(), gelezen = null;
  return s;
end $$;
revoke execute on function public.meld_sleutel(boolean) from public, anon;
grant execute on function public.meld_sleutel(boolean) to authenticated;

create or replace function public.meld_lezer_stand() returns json language sql stable security definer set search_path = public as $$
  select json_build_object('sinds', l.sinds, 'gelezen', l.gelezen) from meld_lezer l
  where exists (select 1 from profiles where id = auth.uid() and founder)
$$;
revoke execute on function public.meld_lezer_stand() from public, anon;
grant execute on function public.meld_lezer_stand() to authenticated;

-- s = sleutel, na = laatste nummer dat al gelezen is. Foute sleutel: null. Hoogstens 5 per keer, want een beeld is tot 0,5 MB.
create or replace function public.meld_lees(s text, na bigint default 0) returns json language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  update meld_lezer l set gelezen = now() from profiles p
    where l.hash = encode(sha256(convert_to(coalesce(s, ''), 'UTF8')), 'hex') and p.id = l.eigenaar and p.founder returning l.eigenaar into o;
  if o is null then return null; end if;
  return coalesce((select json_agg(x order by x.id) from (
    select i.id, i.created_at, i.text, b.jpeg from ideas i left join meld_beelden b on b.idea_id = i.id
    where i.user_id = o and i.text like '[Probleem]%' and i.id > coalesce(na, 0) and i.created_at > now() - interval '30 days'
    order by i.id limit 5) x), '[]'::json);
end $$;
revoke execute on function public.meld_lees(text, bigint) from public;
grant execute on function public.meld_lees(text, bigint) to anon, authenticated;
