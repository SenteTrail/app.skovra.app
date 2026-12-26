#!/bin/bash
# Enige manier om Sente naar main te zetten. Gebruik: tools/release.sh "vNN: wat er verandert"
# 1) slot: nooit twee releases tegelijk  2) eerst de nieuwste main ophalen en jouw wijzigingen erop zetten
# 3) bouwen  4) regressiecheck (alle eerdere functies)  5) knoppentest  6) pushen, en weigeren als main intussen bewoog
set -eo pipefail
cd "$(dirname "$0")/.."
MSG="$1";[ -z "$MSG" ] && { echo "geef een release-omschrijving mee";exit 1; }
if [ -e .release.lock ];then echo "✗ er loopt al een release (.release.lock). Wacht tot die klaar is.";exit 1;fi
trap 'rm -f .release.lock' EXIT;echo $$ > .release.lock
git checkout -q -- index.html sw.js 2>/dev/null || true
git stash push -u -q -m release || true
git pull -q --rebase=merges origin main
if git stash list | grep -q "release";then
  if ! git stash pop -q;then echo "✗ jouw wijzigingen botsen met de nieuwste main. Los dat eerst op (git status).";exit 1;fi
fi
BASE=$(git rev-parse HEAD)
V=$(grep -o 'const APPV="[0-9]*"' src/src.html | grep -o '[0-9]*');S=$(grep -o 'sente-v[0-9]*' src/sw.js | grep -o '[0-9]*')
LIVE=$(git show HEAD:src/src.html | grep -o 'const APPV="[0-9]*"' | grep -o '[0-9]*')
[ "$V" -gt "$LIVE" ] || { echo "✗ versie $V is niet hoger dan wat live staat ($LIVE). Verhoog APPV en sw.js.";exit 1; }
[ "$V" = "$S" ] || { echo "✗ APPV ($V) en sw.js ($S) verschillen";exit 1; }
python3 src/merk.py   # naam en adressen uit src/merk.json, ook in native/, installeer/, privacy en Edge Functions
python3 src/build.py --test
# website mee bijwerken (routes, wedstrijden, aantallen) uit de app-data
if command -v node >/dev/null && [ -f site/tools/build.js ];then { node site/tools/prep.js >/dev/null && node site/tools/build.js | tail -1; } || { echo "✗ website bouwen faalt"; rm -f .release.lock; exit 1; };fi
python3 src/merk.py --check || exit 1
python3 tools/check.py
# partner-API (Jonah 26/12: mee bekijken met elke update): echte functie, tijdelijke database, alle routes in 4 talen, sleutels, limieten en het winkelblok. Ongeveer een halve minuut.
src/tests/api/run.sh > /tmp/apitest.log 2>&1 || { echo "  API-test nog eens (soms traag bij volle belasting)";src/tests/api/run.sh > /tmp/apitest.log 2>&1; } || { grep "✗" /tmp/apitest.log || tail -15 /tmp/apitest.log;echo "✗ API-test faalt (routes voor winkels en partners)";exit 1; }
# lijkt Skovra niet te veel op een andere app, en is trail meteen duidelijk? Elk gewijzigd scherm is bekeken (tools/eigen/regels.md)
node tools/eigen.js --check || { echo "✗ niets live gezet: draai node tools/eigen.js, bekijk de bladen en vul tools/eigen/oordeel.json in";exit 1; }
command -v node >/dev/null || { echo "✗ node ontbreekt: de tests kunnen niet draaien. Niets live gezet.";exit 1; }
if command -v node >/dev/null;then node src/tests/eletest.js | grep -v "^✓" || [ ${PIPESTATUS[0]} -eq 0 ] || { echo "✗ routecijfers kloppen niet meer (hoogtemeters of ondergrond)";exit 1; };fi
if [ -d /tmp/pp/node_modules ];then
  [ -e lf ] || ln -s /home/user/sente/lf lf
  (python3 -m http.server 8777 >/dev/null 2>&1 & echo $! > /tmp/rel_http.pid);sleep 1
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/taptest.js http://localhost:8777/test.html | tail -3 || { kill $(cat /tmp/rel_http.pid);echo "✗ knoppentest faalt";exit 1; }
  { NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/layouttest.js http://localhost:8777/test.html | tail -4 || { echo "  lay-outtest nog eens (soms traag bij volle belasting)"; NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/layouttest.js http://localhost:8777/test.html | tail -4; }; } || { kill $(cat /tmp/rel_http.pid);echo "✗ lay-outtest faalt (tekst afgeknipt of overlap)";exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/maptest.js http://localhost:8777/test.html | tail -3 || { kill $(cat /tmp/rel_http.pid);echo "✗ kaarttest faalt (te veel sporen of bellen over elkaar)";exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/pacetest.js http://localhost:8777/test.html | tail -4 || { kill $(cat /tmp/rel_http.pid);echo "✗ tempotest faalt (looptijd op eigen niveau)";exit 1; }
  { (WW=390 NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/runtest.js http://localhost:8777/test.html | tail -4) && (WW=320 LG=de NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/runtest.js http://localhost:8777/test.html | tail -4); } || { kill $(cat /tmp/rel_http.pid);echo "✗ looptest faalt (statistieken per loop)";exit 1; }
  { NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/gebruikstest.js http://localhost:8777/test.html > /tmp/gebruik.log 2>&1; st=$?; grep "✗" /tmp/gebruik.log; tail -2 /tmp/gebruik.log; [ $st -eq 0 ] || { echo "  gebruikstest nog eens (soms traag bij volle belasting)"; NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/gebruikstest.js http://localhost:8777/test.html > /tmp/gebruik.log 2>&1; st=$?; grep "✗" /tmp/gebruik.log; tail -2 /tmp/gebruik.log; }; [ $st -eq 0 ]; } || { kill $(cat /tmp/rel_http.pid);echo "✗ gebruikstest faalt (navigeren, opnemen, delen of plannen)";exit 1; }
  { node --experimental-strip-types --no-warnings src/tests/sostest-server.mjs | tail -1 && NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/sostest.js http://localhost:8777/test.html | tail -3; } || { kill $(cat /tmp/rel_http.pid);echo "✗ SOS-test faalt (SOS-knop, valdetectie of verwittigen)";exit 1; }
  node --experimental-strip-types --no-warnings src/tests/servertest.mjs > /tmp/servertest.log 2>&1 && tail -1 /tmp/servertest.log || { grep "✗" /tmp/servertest.log;kill $(cat /tmp/rel_http.pid);echo "✗ servertest faalt (account wissen of Strava-webhook)";rm -f .release.lock;exit 1; }
  N=30 NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/chaostest.js http://localhost:8777/test.html | tail -3 || { kill $(cat /tmp/rel_http.pid);echo "✗ chaostest faalt (runs verloren, dubbel of afstand fout)";rm -f .release.lock;exit 1; }
  node src/tests/meldtest.js http://localhost:8777/test.html > /tmp/meld.log 2>&1 && tail -1 /tmp/meld.log || { grep "✗" /tmp/meld.log;kill $(cat /tmp/rel_http.pid);echo "✗ meldtest faalt (probleem melden: lipje in de App Store-versie, over iets heen, of melding kwijt)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/filtertest.js http://localhost:8777/test.html > /tmp/filter.log 2>&1 && tail -1 /tmp/filter.log || { grep "✗" /tmp/filter.log;kill $(cat /tmp/rel_http.pid);echo "✗ filtertest faalt (een knop van het kaartmenu doet niet wat er staat)";rm -f .release.lock;exit 1; }
  node src/tests/offlinetest.js 2>&1 | tail -3 || { kill $(cat /tmp/rel_http.pid);echo "✗ offlinetest faalt (offline bewaren, openen of navigeren zonder bereik)";rm -f .release.lock;exit 1; }
  NODE_PATH=$(npm root -g) node src/tests/codetest.js 2>&1 | tail -2 || { kill $(cat /tmp/rel_http.pid);echo "✗ codetest faalt (functie die niet bestaat)";rm -f .release.lock;exit 1; }
  node src/tests/ohtest.js 2>&1 | tail -2 || { kill $(cat /tmp/rel_http.pid);echo "✗ ohtest faalt (openingsuren)";rm -f .release.lock;exit 1; }
  { NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/swipetest.js http://localhost:8777/test.html > /tmp/swipe.log 2>&1 || NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/swipetest.js http://localhost:8777/test.html > /tmp/swipe.log 2>&1; st=$?; grep "✗" /tmp/swipe.log; tail -1 /tmp/swipe.log; [ $st -eq 0 ]; } || { kill $(cat /tmp/rel_http.pid);echo "✗ veegtest faalt (vegen en doortikken)";exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/logintest.js http://localhost:8777/test.html | tail -2 || { kill $(cat /tmp/rel_http.pid);echo "✗ logintest faalt (verlopen login: uitleg en Inloggen, runs blijven zichtbaar)";exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/apptest.js http://localhost:8777/test.html | tail -2 || { kill $(cat /tmp/rel_http.pid);echo "✗ apptest faalt (iPhone-app: gps-plugin zonder belofte breekt planner of opname)";exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/starttest.js http://localhost:8777/test.html | tail -2 || { kill $(cat /tmp/rel_http.pid);echo "✗ starttest faalt (lus start niet op je locatie)";exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/terugtest.js http://localhost:8777/test.html | tail -9 || { kill $(cat /tmp/rel_http.pid);echo "✗ terugtest faalt (eigen routes terugvinden, zoeken op plaats)";exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/racetest.js http://localhost:8777/test.html | tail -12 || { kill $(cat /tmp/rel_http.pid);echo "✗ racetest faalt (wedstrijdparcoursen in de iPhone-app zonder toestemming)";exit 1; }
  SEED=0 N=12 NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/opnametest.js http://localhost:8777/test.html | tail -4 || { kill $(cat /tmp/rel_http.pid);echo "✗ opnametest faalt (punten, afstand, tijd of hoogte van een opname met pech onderweg)";rm -f .release.lock;exit 1; }
  node src/tests/raaktest.js | tail -9 || { kill $(cat /tmp/rel_http.pid);echo "✗ raaktest faalt (navigatie op routes die zichzelf raken)";rm -f .release.lock;exit 1; }
  node src/tests/bergtest.js | tail -11 || { kill $(cat /tmp/rel_http.pid);echo "✗ bergtest faalt (landschap en film in het deelbeeld)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/padtest.js http://localhost:8777/test.html | tail -9 || { kill $(cat /tmp/rel_http.pid);echo "✗ padtest faalt (planner: trail eerst, afstand of tekenen te traag)";exit 1; }
  PP=$( [ -d /tmp/pp24/node_modules/puppeteer-core ] && echo /tmp/pp24/node_modules/puppeteer-core || echo puppeteer-core ) NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/insteltest.js http://localhost:8777/test.html | tail -9 || { kill $(cat /tmp/rel_http.pid);echo "✗ insteltest faalt (instellingen: elke tegel werkt, past en wordt bewaard)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/zoektest.js http://localhost:8777/test.html | tail -9 || { kill $(cat /tmp/rel_http.pid);echo "✗ zoektest faalt (hoofdscherm: vier knoppen, en alles te vinden via het zoekveld)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/loperstest.js http://localhost:8777/test.html > /tmp/lopers.log 2>&1 && tail -1 /tmp/lopers.log || { grep "✗" /tmp/lopers.log;kill $(cat /tmp/rel_http.pid);echo "✗ loperstest faalt (pagina Lopers: lijst, duimen, profielen, Zelf lopen, uitnodigen)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/loperssqltest.js > /tmp/loperssql.log 2>&1 && tail -1 /tmp/loperssql.log || { grep "✗" /tmp/loperssql.log;kill $(cat /tmp/rel_http.pid);echo "✗ loperssqltest faalt (wie ziet je runs, duimen, uitnodiging op de server)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/kaartroutestest.js | tail -9 || { kill $(cat /tmp/rel_http.pid);echo "✗ kaartroutestest faalt (hoofdscherm: hooguit 3 routes, één fel)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/beltest.js http://localhost:8777/test.html | tail -9 || { kill $(cat /tmp/rel_http.pid);echo "✗ beltest faalt (een tik op een bel zoomt altijd in, bellen staan per streek)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/knijptest.js http://localhost:8777/test.html > /tmp/knijp.log 2>&1 && tail -1 /tmp/knijp.log || { grep "✗" /tmp/knijp.log;kill $(cat /tmp/rel_http.pid);echo "✗ knijptest faalt (de route valt weg tijdens knijpen, slepen of zoomen)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/dubbeltest.js http://localhost:8777/test.html > /tmp/dubbel.log 2>&1 && tail -1 /tmp/dubbel.log || { grep "✗" /tmp/dubbel.log;kill $(cat /tmp/rel_http.pid);echo "✗ dubbeltest faalt (dubbeltik op een kaart zoomt niet in, of opent of tekent iets)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/tekentest.js http://localhost:8777/test.html > /tmp/teken.log 2>&1 && tail -1 /tmp/teken.log || { grep "✗" /tmp/teken.log;kill $(cat /tmp/rel_http.pid);echo "✗ tekentest faalt (tekenkaart: enkel trail in kleur, alle paden, eerlijke legende)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/glweg.js http://localhost:8777/test.html | tail -9 || { kill $(cat /tmp/rel_http.pid);echo "✗ glweg faalt (hoofdkaart verliest haar grafisch geheugen en geeft fouten)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/riviertest.js http://localhost:8777/test.html | tail -9 || { kill $(cat /tmp/rel_http.pid);echo "✗ riviertest faalt (door een rivier: gemeld, bevestigd, gezegd en vermeden)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/routenaamtest.js http://localhost:8777/test.html > /tmp/rnaam.log 2>&1 && tail -1 /tmp/rnaam.log || { grep "✗" /tmp/rnaam.log;kill $(cat /tmp/rel_http.pid);echo "✗ routenaamtest faalt (naam van een route of de tekst op Strava)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/koerstest.js http://localhost:8777/test.html | tail -9 || { kill $(cat /tmp/rel_http.pid);echo "✗ koerstest faalt (navigatie met looprichting boven)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/batterijtest.js http://localhost:8777/test.html | tail -14 || { kill $(cat /tmp/rel_http.pid);echo "✗ batterijtest faalt (een stil scherm tekent, of de gps blijft aan)";rm -f .release.lock;exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/androidtest.js http://localhost:8777/test.html | tail -12 || { kill $(cat /tmp/rel_http.pid);echo "✗ Android-test faalt";exit 1; }
  NODE_PATH=/tmp/pp/node_modules:$(npm root -g) node src/tests/i18ntest.js http://localhost:8777/test.html | tail -6 || { kill $(cat /tmp/rel_http.pid);echo "✗ vertaaltest faalt (ontbrekende vertalingen)";exit 1; }
  kill $(cat /tmp/rel_http.pid) 2>/dev/null || true
else echo "✗ de browsertests kunnen hier niet draaien (geen puppeteer in /tmp/pp). Niets live gezet. Enkel met ZONDER_TESTS=1 en een goede reden ga je toch door.";[ "$ZONDER_TESTS" = 1 ] || exit 1;fi
git add -A src tools .github RELEASE.md .gitignore index.html sw.js sug.json sug sug-ids.json sug-api.json site installeer native manifest.webmanifest
git commit -qm "$MSG"
REMOTE_HEAD=$(git ls-remote origin refs/heads/main | cut -f1)
git fetch -q origin main 2>/dev/null || true
git merge-base --is-ancestor "$REMOTE_HEAD" HEAD 2>/dev/null || { echo "✗ main is tijdens de release verschoven. Draai tools/release.sh opnieuw.";git reset -q --soft HEAD~1;exit 1; }
git -c push.negotiate=true push -q origin HEAD:main
echo "✓ live: $(git log --oneline -1)"
tools/deploy-domains.sh 2>&1 | grep -v "negotiat\|acknowledg" || echo "✗ eigen domeinen niet bijgewerkt (main is wel live)"
