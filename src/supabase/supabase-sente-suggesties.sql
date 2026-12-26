-- Skovra-suggesties: status per automatisch berekende route (sug.json in de repo).
-- 'suggestie' = nog niet gecheckt, 'gecheckt' = Jonah liep/keurde hem, 'verborgen' = slecht, niet tonen.
-- De routes zelf staan in sug.json (offline, snel); hier enkel de status, zodat Jonah zonder release kan checken of verbergen.
-- Eén keer uitvoeren in Supabase > SQL Editor. Veilig om opnieuw te draaien.
create table if not exists public.sug_status (
  id text primary key check (char_length(id) between 3 and 40),
  status text not null default 'suggestie' check (status in ('suggestie','gecheckt','verborgen')),
  note text check (char_length(note) <= 300),
  checked_by uuid references auth.users on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.sug_status enable row level security;
drop policy if exists "sug lezen" on public.sug_status;
create policy "sug lezen" on public.sug_status for select to anon, authenticated using (true);
drop policy if exists "sug oprichter schrijft" on public.sug_status;
create policy "sug oprichter schrijft" on public.sug_status for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.founder))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.founder));
grant select on public.sug_status to anon, authenticated;
grant insert, update, delete on public.sug_status to authenticated;
