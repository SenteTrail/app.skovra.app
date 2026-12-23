// Skovra-routekaartje voor websites van partners. Gebruik:
//   <div data-skovra-route="s725ce3bb13" data-skovra-key="skovra_site_..." data-skovra-lang="nl"></div>
//   <script async src="https://skovra.app/embed/v1.js"></script>
// Optioneel: data-skovra-theme="dark". De vroegere namen (data-sente-…) blijven werken. Geen cookies, geen kaarttegels, geen lettertypes of andere bestanden van derden.
// Waarschuwingen staan altijd zichtbaar op het kaartje: dat is een voorwaarde om de routes te mogen tonen.
(() => {
  if (window.SenteRoute) { window.SenteRoute.scan(); return; }
  const self = document.currentScript, API = (self && self.dataset.api) || "https://usewnqqhvswypxiotiih.supabase.co/functions/v1/routes-api";
  const APP = "https://app.skovra.app/#route-";
  const T = {
    nl: { km: "Afstand", up: "Hoogtemeters", un: "Onverhard", lv: "Niveau", see: "Bekijk in Skovra", warn: "Let op", load: "Route laden…", err: "We kunnen deze route nu niet tonen.", na: "onbekend", map: "Vorm van de route", prof: "Hoogteprofiel", start: "Start", data: "Kaartdata" },
    en: { km: "Distance", up: "Climb", un: "Unpaved", lv: "Level", see: "View in Skovra", warn: "Please note", load: "Loading route…", err: "We can't show this route right now.", na: "unknown", map: "Shape of the route", prof: "Elevation profile", start: "Start", data: "Map data" },
    fr: { km: "Distance", up: "Dénivelé", un: "Non revêtu", lv: "Niveau", see: "Voir dans Skovra", warn: "Attention", load: "Chargement…", err: "Impossible d'afficher cet itinéraire pour l'instant.", na: "inconnu", map: "Tracé de l'itinéraire", prof: "Profil altimétrique", start: "Départ", data: "Données" },
    de: { km: "Distanz", up: "Höhenmeter", un: "Unbefestigt", lv: "Niveau", see: "In Skovra ansehen", warn: "Bitte beachten", load: "Route wird geladen…", err: "Diese Route kann gerade nicht angezeigt werden.", na: "unbekannt", map: "Form der Route", prof: "Höhenprofil", start: "Start", data: "Kartendaten" },
  };
  const CSS = `:host{display:block;container-type:inline-size}
.c{--bg:#fbf8f1;--ink:#1b2620;--mute:#5d665f;--line:#e2dccd;--map:#efe9dc;--warn:#fff1dc;--warnink:#5c3600;--stop:#b3261e;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:16px;overflow:hidden;font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;max-width:640px;text-align:left}
.c.dark{--bg:#101d17;--ink:#F4EFE6;--mute:#b4afa1;--line:#26392e;--map:#0b1410;--warn:#33270f;--warnink:#ffdca6;--stop:#c5352c}
*{box-sizing:border-box}
.m{background:var(--map);padding:14px}.m svg{display:block;width:100%;height:auto}.p{margin-top:6px}
.b{padding:16px;display:grid;gap:12px}
h3{font-size:19px;line-height:1.25;margin:0;font-weight:700;overflow-wrap:anywhere}.s{margin:2px 0 0;color:var(--mute);font-size:13px}
dl{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:0}dt{color:var(--mute);font-size:12px}dd{margin:0;font-weight:700;font-size:16px;overflow-wrap:anywhere}
@container (max-width:419px){dl{grid-template-columns:1fr 1fr}}
.w{border-radius:10px;background:var(--warn);color:var(--warnink);padding:10px 12px;font-size:13.5px}.w b{display:block;margin-bottom:2px}.w ul{margin:0;padding-left:18px}.w li+li{margin-top:3px}
.x{border-radius:10px;background:var(--stop);color:#fff;padding:10px 12px;font-weight:600;font-size:14px}.x p{margin:0}.x p+p{margin-top:6px}
a{color:inherit}.go{display:flex;align-items:center;justify-content:center;min-height:46px;padding:8px 16px;border-radius:999px;background:#E8743B;color:#1b0f08;font-weight:700;text-decoration:none;text-align:center}
.go:hover{background:#ff8d55}a:focus-visible{outline:3px solid #E8743B;outline-offset:3px}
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
    g.append(sv("polyline", { points: pt.map(p => p.join()).join(" "), fill: "none", stroke: "#E8743B", "stroke-width": 4, "stroke-linejoin": "round", "stroke-linecap": "round" }), sv("circle", { cx: pt[0][0], cy: pt[0][1], r: 8, fill: "#1F3A2E", stroke: "#fff", "stroke-width": 3 }));
    return g;
  }
  function profSvg(a, label) {
    const lo = Math.min(...a), r = Math.max(Math.max(...a) - lo, 60), n = a.length - 1, pts = a.map((v, i) => `${(600 * i / n).toFixed(1)},${(62 - (v - lo) / r * 56).toFixed(1)}`).join(" ");
    const g = sv("svg", { viewBox: "0 0 600 66", role: "img", "aria-label": label, class: "p" });
    g.append(sv("polygon", { points: `0,66 ${pts} 600,66`, fill: "#E8743B", "fill-opacity": .22 }), sv("polyline", { points: pts, fill: "none", stroke: "#E8743B", "stroke-width": 2 }));
    return g;
  }
  const at = (box, k) => box.dataset["skovra" + k] ?? box.dataset["sente" + k];
  async function show(box) {
    if (box.shadowRoot) return;
    const id = String(at(box, "Route") || "").trim(), lang = T[at(box, "Lang")] ? at(box, "Lang") : (T[(document.documentElement.lang || "").slice(0, 2)] ? document.documentElement.lang.slice(0, 2) : "en"), t = T[lang];
    const root = box.attachShadow({ mode: "open" }), st = el("style"), c = el("div", "c" + (at(box, "Theme") === "dark" ? " dark" : "")), b = el("div", "b");
    st.textContent = CSS; b.append(el("p", "s", t.load)); c.append(b); c.lang = lang; root.append(st, c);
    let d, gone = false;
    try {
      const r = await fetch(`${API}/v1/embed/${encodeURIComponent(id)}?lang=${lang}&key=${encodeURIComponent(at(box, "Key") || "")}`);
      d = await r.json(); gone = r.status === 404; // weggehaald: niet meer naar de route linken
      if (!r.ok) { console.warn("Skovra:", d.error && d.error.message); throw 0; }
      // zonder waarschuwingslijst tonen we de route niet
      if (!Array.isArray(d.warnings) || !Array.isArray(d.line)) throw 0;
    } catch { b.replaceChildren(el("p", "s", t.err), out("go", t.see, !gone && /^s[0-9a-f]{10}$/.test(id) ? APP + id : "https://skovra.app/")); return; }
    const nf = (x, m) => Number(x).toLocaleString(lang, { maximumFractionDigits: m }), m = el("div", "m"), hd = el("div"), dl = el("dl");
    m.append(mapSvg(d.line, t.map), profSvg(d.profile, t.prof));
    hd.append(el("h3", "", d.name), el("p", "s", d.status.text));
    for (const [k, v] of [[t.km, nf(d.distance_km, 1) + " km"], [t.up, (d.climb_uncertain ? "± " : "") + nf(d.climb_m, 0) + " m"], [t.un, d.unpaved_percent == null ? t.na : d.unpaved_percent + "%"], [t.lv, d.level.text]]) { const x = el("div"); x.append(el("dt", "", k), el("dd", "", v)); dl.append(x); }
    const stop = d.warnings.filter(w => w.severity === "stop"), rest = d.warnings.filter(w => w.severity !== "stop"), parts = [hd];
    if (stop.length) { const x = el("div", "x"); stop.forEach(w => x.append(el("p", "", "⚠ " + w.text))); parts.push(x); }
    parts.push(dl);
    if (rest.length) { const x = el("div", "w"), u = el("ul"); rest.forEach(w => u.append(el("li", "", w.text))); x.append(el("b", "", t.warn), u); parts.push(x); }
    const f = el("p", "f"); f.append(t.data + " ", out("", d.attribution.required, d.attribution.url), " (", out("", "ODbL", d.attribution.license_url), ")");
    (d.attribution.also || []).slice(1).forEach(a => f.append(" · ", out("", a.text, a.url)));
    parts.push(out("go", t.see, APP + id), f);
    b.replaceChildren(...parts); c.prepend(m);
  }
  const scan = () => document.querySelectorAll("[data-skovra-route],[data-sente-route]").forEach(show);
  window.SenteRoute = { scan };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan); else scan();
})();
