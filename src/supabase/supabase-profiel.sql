-- Skovra: profiel uitbreiden (bio, regio, UTMB-link). Eén keer uitvoeren in Supabase > SQL Editor.
alter table public.profiles add column if not exists bio text check (char_length(bio) <= 160);
alter table public.profiles add column if not exists region text check (char_length(region) <= 60);
alter table public.profiles add column if not exists utmb_url text check (utmb_url is null or utmb_url ~ '^https://([a-z]+\.)?utmb\.world/');
alter table public.profiles add column if not exists utmb_index integer check (utmb_index is null or utmb_index between 0 and 1000);
grant update (name, bio, region, utmb_url, utmb_index) on public.profiles to authenticated;
