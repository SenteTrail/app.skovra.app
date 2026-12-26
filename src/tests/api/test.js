const { execFileSync } = require("child_process"), fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "../../..");
const A = "http://127.0.0.1:8992/routes-api", sql = (s) => execFileSync("psql", ["-qAtX", "-v", "ON_ERROR_STOP=1", "-c", s], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const oud = new Set(); let bad = 0, n = 0; const ok = (c, t) => { n++; if (!c) bad++; console.log((c ? "✓ " : "✗ ") + t); };
const all = {}; for (const f of ["sug.json", ...fs.readdirSync(ROOT + "/sug").filter((f) => f !== "index.json").map((f) => "sug/" + f)]) for (const r of JSON.parse(fs.readFileSync(path.join(ROOT, f)))) all[r.id] = r;
const L = Object.values(all), find = (f) => L.find(f).id;
(async () => {
  const K = sql("select api_key_new('Winkel','server')"), S = sql("select api_key_new('Winkel','site',array['https://www.winkel.be/x'])");
  sql("update api_keys set per_minute=100000, per_day=100000");
  const get = async (p, h = { Authorization: "Bearer " + K }) => { const r = await fetch(A + p, { headers: h }), t = await r.text(); if (/\bsente\b|sentetrail/i.test(t)) oud.add(p.slice(0, 80)); let j = null; try { j = JSON.parse(t); } catch {} return { s: r.status, j, t, h: r.headers }; };
  const err = async (p, s, c, h) => { const r = await get(p, h); ok(r.s === s && r.j.error.code === c, `${c}: ${p.slice(0, 60)} (${r.s} ${r.j?.error?.code})`); return r; };
  const O = (o) => ({ Origin: o });

  // zoeken
  let r = await get("/v1/routes?country=BE&min_km=8&max_km=15&max_climb=500&limit=50"); ok(r.s === 200 && r.j.total > 5 && r.j.routes.every((x) => x.country === "BE" && x.distance_km >= 8 && x.distance_km <= 15 && x.climb_m <= 500), `land + afstand + hoogtemeters (${r.j.total})`);
  const [HID, CHK, REP, NKN] = JSON.parse(fs.readFileSync(ROOT + "/sug.json")).map((x) => x.id); const want = L.filter((x) => x.id !== HID && x.c === "België" && x.d >= 8 && x.d <= 15 && x.e <= 500).length; ok(r.j.total + r.j.extreme_left_out === want, "zelfde aantal als in de brongegevens");
  r = await get("/v1/routes?q=houffalize"); ok(r.j.total > 0 && r.j.routes.every((x) => x.warnings && x.url && x.status.text), `zoeken op plaats (${r.j.total})`);
  r = await get("/v1/routes?q=ARDENNES&level=beginner,trail"); ok(r.j.total > 0 && r.j.routes.every((x) => ["beginner", "trail"].includes(x.level.code)), "streek + niveau");
  r = await get("/v1/routes?lat=50.49&lon=5.86&radius_km=20"); ok(r.j.total > 0 && r.j.routes.every((x, i, a) => x.distance_from_point_km <= 20 && (!i || a[i - 1].distance_from_point_km <= x.distance_from_point_km)), "in de buurt, dichtste eerst");
  const p1 = await get("/v1/routes?country=FR&limit=10"), p2 = await get("/v1/routes?country=FR&limit=10&offset=10"); ok(new Set([...p1.j.routes, ...p2.j.routes].map((x) => x.id)).size === 20, "bladeren zonder dubbels");
  ok(p1.j.extreme_left_out > 0, "zegt hoeveel extreme routes weggelaten zijn");
  r = await get("/v1/regions"); ok(r.j.regions.length === JSON.parse(fs.readFileSync(ROOT + "/sug/index.json")).length, `streken (${r.j.regions.length})`);

  // elke route: volledig, met al haar waarschuwingen, in 4 talen, nooit een onbekende
  let seen = new Set(), miss = [], other = 0, t6 = 0;
  for (const lang of ["nl", "en", "fr", "de"]) for (let o = 0; ; o += 50) {
    const q = await get(`/v1/routes?include_extreme=true&limit=50&offset=${o}&lang=${lang}`); if (!q.j.routes.length) break;
    for (const x of q.j.routes) {
      seen.add(x.id); const src = all[x.id];
      if (x.warnings.filter((w) => !/^(closed_now|seasonal_closure|hunting|reported|surface|river_crossing|ford|small_streams|difficult_path|hazards)/.test(w.code)).length !== src.safe.warn.length) miss.push(x.id);
      if (x.warnings.some((w) => /\$\d|undefined|NaN/.test(w.text) || !w.text)) miss.push(x.id + " tekst");
      if (src.cl && !x.warnings.some((w) => /^(closed_now|seasonal)/.test(w.code))) miss.push(x.id + " seizoen");
      if (src.alp && (src.alp.g === 6 || src.alp.vf) && x.warnings[0].severity !== "stop") miss.push(x.id + " T6");
      other += x.warnings.filter((w) => w.code === "other").length; if (src.alp?.g === 6) t6++;
      const W = (src.wat || []).filter((w) => !w[4]), wil = { river_crossing: W.filter((w) => !w[5]).length, ford: W.filter((w) => w[5] === 1).length, small_streams: W.filter((w) => w[5] === 2).length };
      if (x.id !== NKN) for (const k in wil) { const w = x.warnings.find((w) => w.code === k); if (wil[k] ? !w || !w.text.includes(": " + wil[k]) && !w.text.includes(" " + wil[k] + " ") : w) miss.push(x.id + " " + k); }
      if (src.gv && !x.warnings.some((w) => /^(difficult_path|climbing|via_ferrata|alpine|alpine_difficult|path_barely_visible|path_hard_to_see)$/.test(w.code))) miss.push(x.id + " moeilijk stuk");
      if (lang !== "nl" && (/ en |^Rond /.test(x.name) && lang !== "fr" && src.nn?.every((n) => !/ en /.test(n)) || /, (België|Frankrijk|Duitsland|Italië|Spanje|Zwitserland)$/.test(x.place) || x.warnings.some((w) => /\b(het|een|niet|zonder|volgens)\b/.test(w.text)))) miss.push(x.id + " Nederlands in " + lang);
      if (!x.country) miss.push(x.id + " land");
    }
  }
  ok(seen.size === L.length - 1 && !seen.has(HID), `alle ${L.length} suggesties bereikbaar, behalve de verborgen (${seen.size})`);
  for (const e of ["", ".geojson", ".gpx"]) await err("/v1/routes/" + HID + e, 404, "route_not_found"); await err(`/v1/embed/${HID}?key=${S}`, 404, "route_not_found", O("https://winkel.be"));
  r = await get("/v1/routes/" + CHK); ok(r.j.status.code === "checked", "gecheckte route zegt dat"); r = await get("/v1/routes/" + REP); ok(r.j.warnings.some((w) => w.code === "reported") && !/geheime/.test(r.t), "melding van een loper wordt een waarschuwing, zonder de tekst of loper"); ok(!miss.length, `geen enkele waarschuwing verloren, 4 talen (${miss.slice(0, 3)})`); ok(other === 0, `alle waarschuwingen vertaald (${other} niet)`);

  // nooit eigen runs, wedstrijden of accounts
  const own = [...fs.readFileSync(ROOT + "/src/routes.js", "utf8").matchAll(/"id":"(\w+)"/g)].map((m) => m[1]), race = JSON.parse(fs.readFileSync(ROOT + "/wedstrijden.json")).map((x) => x.id), pub = fs.readFileSync(ROOT + "/sug-api.json", "utf8");
  ok(own.length > 40 && ![...own, ...race].some((id) => seen.has(id) || pub.includes('"' + id + '"')), `geen van de ${own.length} eigen routes en ${race.length} wedstrijden erin`);
  await err("/v1/routes/" + own[0], 404, "route_not_found"); await err("/v1/routes/" + race[0] + ".gpx", 404, "route_not_found"); await err("/v1/profiles", 404, "not_found");

  // één route: details, GeoJSON, GPX
  const id = find((x) => !x.alp && !x.cl && !x.jacht && x.safe.water.length > 1 && x.d > 8), src = all[id];
  r = await get("/v1/routes/" + id + "?lang=nl"); ok(r.j.name === src.n && r.j.water.length === src.safe.water.length && r.j.attribution.required.includes("OpenStreetMap") && r.j.status.code === "suggestion", "details + bronvermelding + status");
  const ex = Object.keys(r.j).sort().join(); ok(ex === "access_fee,alpine_grade,attribution,climb_m,climb_uncertain,closed_now,country,country_name,difficult_sections,distance_km,farthest_from_road_m,files,food,forest_percent,hunting_days,id,level,loop,mountain_bike_route_km,name,narrow_paths_percent,notice,place,region,road_exits,seasonal_open_months,start,status,unpaved_percent,url,warnings,water,water_crossings", "enkel de afgesproken velden");
  const g = await get("/v1/routes/" + id + ".geojson"), c = g.j.geometry.coordinates; ok(g.j.type === "Feature" && c.every((p) => p.length === 3 && Math.abs(p[0]) <= 180) && g.j.properties.warnings, "GeoJSON met waarschuwingen");
  const hv = (a, b) => { const t = Math.PI / 180; return 12742 * Math.asin(Math.sqrt(Math.sin((b[1] - a[1]) * t / 2) ** 2 + Math.cos(a[1] * t) * Math.cos(b[1] * t) * Math.sin((b[0] - a[0]) * t / 2) ** 2)); };
  const len = c.slice(1).reduce((s, p, i) => s + hv(c[i], p), 0); ok(Math.abs(len - src.d) / src.d < .06, `lijn past bij de afstand, bochten zijn licht vereenvoudigd (${len.toFixed(1)} / ${src.d} km)`);
  ok(Math.abs(c[0][1] - r.j.start.lat) < 1e-4 && Math.abs(c[0][0] - r.j.start.lon) < 1e-4, "startpunt klopt");
  const x = await get("/v1/routes/" + id + ".gpx"); fs.writeFileSync("/tmp/t.gpx", x.t);
  execFileSync("python3", ["-I", "-c", "import xml.dom.minidom as m;d=m.parse('/tmp/t.gpx');assert len(d.getElementsByTagName('trkpt'))==" + c.length]); ok(x.t.includes("OpenStreetMap contributors") && /attachment/.test(x.h.get("content-disposition")), "GPX geldig, met bron");

  // risico: eerst bevestigen, waarschuwing blijft in het bestand
  const T6 = find((x) => x.alp?.g === 6), VF = find((x) => x.alp?.vf > 0 && x.alp.g < 6);
  for (const i of [T6, VF]) { r = await err(`/v1/routes/${i}.gpx`, 409, "risk_not_accepted"); ok(r.j.error.warnings[0].severity === "stop", "geeft de waarschuwing mee"); r = await get(`/v1/routes/${i}.gpx?accept_risk=true`); ok(r.s === 200 && r.t.includes("⚠ Not recommended"), "GPX na bevestiging draagt de waarschuwing"); }
  const mo = +new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" }).slice(5, 7), shut = L.find((x) => x.cl?.some(({ open: [a, b] }) => a <= b ? mo < a || mo > b : mo < a && mo > b));
  if (shut) { r = await get("/v1/routes/" + shut.id); ok(r.j.closed_now && r.j.warnings[0].code === "closed_now", "nu gesloten route zegt dat bovenaan: " + r.j.warnings[0].text); } else console.log("- vandaag is geen enkele route in haar seizoen gesloten");
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" }), h = L.find((x) => x.jacht?.d.some((d) => d > today)); if (h) { r = await get("/v1/routes/" + h.id + "?lang=nl"); ok(r.j.hunting_days[0] >= today && r.j.attribution.also.some((a) => /Wallonie/.test(a.text)), "jachtdagen: " + r.j.warnings.find((w) => w.code.startsWith("hunting")).text.slice(0, 80)); }

  const fee = L.find((x) => x.fee); if (fee) { r = await get("/v1/routes/" + fee.id); ok(r.j.access_fee === fee.fee && r.j.warnings.some((w) => w.code === "access_fee"), "betalende toegang: " + r.j.warnings.find((w) => w.code === "access_fee")?.text); }

  // water en moeilijke stukken met hun plek, namen en zoeken in de taal van de klant
  r = await get("/v1/routes/" + NKN); ok(r.j.warnings.some((w) => w.code === "hazards_unchecked"), "niet nagekeken op water: zegt dat");
  const RV = L.find((x) => x.wat?.some((w) => !w[4] && !w[5] && w[3]) && x.gv && x.id !== NKN); r = await get("/v1/routes/" + RV.id + "?lang=fr"); ok(r.j.water_crossings.length === RV.wat.length && r.j.difficult_sections.length === RV.gv.length && r.j.water_crossings.some((w) => w.kind === "river" && w.name), "rivieren en moeilijke stukken met hun plek: " + r.j.warnings.find((w) => w.code === "river_crossing").text);
  r = await get(`/v1/routes/${RV.id}.gpx?lang=en&accept_risk=true`); ok(/River crossings with no bridge/.test(r.t), "riviermelding staat ook in de GPX");
  const NN = L.find((x) => x.nn?.length === 2 && x.id !== HID); for (const [l, w] of [["nl", " en "], ["en", " and "], ["fr", " et "], ["de", " und "]]) { r = await get(`/v1/routes/${NN.id}?lang=${l}`); ok(r.j.name === NN.nn.join(w), `naam in ${l}: ${r.j.name}, ${r.j.place}, ${r.j.region.name}`); }
  for (const q of [NN.nn[0] + " et", "Amalfi Coast", "Vosges du Nord", "Belgium", "Belgique malmedy"]) { r = await get("/v1/routes?lang=fr&q=" + encodeURIComponent(q)); ok(r.j.total > 0, `zoeken op "${q}" (${r.j.total})`); }

  // partners kiezen: velden, soorten routes, meerdere landen en streken. Veiligheid, status en bron kunnen nooit weg.
  const VAST = ["attribution", "closed_now", "id", "notice", "status", "url", "warnings"], keys = (o) => Object.keys(o).sort().join();
  r = await get(`/v1/routes/${RV.id}?fields=name,water_crossings`); ok(keys(r.j) === [...VAST, "name", "water_crossings"].sort().join() && r.j.warnings.length > 0, "fields: enkel de gekozen velden, veiligheid en bron blijven");
  r = await get(`/v1/routes/${RV.id}.geojson?fields=name`); ok(keys(r.j.properties) === [...VAST, "name"].sort().join() && r.j.geometry.coordinates.length > 10, "fields ook in GeoJSON");
  r = await get("/v1/routes?country=BE&fields=name,distance_km"); ok(r.j.attribution && r.j.routes.every((x) => x.warnings && x.notice && x.status && x.name && !("start" in x)), "fields in de zoeklijst");
  await err("/v1/routes?fields=naam", 400, "invalid_parameter"); await err("/v1/routes?q=bestaatzekernietxyz&fields=naam", 400, "invalid_parameter"); await err("/v1/routes?avoid=haaien", 400, "invalid_parameter"); await err(`/v1/routes/${RV.id}.gpx?fields=name`, 400, "invalid_parameter");
  r = await get("/v1/routes?country=BE,NL&limit=50"); const be = (await get("/v1/routes?country=BE")).j.total, nl = (await get("/v1/routes?country=NL")).j.total; ok(r.j.total === be + nl, `meerdere landen (${r.j.total})`);
  r = await get("/v1/routes?avoid=river,ford,difficult,private_road,mountain_bikes,access_fee,closed&min_unpaved=80&limit=50"); ok(r.j.total > 50 && r.j.routes.every((x) => { const s = all[x.id]; return x.id !== NKN && !x.closed_now && x.unpaved_percent >= 80 && !s.gv && !s.mtb && s.prive === undefined && !s.fee && !(s.wat || []).some((w) => !w[4] && w[5] !== 2); }), `soorten routes weglaten (${r.j.total} over)`);

  // snelheid (zonder netwerk): moet ruim binnen de grens van de server blijven
  for (const [t, p] of [["zoeken", "/v1/routes?country=FR&limit=50"], ["één route", "/v1/routes/" + RV.id], ["GPX", `/v1/routes/${RV.id}.gpx?accept_risk=true`]]) { const T = []; for (let i = 0; i < 15; i++) { const a = performance.now(); await get(p); T.push(performance.now() - a); } T.sort((a, b) => a - b); ok(T[7] < 2000, `snelheid ${t}: ${T[7].toFixed(0)} ms`); }

  // fouten in de vraag
  await err("/v1/routes?maxkm=10", 400, "unknown_parameter"); await err("/v1/routes?max_km=abc", 400, "invalid_parameter"); await err("/v1/routes?country=XX", 400, "invalid_parameter"); await err("/v1/routes?lat=50", 400, "invalid_parameter"); await err("/v1/routes?lang=es", 400, "invalid_parameter");
  ok((await fetch(A + "/v1/routes", { method: "POST" })).status === 405, "enkel lezen");

  // sleutels
  await err("/v1/routes", 401, "missing_key", {}); await err("/v1/routes", 401, "invalid_key", { Authorization: "Bearer x' or 1=1 --" }); await err("/v1/routes?key=" + K, 400, "key_in_url", {}); await err("/v1/routes", 401, "invalid_key", { Authorization: "Bearer " + S });
  r = await get("/v1/routes"); ok(!r.h.get("access-control-allow-origin"), "geheime API niet bruikbaar vanuit een webpagina");
  ok(!sql("select key_hash||hint from api_keys").includes(K), "sleutel zelf staat niet in de database");
  // embed
  const E = `/v1/embed/${id}?key=${S}`; r = await get(E, O("https://www.winkel.be")); ok(r.s === 200 && r.j.line.length <= 300 && r.j.warnings && r.h.get("access-control-allow-origin") === "*" && r.t.length < 20000, `inbouwblok op eigen domein (${r.j.line?.length} punten, ${(r.t.length / 1024).toFixed(1)} KB)`);
  ok(r.h.get("cache-control") === "private, max-age=300", "inbouwblok hoogstens 5 minuten in de browser bewaard: een ingetrokken sleutel stopt snel");
  for (const o of ["https://evil.be", "https://nepwinkel.be", "https://winkel.be.evil.com", "null"]) await err(E, 403, "domain_not_allowed", O(o)); await err(E, 403, "domain_not_allowed", {}); await err(`/v1/embed/${id}?key=${K}`, 401, "invalid_key", O("https://winkel.be"));

  // meerdere routes in het inbouwblok
  r = await get(`/v1/embed?key=${S}&country=BE&max_km=20&lang=fr`, O("https://winkel.be")); ok(r.s === 200 && r.j.routes.length === 3 && r.j.routes.every((x) => x.distance_km <= 20 && x.country === "BE" && x.line.length <= 150 && x.warnings && x.notice) && r.h.get("access-control-allow-origin") === "*" && r.t.length < 40000, `lijst in het inbouwblok (${(r.t.length / 1024).toFixed(1)} KB)`);
  await err(`/v1/embed?key=${S}&limit=7`, 400, "invalid_parameter", O("https://winkel.be")); await err(`/v1/embed?key=${S}`, 403, "domain_not_allowed", O("https://evil.be"));
  if (process.env.VOORBEELD) { // voorbeeldroutes voor de keuzepagina opnieuw maken: VOORBEELD=1 src/tests/api/run.sh
    const pak = (c, f) => L.find((x) => x.c === c && x.id !== HID && x.id !== CHK && x.id !== REP && x.id !== NKN && !x.cl && !x.jacht && !x.alp && x.d > 9 && x.d < 25 && x.nn?.length === 2 && x.safe.warn.length < 4 && f(x)).id, riv = (x) => x.wat.some((w) => !w[4] && !w[5] && w[3]);
    const ids = [pak("België", riv), pak("Frankrijk", (x) => !riv(x)), pak("Oostenrijk", (x) => !riv(x)), pak("Spanje", (x) => !riv(x)), pak("Nederland", (x) => !riv(x)), pak("Verenigd Koninkrijk", (x) => !riv(x))], V = {};
    for (const l of ["nl", "en", "fr", "de"]) { V[l] = []; for (const i of ids) V[l].push((await get(`/v1/embed/${i}?key=${S}&lang=${l}`, O("https://winkel.be"))).j); }
    fs.writeFileSync(ROOT + "/site/embed/voorbeeld.json", JSON.stringify(V)); console.log("- voorbeeld.json gemaakt: " + ids);
  }

  // rechten in de database
  for (const role of ["anon", "authenticated"]) for (const q of ["select * from api_keys", "select * from api_usage", "select api_gate('x','server')", "select api_key_new('x','server')", "select api_key_revoke('x')", "select api_route_flags()"]) { let e = ""; try { sql(`set role ${role}; ${q}`); } catch (x) { e = String(x.stderr); } if (!/permission denied/.test(e)) ok(false, role + " mag: " + q); }
  ok(true, "gewone gebruikers kunnen sleutels niet zien, maken of intrekken");

  // limieten, ook bij gelijktijdige aanvragen
  const K2 = sql("select api_key_new('Klein','server')"), h2 = { Authorization: "Bearer " + K2 };
  sql("update api_keys set per_minute=5, minute_at=now()+interval '0' where partner='Klein'");
  while (new Date().getSeconds() > 50) await new Promise((r) => setTimeout(r, 1000));
  let z = await Promise.all(Array.from({ length: 12 }, () => get("/v1/routes?limit=1", h2))); ok(z.filter((x) => x.s === 200).length === 5 && z.filter((x) => x.s === 429).length === 7, "limiet per minuut klopt bij 12 tegelijk"); ok(z.find((x) => x.s === 429).h.get("retry-after") === "60", "zegt wanneer opnieuw");
  sql("update api_keys set per_minute=1000, per_day=8 where partner='Klein'"); z = []; for (let i = 0; i < 5; i++) z.push(await get("/v1/routes?limit=1", h2)); ok(z.map((x) => x.s).join() === "200,200,200,429,429" && z[4].j.error.code === "daily_limit", "daglimiet");
  sql(`insert into api_usage select id, date_trunc('month', now() at time zone 'utc')::date, 100000 from api_keys where partner='Winkel' and kind='site' on conflict (key_id, day) do update set n=100000`); await err("/v1/routes", 503, "capacity"); sql("delete from api_usage");
  sql("select api_key_revoke('Klein')"); await err("/v1/routes", 403, "key_revoked", h2); ok((await get("/v1/routes?limit=1")).s === 200, "andere partner merkt niets van het intrekken");

  // database weg: geen antwoord zonder controle
  await fetch("http://localhost:8991/_down?1"); await err("/v1/routes", 503, "unavailable"); await fetch("http://localhost:8991/_down?0");

  // inbouwblok in een echte browser
  await require("./embed.js")(ok, S, { gewoon: id, t6: T6, weg: "s0000000000" });
  await require("./keuze.js")(ok, S);
  const blok = fs.readFileSync(ROOT + "/site/embed/v1.js", "utf8").replace(/data-sente-route|"sente" \+ k/g, ""); if (/sente/i.test(blok)) oud.add("site/embed/v1.js");
  ok(!oud.size, `nergens nog Sente (${[...oud].slice(0, 3)})`);
  console.log(`${bad ? "✗" : "✓"} ${n - bad}/${n} in orde`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
