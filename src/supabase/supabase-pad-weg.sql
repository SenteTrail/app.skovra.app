-- Een pad dat niet meer bestaat, blijft gemeld. Alle andere meldingen blijven zoals nu 60 dagen leesbaar.
-- Akkoord van Jonah op 25/12/2026 (beslissingskaart). Nog uit te voeren, samen met de serverronde. Verwijdert niets en wijzigt geen bestaande rijen.
drop policy if exists "status lezen" on public.route_status;
create policy "status lezen" on public.route_status for select to anon, authenticated
  using (created_at > now() - interval '60 days' or note = 'Pad bestaat niet meer');
