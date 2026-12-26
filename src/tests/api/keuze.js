// Opent de keuzepagina voor winkels (site/embed/index.html), klikt alles aan en probeert de gekopieerde code uit tegen de echte functie.
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "../../.."), SITE = "https://skovra.app/";
module.exports = async (ok, key) => {
  const { chromium } = require("playwright"), b = await chromium.launch(), OUT = process.env.SHOTS, TY = { html: "text/html", js: "text/javascript", json: "application/json", svg: "image/svg+xml" };
  for (const [w, l] of [[1280, "nl"], [390, "fr"], [360, "de"], [900, "en"]]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: OUT ? 2 : 1 }), errs = [], buiten = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("request", (r) => r.url().startsWith(SITE) || /^(data:|https:\/\/x\.be\/)/.test(r.url()) || buiten.push(r.url()));
    await p.route("**/*", (r) => { const u = new URL(r.request().url()); if (u.origin + "/" === SITE) { const f = ROOT + "/site" + u.pathname.replace(/\/$/, "/index.html"); return r.fulfill({ contentType: TY[f.split(".").pop()], body: fs.readFileSync(f) }); } r.abort(); });
    await p.goto(SITE + "embed/?lang=" + l); const kaart = () => p.waitForFunction(() => document.querySelector("#blok > div")?.shadowRoot?.querySelector("h3")); await kaart();
    const T = () => p.evaluate(() => { const s = document.querySelector("#blok > div").shadowRoot; return { n: s.querySelectorAll("h3").length, svg: s.querySelectorAll("svg").length, dt: s.querySelector(".c").querySelectorAll("dt").length, warn: !!s.querySelector(".w,.x"), f: s.querySelectorAll(".f").length, txt: s.textContent, code: document.querySelector("#code").textContent, wijd: document.documentElement.scrollWidth <= innerWidth }; });
    const st = async (f) => { await f(); await p.waitForTimeout(250); await kaart(); return T(); };
    let v = await T(); ok(v.n === 1 && v.svg === 2 && v.dt === 4 && v.f === 1 && v.wijd && !v.code.includes("-show") && !v.code.includes("-color"), `keuzepagina ${w}px ${l}: standaard zonder keuzes`);
    if (OUT) await p.screenshot({ path: `${OUT}/keuze-${w}-${l}.png`, fullPage: true });
    v = await st(async () => { for (const k of ["map", "profile", "distance", "climb", "unpaved", "level"]) await p.locator(`#show [value=${k}]`).uncheck(); }); ok(v.svg === 0 && v.dt === 1 && v.warn && v.f === 1 && /OpenStreetMap/.test(v.txt), "alles uitgevinkt: waarschuwingen, eigen risico en bronnen blijven staan");
    v = await st(async () => { await p.fill("#route", "https://app.skovra.app/#route-s725ce3bb13"); await p.locator("#show [value=water]").check(); await p.fill("#photo", 'https://x.be/a.jpg"><script>alert(1)</script>'); }); ok(v.code.includes('data-skovra-route="s725ce3bb13"') && v.code.includes('show="water"') && !v.code.includes('"><script>alert'), "link van een route wordt het juiste id, rare tekens blijven tekst");
    await p.fill("#route", ""); await p.waitForTimeout(200); await p.click("#kopie"); ok(await p.locator("#rerr").isVisible(), "kopiëren zonder route: vraagt eerst de route");
    await p.fill("#route", "https://example.com/route"); await p.waitForTimeout(250); ok(await p.locator("#rerr").isVisible(), "verkeerde link: nette melding");
    v = await st(async () => { await p.locator("[name=wat][value=veel]").check({ force: true }); await p.selectOption("#region", "ardennen"); await p.fill("#max", "20"); await p.locator("#avoid [value=river]").check(); await p.locator("#show [value=map]").check(); await p.selectOption("#theme", "dark"); await p.evaluate(() => { const c = document.querySelector("#color"); c.value = "#e0b84c"; c.dispatchEvent(new Event("input", { bubbles: true })); }); });
    ok(v.n === 3 && v.f === 1 && !/Demer/.test(v.txt) && v.wijd && v.code.includes("data-skovra-list") && v.code.includes('avoid="river,closed"') && v.code.includes('color="#e0b84c"'), "meerdere routes met streek, afstand, stijl en kleur");
    if (OUT) await p.screenshot({ path: `${OUT}/keuze-${w}-${l}-lijst.png`, fullPage: true });
    ok(!errs.length && !buiten.length, `geen fouten, geen andere hosts (${[...errs, ...buiten].slice(0, 2)})`);
    if (w === 1280) { // de code die een winkel kopieert, op een echte pagina tegen de echte functie
      const q = await b.newPage(), html = v.code.replace("JOUW_SLEUTEL", key).replace("<script async", '<script async data-api="https://api.test/routes-api"');
      await q.route("https://winkel.be/**", (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html><meta charset=utf-8>" + html })); await q.route(SITE + "embed/v1.js", (r) => r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(ROOT + "/site/embed/v1.js") }));
      await q.route("https://api.test/**", async (r) => { const x = await fetch(r.request().url().replace("https://api.test", "http://127.0.0.1:8992"), { headers: { Origin: "https://winkel.be" } }); r.fulfill({ status: x.status, headers: Object.fromEntries(x.headers), body: await x.text() }); });
      await q.goto("https://winkel.be/"); await q.waitForFunction(() => document.querySelector("[data-skovra-list]").shadowRoot?.querySelectorAll("h3").length === 3); ok(true, "gekopieerde code werkt op een website"); await q.close();
    }
    await p.close();
  }
  await b.close();
};
