# Blijft Skovra zichzelf?

Jonah (26/12): "Over de gehele lijn moet er een controle lopen dat we niet te veel op Strava of iemand anders gaan lijken",
"Die controle moet bij elke aanpassing lopen, niet enkel nu" en "Onze focus moet duidelijk zijn".

Vertrouwde gewoontes mogen blijven: een loper moet knoppen meteen begrijpen. Het geheel moet duidelijk Skovra zijn.

## Vragen per scherm, in deze volgorde
1. **Trail.** Ziet een nieuwe loper meteen dat dit over trail gaat (natuur, klim, onverhard, nieuwe paden) en niet over gewoon lopen? Een scherm zonder trailinhoud, zoals Taal of Inloggen, krijgt hier "nvt".
2. **Afgedekt logo.** Dek naam en logo af. Zou iemand denken dat dit Strava, Komoot, AllTrails, Garmin Connect of een andere app is? Kijk naar het geheel: volgorde, kleur, iconen en woorden samen. Eén gelijkenis is gewoon, drie op hetzelfde scherm is te veel.
3. **Klim en pad voor tempo.** Staan klim, ondergrond of nieuw pad voor tempo?
4. **Oranje.** Oranje (`--acc`) is enkel het pad en je opname: routelijn, plek op de kaart, klim en ondergrond in cijfers, de opnameknop in het menu. Knoppen, keuzes, menu en links zijn crème (`--knop`, tekst `--knopt`), groepen op de kaart bosgroen (Jonah koos dit op 26/12). Nooit #FC5200 of #FC4C02 buiten het Strava-logo, de knop naar Strava en een link ernaartoe.
5. **Eigen woorden.** Skov, Bos, Lopers, Run, Zelf lopen, Klim. Geen woorden van anderen (lijst in `woorden.txt`, de controle zoekt ze zelf).
6. **Merken van anderen.** Strava-logo ongewijzigd, nooit groter of opvallender dan Skovra, nooit de indruk dat Strava achter de app staat. Terug naar een run op Strava heet "View on Strava".

## Waaraan je anderen herkent
| App | Dit samen maakt een scherm van hen |
|---|---|
| Strava | Fel oranje op wit of zwart. Balk Home, Maps, Record, Groups, You. Kaartje: foto, naam en datum, titel, afstand/tempo/tijd, kaart, duim en reactie. Grote ronde oranje opnameknop. Segmenten, kronen, trofeeën, reeksen, kudos. |
| Komoot | Groen. Woorden Tour en Highlight, balken met wegtypes en ondergrond, foto's van plekken langs de route, verzamelingen. |
| AllTrails | Groen op wit. Lijst van grote foto's met sterren, reviews en moeilijkheid. |
| Garmin Connect | Blauw en zwart. Tegels met ringen en meters, dagcijfers, badges met punten. |
| Outdooractive, Wikiloc | Lijst met foto, sterren, moeilijkheid en auteur. |
| Relive | Film die de lijn over een 3D-kaart volgt, met foto's onderweg. |
| sente.bike | Lussen maken voor trail en MTB. Onze oude naam: nergens tonen. |

Ziet een app er later anders uit, pas dan deze tabel aan.

## Zo loopt de controle
1. `node tools/eigen.js` maakt beelden van de versie op `main` en van jouw versie, en zet elk scherm dat veranderde naast het vorige, plus altijd de zes hoofdschermen. Ze schrijft `tools/eigen/oordeel.json` met een leeg oordeel per scherm.
2. Bekijk elk blad echt. Vul per scherm in: `trail` (waaraan zie je het, of "nvt"), `lijkt_op` ("niets", of de app en waarom) en `oordeel` ("goed" of "aanpassen").
3. `node tools/eigen.js --check` laat pas door als elk scherm "goed" heeft en de code sindsdien niet veranderde. `tools/release.sh` draait dit en stopt anders.

Nieuw scherm of nieuw blad? Zet het ook in `src/tests/beeldronde.js`, anders ziet niemand het. De controle meldt een nieuw blad dat daar ontbreekt.
Liefst kijkt iemand anders dan wie het bouwde. Een grote wijziging aan kleur of indeling ziet Jonah eerst als beeld.
