-- Skovra: foto's en korte video's (max 60 s, 50 MB) bij opnames. Eén keer uitvoeren in Supabase > SQL Editor. Veilig om opnieuw te draaien.
alter table public.runs add column if not exists photos jsonb;

-- Bucket "photos": bekijken via (niet te raden) link, schrijven enkel in je eigen map (<jouw id>/...).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 52428800, array['image/jpeg','image/webp','video/mp4','video/quicktime'])
on conflict (id) do update set public = true, file_size_limit = 52428800, allowed_mime_types = array['image/jpeg','image/webp','video/mp4','video/quicktime'];

drop policy if exists "foto eigen upload" on storage.objects;
drop policy if exists "foto eigen delete" on storage.objects;
create policy "foto eigen upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "foto eigen delete" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
