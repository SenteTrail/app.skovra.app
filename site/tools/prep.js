// Haalt routes en wedstrijden uit de app (src/) voor de website: node site/tools/prep.js
const fs = require("fs"), path = require("path");
const SRC = path.join(__dirname, "..", "..", "src");
function arr(text, name) {
  const i = text.indexOf("const " + name + "="), j = text.indexOf("[", i); let d = 0, k = j;
  for (; k < text.length; k++) { if (text[k] === "[") d++; else if (text[k] === "]" && --d === 0) break; }
  return JSON.parse(text.slice(j, k + 1));
}
const hav = (a, b) => { const t = Math.PI / 180, x = Math.sin((b[0] - a[0]) * t / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin((b[1] - a[1]) * t / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const level = (d, e) => { const x = d + e / 100, h = e / Math.max(d, .1); if (x >= 60 || (h >= 45 && d >= 18)) return 3; if (x >= 32 || (h >= 35 && d >= 12)) return 2; if (x < 14 && h < 28) return 0; return 1; }; // zelfde als de app (src.html)
const slug = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function resample(trk, n) {
  const c = [0]; for (let i = 1; i < trk.length; i++) c.push(c[i - 1] + hav(trk[i - 1], trk[i]));
  const tot = c[c.length - 1], out = []; let j = 0;
  for (let s = 0; s < n; s++) { const want = tot * s / (n - 1); while (j < c.length - 2 && c[j + 1] < want) j++; const p = trk[j]; out.push([+p[0].toFixed(5), +p[1].toFixed(5), Math.round(p[2] || 0)]); }
  return out;
}
const R = arr(fs.readFileSync(path.join(SRC, "routes.js"), "utf8"), "ROUTES")
  .filter(r => r.src !== "moto") // motorritten zijn niet gelopen: niet op de website
  .map(r => ({ id: r.id, slug: slug(r.n), n: r.n, w: r.w, c: r.c, d: r.d, e: r.e, kind: r.src || "run", l: level(r.d, r.e), loop: hav(r.trk[0], r.trk[r.trk.length - 1]) < 1, trk: resample(r.trk, 160) }));
// zelfde namen als in de app (tools/routes-gen/eu/namen.json). De slug blijft van de oude naam komen: bestaande links blijven werken.
const NAMEN = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "tools/routes-gen/eu/namen.json"), "utf8"));
for (const r of R) { const v = NAMEN[r.id]; if (Array.isArray(v)) { r.oud = r.n; r.nn = v; r.n = v.join(" en ") } }
const seen = new Set(); for (const r of R) { while (seen.has(r.slug)) r.slug += "-2"; seen.add(r.slug); }
const races = arr(fs.readFileSync(path.join(SRC, "src.html"), "utf8"), "RACES");
fs.writeFileSync(path.join(__dirname, "routes.json"), JSON.stringify(R));
// Sente-suggesties (berekende offroad-lussen, sug.json in de repo-root): alleen samenvatting voor aantallen en kaart
const SUGF = path.join(__dirname, "..", "..", "sug.json");
const S = fs.existsSync(SUGF) ? JSON.parse(fs.readFileSync(SUGF, "utf8")) : [];
// regio-bestanden (sug/<regio>.json) tellen ook mee
const SUGD = path.join(__dirname, "..", "..", "sug");
if (fs.existsSync(SUGD)) for (const f of fs.readdirSync(SUGD)) if (f.endsWith(".json") && f !== "index.json") { try { const a = JSON.parse(fs.readFileSync(path.join(SUGD, f), "utf8")); if (Array.isArray(a)) S.push(...a) } catch {} }
// spoor staat als polyline-tekst in r.p (lat, lon ×1e5, hoogte); alleen het eerste punt is nodig
const sugFirst = p => { const v = [0, 0]; let i = 0; for (let k = 0; k < 2; k++) { let b, sh = 0, x = 0; do { b = p.charCodeAt(i++) - 63; x |= (b & 31) << sh; sh += 5 } while (b >= 32); v[k] = (x & 1) ? ~(x >> 1) : (x >> 1) } return [v[0] / 1e5, v[1] / 1e5] };
fs.writeFileSync(path.join(__dirname, "sug.json"), JSON.stringify(S.map(r => { const f = r.trk ? r.trk[0] : sugFirst(r.p); return { n: r.n, c: r.c, d: r.d, e: r.e, off: r.off, la: +f[0].toFixed(4), lo: +f[1].toFixed(4) } })));
fs.writeFileSync(path.join(__dirname, "races.json"), JSON.stringify(races));
console.log(R.length, "routes,", S.length, "suggesties,", races.length, "wedstrijden");
