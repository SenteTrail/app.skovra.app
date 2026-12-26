// Supabase Edge Function "routes-api": alleen-lezen API waarmee partners Skovra-suggesties tonen.
// Verify JWT: UIT (partners hebben een eigen sleutel, zie supabase-partner-api.sql). Geen extra secrets nodig.
// Optioneel: API_DATA_URL (standaard https://app.skovra.app/) en API_MONTH_CAP (standaard 100000 aanvragen per maand, alle partners samen).
//
// GET /v1/regions                                 streken
// GET /v1/routes?country=BE&q=spa&max_km=20 ...   zoeken
// GET /v1/routes/{id}  ·  {id}.geojson  ·  {id}.gpx
//     &fields=name,distance_km                    enkel die velden; veiligheid, status, bron en link gaan altijd mee
// GET /v1/embed?key=...&region=...&limit=3        meerdere routes voor het inbouwblok, zelfde filters als zoeken
// GET /v1/embed/{id}?key=...                      voor het inbouwblok (site/embed/v1.js), enkel met een site-sleutel
//
// Wat er NOOIT in komt: accounts, runs, profielen, Jonahs eigen routes (routes.js), community-routes en wedstrijdparcoursen.
// De bron is sug-api.json en sug/<streek>.json; elk antwoord wordt veld voor veld opgebouwd.
// Elke route draagt haar waarschuwingen in elk formaat. Lukt de controle op verborgen routes niet, dan geven we niets (503).

const DATA = Deno.env.get("API_DATA_URL") || "https://app.skovra.app/";
const APP = "https://app.skovra.app/";
const CAP = Number(Deno.env.get("API_MONTH_CAP")) || 100000;
const DB = Deno.env.get("SUPABASE_URL") + "/rest/v1/rpc/";
const DBKEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

type Lang = "nl" | "en" | "fr" | "de";
type T4 = [string, string, string, string]; // nl, en, fr, de
const LANGS: Lang[] = ["nl", "en", "fr", "de"];
const tr = (x: T4, l: Lang) => x[LANGS.indexOf(l)];
class Err extends Error { constructor(public status: number, public code: string, msg: string, public extra: Record<string, unknown> = {}, public retry = 0) { super(msg); } }

// ---------- teksten ----------
const LEVEL = ["beginner", "trail", "expert", "extreme"];
const LEVELT: T4[] = [["Beginner", "Beginner", "Débutant", "Einsteiger"], ["Trail", "Trail", "Trail", "Trail"], ["Expert", "Expert", "Expert", "Experte"], ["Extreem", "Extreme", "Extrême", "Extrem"]];
const STATUS: Record<string, T4> = {
  suggestion: ["Skovra-suggestie: automatisch berekend, nog niet gecheckt", "Skovra suggestion: calculated automatically, not checked yet", "Suggestion Skovra : calculée automatiquement, pas encore vérifiée", "Skovra-Vorschlag: automatisch berechnet, noch nicht geprüft"],
  checked: ["Gecheckt door Skovra", "Checked by Skovra", "Vérifié par Skovra", "Von Skovra geprüft"],
};
// Waarschuwingen uit de routegegevens: [patroon, code, ernst, vertalingen]. $1, $2 = de getallen uit de tekst.
type Sev = "stop" | "high" | "info";
const W: [RegExp, string, Sev, T4][] = [
  [/^Afgeraden: klimwerk \(T(\d)\) over ([\d.]+) km/, "climbing", "stop", ["Afgeraden: klimwerk (T$1) over $2 km. Lopen is daar wellicht niet mogelijk; klimervaring en vaak materiaal nodig. Op eigen risico.", "Not recommended: climbing (T$1) for $2 km. Running is probably not possible there; climbing experience and often gear needed. At your own risk.", "Déconseillé : escalade (T$1) sur $2 km. Courir n'y est sans doute pas possible ; expérience d'escalade et souvent du matériel nécessaires. À vos risques.", "Nicht empfohlen: Kletterei (T$1) auf $2 km. Laufen ist dort wohl nicht möglich; Klettererfahrung und oft Material nötig. Auf eigenes Risiko."]],
  [/^Afgeraden: via ferrata over ([\d.]+) km/, "via_ferrata", "stop", ["Afgeraden: via ferrata over $1 km. Enkel met klettersteigset, helm en ervaring; lopen is daar niet mogelijk. Op eigen risico.", "Not recommended: via ferrata for $1 km. Only with a via ferrata set, helmet and experience; running is not possible there. At your own risk.", "Déconseillé : via ferrata sur $1 km. Uniquement avec un set de via ferrata, un casque et de l'expérience ; impossible d'y courir. À vos risques.", "Nicht empfohlen: Klettersteig auf $1 km. Nur mit Klettersteigset, Helm und Erfahrung; Laufen ist dort nicht möglich. Auf eigenes Risiko."]],
  [/^Gletsjer over ([\d.]+) m/, "glacier", "high", ["Gletsjer over $1 m: enkel met gletsjeruitrusting (touw, stijgijzers, pickel) en ervaring, spleetgevaar. Afgeraden zonder gids.", "Glacier for $1 m: only with glacier gear (rope, crampons, ice axe) and experience, crevasse danger. Not recommended without a guide.", "Glacier sur $1 m : uniquement avec équipement (corde, crampons, piolet) et expérience, risque de crevasses. Déconseillé sans guide.", "Gletscher auf $1 m: nur mit Ausrüstung (Seil, Steigeisen, Pickel) und Erfahrung, Spaltengefahr. Ohne Bergführer nicht empfohlen."]],
  [/^Moeilijk alpien pad \(T(\d)\) over ([\d.]+) km/, "alpine_difficult", "high", ["Moeilijk alpien pad (T$1) over $2 km: klauterwerk met handen, blootgestelde passages, alpiene ervaring en vaste tred nodig.", "Demanding alpine path (T$1) for $2 km: scrambling with hands, exposed passages, alpine experience and sure-footedness needed.", "Sentier alpin difficile (T$1) sur $2 km : passages avec les mains, exposés, expérience alpine et pied sûr nécessaires.", "Schwieriger alpiner Weg (T$1) auf $2 km: Kraxeln mit Händen, ausgesetzte Passagen, alpine Erfahrung und Trittsicherheit nötig."]],
  [/^Alpien pad \(T(\d)\) over ([\d.]+) km/, "alpine", "high", ["Alpien pad (T$1) over $2 km: soms handen nodig, steil en blootgesteld, vast ter been en zonder hoogtevrees.", "Alpine path (T$1) for $2 km: hands sometimes needed, steep and exposed, sure-footed and free from vertigo.", "Sentier alpin (T$1) sur $2 km : mains parfois nécessaires, raide et exposé, pied sûr et sans vertige.", "Alpiner Weg (T$1) auf $2 km: teils Hände nötig, steil und ausgesetzt, trittsicher und schwindelfrei."]],
  [/^Afsluiting volgens OpenStreetMap: Afgesloten in de winter/, "closure", "high", ["Afgesloten in de winter (OpenStreetMap). Kijk voor vertrek na of de route open is.", "Closed in winter (OpenStreetMap). Check that the route is open before you go.", "Fermé en hiver (OpenStreetMap). Vérifiez que l'itinéraire est ouvert avant de partir.", "Im Winter gesperrt (OpenStreetMap). Vor dem Start prüfen, ob die Route offen ist."]],
  [/^Afsluiting volgens OpenStreetMap: Afgesloten bij sneeuw/, "closure", "high", ["Afgesloten bij sneeuw (OpenStreetMap). Kijk voor vertrek na of de route open is.", "Closed when there is snow (OpenStreetMap). Check that the route is open before you go.", "Fermé en cas de neige (OpenStreetMap). Vérifiez que l'itinéraire est ouvert avant de partir.", "Bei Schnee gesperrt (OpenStreetMap). Vor dem Start prüfen, ob die Route offen ist."]],
  [/^Afsluiting volgens OpenStreetMap: Afgesloten van (\d+ [a-z]+) tot (\d+ [a-z]+)/, "closure", "high", ["Afgesloten van $1 tot $2 (OpenStreetMap). Kijk voor vertrek na of de route open is.", "Closed from $1 to $2 (OpenStreetMap). Check that the route is open before you go.", "Fermé de $1 à $2 (OpenStreetMap). Vérifiez que l'itinéraire est ouvert avant de partir.", "Gesperrt von $1 bis $2 (OpenStreetMap). Vor dem Start prüfen, ob die Route offen ist."]],
  [/^Afsluiting volgens OpenStreetMap: Enkel open van zonsopgang tot zonsondergang/, "daylight_only", "high", ["Een stuk is enkel open van zonsopgang tot zonsondergang (OpenStreetMap).", "One section is only open from sunrise to sunset (OpenStreetMap).", "Un tronçon n'est ouvert que du lever au coucher du soleil (OpenStreetMap).", "Ein Abschnitt ist nur von Sonnenaufgang bis Sonnenuntergang geöffnet (OpenStreetMap)."]],
  [/^Afsluiting volgens OpenStreetMap: Afgesloten van (\d+:\d\d) tot (\d+:\d\d)/, "closed_hours", "high", ["Een stuk is afgesloten van $1 tot $2 uur (OpenStreetMap).", "One section is closed from $1 to $2 (OpenStreetMap).", "Un tronçon est fermé de $1 à $2 (OpenStreetMap).", "Ein Abschnitt ist von $1 bis $2 Uhr gesperrt (OpenStreetMap)."]],
  [/^Betalend duingebied \((Noordhollands Duinreservaat)\)/, "access_fee", "high", ["Betalend duingebied ($1): Duinkaart van PWN nodig.", "Paid dune area ($1): a Duinkaart ticket from PWN is required.", "Zone de dunes payante ($1) : billet Duinkaart de PWN obligatoire.", "Kostenpflichtiges Dünengebiet ($1): Duinkaart von PWN erforderlich."]],
  [/^Betalend duingebied \((Amsterdamse Waterleidingduinen)\)/, "access_fee", "high", ["Betalend duingebied ($1): toegangskaart van Waternet nodig, enkel overdag open.", "Paid dune area ($1): an entry ticket from Waternet is required, open in the daytime only.", "Zone de dunes payante ($1) : billet d'entrée de Waternet obligatoire, ouvert en journée uniquement.", "Kostenpflichtiges Dünengebiet ($1): Eintrittskarte von Waternet erforderlich, nur tagsüber geöffnet."]],
  [/^Nationaal Park De Hoge Veluwe: betalende toegang/, "access_fee", "high", ["Nationaal Park De Hoge Veluwe: betalende toegang en vaste openingstijden.", "De Hoge Veluwe National Park: paid entry and fixed opening hours.", "Parc national De Hoge Veluwe : entrée payante et horaires fixes.", "Nationalpark De Hoge Veluwe: kostenpflichtiger Eintritt und feste Öffnungszeiten."]],
  [/^Door natuurgebied: blijf op de paden/, "nature_area", "info", ["Door natuurgebied: blijf op de paden en volg de borden. Veel natuurgebieden zijn enkel overdag open.", "Through a nature area: stay on the paths and follow the signs. Many nature areas are only open in the daytime.", "En zone naturelle : restez sur les sentiers et suivez les panneaux. Beaucoup de zones naturelles ne sont ouvertes qu'en journée.", "Durch ein Naturgebiet: auf den Wegen bleiben und Schilder beachten. Viele Naturgebiete sind nur tagsüber geöffnet."]],
  [/^Afsluiting volgens OpenStreetMap: Tijdelijk/, "closure", "high", ["Een stuk is op bepaalde momenten afgesloten (OpenStreetMap). Kijk voor vertrek na of de route open is.", "One section is closed at certain times (OpenStreetMap). Check that the route is open before you go.", "Un tronçon est fermé à certains moments (OpenStreetMap). Vérifiez que l'itinéraire est ouvert avant de partir.", "Ein Abschnitt ist zeitweise gesperrt (OpenStreetMap). Vor dem Start prüfen, ob die Route offen ist."]],
  [/^Pad op het terrein nauwelijks zichtbaar over ([\d.]+) km/, "path_barely_visible", "high", ["Pad op het terrein nauwelijks zichtbaar over $1 km: goede navigatie en ervaring nodig.", "Path barely visible on the ground for $1 km: good navigation and experience needed.", "Sentier à peine visible sur $1 km : bonne navigation et expérience nécessaires.", "Weg im Gelände auf $1 km kaum sichtbar: gute Navigation und Erfahrung nötig."]],
  [/^Graad onbekend over ([\d.]+) km/, "grade_unknown", "high", ["Graad onbekend over $1 km bergpad: niet ingeschaald, reken op ruw en mogelijk alpien terrein.", "Grade unknown for $1 km of mountain path: not graded, expect rough and possibly alpine terrain.", "Difficulté inconnue sur $1 km de sentier de montagne : non coté, terrain rude et peut-être alpin.", "Schwierigkeit auf $1 km Bergweg unbekannt: nicht bewertet, raues und evtl. alpines Gelände."]],
  [/^Veeleisend bergpad \(T(\d)\) over ([\d.]+) km/, "mountain_path", "info", ["Veeleisend bergpad (T$1) over $2 km: vast ter been, soms handen nodig.", "Demanding mountain path (T$1) for $2 km: sure-footed, hands sometimes needed.", "Sentier de montagne exigeant (T$1) sur $2 km : pied sûr, mains parfois nécessaires.", "Anspruchsvoller Bergweg (T$1) auf $2 km: trittsicher, teils Hände nötig."]],
  [/^Pad slecht zichtbaar over ([\d.]+) km/, "path_hard_to_see", "info", ["Pad slecht zichtbaar over $1 km: navigatie nodig.", "Path hard to see for $1 km: navigation needed.", "Sentier peu visible sur $1 km : navigation nécessaire.", "Weg auf $1 km schlecht sichtbar: Navigation nötig."]],
  [/^Hooggebergte tot (\d+) m/, "high_mountain", "info", ["Hooggebergte tot $1 m: weer slaat snel om, sneeuw tot laat in het seizoen.", "High mountains up to $1 m: weather changes fast, snow until late in the season.", "Haute montagne jusqu'à $1 m : la météo change vite, neige tard dans la saison.", "Hochgebirge bis $1 m: Wetter schlägt schnell um, Schnee bis spät in die Saison."]],
  [/^Rotsranden of steile wanden langs het pad/, "cliffs", "info", ["Rotsranden of steile wanden langs het pad.", "Rock edges or steep drops along the path.", "Bords rocheux ou parois raides le long du sentier.", "Felskanten oder steile Wände am Weg."]],
  [/^Oversteek drukke weg/, "road_crossing", "info", ["Je steekt een drukke weg over.", "Crosses a busy road.", "Traverse une route fréquentée.", "Quert eine stark befahrene Straße."]],
  [/^Hier rijden ook mountainbikers \(bewegwijzerde mtb-route over ([\d.]+) km\)/, "mountain_bikes", "info", ["Hier rijden ook mountainbikers (bewegwijzerde mtb-route over $1 km).", "Mountain bikers ride here too (waymarked mountain bike route for $1 km).", "Des vététistes passent aussi ici (parcours VTT balisé sur $1 km).", "Hier fahren auch Mountainbiker (markierte MTB-Route auf $1 km)."]],
  // onder 200 m kan niet kloppen (de controle meldt pas vanaf 200 m): dan zonder getal
  [/^Deels over een privéweg over ongeveer (?:\d{1,2}|1\d\d) m /, "private_road", "high", ["Deels over een privéweg (OpenStreetMap). Of je er te voet mag, hangt af van de eigenaar: volg de borden ter plaatse.", "Partly on a private road (OpenStreetMap). Whether you may go on foot depends on the owner: follow the signs on site.", "En partie sur un chemin privé (OpenStreetMap). Le passage à pied dépend du propriétaire : suivez les panneaux sur place.", "Teilweise auf einem Privatweg (OpenStreetMap). Ob man zu Fuß durchdarf, hängt vom Eigentümer ab: Schilder vor Ort beachten."]],
  [/^Deels over een privéweg over ongeveer (\d+) m /, "private_road", "high", ["Over ongeveer $1 m op een privéweg (OpenStreetMap). Of je er te voet mag, hangt af van de eigenaar: volg de borden ter plaatse.", "About $1 m on a private road (OpenStreetMap). Whether you may go on foot depends on the owner: follow the signs on site.", "Environ $1 m sur un chemin privé (OpenStreetMap). Le passage à pied dépend du propriétaire : suivez les panneaux sur place.", "Etwa $1 m auf einem Privatweg (OpenStreetMap). Ob man zu Fuß durchdarf, hängt vom Eigentümer ab: Schilder vor Ort beachten."]],
  [/^Steile afdalingen/, "steep_descents", "info", ["Steile afdalingen (meer dan 20%).", "Steep descents (over 20%).", "Descentes raides (plus de 20 %).", "Steile Abstiege (über 20 %)."]],
  [/^Lange afgelegen stukken/, "remote", "info", ["Lange afgelegen stukken: neem water en een telefoon mee.", "Long remote stretches: bring water and a phone.", "Longs tronçons isolés : emportez de l'eau et un téléphone.", "Lange abgelegene Abschnitte: Wasser und Telefon mitnehmen."]],
];
const X: Record<string, [Sev, T4]> = {
  closed_now: ["stop", ["Nu gesloten: een deel van deze route is in deze periode afgesloten (open van $1 tot $2).", "Closed now: part of this route is closed at this time of year (open from $1 to $2).", "Actuellement fermé : une partie de cet itinéraire est fermée en cette période (ouvert de $1 à $2).", "Zurzeit gesperrt: Ein Teil dieser Route ist in dieser Zeit geschlossen (offen von $1 bis $2)."]],
  seasonal_closure: ["high", ["Een deel van deze route is enkel open van $1 tot $2.", "Part of this route is only open from $1 to $2.", "Une partie de cet itinéraire n'est ouverte que de $1 à $2.", "Ein Teil dieser Route ist nur von $1 bis $2 geöffnet."]],
  hunting_today: ["stop", ["Vandaag gesloten wegens jacht. Lopen is verboden in het afgesloten gebied.", "Closed today because of hunting. Running is not allowed in the closed area.", "Fermé aujourd'hui pour cause de chasse. Il est interdit de courir dans la zone fermée.", "Heute wegen Jagd gesperrt. Laufen ist im gesperrten Gebiet verboten."]],
  hunting: ["high", ["Gesloten wegens jacht op: $1. Ook op andere dagen kan er gejaagd worden: volg de borden.", "Closed because of hunting on: $1. Hunting can take place on other days too: follow the signs.", "Fermé pour cause de chasse le : $1. La chasse peut avoir lieu d'autres jours : suivez les panneaux.", "Wegen Jagd gesperrt am: $1. Auch an anderen Tagen kann gejagt werden: Schilder beachten."]],
  hunting_outdated: ["high", ["De jachtkalender is niet recent bijgewerkt. Kijk zelf na of de route open is.", "The hunting calendar has not been updated recently. Check for yourself that the route is open.", "Le calendrier de chasse n'a pas été mis à jour récemment. Vérifiez vous-même que l'itinéraire est ouvert.", "Der Jagdkalender wurde nicht kürzlich aktualisiert. Bitte selbst prüfen, ob die Route offen ist."]],
  reported: ["high", ["Lopers meldden onlangs een afsluiting of gevaar op deze route. Bekijk de route in Skovra voor je vertrekt.", "Runners recently reported a closure or danger on this route. Check the route in Skovra before you go.", "Des coureurs ont récemment signalé une fermeture ou un danger. Consultez l'itinéraire dans Skovra avant de partir.", "Laufende haben kürzlich eine Sperrung oder Gefahr gemeldet. Vor dem Start die Route in Skovra ansehen."]],
  // water en moeilijke stukken: zelfde regels als "Dit kom je tegen" in de app (src/rivier.js). Nooit zeggen dat een oversteek veilig is.
  river_crossing: ["high", ["Door een rivier zonder brug op de kaart: $1 keer$2. Hoe diep het water is, weten we niet. Staat het hoog, keer dan om of zoek een brug.", "River crossings with no bridge on the map: $1$2. We don't know how deep the water is. If it is high, turn back or look for a bridge.", "Rivière à traverser sans pont sur la carte : $1 fois$2. Nous ne connaissons pas la profondeur. Si l'eau est haute, faites demi-tour ou cherchez un pont.", "Fluss ohne Brücke auf der Karte zu queren: $1 Mal$2. Wie tief das Wasser ist, wissen wir nicht. Bei hohem Wasser umkehren oder eine Brücke suchen."]],
  ford: ["high", ["Doorwaadplaatsen: $1. Het pad gaat er door het water. Na veel regen kan dat diep zijn.", "Fords: $1. The path goes through the water there. After heavy rain it can be deep.", "Passages à gué : $1. Le sentier y passe dans l'eau. Après de fortes pluies, cela peut être profond.", "Furten: $1. Der Weg führt dort durchs Wasser. Nach viel Regen kann es tief sein."]],
  small_streams: ["info", ["Kleine beekjes zonder brug: $1. Na veel regen kan er veel meer water staan.", "Small streams without a bridge: $1. After heavy rain there can be much more water.", "Petits ruisseaux sans pont : $1. Après de fortes pluies, il peut y avoir beaucoup plus d'eau.", "Kleine Bäche ohne Brücke: $1. Nach viel Regen kann deutlich mehr Wasser fließen."]],
  difficult_path: ["high", ["Moeilijke stukken: $1 (bergpad vanaf T4, kabels of pad zonder zichtbaar spoor).", "Difficult sections: $1 (mountain path T4 or above, cables, or no visible trail).", "Passages difficiles : $1 (sentier de montagne dès T4, câbles ou sentier sans trace visible).", "Schwierige Abschnitte: $1 (Bergweg ab T4, Seile oder Weg ohne sichtbare Spur)."]],
  hazards_unchecked: ["high", ["We konden niet nakijken of deze route door een rivier of over moeilijke stukken gaat. Kijk zelf op de kaart.", "We could not check whether this route crosses a river or has difficult sections. Check the map yourself.", "Nous n'avons pas pu vérifier si cet itinéraire traverse une rivière ou des passages difficiles. Consultez vous-même la carte.", "Wir konnten nicht prüfen, ob diese Route durch einen Fluss oder über schwierige Abschnitte führt. Bitte selbst auf der Karte nachsehen."]],
  surface_uncertain: ["info", ["De ondergrond is voor $1% van de route niet bekend.", "The surface is unknown for $1% of the route.", "La surface est inconnue sur $1 % de l'itinéraire.", "Der Untergrund ist für $1 % der Route unbekannt."]],
};
const MONTHS = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
// "1 november" uit de Nederlandse tekst in de gevraagde taal
const dayMonth = (s: string, l: Lang) => { const [d, m] = s.split(" "), i = MONTHS.indexOf(m); return i < 0 ? s : new Date(Date.UTC(2026, i, +d)).toLocaleDateString(l, { day: "numeric", month: "long", timeZone: "UTC" }); };
const fill = (s: string, a: string[]) => s.replace(/\$(\d)/g, (_, i) => a[+i - 1] ?? "");

// Gaat altijd mee, een partner kan dit niet weglaten
const NOTICE: T4 = ["Lopen is op eigen risico. Niet elk gevaar staat op de kaart: volg de borden ter plaatse.", "Run at your own risk. Not every hazard is on the map: follow the signs on site.", "Vous courez à vos propres risques. Tous les dangers ne sont pas sur la carte : suivez les panneaux sur place.", "Laufen auf eigene Gefahr. Nicht jede Gefahr steht auf der Karte: Schilder vor Ort beachten."];

// ---------- gegevens ----------
// deno-lint-ignore no-explicit-any
type Any = any;
const DAY = (d = new Date()) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" });
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const ISO: Record<string, string> = { "België": "BE", "Nederland": "NL", "Luxemburg": "LU", "Frankrijk": "FR", "Duitsland": "DE", "Spanje": "ES", "Italië": "IT", "Oostenrijk": "AT", "Zwitserland": "CH", "Noorwegen": "NO", "Zweden": "SE", "Finland": "FI", "Denemarken": "DK", "Verenigd Koninkrijk": "GB", "Ierland": "IE", "Slovenië": "SI", "Portugal": "PT", "Tsjechië": "CZ", "Litouwen": "LT", "Letland": "LV", "Estland": "EE", "IJsland": "IS", "Bulgarije": "BG", "Griekenland": "GR", "Polen": "PL", "Roemenië": "RO", "Andorra": "AD", "Kroatië": "HR", "Montenegro": "ME", "Slowakije": "SK", "Liechtenstein": "LI", "Hongarije": "HU", "Servië": "RS", "Bosnië en Herzegovina": "BA", "Bosnië": "BA", "Albanië": "AL", "Noord-Macedonië": "MK", "Turkije": "TR", "Cyprus": "CY", "Malta": "MT", "Monaco": "MC", "San Marino": "SM" };

const land = (c: string, l: Lang) => ISO[c] ? new Intl.DisplayNames([l], { type: "region" }).of(ISO[c])! : c;
// Namen in de gevraagde taal: enkel het voegwoord, "Rond" en het land veranderen, de plaatsnamen zelf blijven zoals op de kaart
const EN: T4 = [" en ", " and ", " et ", " und "], ROND: T4 = ["Rond ", "Around ", "Autour de ", "Rund um "];
const nameOf = (r: Any, l: Lang): string => r.nn?.length ? r.nn.join(tr(EN, l)) : r.ro ? tr(ROND, l) + r.ro : r.n;
const placeOf = (r: Any, l: Lang) => { const p = String(r.w).split(", "), c = p.pop()!; return [...p, land(c, l)].join(", "); };
const regionOf = (g: Any, l: Lang): string => l !== "nl" && g.t ? g.t[["fr", "en", "de"].indexOf(l)] : g.n;

async function getJson(url: string, init?: RequestInit) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(url + " " + r.status);
  return await r.json();
}
const rpc = (fn: string, body: unknown) => getJson(DB + fn, { method: "POST", headers: { apikey: DBKEY, Authorization: "Bearer " + DBKEY, "Content-Type": "application/json" }, body: JSON.stringify(body) });
// Kleine cache: na ttl opnieuw ophalen; lukt dat niet, dan nog tot max de vorige versie gebruiken.
function cached<V>(ttl: number, max: number, load: (k: string) => Promise<V>, keep = 6) {
  const m = new Map<string, { t: number; v: V }>(), busy = new Map<string, Promise<V>>();
  return async (k = ""): Promise<V> => {
    const c = m.get(k), age = c ? Date.now() - c.t : Infinity;
    if (c && age < ttl) return c.v;
    if (!busy.has(k)) busy.set(k, load(k).finally(() => busy.delete(k)));
    try {
      const v = await busy.get(k)!;
      m.delete(k); m.set(k, { t: Date.now(), v });
      while (m.size > keep) m.delete(m.keys().next().value!);
      return v;
    } catch (e) {
      if (c && age < max) return c.v;
      console.error(e); throw new Err(503, "unavailable", "Route data is temporarily unavailable. Try again in a minute.", {}, 60);
    }
  };
}
const L4 = new Map<string, string>(), land4 = (c: string) => { if (!L4.has(c)) L4.set(c, LANGS.map((l) => land(c, l)).join(" ")); return L4.get(c)!; };
const index = cached(10 * 60e3, 6 * 3600e3, async () => {
  const j = await getJson(DATA + "sug-api.json");
  const reg = new Map<string, Any>(j.regions.map((r: Any) => [r.id, r]));
  // alleen berekende suggesties: hun id begint altijd met s + 10 hextekens
  const routes = j.routes.filter((r: Any) => /^s[0-9a-f]{10}$/.test(r.id));
  for (const r of routes) { const g = reg.get(r.r); r.q = " " + norm([r.n, r.w, g?.n, g?.k, g?.t?.join(" "), "and et und", land4(r.c)].join(" ")); }
  // vanaf versie 2 staan water en moeilijke stukken erin; ontbreken ze daar bij een route, dan is die niet nagekeken
  if (j.v >= 2) for (const r of routes) r.nk = !r.wt || r.gk === undefined;
  return { reg, routes, by: new Map<string, Any>(routes.map((r: Any) => [r.id, r])) };
});
const region = cached(10 * 60e3, 6 * 3600e3, async (k) => new Map<string, Any>((await getJson(DATA + (k === "ardennen" ? "sug.json" : "sug/" + k + ".json"))).map((r: Any) => [r.id, r])));
const flags = cached(5 * 60e3, 3600e3, async () => { const f = await rpc("api_route_flags", {}); return { hidden: new Set<string>(f.hidden), checked: new Set<string>(f.checked), reported: new Set<string>(f.reported) }; });
type Flags = Awaited<ReturnType<typeof flags>>;

function decode(p: string) {
  const o: number[][] = [], v = [0, 0, 0];
  for (let i = 0; i < p.length;) {
    for (let k = 0; k < 3; k++) { let b, sh = 0, r = 0; do { b = p.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); v[k] += r & 1 ? ~(r >> 1) : r >> 1; }
    o.push([v[1] / 1e5, v[0] / 1e5, v[2]]); // lengte, breedte, hoogte (volgorde van GeoJSON)
  }
  return o;
}
const hav = (a: number[], b: number[]) => { const t = Math.PI / 180, h = Math.sin((b[0] - a[0]) * t / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin((b[1] - a[1]) * t / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); };

// ---------- veiligheid: zelfde regels als alpInfo, clShut, jachtD en riskGate in src.html ----------
const alp = (r: Any) => ({ g: +(r.alp?.g) || 0, vf: +(r.alp?.vf) || 0, gl: +r.glac || 0 });
const extreme = (r: Any) => { const a = alp(r); return a.g >= 5 || a.vf > 0 || a.gl > 0; };
const levelOf = (r: Any) => extreme(r) ? 3 : alp(r).g === 4 ? Math.max(2, r.lvl) : r.lvl;
const shut = (c: Any, m: number) => { const [a, b] = c.open; return a <= b ? m < a || m > b : m < a && m > b; };
function safety(r: Any, f: Flags, l: Lang) {
  const today = DAY(), mon = +today.slice(5, 7), out: { code: string; severity: Sev; text: string }[] = [];
  const add = (code: string, a: string[] = []) => out.push({ code, severity: X[code][0], text: fill(tr(X[code][1], l), a) });
  const mn = (n: number) => new Date(Date.UTC(2026, n - 1, 15)).toLocaleDateString(l, { month: "long", timeZone: "UTC" });
  const cl: Any[] = r.cl || [], now = cl.filter((c) => shut(c, mon));
  const seen = new Set<string>();
  for (const c of [...now, ...cl]) { const k = c.open.join(); if (!seen.has(k)) { seen.add(k); add(now.includes(c) ? "closed_now" : "seasonal_closure", [mn(c.open[0]), mn(c.open[1])]); } }
  const days: string[] = (r.jacht?.d || []).filter((d: string) => d >= today).sort(), hunt = days[0] === today;
  if (hunt) add("hunting_today");
  if (days.length > +hunt) add("hunting", [days.slice(+hunt, 10).map((d) => new Date(d + "T12:00:00Z").toLocaleDateString(l, { day: "numeric", month: "short", timeZone: "UTC" })).join(", ") + (days.length > 10 ? " …" : "")]);
  if (r.jacht && Date.parse(today) - Date.parse(r.jacht.upd) > 3 * 864e5) add("hunting_outdated");
  if (f.reported.has(r.id)) add("reported");
  for (const w of r.warn as string[]) {
    const x = W.find((x) => x[0].test(w));
    // onbekende waarschuwing: nooit weglaten, dan maar in het Nederlands
    if (!x) { out.push({ code: "other", severity: "high", text: w }); continue; }
    const m = w.match(x[0])!.slice(1).map((n) => dayMonth(n, l)).map((n) => /\./.test(n) && l !== "en" ? n.replace(".", ",") : n);
    out.push({ code: x[1], severity: x[2], text: fill(tr(x[3], l), m) });
  }
  const [riv, ford, beek] = r.wt || [0, 0, 0];
  if (r.nk) add("hazards_unchecked");
  if (riv) add("river_crossing", [String(riv), r.rn ? " (" + r.rn.slice(0, 3).join(", ") + (r.rn.length > 3 ? " …" : "") + ")" : ""]);
  if (ford) add("ford", [String(ford)]);
  if (beek) add("small_streams", [String(beek)]);
  // staat het al preciezer in een andere waarschuwing (graad of zichtbaarheid), dan niet nog eens
  if (r.gk && !out.some((w) => /^(climbing|via_ferrata|alpine|alpine_difficult|path_barely_visible|path_hard_to_see)$/.test(w.code))) add("difficult_path", [String(r.gk)]);
  if (r.unk > .3) add("surface_uncertain", [String(Math.round(r.unk * 100))]);
  const O = { stop: 0, high: 1, info: 2 };
  out.sort((a, b) => O[a.severity] - O[b.severity]);
  return { warnings: out, closed_now: now.length > 0 || hunt, hunting_days: days, gate: out.some((w) => w.severity === "stop") };
}

// ---------- antwoord opbouwen: enkel deze velden gaan naar buiten ----------
const link = (id: string) => APP + "#route-" + id;
const HUNT = { text: "Service public de Wallonie (DNF)", url: "https://chasseonweb.be/" };
const attribution = (r?: Any) => ({
  required: "© OpenStreetMap contributors", url: "https://www.openstreetmap.org/copyright", license: "ODbL 1.0", license_url: "https://opendatacommons.org/licenses/odbl/1-0/",
  also: [{ text: "Route: Skovra", url: "https://skovra.app/" }, { text: "© Mapterhorn", url: "https://mapterhorn.com/" }, ...(!r || r.jacht ? [HUNT] : [])],
});
function summary(r: Any, f: Flags, l: Lang, reg: Map<string, Any>) {
  const s = safety(r, f, l), lv = levelOf(r), st = f.checked.has(r.id) ? "checked" : "suggestion", g = reg.get(r.r);
  return {
    id: r.id, name: nameOf(r, l), place: placeOf(r, l), country: ISO[r.c] || null, country_name: land(r.c, l),
    region: { id: r.r, name: g ? regionOf(g, l) : r.r },
    distance_km: r.d, climb_m: r.e, climb_uncertain: !!r.eu, loop: true,
    level: { code: LEVEL[lv], text: tr(LEVELT[lv], l) },
    alpine_grade: alp(r).g ? "T" + alp(r).g : null, unpaved_percent: r.unk > .3 ? null : Math.round((r.off || 0) * 100),
    start: { lat: r.s[0], lon: r.s[1] },
    status: { code: st, text: tr(STATUS[st], l) },
    closed_now: s.closed_now, warnings: s.warnings, notice: tr(NOTICE, l),
    url: link(r.id),
  };
}
function detail(r: Any, full: Any, f: Flags, l: Lang, reg: Map<string, Any>) {
  const s = safety(r, f, l), pct = (x: number) => Math.round((x || 0) * 100);
  const pts = (a: Any[]) => (a || []).map((w) => ({ km: Math.round(w[0] * 10) / 10, name: String(w[1]) }));
  // [km, breedte, lengte, naam, brug (1 = vlak ernaast, 2 = stapstenen), doorwaadplaats (2 = klein beekje), soms droog]
  const wat = Array.isArray(full.wat) ? full.wat.map((w: Any[]) => ({ km: Math.round(w[0] * 10) / 10, lat: w[1], lon: w[2], kind: !w[5] ? "river" : w[5] === 2 ? "small_stream" : "ford", name: w[3] || null, bridge_nearby: w[4] === 1, stepping_stones: w[4] === 2, sometimes_dry: !!w[6] })) : null;
  return {
    ...summary(r, f, l, reg),
    water_crossings: wat, difficult_sections: wat && (full.gv || []).map((g: number[]) => ({ from_km: Math.round(g[0] * 10) / 10, to_km: Math.round(g[1] * 10) / 10 })),
    mountain_bike_route_km: full.mtb || 0,
    hunting_days: s.hunting_days, seasonal_open_months: (r.cl || []).map((c: Any) => ({ from: c.open[0], to: c.open[1] })),
    narrow_paths_percent: pct(r.single), forest_percent: pct(r.forest),
    access_fee: r.fee || null,
    farthest_from_road_m: r.safe.maxroad ?? null, road_exits: r.safe.exits ?? null,
    water: pts(full.safe?.water), food: pts(full.safe?.food),
    files: { geojson: `/v1/routes/${r.id}.geojson`, gpx: `/v1/routes/${r.id}.gpx` },
    attribution: attribution(r),
  };
}
// Partners kiezen met fields wat ze krijgen. Wat de loper beschermt en wat de licentie vraagt, kan niet uit.
const VAST = ["id", "url", "status", "closed_now", "warnings", "notice", "attribution"];
function kies(q: URLSearchParams, ...os: Any[]) {
  const s = q.get("fields"); if (!s) return os;
  const w = s.split(",").map((x) => x.trim()).filter(Boolean), ok = new Set(os.flatMap((o) => Object.keys(o)));
  for (const k of w) if (!ok.has(k)) throw new Err(400, "invalid_parameter", `Unknown field "${k}" here. Allowed: ${[...ok].filter((x) => !VAST.includes(x)).join(", ")}. Always included: ${VAST.join(", ")}.`);
  return os.map((o) => Object.fromEntries(Object.entries(o).filter(([k]) => VAST.includes(k) || w.includes(k))));
}
const xml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]!));
function gpx(d: Any, t: number[][]) {
  const desc = [d.status.text, ...d.warnings.map((w: Any) => (w.severity === "stop" ? "⚠ " : "") + w.text), d.notice, d.url, "© OpenStreetMap contributors (ODbL)"].join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Skovra" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>${xml(d.name)}</name><desc>${xml(desc)}</desc><copyright author="OpenStreetMap contributors"><license>https://opendatacommons.org/licenses/odbl/1-0/</license></copyright><link href="${xml(d.url)}"><text>Skovra</text></link></metadata>\n<trk><name>${xml(d.name)}</name><desc>${xml(desc)}</desc><trkseg>\n${t.map((p) => `<trkpt lat="${p[1]}" lon="${p[0]}"><ele>${p[2]}</ele></trkpt>`).join("\n")}\n</trkseg></trk></gpx>\n`;
}
// Lijn voor het inbouwblok: hoogstens 300 punten, vorm blijft (Douglas-Peucker met oplopende tolerantie)
function thin(t: number[][], max = 300) {
  const k = Math.cos(t[0][1] * Math.PI / 180);
  for (let tol = 3e-5; ; tol *= 1.6) {
    const keep = new Uint8Array(t.length), st = [[0, t.length - 1]]; keep[0] = keep[t.length - 1] = 1;
    while (st.length) {
      const [a, b] = st.pop()!, ax = t[a][0] * k, ay = t[a][1], dx = t[b][0] * k - ax, dy = t[b][1] - ay, L = dx * dx + dy * dy; let best = tol, at = 0;
      for (let i = a + 1; i < b; i++) { const px = t[i][0] * k - ax, py = t[i][1] - ay, u = L ? Math.max(0, Math.min(1, (px * dx + py * dy) / L)) : 0, d = Math.hypot(px - u * dx, py - u * dy); if (d > best) { best = d; at = i; } }
      if (at) { keep[at] = 1; st.push([a, at], [at, b]); }
    }
    const o = t.filter((_, i) => keep[i]); if (o.length <= max) return o.map((p) => [p[0], p[1]]);
  }
}
function profile(t: number[][], n = 100) {
  const c = [0]; for (let i = 1; i < t.length; i++) c.push(c[i - 1] + hav([t[i - 1][1], t[i - 1][0]], [t[i][1], t[i][0]]));
  const o: number[] = []; let j = 0;
  for (let i = 0; i <= n; i++) { const x = c[c.length - 1] * i / n; while (j < c.length - 2 && c[j + 1] < x) j++; const u = (x - c[j]) / ((c[j + 1] - c[j]) || 1); o.push(Math.round(t[j][2] + (t[j + 1][2] - t[j][2]) * Math.max(0, Math.min(1, u)))); }
  return o;
}

// ---------- zoeken ----------
const PARAMS = new Set(["country", "region", "q", "lat", "lon", "radius_km", "min_km", "max_km", "min_climb", "max_climb", "level", "min_unpaved", "avoid", "include_extreme", "limit", "offset", "lang", "fields"]);
// avoid: soorten routes die een partner niet wil. Niet nagekeken op water of moeilijke stukken = dan ook niet tonen.
const AVOID: Record<string, (r: Any) => boolean> = {
  river: (r) => r.nk || r.wt?.[0] > 0, ford: (r) => r.nk || r.wt?.[1] > 0, difficult: (r) => r.nk || r.gk > 0 || alp(r).g >= 4 || extreme(r),
  private_road: (r) => r.warn.some((w: string) => w.startsWith("Deels over een privéweg")), mountain_bikes: (r) => r.warn.some((w: string) => w.startsWith("Hier rijden ook mountainbikers")),
  access_fee: (r) => !!r.fee, closed: (r) => { const t = DAY(); return (r.cl || []).some((c: Any) => shut(c, +t.slice(5, 7))) || !!r.jacht?.d?.includes(t); },
};
function search(q: URLSearchParams, ix: Awaited<ReturnType<typeof index>>, f: Flags, l: Lang) {
  for (const k of q.keys()) if (!PARAMS.has(k)) throw new Err(400, "unknown_parameter", `Unknown parameter "${k}". Allowed: ${[...PARAMS].join(", ")}.`);
  const num = (k: string, lo: number, hi: number, def: number) => { const s = q.get(k); if (s === null || s === "") return def; const v = Number(s); if (!Number.isFinite(v) || v < lo || v > hi) throw new Err(400, "invalid_parameter", `${k} must be a number between ${lo} and ${hi}.`); return v; };
  const list = (k: string) => (q.get(k) || "").split(",").map((x) => x.trim()).filter(Boolean), cc = list("country").map((x) => x.toUpperCase()), rg = list("region"), av = list("avoid"), words = norm(q.get("q") || "").split(" ").filter(Boolean);
  if (!cc.every((x) => Object.values(ISO).includes(x))) throw new Err(400, "invalid_parameter", "country must be one or more two-letter codes we cover, for example BE or BE,NL. See /v1/regions.");
  for (const x of av) if (!AVOID[x]) throw new Err(400, "invalid_parameter", `avoid must be one or more of ${Object.keys(AVOID).join(", ")}.`);
  if (!rg.every((x) => ix.reg.has(x))) throw new Err(400, "invalid_parameter", "Unknown region. See /v1/regions.");
  const lv = (q.get("level") || "").split(",").filter(Boolean); for (const x of lv) if (!LEVEL.includes(x)) throw new Err(400, "invalid_parameter", `level must be one or more of ${LEVEL.join(", ")}.`);
  const lat = num("lat", -90, 90, NaN), lon = num("lon", -180, 180, NaN), near = !isNaN(lat) && !isNaN(lon);
  if (isNaN(lat) !== isNaN(lon) || (q.has("radius_km") && !near)) throw new Err(400, "invalid_parameter", "Use lat and lon together, optionally with radius_km.");
  const rad = num("radius_km", 1, 500, 50), k0 = num("min_km", 0, 1000, 0), k1 = num("max_km", 0, 1000, Infinity), e0 = num("min_climb", 0, 20000, 0), e1 = num("max_climb", 0, 20000, Infinity), un = num("min_unpaved", 0, 100, 0);
  const limit = Math.floor(num("limit", 1, 50, 20)), offset = Math.floor(num("offset", 0, 100000, 0)), ext = q.get("include_extreme") === "true";
  let hidden = 0, hits: { r: Any; km: number }[] = [];
  for (const r of ix.routes) {
    if (f.hidden.has(r.id) || (cc.length && !cc.includes(ISO[r.c])) || (rg.length && !rg.includes(r.r)) || r.d < k0 || r.d > k1 || r.e < e0 || r.e > e1 || (lv.length && !lv.includes(LEVEL[levelOf(r)])) || !words.every((w) => r.q.includes(" " + w))) continue;
    if ((un && (r.unk > .3 || (r.off || 0) * 100 < un)) || av.some((x) => AVOID[x](r))) continue;
    const km = near ? hav([lat, lon], r.s) : 0; if (near && km > rad) continue;
    if (!ext && extreme(r)) { hidden++; continue; }
    hits.push({ r, km });
  }
  hits = hits.sort((a, b) => near ? a.km - b.km : (b.r.score || 0) - (a.r.score || 0) || (a.r.id < b.r.id ? -1 : 1));
  const page = hits.slice(offset, offset + limit).map(({ r, km }) => ({ ...summary(r, f, l, ix.reg), ...(near ? { distance_from_point_km: Math.round(km * 10) / 10 } : {}) }));
  if (!page.length && q.get("fields")) kies(q, { ...summary(ix.routes[0], f, l, ix.reg), distance_from_point_km: 0 }); // ook zonder resultaat een schrijffout melden
  return {
    total: hits.length, limit, offset, extreme_left_out: hidden,
    routes: kies(q, ...page),
    attribution: attribution(),
  };
}

// ---------- aanvraag ----------
const hash = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const MSG: Record<string, [number, string]> = {
  invalid_key: [401, "This API key is not valid here."], key_revoked: [403, "This API key has been revoked."], domain_not_allowed: [403, "This key may not be used on this website."],
  rate_limited: [429, "Too many requests per minute."], daily_limit: [429, "Daily limit reached."], capacity: [503, "The API is at its monthly capacity."],
};
async function gate(key: string, kind: "server" | "site", host: string | null) {
  let g: Any; try { g = await rpc("api_gate", { p_hash: await hash(key), p_kind: kind, p_host: host, p_month_cap: CAP }); } catch (e) { console.error(e); throw new Err(503, "unavailable", "The API is temporarily unavailable. Try again in a minute.", {}, 60); }
  if (!g.ok) { const [s, m] = MSG[g.code] || [403, "Not allowed."]; throw new Err(s, g.code, m, g.limit ? { limit: g.limit } : {}, g.retry || 0); }
  return { "X-RateLimit-Limit": String(g.limit), "X-RateLimit-Remaining": String(g.remaining) };
}
async function answer(req: Request): Promise<{ body: string; type: string; head: Record<string, string> }> {
  const u = new URL(req.url), path = u.pathname.replace(/^(\/functions\/v1)?\/routes-api/, "").replace(/\/+$/, ""), q = u.searchParams;
  if (req.method !== "GET") throw new Err(405, "method_not_allowed", "This API is read-only: use GET.");
  const m = path.match(/^\/v1\/(regions|routes|embed)(?:\/([a-z0-9]+)(?:\.(geojson|gpx))?)?$/), [, what, id, ext] = m || [];
  if (!m || (what === "regions" && id) || (what === "embed" && ext)) throw new Err(404, "not_found", "Unknown address. See the Skovra API guide.");
  const lang = (q.get("lang") || "en") as Lang; if (!LANGS.includes(lang)) throw new Err(400, "invalid_parameter", "lang must be nl, en, fr or de.");

  let head: Record<string, string>;
  if (what === "embed") {
    let host = ""; try { host = new URL(req.headers.get("origin") || "").hostname; } catch { /* geen Origin: geweigerd door api_gate */ }
    head = await gate(q.get("key") || "", "site", host);
  } else {
    if (q.has("key")) throw new Err(400, "key_in_url", "Do not put the key in the address. Send it as header: Authorization: Bearer <key>.");
    const key = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!key) throw new Err(401, "missing_key", "Send your key as header: Authorization: Bearer <key>.");
    head = await gate(key, "server", null);
  }
  const [ix, f] = await Promise.all([index(), flags()]);
  const json = (o: unknown, type = "application/json") => ({ body: JSON.stringify(o), type, head });
  if (what === "regions") {
    const n = new Map<string, number>(); for (const r of ix.routes) if (!f.hidden.has(r.id)) n.set(r.r, (n.get(r.r) || 0) + 1);
    return json({ regions: [...ix.reg.values()].filter((r) => n.get(r.id)).map((r) => ({ id: r.id, name: regionOf(r, lang), countries: r.c.map((c: string) => ISO[c] || c), routes: n.get(r.id) })), attribution: attribution() });
  }
  const kaart = (r: Any, full: Any, max: number) => ({ ...summary(r, f, lang, ix.reg), water_points: full.safe?.water?.length || 0, food_points: full.safe?.food?.length || 0, line: thin(decode(full.p), max), profile: profile(decode(full.p)), attribution: attribution(r) });
  if (!id && what === "routes") return json(search(q, ix, f, lang));
  if (!id) {
    // meerdere routes in het inbouwblok: hoogstens 6, elk met lijn en waarschuwingen
    const p = new URLSearchParams(q); p.delete("key"); p.delete("fields"); p.delete("include_extreme"); if (!p.get("limit")) p.set("limit", "3");
    if (Number(p.get("limit")) > 6) throw new Err(400, "invalid_parameter", "limit must be a number between 1 and 6.");
    const z = search(p, ix, f, lang);
    const rs = await Promise.all(z.routes.map(async (x: Any) => { const r = ix.by.get(x.id), full = (await region(r.r)).get(x.id); return full ? kaart(r, full, 150) : null; }));
    return json({ total: z.total, routes: rs.filter(Boolean), attribution: z.attribution });
  }
  const r = f.hidden.has(id) ? null : ix.by.get(id), full = r && (await region(r.r)).get(id);
  if (!r || !full) throw new Err(404, "route_not_found", "This route does not exist or was removed. Stop showing it.");
  if (what === "embed") return json(kaart(r, full, 300));
  if (ext === "gpx" && q.has("fields")) throw new Err(400, "invalid_parameter", "fields works for JSON and GeoJSON, not for GPX.");
  const d = detail(r, full, f, lang, ix.reg);
  if (ext === "geojson") return json({ type: "Feature", id, properties: kies(q, d)[0], geometry: { type: "LineString", coordinates: decode(full.p) } }, "application/geo+json");
  if (ext === "gpx") {
    if (safety(r, f, lang).gate && q.get("accept_risk") !== "true") throw new Err(409, "risk_not_accepted", "This route is closed now or not recommended. Show the warnings to the runner, let them confirm, then add accept_risk=true.", { warnings: d.warnings });
    head["Content-Disposition"] = `attachment; filename="skovra-${id}.gpx"`;
    return { body: gpx(d, decode(full.p)), type: "application/gpx+xml", head };
  }
  return json(kies(q, d)[0]);
}

Deno.serve(async (req) => {
  // Alleen het inbouwblok werkt vanuit een browser. De andere adressen krijgen bewust geen CORS: een geheime sleutel hoort niet in een webpagina.
  const cors: Record<string, string> = /\/v1\/embed(\/|$)/.test(new URL(req.url).pathname) ? { "Access-Control-Allow-Origin": "*" } : {};
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "GET" } });
  try {
    const a = await answer(req);
    return new Response(a.body, { headers: { "Content-Type": a.type + "; charset=utf-8", "Cache-Control": "private, max-age=" + (cors["Access-Control-Allow-Origin"] ? 300 : 3600), "X-Content-Type-Options": "nosniff", ...cors, ...a.head } });
  } catch (e) {
    const x = e instanceof Err ? e : new Err(500, "error", "Something went wrong."); if (!(e instanceof Err)) console.error(e);
    return new Response(JSON.stringify({ error: { code: x.code, message: x.message, ...x.extra } }), { status: x.status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...(x.retry ? { "Retry-After": String(x.retry) } : {}), ...cors } });
  }
});
