-- Skovra: route-checks ook na navigatie en vanaf de routepagina (v113). Eén keer uitvoeren, veilig om te herhalen.
alter table public.route_checks drop constraint if exists route_checks_src_check;
alter table public.route_checks add constraint route_checks_src_check check (src in ('opname','import','nav','manueel'));
