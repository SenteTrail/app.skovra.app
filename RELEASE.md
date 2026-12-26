# Skovra releasen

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
11. **Blijft Skovra zichzelf?** Jonah (26/12): bij elke aanpassing nakijken dat we niet te veel op Strava of een andere app lijken, en dat de trailfocus duidelijk is. Na het samenvoegen en bouwen: `node tools/eigen.js` (ongeveer 11 minuten). Bekijk de bladen in `/tmp/eigen/`, vul `tools/eigen/oordeel.json` in, en pas dan `tools/release.sh`. Die weigert zonder oordeel, of als de schermen daarna nog veranderden. Vragen per scherm en kenmerken van andere apps: `tools/eigen/regels.md`. Bouw je een scherm in een andere thread, lees die regels dan voor je begint en zet het scherm in `src/tests/beeldronde.js`.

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
- **Gaat mee met elke release** (Jonah, 26/12: "Die api moet mee met elke update bekeken worden"). `tools/check.py` en `src/tests/api/run.sh` draaien in `tools/release.sh`, en een fout houdt de release tegen: de API werkt niet, kent een waarschuwing, land of nieuw veld van een route niet, mist een vertaling, laat een sleutel te veel toe, of toont ergens Sente. Duurt ongeveer een halve minuut.
- Hoe het werkt: de Edge Function `routes-api` (src/supabase/routes-api-function.ts) leest `sug-api.json` (gemaakt door src/build.py) en `sug/*.json` van app.skovra.app. Nieuwe routes en gewijzigde cijfers komen dus vanzelf mee met een release.
- **Wanneer moet de functie opnieuw online?** Enkel als `routes-api-function.ts` verandert: een nieuwe soort waarschuwing, een nieuw land of veld, een naamswissel of een fout in de API zelf. `check.py` meldt dat met ⚠ zolang `src/supabase/routes-api-live.txt` (sha256 van wat op de server staat) afwijkt. Dat houdt de release niet tegen.
- Online zetten is een wijziging op de server en **vraagt eerst Jonahs ja op een kaart**. Daarna zet de Mac-thread ze online en test ze (stappen in de projectmap, sente-api/online/STAPPEN.md), en komt de nieuwe sha256 in `routes-api-live.txt`. Een aparte wijziging in de database (`supabase-partner-api.sql`) of een sleutel voor een winkel vraagt een eigen ja.
- Hou de functie bestand tegen een oudere en een nieuwere `sug-api.json`: de release en de server wisselen nooit op hetzelfde moment.
- Partners gebruiken `site/embed/v1.js` op hun eigen site: hou dat adres en die attributen altijd werkend.
- Winkels kiezen zelf op `site/embed/index.html` (skovra.app/embed/, niet gelinkt en niet in zoekmachines): onderdelen, streek, afstand, taal, kleur. Waarschuwingen, status, eigen risico en bronnen kunnen nooit uit (`VAST` in de functie, `keuze.js` test het). De voorbeeldroutes in `voorbeeld.json` maak je opnieuw met `VOORBEELD=1 src/tests/api/run.sh`.
