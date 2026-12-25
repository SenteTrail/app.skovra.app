// Bouwt de Sente-website in vier talen: Nederlands in de root, Frans in fr/, Engels in en/, Duits in de/.
//   node site/tools/prep.js    haalt routes en wedstrijden uit de app (src/)
//   node site/tools/build.js   schrijft alle pagina's
// Alle teksten staan in site/tools/i18n.js.
// Privacy-pagina's (privacy.html, privacy-en.html) worden met de hand bijgehouden:
// build.js houdt hun inhoud en vervangt alleen kop, menu en voet. Frans en Duits verwijzen naar de Engelse versie.
const fs = require("fs"), path = require("path");
const SITE = path.join(__dirname, ".."), T = __dirname;
const I18N = require("./i18n.js");
const LANGS = ["nl", "fr", "en", "de"];
const BASE = "https://sentetrail.com/"; // adres van de website (repo SenteTrail/sentetrail.com krijgt site/)
// Adres van de app. Absoluut, want op sentetrail.com staat de site in de root en wijst "../" niet meer naar de app.
// Zolang DOMAIN_LIVE in src.html false is, blijft github.io het echte adres (daar staan de gegevens van de gebruikers).
const APP = "https://app.sentetrail.com/";
// Naam, adressen en kanalen: src/merk.json. Hieronder en in i18n.js staat overal "Sente"; zet() maakt er bij het schrijven het actieve merk van.
const MERK = JSON.parse(require("child_process").execFileSync("python3", [path.join(SITE, "..", "src", "merk.py"), "--json"], { encoding: "utf8" }));
const RX = new RegExp(MERK.rx, "g");
const zet = s => s.replace(RX, (m, ...g) => MERK.naar[g.findIndex(x => typeof x === "string")]);
const WMB = fs.readFileSync(path.join(SITE, "..", "src", "merk", MERK.merk + ".svg"), "utf8").match(/viewBox="([^"]*)"/)[1].split(" "), wmw = h => Math.round(h * WMB[2] / WMB[3]);
const ROUTES = JSON.parse(fs.readFileSync(path.join(T, "routes.json"), "utf8"));
const RACES = JSON.parse(fs.readFileSync(path.join(T, "races.json"), "utf8"));
const EU = JSON.parse(fs.readFileSync(path.join(T, "europe.json"), "utf8"));
const SUG = fs.existsSync(path.join(T, "sug.json")) ? JSON.parse(fs.readFileSync(path.join(T, "sug.json"), "utf8")) : [];
const TODAY = new Date().toISOString().slice(0, 10);

const FLAG = { "België": "BE", "Frankrijk": "FR", "Italië": "IT", "Slovenië": "SI", "Spanje": "ES", "Duitsland": "DE", "Luxemburg": "LU", "Portugal": "PT", "IJsland": "IS", "Zwitserland": "CH", "Oostenrijk": "AT", "Nederland": "NL" };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let t = I18N.nl, L = "nl"; // huidige taal tijdens het bouwen
const nf = (n, d = 1) => Number(n).toLocaleString(t.locale, { maximumFractionDigits: d });
const hav = (a, b) => { const r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const place = r => r.w.split(",")[0];
const cn = c => t.country(c);
const rn = n => { const r = ROUTES.find(r => r.nn && r.n === n); return r ? r.nn.join({ nl: " en ", fr: " et ", en: " and ", de: " und " }[t.htmlLang.slice(0, 2)] || " & ") : t.rname(n) }; // beschrijvend deel van de routenaam vertaald
const dateL = d => { const [y, m, dd] = d.split("-"); return `${+dd}${L === "de" ? "." : ""} ${t.months[+m - 1]} ${y}`; };
const pre = l => l === "nl" ? "" : l + "/"; // map van een taal
const up = file => "../".repeat(file.split("/").length - 1); // van een bestand terug naar de root van de site

// ---------- tekenen ----------
function proj(trk, W, H, pad) {
  const la = trk.map(q => q[0]), lo = trk.map(q => q[1]), k = Math.cos(la[0] * Math.PI / 180);
  const x0 = Math.min(...lo) * k, x1 = Math.max(...lo) * k, y0 = Math.min(...la), y1 = Math.max(...la);
  const s = Math.min((W - 2 * pad) / (x1 - x0 || 1), (H - 2 * pad) / (y1 - y0 || 1));
  const ox = (W - (x1 - x0) * s) / 2, oy = (H - (y1 - y0) * s) / 2;
  return trk.map(q => [ox + (q[1] * k - x0) * s, H - (oy + (q[0] - y0) * s)]);
}
function topo(W, H, seed) {
  let o = "";
  for (let i = 0; i < 12; i++) {
    const y = H * (i + 1) / 13, a = 14 + ((seed * 7 + i * 13) % 26), b = (seed * 3 + i * 5) % 17;
    o += `<path d="M0 ${y.toFixed(0)} C${W * .22} ${(y - a).toFixed(0)} ${W * .48} ${(y + a + b).toFixed(0)} ${W * .74} ${(y - a / 2).toFixed(0)} S${W} ${(y + a / 3).toFixed(0)} ${W} ${y.toFixed(0)}" fill="none" stroke="#1c3125" stroke-width="1.3"/>`;
  }
  return o;
}
function mapSvg(r, W, H, pad, sw) {
  const p = proj(r.trk, W, H, pad), d = "M" + p.map(q => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L");
  const s = p[0], e = p[p.length - 1];
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t.mapAria(rn(r.n)))}"><rect width="${W}" height="${H}" fill="#0f1a14"/>${topo(W, H, r.d | 0)}<path d="${d}" fill="none" stroke="#E8743B" stroke-opacity=".25" stroke-width="${sw * 3.2}" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#E8743B" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"/>${r.loop ? "" : `<circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="${sw * 1.5}" fill="#0f1a14" stroke="#F4EFE6" stroke-width="${sw * .7}"/>`}<circle cx="${s[0].toFixed(1)}" cy="${s[1].toFixed(1)}" r="${sw * 1.7}" fill="#F4EFE6" stroke="#E8743B" stroke-width="${sw * .8}"/></svg>`;
}
function profile(r) {
  const tk = r.trk, c = [0];
  for (let i = 1; i < tk.length; i++) c.push(c[i - 1] + hav(tk[i - 1], tk[i]));
  const el = tk.map(q => q[2]), lo = Math.min(...el), hi = Math.max(...el), W = 1000, H = 160, tot = c[c.length - 1];
  const pts = tk.map((q, i) => `${(c[i] / tot * W).toFixed(1)},${(H - 8 - (q[2] - lo) / (hi - lo || 1) * (H - 24)).toFixed(1)}`).join(" ");
  return { svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(t.profAria(lo, hi))}"><defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8743B" stop-opacity=".45"/><stop offset="1" stop-color="#E8743B" stop-opacity="0"/></linearGradient></defs><polygon points="0,${H} ${pts} ${W},${H}" fill="url(#pg)"/><polyline points="${pts}" fill="none" stroke="#E8743B" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>`, lo, hi };
}
const euP = (la, lo) => [((lo - EU.L0) / (EU.L1 - EU.L0) * EU.W), ((EU.B1 - la) / (EU.B1 - EU.B0) * EU.H)];
function euMap(routes, races, root) {
  const inBox = ([x, y]) => x > 0 && x < EU.W && y > 0 && y < EU.H;
  const sg = SUG.map(r => euP(r.la, r.lo)).filter(inBox);
  const rd = routes.map(r => ({ r, p: euP(r.trk[0][0], r.trk[0][1]) })).filter(o => inBox(o.p));
  const rc = races.map(r => euP(r.la, r.lo)).filter(inBox);
  return `<svg viewBox="0 0 ${EU.W} ${EU.H}" role="img" aria-label="${esc(t.euAria(routes.length, races.length))}">
<path d="${EU.d}" fill="#16261e" stroke="#26392e" stroke-width="1.2"/>
${sg.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.2" fill="#7bc47f" opacity=".75"/>`).join("")}
${rc.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="6" fill="none" stroke="#F4EFE6" stroke-width="2" opacity=".85"/>`).join("")}
${rd.map(o => `<a href="${root}routes/${o.r.slug}.html"><circle cx="${o.p[0].toFixed(1)}" cy="${o.p[1].toFixed(1)}" r="7" fill="#E8743B" stroke="#0b1410" stroke-width="2"><title>${esc(rn(o.r.n))}</title></circle></a>`).join("")}
</svg>`;
}
// root = map van de huidige taal (relatief), data-c blijft de Nederlandse landnaam (filter)
const card = (r, root) => `<a class="rc" href="${root}routes/${r.slug}.html" data-l="${r.l}" data-c="${esc(r.c)}"><div class="mini">${mapSvg(r, 400, 250, 28, 3.5)}</div><div class="b"><span class="lv lv${r.l}">${t.lv[r.l]}</span><h3>${esc(rn(r.n).replace(/ \d+ km$/, ""))}</h3><div class="where">${esc(place(r))}, ${esc(cn(r.c))}</div><div class="st"><span><b>${nf(r.d)}</b> km</span><span><b>${nf(r.e, 0)}</b> ${t.hm}</span><span>${r.loop ? t.loop : t.ab}</span></div></div></a>`;
const ph = (A, src, alt) => `<div class="ph"><img src="${A}img/app/${L}/${src}.jpg" alt="${esc(alt)}" width="600" height="1300" loading="lazy"></div>`;
const ticks = a => `<ul class="ticks">${a.map(([b, s]) => `<li><b>${b}</b>${s}</li>`).join("")}</ul>`;

// Sociale kanalen van Sente: in de voet van elke pagina, op de contactpagina en als sameAs in de JSON-LD.
const SOCIAL = [
  ["Instagram", "https://www.instagram.com/skovra.app/", '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/></svg>'],
  ["Facebook", "https://www.facebook.com/61597492423887", '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21z"/></svg>'],
  ["LinkedIn", "https://www.linkedin.com/company/sentetrail", '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4v11H3zM9.5 9.75h3.8v1.5h.1c.5-.9 1.8-1.9 3.7-1.9 4 0 4.7 2.6 4.7 6v5.4h-4v-4.8c0-1.2 0-2.6-1.6-2.6s-1.9 1.2-1.9 2.5v4.9h-4z"/></svg>'],
];
const socialLinks = cls => `<div class="${cls}">${SOCIAL.map(([n, u, svg]) => `<a href="${u}" target="_blank" rel="noopener me" aria-label="${esc(t.social(n))}">${svg}<span>${n}</span></a>`).join("")}</div>`;
const ORG = () => ({ "@context": "https://schema.org", "@type": "Organization", "@id": BASE + "#org", name: "Sente", alternateName: ["Sente Trail"], url: BASE, logo: BASE + "logo-512.png", description: t.fact(TOTAL, ROUTES.length), areaServed: "Europe", address: { "@type": "PostalAddress", addressCountry: "BE" }, sameAs: SOCIAL.map(s => s[1]) });
const strip = h => h.replace(/<[^>]+>/g, "");

// ---------- pagina ----------
const privacyFor = l => l === "nl" ? "privacy.html" : `privacy-${l}.html`;
// alt = { taal: pad vanaf de root van de site } voor de taalkeuze en hreflang
function langMenu(A, alt) {
  return `<details class="lang"><summary aria-label="${esc(t.langLabel)}: ${t.name}">${t.short}</summary><div>${LANGS.map(l => `<a href="${A}${alt[l]}" hreflang="${l}" lang="${l}" data-lang="${l}"${l === L ? ' aria-current="true"' : ""}>${I18N[l].name}</a>`).join("")}</div></details>`;
}
const NAV = (A, H, alt) => `<nav><div class="w">
 <a class="logo" href="${H}index.html" aria-label="${esc(t.nav.home)}"><img src="${A}icon.svg" alt="" width="34" height="34"><img class="wm" src="${A}woordmerk.svg" alt="Sente" width="${wmw(24)}" height="24" style="height:22px"></a>
 <div class="links">
  <a href="${H}routes/">${t.nav.routes}</a>
  <a href="${H}index.html#planner" class="opt">${t.nav.planner}</a>
  <a href="${H}index.html#veilig" class="opt">${t.nav.safety}</a>
  <a href="${H}index.html#wedstrijden" class="opt">${t.nav.races}</a>
  ${langMenu(A, alt)}
  <a href="${APP}" class="btn">${t.nav.app}</a>
 </div>
</div></nav>`;
const FOOT = (A, H, alt) => `<footer><div class="w">
 <div><img src="${A}woordmerk.svg" alt="Sente" width="${wmw(30)}" height="30"><p style="margin-top:14px">${t.foot.tag}</p></div>
 <div class="fl"><a href="${APP}">${t.foot.app}</a><a href="${APP}installeer/">${t.foot.install}</a><a href="${H}routes/">${t.nav.routes}</a><a href="${H}index.html#wedstrijden">${t.nav.races}</a><a href="${H}contact.html">${t.foot.contact}</a><a href="${A}${privacyFor(L)}">${t.foot.privacy}</a></div>
 ${socialLinks("social")}
 <div class="fl langs" aria-label="${esc(t.langLabel)}">${LANGS.map(l => `<a href="${A}${alt[l]}" hreflang="${l}" lang="${l}" data-lang="${l}"${l === L ? ' aria-current="true"' : ""}>${I18N[l].name}</a>`).join("")}</div>
 <p style="width:100%;margin:0;font-size:13px">${t.foot.copy}</p>
</div></footer>`;
// Op Nederlandse pagina's: bezoekers met een Franse, Engelse of Duitse browser (of een andere taal: Engels)
// gaan één keer automatisch naar hun taal. Een gekozen taal (localStorage sente.lang) wint altijd.
const autoLang = alt => `<script>(function(){try{if(/bot|crawl|spider|slurp|lighthouse|preview/i.test(navigator.userAgent))return;var s=localStorage.getItem("sente.lang");if(s)return;var l=((navigator.languages&&navigator.languages[0])||navigator.language||"nl").slice(0,2).toLowerCase(),m={nl:"nl",fr:"fr",de:"de"}[l]||"en",a=${JSON.stringify(alt)};if(m!=="nl"&&a[m])location.replace(a[m]+location.hash)}catch(e){}})()</script>\n`;

function page({ key, title, desc, body, jsonld, img, alt, hl = LANGS }) {
  // key = pad binnen een taal (index.html, routes/x.html, contact.html); alt = paden per taal vanaf de site-root
  alt = alt || Object.fromEntries(LANGS.map(l => [l, pre(l) + key]));
  const file = alt[L], A = up(file), H = A + pre(L);
  const url = u => BASE + u.replace(/index\.html$/, "");
  const rel = Object.fromEntries(LANGS.map(l => [l, A + alt[l]]));
  return `<!DOCTYPE html>
<html lang="${t.htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url(file)}">
${hl.length > 1 ? hl.map(l => `<link rel="alternate" hreflang="${l}" href="${url(alt[l])}">`).join("\n") + `\n${hl === LANGS ? `<link rel="alternate" hreflang="x-default" href="${url(alt.en)}">\n` : ""}` : ""}<meta property="og:type" content="website">
<meta property="og:site_name" content="Sente">
<meta property="og:locale" content="${t.ogLocale}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url(file)}">
<meta property="og:image" content="${BASE}${img || "og.png"}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b1410">
${L === "nl" && alt.fr !== alt.nl ? autoLang(rel) : ""}<link rel="icon" href="${A}favicon.png">
<link rel="icon" href="${A}icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${APP}apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@600;700&family=Unbounded:wght@700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${A}style.css">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>\n` : ""}</head>
<body>
${NAV(A, H, alt)}
${body(A, H)}
${FOOT(A, H, alt)}
<script>window.SENTE_APP=${JSON.stringify(APP)}</script>
<script src="${A}site.js"></script>
</body>
</html>
`;
}
const written = new Set();
const write = (file, html) => { const f = path.join(SITE, file); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, zet(html)); written.add(file); };

// ---------- cijfers ----------
const countries = Object.entries(ROUTES.reduce((a, r) => (a[r.c] = (a[r.c] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1]);
const TOTAL = ROUTES.length + SUG.length;
const sugKm = SUG.length ? [Math.round(Math.min(...SUG.map(r => r.d))), Math.round(Math.max(...SUG.map(r => r.d)))] : [0, 0];
const sugOff = SUG.length ? Math.round(SUG.reduce((a, r) => a + (r.off || 0), 0) / SUG.length * 100) : 0;
const upcoming = RACES.filter(r => r.d >= TODAY).sort((a, b) => a.d.localeCompare(b.d));
const pickFirst = re => ROUTES.find(r => re.test(r.oud || r.n));
const featured = [/^Bohinj – Triglav/, /^La Roche – Ourthelus 21/, /^Passo Falzarego/, /^La Bresse – Hohneck/, /^Aywaille – Ninglinspo/, /^Artenara/].map(pickFirst).filter(Boolean);
const hero = pickFirst(/^Bohinj – Triglav/);
const raceRow = r => `<a class="race" href="${esc(r.u)}" rel="noopener"><time datetime="${r.d}">${dateL(r.d)}</time><div><b>${esc(r.n)}</b><span>${esc(t.raceW(r.w))} · ${esc(t.raceK(r.k))}</span></div>${/UTMB/.test(r.n + " " + r.k) ? "<em>UTMB World Series</em>" : "<span></span>"}</a>`;

for (L of LANGS) {
  t = I18N[L];
  const naam = t.naam[MERK.merk]; // uitleg over de naam, per merk

  // ---------- home ----------
  write(pre(L) + "index.html", page({
    key: "index.html", img: "og.png",
    title: t.home.title, desc: t.home.desc(nf(TOTAL, 0)),
    jsonld: [ORG(),
      { "@context": "https://schema.org", "@type": "WebSite", "@id": BASE + pre(L) + "#site", name: "Sente", url: BASE + pre(L), inLanguage: t.htmlLang, publisher: { "@id": BASE + "#org" } },
      { "@context": "https://schema.org", "@type": "WebApplication", name: "Sente", url: APP, applicationCategory: "SportsApplication", operatingSystem: "Web browser", browserRequirements: "Requires a modern web browser (iPhone, Android or desktop)", isAccessibleForFree: true, inLanguage: ["nl", "fr", "en", "de"], description: t.fact(TOTAL, ROUTES.length), publisher: { "@id": BASE + "#org" }, offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" } },
      { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: t.htmlLang, mainEntity: [[t.factQ, t.fact(TOTAL, ROUTES.length)], ...t.faq.q(privacyFor(L))].map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: strip(a) } })) }],
    body: (A, H) => `<main>
<header class="hero">
 <picture><source media="(max-width:860px)" srcset="${A}img/hero-1200.jpg"><img src="${A}img/hero.jpg" alt="${esc(t.home.heroAlt(nf(hero.d)))}" fetchpriority="high"></picture>
 <div class="tagline">${t.home.onMap} <b>${esc(rn(hero.n))}</b> · ${nf(hero.e, 0)} ${t.hm} · ${esc(cn(hero.c))}</div>
 <div class="w">
  <div>
   <h1>${t.home.h1}</h1>
   <p class="lead">${t.home.lead}</p>
   <div class="cta"><a class="btn" href="${APP}">${t.home.cta}</a><a class="btn ghost" href="${APP}installeer/">${t.home.cta2}</a></div>
   <small>${t.home.small}</small>
  </div>
  <div class="phone"><img src="${A}img/app/${L}/kaart.jpg" alt="${esc(t.home.phoneAlt)}" width="600" height="1300" loading="eager"></div>
 </div>
</header>

<section class="why" id="waarom"><div class="w">
 <div class="whyhead">
  <span class="kick">${t.why.kick}</span>
  <h2>${t.why.h2}</h2>
  <p class="lead">${t.why.lead}</p>
 </div>
 <div class="vs">
  <figure><img src="${A}img/waarom-a.jpg" alt="${esc(t.why.altA)}" width="900" height="900" loading="lazy"><figcaption><b>${t.why.capA[0]}</b>${t.why.capA[1]}</figcaption></figure>
  <figure class="b"><img src="${A}img/waarom-b.jpg" alt="${esc(t.why.altB)}" width="900" height="900" loading="lazy"><figcaption><b>${t.why.capB[0]}</b>${t.why.capB[1]}</figcaption></figure>
 </div>
 <p class="note">${t.why.note}</p>
 <div class="rows">
  ${t.why.rows(ROUTES.length, nf(SUG.length, 0), sugOff).map(([a, b, c]) => `<div class="row"><p class="them">${a}</p><p class="us"><b>${b}</b> ${c}</p></div>`).join("\n  ")}
 </div>
</div></section>

<div class="nums"><div class="w">
 ${[TOTAL, ROUTES.length, SUG.length, upcoming.length].map((n, i) => `<div><b>${n}</b><span>${t.nums(sugOff)[i]}</span></div>`).join("\n ")}
</div></div>

<section class="naam" id="naam"><div class="w">
 <div class="def">
  <p class="word">${MERK.naam.toLowerCase()}</p>
  <p class="pos">${naam.pos}</p>
  <p class="mean">${naam.mean}</p>
 </div>
 <div>
  <span class="kick">${naam.kick}</span>
  <h2>${naam.h2}</h2>
  <p>${naam.p}</p>
 </div>
</div></section>

<section class="feat" id="planner"><div class="w">
 <div class="txt">
  <span class="kick">${t.planner.kick}</span>
  <h2>${t.planner.h2}</h2>
  <p>${t.planner.p}</p>
  ${ticks(t.planner.ticks)}
 </div>
 <div class="duo">${ph(A, "planner", t.planner.alt)}</div>
</div></section>

<section class="feat flip"><div class="w">
 <div class="txt">
  <span class="kick">${t.before.kick}</span>
  <h2>${t.before.h2}</h2>
  <p>${t.before.p}</p>
  ${ticks(t.before.ticks)}
 </div>
 <div class="duo">${ph(A, "route", t.before.alt[0])}${ph(A, "route-profiel", t.before.alt[1])}</div>
</div></section>

<section class="feat"><div class="w">
 <div class="txt">
  <span class="kick">${t.onway.kick}</span>
  <h2>${t.onway.h2}</h2>
  <p>${t.onway.p}</p>
  ${ticks(t.onway.ticks)}
 </div>
 <div class="duo">${ph(A, "navigatie", t.onway.alt[0])}${ph(A, "opname", t.onway.alt[1])}</div>
</div></section>

<section class="feat flip"><div class="w">
 <div class="txt">
  <span class="kick">${t.d3.kick}</span>
  <h2>${t.d3.h2}</h2>
  <p>${t.d3.p}</p>
  ${ticks(t.d3.ticks)}
 </div>
 <div class="duo">${ph(A, "alpien", t.d3.alt[0])}${ph(A, "offline", t.d3.alt[1])}</div>
</div></section>

<section class="safe" id="veilig"><div class="w">
 <div class="safetop"><div>
 <span class="kick">${t.safe.kick}</span>
 <h2>${t.safe.h2}</h2>
 <p>${t.safe.p}</p>
 <div class="levels">${t.lv.map((l, i) => `<div>${l}<small>${t.lvSmall[i]}</small></div>`).join("")}</div>
 </div>${ph(A, "veilig", t.safe.alt)}</div>
 <div class="grid4">
  ${[
    `<svg viewBox="0 0 42 42" fill="none" stroke="#1b0f08" stroke-width="3" stroke-linejoin="round"><path d="M21 4l14 5v10c0 9-6 15-14 19C13 34 7 28 7 19V9z"/><path d="M15 21l4 4 8-8" stroke-linecap="round"/></svg>`,
    `<svg viewBox="0 0 42 42" fill="none" stroke="#1b0f08" stroke-width="3" stroke-linecap="round"><path d="M21 5l17 30H4z" stroke-linejoin="round"/><path d="M21 17v8M21 30v.5"/></svg>`,
    `<svg viewBox="0 0 42 42" fill="none" stroke="#1b0f08" stroke-width="3" stroke-linecap="round"><circle cx="21" cy="21" r="15"/><path d="M21 12v10l6 4"/></svg>`,
    `<svg viewBox="0 0 42 42" fill="none" stroke="#1b0f08" stroke-width="3" stroke-linecap="round"><path d="M8 28a9 9 0 0 1 2-17 11 11 0 0 1 21 3 7 7 0 0 1 1 14z" stroke-linejoin="round"/></svg>`,
  ].map((svg, i) => `<div>${svg}<h3>${t.safe.cards[i][0]}</h3><p>${t.safe.cards[i][1]}</p></div>`).join("\n  ")}
 </div>
</div></section>

<section class="eu"><div class="w">
 <div class="eumap">${euMap(ROUTES, upcoming, H)}<div class="mapkey"><span><i></i>${t.eu.key[0]}</span>${SUG.length ? `<span><i class="s"></i>${t.eu.key[1]}</span>` : ""}<span><i class="r"></i>${t.eu.key[2]}</span></div></div>
 <div>
  <span class="kick">${t.eu.kick}</span>
  <h2>${t.eu.h2(nf(TOTAL, 0))}</h2>
  <p>${t.eu.p(ROUTES.length)}</p>
  <div class="split" role="img" aria-label="${esc(t.eu.aria(ROUTES.length, nf(SUG.length, 0)))}">
   <div class="sb"><i style="flex:${ROUTES.length}"></i><i class="s" style="flex:${SUG.length || 0}"></i></div>
   <div class="sl"><div><b>${ROUTES.length}</b>${t.eu.s1}<span>${t.eu.s1t(countries.length)}</span></div>${SUG.length ? `<div><b class="g">${nf(SUG.length, 0)}</b>${t.eu.s2}<span>${t.eu.s2t(sugKm[0], sugKm[1], sugOff)}</span></div>` : ""}</div>
  </div>
 </div>
</div></section>

<section style="padding-top:0"><div class="w">
 <h2>${t.feat.h2}</h2>
 <div class="grid">${featured.map(r => card(r, H)).join("")}</div>
 <p style="margin-top:30px"><a class="btn ghost" href="${H}routes/">${t.feat.all(ROUTES.length)}</a></p>
</div></section>

<section class="watch" id="wedstrijden"><div class="w">
 <span class="kick">${t.races.kick}</span>
 <h2>${t.races.h2}</h2>
 <p>${t.races.p}</p>
 <div class="racewrap"><div><div class="races">${upcoming.slice(0, 7).map(raceRow).join("")}</div>
 <p class="note" style="margin-top:14px">${t.races.note}</p></div>${ph(A, "wedstrijden", t.races.alt)}</div>
</div></section>

<section class="feat flip"><div class="w">
 <div class="txt">
  <span class="kick">${t.watch.kick}</span>
  <h2>${t.watch.h2}</h2>
  <p>${t.watch.p}</p>
  <div class="chips">${t.watch.chips.map(c => `<span class="chip">${c}</span>`).join("")}</div>
 </div>
 <div class="duo">${ph(A, "horloge", t.watch.alt)}</div>
</div></section>

<section class="go" id="start"><div class="w">
 <div>
  <h2>${t.go.h2}</h2>
  <p>${t.go.p}</p>
  <ol class="steps">${t.go.steps(APP).map(s => `<li>${s}</li>`).join("")}</ol>
  <p><a class="btn" href="${APP}">${t.go.btn}</a> <a class="btn ghost" href="${APP}installeer/">${t.go.btn2}</a></p>
 </div>
 <form id="waitForm" novalidate>
  <h3>${t.go.form.h3}</h3>
  <label>${t.go.form.mail}<input id="w-mail" type="email" autocomplete="email" required placeholder="${esc(t.go.form.ph)}"></label>
  <label>${t.go.form.phone}<select id="w-os"><option>iPhone</option><option>Android</option></select></label>
  <label>${t.go.form.dist}<select id="w-lvl">${I18N.nl.go.form.distO.map((v, i) => `<option value="${esc(v)}">${t.go.form.distO[i]}</option>`).join("")}</select></label>
  <label class="chk"><input id="w-ok" type="checkbox"> <span>${t.go.form.chk(A + privacyFor(L))}</span></label>
  <button type="submit">${t.go.form.submit}</button>
  <p class="ok" id="waitMsg" role="status" hidden></p>
 </form>
</div></section>

<section class="faq" id="vragen"><div class="w" style="max-width:860px">
 <h2>${t.faq.h2}</h2>
 ${[[t.factQ, t.fact(nf(TOTAL, 0), ROUTES.length)], ...t.faq.q(A + privacyFor(L))].map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("\n ")}
</div></section>
</main>`
  }));

  // ---------- routes-overzicht ----------
  write(pre(L) + "routes/index.html", page({
    key: "routes/index.html",
    title: t.list.title(ROUTES.length), desc: t.list.desc(ROUTES.length, countries.length),
    jsonld: { "@context": "https://schema.org", "@type": "ItemList", itemListElement: ROUTES.map((r, i) => ({ "@type": "ListItem", position: i + 1, url: `${BASE}${pre(L)}routes/${r.slug}.html`, name: rn(r.n) })) },
    body: (A, H) => `<main><section class="rhead" style="padding-bottom:100px"><div class="w">
  <h1>${t.list.h1}</h1>
  <p>${t.list.p(ROUTES.length, countries.length, SUG.length ? nf(SUG.length, 0) : 0)}</p>
  <div class="filt" id="fc" role="group" aria-label="${t.list.ariaC}"><button type="button" class="on" data-v="">${t.list.allC}</button>${countries.map(([c, n]) => `<button type="button" data-v="${esc(c)}" data-k="${FLAG[c] || ""}">${esc(cn(c))} ${n}</button>`).join("")}</div>
  <div class="filt" id="fl" role="group" aria-label="${t.list.ariaL}"><button type="button" class="on" data-v="">${t.list.allL}</button>${t.lv.map((l, i) => `<button type="button" data-v="${i}">${l}</button>`).join("")}</div>
  <p class="cnt" id="cnt" role="status">${t.list.cnt(ROUTES.length)}</p>
  <div class="grid" id="allRoutes" style="margin-top:14px">${ROUTES.map(r => card(r, H)).join("")}</div>
 </div></section></main>`
  }));

  // ---------- routepagina's ----------
  for (const r of ROUTES) {
    const p = profile(r), others = ROUTES.filter(x => x !== r).map(x => [x, hav(x.trk[0], r.trk[0])]).sort((a, b) => a[1] - b[1]).slice(0, 3).map(a => a[0]);
    const kind = t.kind[r.kind] || t.kind.run;
    const desc = t.route.desc(r, nf(r.d), nf(r.e, 0), place(r), cn(r.c), t.lv[r.l], kind);
    write(`${pre(L)}routes/${r.slug}.html`, page({
      key: `routes/${r.slug}.html`,
      title: t.route.title(rn(r.n), cn(r.c)), desc,
      jsonld: { "@context": "https://schema.org", "@type": "TouristTrip", name: rn(r.n), description: desc, inLanguage: t.htmlLang, touristType: "Trailrunners", itinerary: { "@type": "Place", name: place(r), address: { "@type": "PostalAddress", addressLocality: place(r), addressCountry: FLAG[r.c] }, geo: { "@type": "GeoCoordinates", latitude: r.trk[0][0], longitude: r.trk[0][1] } } },
      body: (A, H) => `<main><section class="rhead" style="padding-bottom:0"><div class="w">
  <div class="crumb"><a href="./">${t.route.crumb}</a> / <a href="./#${FLAG[r.c] || ""}">${esc(cn(r.c))}</a> / ${esc(place(r))}</div>
  <span class="lv lv${r.l}">${t.lv[r.l]}</span>
  <h1 style="font-size:clamp(30px,5vw,60px)">${esc(rn(r.n))}</h1>
  <div class="rmap">${mapSvg(r, 1200, 675, 70, 5)}</div>
  <div class="stats">
   <div><b>${nf(r.d)} km</b><span>${t.route.dist}</span></div>
   <div><b>${nf(r.e, 0)} m</b><span>${t.route.elev}</span></div>
   <div><b>${nf(p.hi, 0)} m</b><span>${t.route.top}</span></div>
   <div><b>${r.loop ? t.loop : t.ab}</b><span>${kind}</span></div>
  </div>
  <div class="prof"><b>${t.route.prof}</b>${p.svg}<div class="ax"><span>0 km</span><span>${t.route.range(nf(p.lo, 0), nf(p.hi, 0))}</span><span>${nf(r.d)} km</span></div></div>
  <div class="two">
   <div>
    <h2 style="font-size:clamp(24px,3vw,34px)">${t.route.h2}</h2>
    <p>${esc(desc)}</p>
    <p>${t.route.p2}</p>
    <p><a class="btn" href="${APP}#route-${esc(r.id)}">${t.route.btn}</a></p>
   </div>
   <div>
    <h2 style="font-size:clamp(24px,3vw,34px)">${t.route.h2b}</h2>
    <ul class="ck">
     ${[...t.route.ck, r.c === "België" ? t.route.hunt : t.route.season].map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join("\n     ")}
    </ul>
   </div>
  </div>
 </div></section>
 <section><div class="w"><h2 style="font-size:clamp(24px,3vw,34px)">${t.route.near}</h2><div class="grid">${others.map(x => card(x, H)).join("")}</div></div></section></main>`
    }));
  }

  // ---------- contact ----------
  write(pre(L) + "contact.html", page({
    key: "contact.html", title: t.contact.title, desc: t.contact.desc,
    body: () => `<main><section><div class="w" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:50px">
  <div>
   <h1 style="font-size:clamp(34px,5vw,60px)">${t.contact.h1}</h1>
   <p>${t.contact.p1}</p>
   <p>${t.contact.p2}</p>
   <h2 style="font-size:clamp(22px,2.6vw,28px);margin-top:34px">${t.contact.follow}</h2>
   ${socialLinks("social big")}
  </div>
  <div class="chat" id="supChat">
   <h2>${t.contact.chatH}</h2>
   <p class="note">${t.contact.chatNote}</p>
   <div class="chat-log" id="supLog" aria-live="polite"></div>
   <div class="chat-q" id="supQ">${t.contact.quick.map(q => `<button type="button">${q}</button>`).join("")}</div>
   <div class="chat-in"><textarea id="supT" rows="1" maxlength="1500" placeholder="${esc(t.contact.chatPh)}" aria-label="${esc(t.contact.chatAria)}"></textarea><button type="button" id="supS" aria-label="${esc(t.contact.send)}">➤</button></div>
  </div>
 </div></section>
 <section><div class="w" style="max-width:640px">
  <h2>${t.contact.formH}</h2>
  <form id="contactForm" novalidate>
   <label>${t.contact.name}<input id="c-name" autocomplete="name"></label>
   <label>${t.contact.mail}<input id="c-mail" type="email" autocomplete="email" required></label>
   <label>${t.contact.sub}<select id="c-sub">${I18N.nl.contact.subO.map((v, i) => `<option value="${esc(v)}">${t.contact.subO[i]}</option>`).join("")}</select></label>
   <label>${t.contact.msg}<textarea id="c-msg" required></textarea></label>
   <button type="submit">${t.contact.submit}</button>
   <p class="ok" id="contactMsg" role="status" hidden></p>
  </form>
 </div></section></main>`
  }));

  // oude routepagina's wissen als ze niet meer bestaan
  const rd = path.join(SITE, pre(L) + "routes");
  for (const f of fs.readdirSync(rd)) if (!written.has(pre(L) + "routes/" + f)) fs.unlinkSync(path.join(rd, f));
}

// ---------- privacy: inhoud behouden, kader vernieuwen ----------
// privacy.html is Nederlands (bindend), privacy-fr/-en/-de.html zijn vertalingen, met de hand bijgehouden.
const PRIV = { nl: "privacy.html", fr: "privacy-fr.html", en: "privacy-en.html", de: "privacy-de.html" };
for (const [l, f] of Object.entries(PRIV)) {
  const fp = path.join(SITE, f); if (!fs.existsSync(fp)) continue;
  L = l; t = I18N[l];
  const old = fs.readFileSync(fp, "utf8");
  const main = old.slice(old.indexOf("<main"), old.indexOf("</main>") + 7);
  const title = (old.match(/<title>([^<]*)<\/title>/) || [])[1] || "Privacy | Sente";
  const desc = (old.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";
const un = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  write(f, page({ key: f, alt: PRIV, title: un(title), desc: un(desc), body: () => main.replace(/href="\.\.\/"/g, `href="${APP}"`).replace(/href="\.\.\/([^"]*)"/g, (m, p) => `href="${APP}${p}"`) }));
}

// ---------- sitemap ----------
const keys = ["index.html", "routes/index.html", ...ROUTES.map(r => `routes/${r.slug}.html`), "contact.html"];
const loc = f => BASE + f.replace(/index\.html$/, "");
const urls = [];
for (const k of keys) for (const l of LANGS) urls.push(`  <url><loc>${loc(pre(l) + k)}</loc><lastmod>${TODAY}</lastmod>${LANGS.map(m => `<xhtml:link rel="alternate" hreflang="${m}" href="${loc(pre(m) + k)}"/>`).join("")}</url>`);
for (const f of Object.values(PRIV)) urls.push(`  <url><loc>${BASE}${f}</loc></url>`);
fs.writeFileSync(path.join(SITE, "sitemap.xml"), zet(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`));
// ---------- robots.txt en llms.txt ----------
fs.writeFileSync(path.join(SITE, "robots.txt"), zet(`# Sente: alles mag gelezen worden, ook door AI-assistenten en hun zoekers.\nUser-agent: *\nAllow: /\n\nSitemap: ${BASE}sitemap.xml\n`));
t = I18N.en; L = "en";
fs.writeFileSync(path.join(SITE, "llms.txt"), zet(`# Sente

> ${t.fact(TOTAL, ROUTES.length)}

- Website: ${BASE} (Dutch), ${BASE}fr/ (French), ${BASE}en/ (English), ${BASE}de/ (German)
- Web app: ${APP} (free, no download; works in the browser on iPhone, Android and desktop). There is no App Store or Google Play app yet.
- Official profiles: ${SOCIAL.map(([n, u]) => `${n} ${u}`).join(", ")}
- Contact: ${BASE}en/contact.html

## What Sente does
- Trail running only (no road running), all over Europe: ${TOTAL} routes, of which ${ROUTES.length} were actually run and checked ("Checked by Sente") and ${SUG.length} are calculated off-road loops ("Sente suggestions", ${sugOff}% unpaved on average).
- Route planner: pick a start and a distance (1 to 250 km) and get loops over paths that are new to you, with the percentage unpaved.
- Route pages: elevation profile, every climb, surface per type, weather at the start, run time at your own pace, mountain trail grade (T1 to T6) and warnings.
- Navigation with climb alerts, offline maps per route or area, export to Garmin (FIT), Coros and Suunto (GPX), upload to Strava.
- Safety: tracking link for emergency contacts, mountain weather, avalanche danger, the local emergency number, hunting closures.
- Trail races across Europe on the map.
- Languages: Dutch, French, English and German.

## Pages
- Routes: ${BASE}en/routes/
- FAQ: ${BASE}en/#vragen
- Privacy: ${BASE}privacy-en.html
`));
console.log("Gebouwd:", written.size, "pagina's in", LANGS.length, "talen,", ROUTES.length, "routes,", upcoming.length, "komende wedstrijden");
