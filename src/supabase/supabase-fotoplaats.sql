-- Privacy: de plaats van een foto blijft enkel online als die langs de run genomen is (binnen 300 m van het spoor) en buiten 500 m van start en einde.
-- 1) Vanaf nu bewaakt de server dat zelf, ook als een oude app-versie een plaats meestuurt.
-- 2) Bestaande foto's: enkel de plaats (la, lo) gaat weg. De foto, het tijdstip en al de rest blijven staan.
-- Staat er online geen volledig spoor, dan rekenen we met het ingekorte: liever een plaats te veel weg dan een te weinig.
-- De gewiste plaatsen zijn online niet terug te halen; op de telefoon van de loper zelf verandert niets.
-- Terugdraaien van de bewaking: drop trigger run_zfotoplaats on public.runs;
-- Vereist: supabase-thuiszone.sql (staat live). Mag opnieuw. Eerst supabase-fotoplaats-tellen.sql, en daarna nog eens: te_wissen moet dan 0 zijn.
begin;
-- foto's zonder plaatsen die niet online horen; t = volledig spoor, of anders het ingekorte
create or replace function public.fotos_schoon(f jsonb, t jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(case when not (q.v ? 'la' or q.v ? 'lo') then q.v
      when (select coalesce(min(km) <= 0.3 and min(km) filter (where n = 1 or n = m) >= 0.5, false) from (
          select e.n, count(*) over () as m, 12742 * asin(least(1, sqrt(sin(radians((e.x->>0)::float8 - g.la)/2)^2
            + cos(radians(g.la)) * cos(radians((e.x->>0)::float8)) * sin(radians((e.x->>1)::float8 - g.lo)/2)^2))) as km
          from jsonb_array_elements(case when jsonb_typeof(t) = 'array' then t else '[]'::jsonb end) with ordinality e(x, n)) k) then q.v
      else q.v - 'la' - 'lo' end order by q.n), '[]'::jsonb)
  from jsonb_array_elements(f) with ordinality q(v, n)
  cross join lateral (select case when jsonb_typeof(q.v->'la') = 'number' then (q.v->>'la')::float8 end as la,
    case when jsonb_typeof(q.v->'lo') = 'number' then (q.v->>'lo')::float8 end as lo) g $$;
revoke all on function public.fotos_schoon(jsonb, jsonb) from public, anon, authenticated;

-- aparte trigger, zodat run_thuiszone ongemoeid blijft. De naam komt er alfabetisch na: het volledige spoor staat dan al apart en het online spoor is al ingekort
create or replace function public.run_zfotoplaats() returns trigger language plpgsql security definer set search_path = '' as $$
declare vol jsonb;
begin
  if jsonb_typeof(new.photos) = 'array' then
    select f.track into vol from public.run_tracks_full f where f.run_id = new.id::text;
    new.photos := public.fotos_schoon(new.photos, coalesce(vol, new.track));
  end if;
  return new;
end $$;
revoke all on function public.run_zfotoplaats() from public, anon, authenticated;
drop trigger if exists run_zfotoplaats on public.runs;
create trigger run_zfotoplaats before insert or update of track, photos on public.runs for each row execute function public.run_zfotoplaats();

-- bestaande foto's: enkel de runs waar echt iets verandert
update public.runs r set photos = s.nieuw
  from (select x.id, public.fotos_schoon(x.photos, coalesce(v.track, x.track)) as nieuw
        from public.runs x left join public.run_tracks_full v on v.run_id = x.id::text
        where jsonb_typeof(x.photos) = 'array') s
  where s.id = r.id and s.nieuw is distinct from r.photos;
commit;
