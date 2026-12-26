-- Skovra: profielfoto's. Eén keer uitvoeren in Supabase > SQL Editor. Veilig om opnieuw te draaien.
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles drop constraint if exists profiles_avatar_https;
alter table public.profiles add constraint profiles_avatar_https check (avatar_url is null or avatar_url ~ '^https://');

-- Openbare bucket "avatars": iedereen kan foto's bekijken, je kan enkel in je eigen map (<jouw id>/...) schrijven.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg','image/webp','image/png'])
on conflict (id) do update set public = true, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg','image/webp','image/png'];

drop policy if exists "avatar eigen upload" on storage.objects;
drop policy if exists "avatar eigen update" on storage.objects;
drop policy if exists "avatar eigen delete" on storage.objects;
create policy "avatar eigen upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar eigen update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar eigen delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
