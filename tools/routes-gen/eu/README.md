# Sente-suggesties voor heel Europa

`region.sh <naam> "w,s,e,n" <startpunten> <routes>` haalt Overture-data (OSM, ODbL) en hoogtedata voor één gebied,
bouwt de graaf, rekent lussen van 8-100 km en schrijft `/tmp/eu/out/<naam>.json`.
`all.sh` verwerkt `regions_all.txt` (overslaan wat al klaar is). `mkindex.py <regio's>` maakt `sug/index.json`
(per regio: id, naam n, zoekwoorden k, bbox b, landen c, aantal kc, middelpunt ll).
Kopieer daarna `out/*.json` naar `sug/` en geef de branch aan de release-thread.
Paden verwachten de scripts in `/tmp/eu/` (cp tools/routes-gen/eu/* /tmp/eu/). Elke regio duurt 2-13 min op 4 cores.
Regels: ≥70% onverhard, max 4% heen-en-terug (+ despur), routes boven 3000 m weg, hooggebergte-waarschuwing vanaf 2000 m.
