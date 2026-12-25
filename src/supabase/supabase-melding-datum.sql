-- Privacy: een melding over een pad of een routecheck toonde via de databank tot op de seconde wanneer iemand waar was (account, route, km, tijdstip).
-- De app toont enkel de dag ("vandaag", "gisteren"). Voortaan bewaren we ook enkel de dag. De volgorde van de meldingen blijft exact behouden:
-- elke melding krijgt middernacht (UTC) plus een volgnummer in milliseconden, dus "goed" na "afgesloten" telt nog altijd juist.
-- Geen app-update nodig. Mag opnieuw. De exacte uren van oude meldingen zijn daarna niet terug te halen.
begin;
create sequence if not exists public.melding_nr;
revoke all on sequence public.melding_nr from public, anon, authenticated;
create or replace function public.enkel_dag() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.created_at := date_trunc('day', now() at time zone 'utc') at time zone 'utc' + (nextval('public.melding_nr') % 86000000) * interval '1 millisecond';
  return new;
end $$;
revoke all on function public.enkel_dag() from public, anon, authenticated;
drop trigger if exists enkel_dag on public.route_status;
create trigger enkel_dag before insert on public.route_status for each row execute function public.enkel_dag();
drop trigger if exists enkel_dag on public.route_checks;
create trigger enkel_dag before insert on public.route_checks for each row execute function public.enkel_dag();
-- bestaande meldingen: zelfde volgorde, enkel de dag blijft
update public.route_status t set created_at = s.nieuw from (select ctid c, date_trunc('day', created_at at time zone 'utc') at time zone 'utc'
  + row_number() over (order by created_at) * interval '1 millisecond' nieuw from public.route_status) s where t.ctid = s.c;
update public.route_checks t set created_at = s.nieuw from (select ctid c, date_trunc('day', created_at at time zone 'utc') at time zone 'utc'
  + row_number() over (order by created_at) * interval '1 millisecond' nieuw from public.route_checks) s where t.ctid = s.c;
select setval('public.melding_nr', greatest((select last_value from public.melding_nr), (select count(*) from public.route_status), (select count(*) from public.route_checks)) + 1);
commit;
-- controle: moet 0 zijn (meldingen waarvan nog een uur te zien is)
select (select count(*) from public.route_status where extract(hour from created_at at time zone 'utc') > 0) + (select count(*) from public.route_checks where extract(hour from created_at at time zone 'utc') > 0) as nog_met_uur;
