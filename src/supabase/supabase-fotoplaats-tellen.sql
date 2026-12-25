-- Enkel lezen: hoeveel online foto's hebben nog een plaats die er niet hoort te staan? Toont enkel aantallen, geen plaatsen, namen of runs.
-- ver_van_run: meer dan 300 m van het spoor (bv. thuis genomen met de medaille). thuiszone: binnen 500 m van start of einde.
-- spoor_onbekend: de run heeft online geen spoor, dus we kunnen niet weten of de plaats klopt. te_wissen = alles samen.
with f as (
  select r.id, r.user_id, q.v, coalesce(case when jsonb_typeof(vol.track) = 'array' then vol.track end, case when jsonb_typeof(r.track) = 'array' then r.track end) as t
  from public.runs r left join public.run_tracks_full vol on vol.run_id = r.id::text
  cross join lateral jsonb_array_elements(case when jsonb_typeof(r.photos) = 'array' then r.photos else '[]'::jsonb end) q(v)
), p as (select *, coalesce(v->>'la', v->>'lo') is not null as plaats, case when jsonb_typeof(v->'la') = 'number' then (v->>'la')::float8 end as la, case when jsonb_typeof(v->'lo') = 'number' then (v->>'lo')::float8 end as lo from f
), a as (
  select p.*, d.kort, d.ends from p left join lateral (
    select min(km) as kort, min(km) filter (where n = 1 or n = m) as ends from (
      select e.n, count(*) over () as m, 12742 * asin(least(1, sqrt(sin(radians((e.x->>0)::float8 - p.la)/2)^2
        + cos(radians(p.la)) * cos(radians((e.x->>0)::float8)) * sin(radians((e.x->>1)::float8 - p.lo)/2)^2))) as km
      from jsonb_array_elements(p.t) with ordinality e(x, n)) k) d on p.la is not null and p.lo is not null
), o as (select *, plaats and coalesce(kort > 0.3, false) as ver, plaats and coalesce(ends < 0.5, false) as thuis, plaats and kort is null as onbekend from a)
select count(*) as fotos_en_videos, count(*) filter (where plaats) as met_plaats,
  count(*) filter (where ver) as ver_van_run, count(*) filter (where thuis) as thuiszone, count(*) filter (where onbekend) as spoor_onbekend,
  count(*) filter (where ver or thuis or onbekend) as te_wissen,
  count(distinct id) filter (where ver or thuis or onbekend) as runs, count(distinct user_id) filter (where ver or thuis or onbekend) as lopers
from o;
