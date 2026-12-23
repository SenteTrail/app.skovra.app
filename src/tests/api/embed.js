// Opent het inbouwblok op een nagebootste winkelsite (https://winkel.be, afgevangen door de browser) in breed en smal.
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "../../..");
const MERK = require("../../merk.json"), SITE = `https://${MERK.merken[MERK.adres].site}/`;
module.exports = async (ok, key, ids) => {
  const { chromium } = require("playwright"), b = await chromium.launch(), OUT = process.env.SHOTS;
  for (const [w, lang, theme] of [[760, "nl", ""], [340, "de", "dark"]]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: OUT ? 2 : 1 }), req = [], errs = []; p.on("request", (r) => req.push(r.url())); p.on("pageerror", (e) => errs.push(e.message));
    await p.route("https://winkel.be/**", (r) => r.fulfill({ contentType: "text/html", body: `<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>body{margin:16px;font-family:serif}p{color:red;font-size:40px}</style>${Object.values(ids).map((i) => `<div data-skovra-route="${i}" data-skovra-key="${key}" data-skovra-theme="${theme}" style="margin-bottom:16px"></div>`).join("")}<script async data-api="https://api.test/routes-api" src="${SITE}embed/v1.js"></script>` }));
    await p.route(SITE + "embed/v1.js", (r) => r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(ROOT + "/site/embed/v1.js", "utf8") }));
    await p.route("https://api.test/**", async (r) => { const x = await fetch(r.request().url().replace("https://api.test", "http://127.0.0.1:8992"), { headers: { Origin: r.request().headers().origin || "" } }); r.fulfill({ status: x.status, headers: Object.fromEntries(x.headers), body: await x.text() }); });
    await p.goto("https://winkel.be/route"); await p.waitForFunction(() => [...document.querySelectorAll("[data-skovra-route]")].every((d) => d.shadowRoot?.querySelector(".go")));
    const v = await p.evaluate(() => [...document.querySelectorAll("[data-skovra-route]")].map((d) => { const s = d.shadowRoot, c = s.querySelector(".c"); return { txt: c.innerText, svg: s.querySelectorAll("svg").length, stop: !!s.querySelector(".x"), over: [...s.querySelectorAll("*")].some((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth && !e.closest("svg")), href: s.querySelector(".go").href, osm: !!s.querySelector('a[href*="openstreetmap.org/copyright"]') }; }));
    ok(v[0].svg === 2 && v[0].osm && v[0].href.endsWith(ids.gewoon) && !v[0].stop, `inbouwblok ${w}px ${lang}: lijn, profiel, bron en link`);
    ok(v[1].stop && /Afgeraden|Nicht empfohlen/.test(v[1].txt), `T6-route toont rode waarschuwing (${lang})`); ok(v[2].svg === 0 && !v[2].over && v[2].href === SITE, "onbekende route: nette melding"); ok(!v.some((x) => x.over), `niets loopt over op ${w}px`);
    ok(!errs.length && !req.some((u) => !u.startsWith(SITE) && !/^https:\/\/(winkel\.be|api\.test)\//.test(u)), "geen andere hosts, geen fouten");
    if (OUT) await p.screenshot({ path: `${OUT}/embed-${w}-${lang}.png`, fullPage: true }); await p.close();
  }
  await b.close();
};
