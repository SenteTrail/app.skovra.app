# Sente-suggesties: routegenerator

Berekent offroad-trailroutes (lussen 8-100 km) uit OpenStreetMap-data en schrijft ze naar `sug.json` in de repo-root.
De app laadt dat bestand en toont de routes als **Sente-suggestie (nog niet gecheckt)**, naast Jonahs eigen **Gecheckt door Sente**-routes.

## Bron en licentie
- Paden, ondergrond, bos, water, rotsen, parkings, plaatsen: **Overture Maps** (S3, `overturemaps-us-west-2`), afgeleid van OpenStreetMap. Licentie **ODbL**: vermelding "© OpenStreetMap-bijdragers" staat bij elke suggestie in de app.
- Hoogte: AWS Terrain Tiles (Terrarium, z13), publiek domein / open.
- Overpass (overpass-api.de) is vanuit de bouwcontainer niet bereikbaar; daarom Overture.
- **Niet gebruikt** zolang de licentie niet nagekeken is: open data van Wallonië, Extratrail, trailroutes.be. Nooit: Komoot, Strava, AllTrails, Outdooractive (gebruiksvoorwaarden). GR-tracés enkel via de OSM-weergave (ODbL), niet uit de gidsen van de GR-verenigingen.

## Stappen
1. `fetch_overture.py <theme> <type> <kolommen> <uit.parquet>` voor transportation/segment, base/land, land_cover, water, infrastructure, places/place, divisions/division(+_area).
2. `fetch_dem.py 13` haalt de hoogtetegels.
3. `build_graph.py`: routeerbare graaf (kruispunten = Overture-connectors) + per stuk: onverhard, smal pad, bos, water, afgelegen, rotsen.
4. `run.py N`: kiest N startpunten (parkings/stations in de Ardennen, met goed padennet en horeca in de buurt, ≥5 km uit elkaar) en rekent per start lussen van 8 tot 100 km (A* met kosten die verhard, drukke wegen en hergebruik straffen; bos/water/afgelegen belonen).
5. `select.py N`: ontdubbelt (≥40% overlap), kiest een spreiding over niveaus en afstanden, geeft namen "Plaats – gebied N km" en schrijft `sug.json`.

## Eisen per route
- ≥70% onverhard, max 4% heen-en-terug, max ~100 m + 2,5 m/km langs secondary/primary, max 25 m/km langs tertiary.
- Niveau: Beginner / Trail / Expert / Extreem (km-effort = km + hm/100, steilte, techniek: rotsen, kliffen, steile afdalingen, smalle paden).
- Veiligheid: verste punt van verharde weg, gekruiste wegen (uitstappen), drinkwater, bevoorrading, geschat gsm-bereik (afstand tot zendmasten), waarschuwingen (rotsranden, afdalingen >20%, oversteek drukke weg, afgelegen).

## Hoogtemeters
Eén methode voor app en suggesties: `demSet` + `eleCalc` in `src/src.html` en `recalc_ele.py` (samen aanpassen, daarna alles herrekenen). Bron is Mapterhorn
zoom 12 (gebundelde precieze metingen van de landen zelf), punt om de 20 m, gemiddelde over 60 m, klim telt vanaf 1 m. Bestaat er geen tegel op zoom 13, dan heeft
Mapterhorn daar alleen Copernicus, dat boomtoppen als klim telt: dan AWS Terrain Tiles. `elev()` in `pipeline.py` is voorlopig, `recalc_ele.py` zet het definitieve getal.

Gekozen op 127 eigen gemeten lopen (22/12/2026): nieuw/gemeten 0,99 in heuvels en 0,92 op vlak land (was 0,93 en 0,63). Nagekeken op bronnen die niet meededen:
170 wedstrijden met hoogtemeters van de organisator (meer dan 15% ernaast: van 22% naar 11%) en de 1 m-lasermeting van Vlaanderen op 14 parcoursen (verschil tot 4%).
Uitzonderingen: het noorden van Toscane (bron wijkt sterk af) en Nederland boven de Rijn en oost van Utrecht (`GAP` in `recalc_ele.py`, `DEMGAP` in `src/src.html`) heeft in Mapterhorn toch Copernicus; daar ook AWS. Nagekeken met AHN.
Suggesties in dat Nederlandse vak rekent `recalc_ele.py` rechtstreeks op de AHN-lasermeting (PDOK); de planner in de app gebruikt er AWS. Letland (`OKBOX`/`DEMOK`) heeft wel de officiële
lasermeting, op 20 m, en telt als precies. Zonder open lasermeting in de bron: Litouwen, IJsland, Ierland, Kroatië, Montenegro, Bulgarije en Griekenland.
Zet Mapterhorn dat recht, dan mag het vak weg. Zo'n gat herken je aan een mediaan verschil met Copernicus onder 0,6 m in bosgebied.
`node src/tests/eletest.js` bewaakt de uitkomst bij elke release.

## Ondergrond (onverhard en smalle paden)
Eén indeling voor app en suggesties: `wayCls` in `src/src.html` en `cls` in `recalc_surf.py` (samen aanpassen). `surface` beslist; zonder `surface` is
`tracktype=grade1` verhard, andere paden en bos- of veldwegen onverhard, voet- en fietspaden verhard. Overture heeft geen tracktype en geeft de ondergrond soms per stuk
weg (`between`): `tracktype_scan.py` haalt tracktype uit de open OSM-planeet op S3 (kopie in `/mnt/project-files/sente-routes/tracktype.npz`),
`build_graph.py` rekent per stuk. `python3 tools/routes-gen/recalc_surf.py [regio ...]` herrekent `off` en `single` van bestaande suggesties (`--dry` = enkel tonen).

## Onzekere cijfers (Jonah: "beter niet tonen dan fout")
`unk` = deel van de route waarvan de ondergrond nergens staat (`recalc_surf.py`); boven 0,3 toont de app geen percentage onverhard maar "Ondergrond deels onbekend".
`eu` = 1 als onafhankelijke hoogtemodellen meer dan 25% en 40 m afwijken (`check_ele.py`, regels bovenaan dat bestand); de app toont dan "±". `daily.sh` doet beide voor nieuwe gebieden.
