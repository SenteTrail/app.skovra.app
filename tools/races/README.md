# Wedstrijdparcoursen (officiële GPX van de organisator)

Jonah koos op 21/12/2026: officiële GPX-bestanden van organisatoren, duidelijk benoemd, met bronvermelding. Vraagt een organisator om weghalen: route uit `wedstrijden.json` halen, dezelfde dag.

- `utmb.py <tenant> ...` haalt per UTMB-evenement (`<tenant>.utmb.world/races`) elke wedstrijd: titel, afstand, hm, datum en de GPX (pdf.utmb.world is hetzelfde als res.cloudinary.com/utmb-world). Schrijft `/tmp/races/meta-*.json` en `/tmp/races/gpx/`.
- `conv.py <uit.json>` zet alles om naar het suggestieformaat (spoor `p` zoals sug/, veld `race` = {ev,t,u,org,loop,date,km}), ontdubbelt identieke sporen.
- Uitvoer naar `wedstrijden.json` in de repo-root; de app laadt die altijd (sugAdd "wedstrijden").
- `trb.py` haalt alle afstanden van trailrun.be (sitemap, gpxFile per pagina; bestanden op webadmin.sqmtime.com). `other.py` = losse organisatoren (Transgrancanaria).
- Hosts moeten in de netwerk-allowlist staan (per evenement een subdomein).
