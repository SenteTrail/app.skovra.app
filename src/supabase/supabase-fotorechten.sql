-- Skovra: profielfoto bewaren en foto's echt kunnen wissen. Eén keer uitvoeren in Supabase > SQL Editor. Veilig om opnieuw te draaien.
-- Voor wissen vraagt Supabase Storage naast "delete" ook "select" op het bestand. Zonder die regel bleef een gewiste foto online staan.
-- Je ziet enkel bestanden in je eigen map; de foto's zelf blijven bereikbaar via hun link, zoals voordien.
drop policy if exists "eigen bestanden zien" on storage.objects;
create policy "eigen bestanden zien" on storage.objects for select to authenticated
  using (bucket_id in ('avatars','photos') and (storage.foldername(name))[1] = auth.uid()::text);
-- De app legt het adres van je profielfoto vast in je eigen profiel (de regel "enkel je eigen profiel" bestaat al).
grant update (avatar_url) on public.profiles to authenticated;
