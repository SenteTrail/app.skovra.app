# Sente releasen

Er is maar één manier om iets live te zetten: `tools/release.sh "vNN: korte omschrijving"`.
Jonah wil nooit meer dat een update iets weghaalt dat eerder gebouwd is.

## Regels
1. **Eén releaser.** Alleen de thread "Bouw eerste versie trailrun-app" pusht naar `main`. Andere threads leveren hun wijziging aan als branch of patch, en die thread neemt ze mee in de volgende release.
2. **Altijd op de nieuwste versie.** Het script haalt eerst `origin/main` op en zet je wijzigingen erop. Botst iets, dan stopt het.
3. **Nooit twee tegelijk.** Het script zet een slot (`.release.lock`), en GitHub voert de controle per keer één voor één uit (`concurrency: sente-main`).
4. **Bron = `src/`.** Pas `src/src.html`, `src/routes.js` en `src/sw.js` aan, nooit `index.html` rechtstreeks. `index.html` wordt gebouwd met `python3 src/build.py`.
5. **Versie omhoog.** `APPV` in `src/src.html` en `V` in `src/sw.js` samen ophogen, hoger dan wat live staat.
6. **Regressiecheck.** `tools/check.py` controleert dat elke functie uit `tools/features.txt` nog in de app zit, dat het aantal routes niet daalt (`tools/min_routes.txt`) en dat de JavaScript geldig is. Nieuwe functie gebouwd? Voeg er een regel aan toe. Een regel weghalen mag alleen als Jonah die functie bewust schrapt.
7. **Knoppentest.** `src/tests/taptest.js` tikt elke zichtbare knop aan en controleert het woordmerk op het opstartscherm. `src/tests/gebruikstest.js` speelt hele tochten na: navigeren van start tot einde, opnemen, een gedeelde link openen en een lus plannen.
8. **Main bewoog?** Dan weigert het script te pushen. Draai het gewoon opnieuw.
9. **Eerst in de echte iPhone-app.** Raakt een update opnemen, navigeren of plannen, geef dan de commit door aan de thread "Breng Skovra in de App Store" voor je publiceert. Die draait hem in de echte iPhone-app in de simulator (echte plugins). Publiceer pas na een goede uitslag.
10. **Lees de uitslag.** Kijk na elke release de volledige log na op ✗, ook als het script groen eindigt.

## Naam, adressen en kanalen
- Alles staat in `src/merk.json`. `"naam"`, `"adres"` en `"kanalen"` kiezen elk welk merk geldt. Wisselen = die regels aanpassen en releasen.
- Schrijf in `src/` en `site/tools/` gewoon "Sente" en `sentetrail.com`: dat is de plaatshouder, `src/merk.py` maakt er bij het bouwen de juiste naam van.
- Bestanden die niet gebouwd worden (native/, installeer/, privacy, Edge Functions) herschrijft `python3 src/merk.py`. `tools/release.sh` doet dat en controleert het.
- Opslagsleutels, caches, databasenamen en `data-sente-*` heten voorgoed zo. Hernoem ze nooit: dan verliezen lopers hun gegevens. Een regel met `merk:vast` blijft altijd staan.
- Oude app-adressen blijven de volledige app draaien en krijgen elke release mee (`tools/deploy-domains.sh`).
- Na een wissel van naam of adres: `node src/tests/naamtest.js` (gegevens, login, offline kaart en oude links blijven werken).
- Na een wijziging aan offline bewaren, de lijst met routes of `sw.js`: `node src/tests/offlinetest.js` (bewaren, geen of heel zwak bereik, navigeren, wissen).
- Voor elke release: `node src/tests/codetest.js` (na de build, nodig: eslint). Vindt aanroepen van functies die niet bestaan.


## Probleem melden (tijdelijk, tot de app echt live is)
- Testers zien op elk scherm een gele meldknop (`src/meld.js`; rond op de kaart, een smal tabje op bladzijden met tekst): de iPhone-app uit TestFlight, en elders enkel het account van de oprichter. In de App Store-versie verschijnt het nooit; `src/tests/meldtest.js` speelt beide na.
- Helemaal weg? Zet `TESTFASE` in `src/src.html` op false. Een nieuwe app mag niet zonder het onderdeel `sente-beeld` naar de App Store zolang `TESTFASE` aan staat.
- Beelden komen pas aan als `src/supabase/supabase-meldbeeld.sql` gedraaid is. Tot dan vertrekt de tekst en wacht het beeld op de telefoon.

## Routenamen
- Een route heet naar plekken die erop liggen (`src/naam.js`, gebruikt door de app en door `tools/routes-gen/eu/namen.sh`). Afstand, plaats en type horen niet in de naam.
- Namen van suggesties en vaste routes staan in `tools/routes-gen/eu/namen.json`; `python3 src/build.py` zet ze in `sug.json` en `sug/`. Nieuwe routes: `tools/routes-gen/eu/namen.sh` (zit in `daily.sh`).
- Merge-conflict in `sug.json` of `sug/`? Neem de versie met de nieuwste routes en draai `python3 src/build.py`: die zet de namen er opnieuw in.
- Een naam die een loper zelf typte, wordt nooit aangepast. Test: `node src/tests/routenaamtest.js http://localhost:8777/test.html`.

## Website
- `tools/release.sh` bouwt bij elke release ook `site/` opnieuw uit de app-data (routes, wedstrijden, aantallen): `node site/tools/prep.js && node site/tools/build.js`.
- Voegt een release iets toe dat gebruikers zien? Pas dan ook de tekst of het functie-overzicht op de homepage aan (site/tools/build.js), en de schermafbeeldingen als de app er anders uitziet.

## Partner-API
- Edge Function `routes-api` (src/supabase/routes-api-function.ts) leest `sug-api.json` (gemaakt door src/build.py) en `sug/*.json` van app.sentetrail.com. Verandert de vorm van een suggestie of komt er een nieuwe soort waarschuwing bij, pas dan ook de functie aan en draai `src/tests/api/run.sh`.
- Partners gebruiken `site/embed/v1.js` op hun eigen site: hou dat adres en die attributen altijd werkend.
