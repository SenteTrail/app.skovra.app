-- Skovra: partner-API (Edge Function "routes-api"). Sleutels, limieten en intrekken. Eén keer uitvoeren, veilig om te herhalen.
-- Raakt geen bestaande tabellen of gegevens. Niemand buiten de Edge Function (service_role) kan hier iets lezen of schrijven.
-- Van een sleutel bewaren we alleen een hash. Van het gebruik alleen het aantal aanvragen per dag, geen IP-adressen of bezoekers.
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  partner text not null check (char_length(partner) between 1 and 80),
  kind text not null check (kind in ('server','site')),   -- server = geheim, volledige API; site = zichtbaar in een webpagina, enkel het inbouwblok
  key_hash text not null unique,
  hint text not null,
  domains text[] not null default '{}',                   -- enkel voor site: domeinen waarop het inbouwblok mag staan
  per_minute int not null default 60 check (per_minute > 0),
  per_day int not null default 1000 check (per_day > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  minute_at timestamptz not null default 'epoch',
  minute_n int not null default 0,
  check (kind = 'server' or cardinality(domains) > 0)
);
create table if not exists public.api_usage (
  key_id uuid not null references public.api_keys on delete cascade,
  day date not null,
  n int not null default 0,
  primary key (key_id, day)
);
alter table public.api_keys enable row level security;
alter table public.api_usage enable row level security;
revoke all on public.api_keys, public.api_usage from public, anon, authenticated;

-- Controle per aanvraag: sleutel geldig, juist domein, binnen de limieten. Telt de aanvraag meteen mee.
-- p_month_cap = plafond voor alle partners samen, zodat de API nooit het gratis quotum van de app zelf opgebruikt.
create or replace function public.api_gate(p_hash text, p_kind text, p_host text default null, p_month_cap int default 100000)
returns json language plpgsql security definer set search_path = public as $$
declare k api_keys; d date := (now() at time zone 'utc')::date; mn timestamptz := date_trunc('minute', now()); used int; total bigint;
begin
  select * into k from api_keys where key_hash = p_hash for update;
  if k.id is null or k.kind <> p_kind then return json_build_object('ok', false, 'code', 'invalid_key'); end if;
  if not k.active then return json_build_object('ok', false, 'code', 'key_revoked'); end if;
  if k.kind = 'site' and not exists (select 1 from unnest(k.domains) x where p_host = x or right(p_host, char_length(x) + 1) = '.' || x) then
    return json_build_object('ok', false, 'code', 'domain_not_allowed');
  end if;
  if k.minute_at = mn and k.minute_n >= k.per_minute then return json_build_object('ok', false, 'code', 'rate_limited', 'limit', k.per_minute, 'retry', 60); end if;
  select n into used from api_usage where key_id = k.id and day = d;
  if coalesce(used, 0) >= k.per_day then
    return json_build_object('ok', false, 'code', 'daily_limit', 'limit', k.per_day, 'retry', ceil(extract(epoch from (d + 1)::timestamp - (now() at time zone 'utc')))::int);
  end if;
  select coalesce(sum(n), 0) into total from api_usage where day >= date_trunc('month', d)::date;
  if total >= p_month_cap then return json_build_object('ok', false, 'code', 'capacity', 'retry', 86400); end if;
  update api_keys set minute_at = mn, minute_n = case when minute_at = mn then minute_n + 1 else 1 end where id = k.id;
  insert into api_usage as u (key_id, day, n) values (k.id, d, 1) on conflict (key_id, day) do update set n = u.n + 1;
  return json_build_object('ok', true, 'limit', k.per_day, 'remaining', k.per_day - coalesce(used, 0) - 1);
end $$;

-- Welke suggesties verborg of checkte Skovra, en over welke meldden lopers onlangs een probleem?
-- Enkel route-id's: geen loper, geen datum, geen tekst.
create or replace function public.api_route_flags() returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'hidden', coalesce((select json_agg(id) from sug_status where status = 'verborgen'), '[]'::json),
    'checked', coalesce((select json_agg(id) from sug_status where status = 'gecheckt'), '[]'::json),
    'reported', coalesce((select json_agg(distinct route_id) from route_status
       where kind in ('afgesloten','gevaarlijk','overstroomd','werken','jacht') and created_at > now() - interval '60 days'), '[]'::json));
$$;

-- Nieuwe sleutel: toont de sleutel één keer. Voorbeelden:
--   select public.api_key_new('Voorbeeldwinkel', 'server');
--   select public.api_key_new('Voorbeeldwinkel', 'site', array['voorbeeldwinkel.be']);
create or replace function public.api_key_new(p_partner text, p_kind text, p_domains text[] default '{}')
returns text language plpgsql security definer set search_path = public as $$
declare k text := 'skovra_' || p_kind || '_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  insert into api_keys (partner, kind, key_hash, hint, domains)
  values (p_partner, p_kind, encode(sha256(convert_to(k, 'UTF8')), 'hex'), right(k, 4),
    array(select lower(regexp_replace(x, '^(https?://)?(www\.)?|/.*$', '', 'gi')) from unnest(p_domains) x));
  return k;
end $$;
-- Intrekken: alle sleutels van een partner, werkt meteen.
create or replace function public.api_key_revoke(p_partner text) returns int language plpgsql security definer set search_path = public as $$
declare c int; begin
  update api_keys set active = false, revoked_at = now() where partner = p_partner and active; get diagnostics c = row_count; return c;
end $$;
revoke execute on function public.api_gate(text, text, text, int), public.api_route_flags(),
  public.api_key_new(text, text, text[]), public.api_key_revoke(text) from public, anon, authenticated;
grant execute on function public.api_gate(text, text, text, int), public.api_route_flags() to service_role;
