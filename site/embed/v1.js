// Skovra-routekaartje voor websites van partners. Gebruik:
//   <div data-skovra-route="s725ce3bb13" data-skovra-key="skovra_site_..." data-skovra-lang="nl"></div>
//   <script async src="https://skovra.app/embed/v1.js"></script>
// Kies je onderdelen op https://skovra.app/embed/ (maakt deze code voor je). Alles hieronder is optioneel:
//   data-skovra-show="map,profile,distance,climb,unpaved,level,place,water,food"   wat je toont
//   data-skovra-theme="dark"  data-skovra-color="#1F3A2E" (knop en lijn)  data-skovra-photo="https://..." (eigen foto boven de route)
// Meerdere routes die vanzelf meegaan: data-skovra-list in plaats van data-skovra-route, met -region, -country, -min-km, -max-km, -level, -min-unpaved, -avoid en -limit (1 tot 6).
// Geen cookies, geen kaarttegels, geen lettertypes of andere bestanden van derden.
// Waarschuwingen, 'eigen risico' en de bronnen staan altijd op het kaartje: dat is een voorwaarde om de routes te mogen tonen.
(() => {
  if (window.SkovraRoute) { window.SkovraRoute.scan(); return; }
  const self = document.currentScript, API = (self && self.dataset.api) || "https://usewnqqhvswypxiotiih.supabase.co/functions/v1/routes-api";
  const APP = "https://app.skovra.app/#route-";
  const T = {
    nl: { km: "Afstand", up: "Hoogtemeters", un: "Onverhard", lv: "Niveau", see: "Bekijk in Skovra", warn: "Let op", load: "Route laden…", err: "We kunnen deze route nu niet tonen.", na: "onbekend", map: "Vorm van de route", prof: "Hoogteprofiel", start: "Start", data: "Kaartdata", wa: "Drinkwater", fo: "Eten en drinken", risk: "Lopen is op eigen risico. Volg de borden ter plaatse.", none: "Geen routes gevonden voor deze keuze." },
    en: { km: "Distance", up: "Climb", un: "Unpaved", lv: "Level", see: "View in Skovra", warn: "Please note", load: "Loading route…", err: "We can't show this route right now.", na: "unknown", map: "Shape of the route", prof: "Elevation profile", start: "Start", data: "Map data", wa: "Drinking water", fo: "Food and drink", risk: "Run at your own risk. Follow the signs on site.", none: "No routes found for this choice." },
    fr: { km: "Distance", up: "Dénivelé", un: "Non revêtu", lv: "Niveau", see: "Voir dans Skovra", warn: "Attention", load: "Chargement…", err: "Impossible d'afficher cet itinéraire pour l'instant.", na: "inconnu", map: "Tracé de l'itinéraire", prof: "Profil altimétrique", start: "Départ", data: "Données", wa: "Eau potable", fo: "Ravitaillement", risk: "Vous courez à vos propres risques. Suivez les panneaux sur place.", none: "Aucun itinéraire trouvé pour ce choix." },
    de: { km: "Distanz", up: "Höhenmeter", un: "Unbefestigt", lv: "Niveau", see: "In Skovra ansehen", warn: "Bitte beachten", load: "Route wird geladen…", err: "Diese Route kann gerade nicht angezeigt werden.", na: "unbekannt", map: "Form der Route", prof: "Höhenprofil", start: "Start", data: "Kartendaten", wa: "Trinkwasser", fo: "Essen und Trinken", risk: "Laufen auf eigene Gefahr. Schilder vor Ort beachten.", none: "Keine Routen für diese Auswahl gefunden." },
  };
  const CSS = `:host{display:block;container-type:inline-size}
.c{--bg:#fbf8f1;--ink:#1b2620;--mute:#5d665f;--line:#e2dccd;--map:#efe9dc;--warn:#fff1dc;--warnink:#5c3600;--stop:#b3261e;--acc:#E8743B;--btn:#1F3A2E;--btnh:#2b4f3f;--btnink:#F4EFE6;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:16px;overflow:hidden;font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;max-width:640px;text-align:left}
.c.dark{--bg:#101d17;--ink:#F4EFE6;--mute:#b4afa1;--line:#26392e;--map:#0b1410;--warn:#33270f;--warnink:#ffdca6;--stop:#c5352c;--btn:#F4EFE6;--btnh:#fff;--btnink:#1b2620}
*{box-sizing:border-box}
.m{background:var(--map);padding:14px}.m svg{display:block;width:100%;height:auto}.p{margin-top:6px}
.b{padding:16px;display:grid;gap:12px}
h3{font-size:19px;line-height:1.25;margin:0;font-weight:700;overflow-wrap:anywhere}.s{margin:2px 0 0;color:var(--mute);font-size:13px}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:10px;margin:0}dt{color:var(--mute);font-size:12px}dd{margin:0;font-weight:700;font-size:16px;overflow-wrap:anywhere}
.l{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:16px;align-items:start}.l+.f{margin-top:12px;color:#59625b}.l+.f.dark{color:#b4afa1}.ph{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}
.w{border-radius:10px;background:var(--warn);color:var(--warnink);padding:10px 12px;font-size:13.5px}.w b{display:block;margin-bottom:2px}.w ul{margin:0;padding-left:18px}.w li+li{margin-top:3px}
.x{border-radius:10px;background:var(--stop);color:#fff;padding:10px 12px;font-weight:600;font-size:14px}.x p{margin:0}.x p+p{margin-top:6px}
a{color:inherit}.go{display:flex;align-items:center;justify-content:center;min-height:46px;padding:8px 16px;border-radius:999px;background:var(--btn);color:var(--btnink);font-weight:700;text-decoration:none;text-align:center}
.go:hover{background:var(--btnh)}a:focus-visible{outline:3px solid #E8743B;outline-offset:3px}
.f{margin:0;color:var(--mute);font-size:12px}`;
  const el = (t, cls, txt) => { const e = document.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const sv = (t, a) => { const e = document.createElementNS("http://www.w3.org/2000/svg", t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const out = (cls, txt, href) => { const a = el("a", cls, txt); a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; };

  function mapSvg(line, label) {
    const k = Math.cos(line[0][1] * Math.PI / 180), xs = line.map(p => p[0] * k), ys = line.map(p => p[1]), W = 600, P = 16;
    const x0 = Math.min(...xs), y1 = Math.max(...ys), w = Math.max(...xs) - x0 || 1e-6, h = y1 - Math.min(...ys) || 1e-6;
    const H = Math.max(200, Math.min(340, (W - 2 * P) * h / w + 2 * P)), s = Math.min((W - 2 * P) / w, (H - 2 * P) / h), ox = (W - w * s) / 2, oy = (H - h * s) / 2;
    const pt = xs.map((x, i) => [(ox + (x - x0) * s).toFixed(1), (oy + (y1 - ys[i]) * s).toFixed(1)]);
    const g = sv("svg", { viewBox: `0 0 ${W} ${H.toFixed(0)}`, role: "img", "aria-label": label });
    g.append(sv("polyline", { points: pt.map(p => p.join()).join(" "), fill: "none", style: "stroke:var(--acc)", "stroke-width": 4, "stroke-linejoin": "round", "stroke-linecap": "round" }), sv("circle", { cx: pt[0][0], cy: pt[0][1], r: 8, fill: "#1F3A2E", stroke: "#fff", "stroke-width": 3 }));
    return g;
  }
  function profSvg(a, label) {
    const lo = Math.min(...a), r = Math.max(Math.max(...a) - lo, 60), n = a.length - 1, pts = a.map((v, i) => `${(600 * i / n).toFixed(1)},${(62 - (v - lo) / r * 56).toFixed(1)}`).join(" ");
    const g = sv("svg", { viewBox: "0 0 600 66", role: "img", "aria-label": label, class: "p" });
    g.append(sv("polygon", { points: `0,66 ${pts} 600,66`, style: "fill:var(--acc)", "fill-opacity": .22 }), sv("polyline", { points: pts, fill: "none", style: "stroke:var(--acc)", "stroke-width": 2 }));
    return g;
  }
  const at = (box, k) => box.dataset["skovra" + k] ?? box.dataset["sente" + k];
  const DEEL = ["map", "profile", "distance", "climb", "unpaved", "level", "place", "water", "food"], STANDAARD = DEEL.slice(0, 6);
  // Eigen kleur: de tekst op de knop wordt vanzelf licht of donker, en een lijn die je op de achtergrond niet ziet, blijft oranje
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
  const con = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  function kleur(c, h, dark) {
    if (!/^#[0-9a-f]{6}$/i.test(h || "")) return;
    const L = lum(h), S = c.style; S.setProperty("--btn", h); S.setProperty("--btnh", h); S.setProperty("--btnink", con(L, 1) >= con(L, 0) ? "#fff" : "#000");
    if (con(L, lum(dark ? "#0b1410" : "#efe9dc")) >= 2.2) S.setProperty("--acc", h);
  }
  function kaart(d, o) {
    const { t, lang, wil } = o, c = el("div", "c" + (o.dark ? " dark" : "")), b = el("div", "b"), nf = (x, m) => Number(x).toLocaleString(lang, { maximumFractionDigits: m }), hd = el("div"), dl = el("dl"); c.lang = lang; kleur(c, o.color, o.dark);
    if (o.photo) { const i = el("img", "ph"); i.src = o.photo; i.alt = ""; i.loading = "lazy"; i.onerror = () => i.remove(); c.append(i); }
    if (wil("map") || wil("profile")) { const m = el("div", "m"); if (wil("map")) m.append(mapSvg(d.line, t.map)); if (wil("profile")) m.append(profSvg(d.profile, t.prof)); c.append(m); }
    hd.append(el("h3", "", d.name)); if (wil("place") && d.place) hd.append(el("p", "s", d.place)); hd.append(el("p", "s", d.status.text));
    for (const [w, k, v] of [["distance", t.km, nf(d.distance_km, 1) + " km"], ["climb", t.up, (d.climb_uncertain ? "± " : "") + nf(d.climb_m, 0) + " m"], ["unpaved", t.un, d.unpaved_percent == null ? t.na : d.unpaved_percent + "%"], ["level", t.lv, d.level.text], ["water", t.wa, d.water_points], ["food", t.fo, d.food_points]]) if (wil(w) && v != null) { const x = el("div"); x.append(el("dt", "", k), el("dd", "", v)); dl.append(x); }
    const stop = d.warnings.filter(w => w.severity === "stop"), rest = d.warnings.filter(w => w.severity !== "stop"), parts = [hd];
    if (stop.length) { const x = el("div", "x"); stop.forEach(w => x.append(el("p", "", "⚠ " + w.text))); parts.push(x); }
    if (dl.children.length) parts.push(dl);
    if (rest.length) { const x = el("div", "w"), u = el("ul"); rest.forEach(w => u.append(el("li", "", w.text))); x.append(el("b", "", t.warn), u); parts.push(x); }
    parts.push(out("go", t.see, APP + d.id)); if (!o.list) parts.push(voet(d.attribution, t)); b.append(...parts); c.append(b); return c;
  }
  // altijd erbij: eigen risico en de bronnen
  function voet(a, t) {
    const f = el("p", "f"); f.append(t.risk + " " + t.data + " ", out("", a.required, a.url), " (", out("", "ODbL", a.license_url), ")");
    (a.also || []).slice(1).forEach(x => f.append(" · ", out("", x.text, x.url))); return f;
  }
  async function show(box) {
    if (box.shadowRoot) return;
    const veel = at(box, "List") != null, id = String(at(box, "Route") || "").trim(), lang = T[at(box, "Lang")] ? at(box, "Lang") : (T[(document.documentElement.lang || "").slice(0, 2)] ? document.documentElement.lang.slice(0, 2) : "en"), t = T[lang];
    const keuze = String(at(box, "Show") || "").split(",").map(x => x.trim()).filter(x => DEEL.includes(x)), K = keuze.length ? keuze : STANDAARD, foto = at(box, "Photo");
    const o = { t, lang, dark: at(box, "Theme") === "dark", color: at(box, "Color"), photo: !veel && /^(https:\/\/|\/(?!\/))/.test(foto || "") ? foto : "", list: veel, wil: x => K.includes(x) };
    const root = box.attachShadow({ mode: "open" }), st = el("style"), leeg = txt => { const c = el("div", "c" + (o.dark ? " dark" : "")), b = el("div", "b"); c.lang = lang; kleur(c, o.color, o.dark); b.append(el("p", "s", txt)); c.append(b); return [c, b]; };
    st.textContent = CSS; root.append(st, leeg(t.load)[0]);
    const zet = (...n) => root.replaceChildren(st, ...n);
    let d, gone = false;
    try {
      const q = new URLSearchParams({ lang, key: at(box, "Key") || "" });
      if (veel) for (const [a, k] of [["Region", "region"], ["Country", "country"], ["MinKm", "min_km"], ["MaxKm", "max_km"], ["Level", "level"], ["MinUnpaved", "min_unpaved"], ["Avoid", "avoid"], ["Limit", "limit"]]) if (at(box, a)) q.set(k, at(box, a));
      const r = await fetch(`${API}/v1/embed${veel ? "" : "/" + encodeURIComponent(id)}?${q}`);
      d = await r.json(); gone = r.status === 404; // weggehaald: niet meer naar de route linken
      if (!r.ok) { console.warn("Skovra:", d.error && d.error.message); throw 0; }
      // zonder waarschuwingslijst tonen we de route niet
      if (!(veel ? d.routes : [d]).every(x => Array.isArray(x.warnings) && Array.isArray(x.line))) throw 0;
    } catch { const [c, b] = leeg(t.err); b.append(out("go", t.see, !veel && !gone && /^s[0-9a-f]{10}$/.test(id) ? APP + id : "https://skovra.app/")); zet(c); return; }
    if (!veel) return zet(kaart(d, o));
    if (!d.routes.length) return zet(leeg(t.none)[0]);
    const l = el("div", "l"); l.append(...d.routes.map(x => kaart(x, o))); const f = voet(d.attribution, t); if (o.dark) f.classList.add("dark"); zet(l, f);
  }
  const scan = () => document.querySelectorAll("[data-skovra-route],[data-skovra-list],[data-sente-route]").forEach(show);
  window.SkovraRoute = { scan };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan); else scan();
})();
