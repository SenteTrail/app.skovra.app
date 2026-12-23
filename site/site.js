// Skovra website: formulieren (Supabase), chat, routefilter en taalkeuze.
{
const $ = s => document.querySelector(s);
const LANG = (document.documentElement.lang || "nl").slice(0, 2);
const APP = window.SENTE_APP || "https://app.skovra.app/";
// oude adressen van de website: door naar het huidige (zelfde pagina)
const SITE = "https://skovra.app/";
if (/(^|\.)sentetrail\.(com|be)$/.test(location.hostname) && !SITE.includes("//" + location.hostname.replace(/^www\./, "") + "/")) location.replace(SITE + location.pathname.slice(1) + location.search + location.hash);
if (/github\.io$/.test(location.hostname) && /^\/sente\/site\//.test(location.pathname)) location.replace(SITE + location.pathname.replace(/^\/sente\/site\//, "") + location.search + location.hash);
const MSG = {
  nl: { mail: "Vul een geldig e-mailadres in.", box: "Vink het vakje aan om e-mails te ontvangen.", wait: "Even geduld...", dup: "Je stond al op de wachtlijst. Je hoort van ons bij de lancering.", in: "Je staat op de wachtlijst. We laten het je weten zodra de app er is.", fail: "Inschrijven lukt nu even niet. Probeer het later opnieuw.", cfill: "Vul je e-mailadres en een bericht in.", sent: "Bedankt, je bericht is verstuurd. Je krijgt dezelfde dag antwoord.", cfail: "Versturen lukt nu even niet. Probeer het later opnieuw.", err: "Er ging iets mis. Probeer opnieuw.", down: "De assistent is nu niet bereikbaar. Laat hieronder een bericht achter, dan antwoorden we per mail.", open: "Open", r1: "1 route", rn: n => n + " routes" },
  fr: { mail: "Indique une adresse e-mail valide.", box: "Coche la case pour recevoir des e-mails.", wait: "Un instant...", dup: "Tu étais déjà sur la liste d'attente. On te préviendra au lancement.", in: "Tu es sur la liste d'attente. On te préviendra dès que l'app sera disponible.", fail: "L'inscription ne fonctionne pas pour le moment. Réessaie plus tard.", cfill: "Indique ton adresse e-mail et un message.", sent: "Merci, ton message est envoyé. Tu recevras une réponse le jour même.", cfail: "L'envoi ne fonctionne pas pour le moment. Réessaie plus tard.", err: "Quelque chose s'est mal passé. Réessaie.", down: "L'assistante n'est pas joignable pour le moment. Laisse un message ci-dessous, on te répondra par e-mail.", open: "Ouvrir", r1: "1 parcours", rn: n => n + " parcours" },
  en: { mail: "Enter a valid email address.", box: "Tick the box to receive emails.", wait: "One moment...", dup: "You were already on the waiting list. We'll let you know at launch.", in: "You're on the waiting list. We'll let you know as soon as the app is out.", fail: "Signing up isn't working right now. Please try again later.", cfill: "Enter your email address and a message.", sent: "Thanks, your message has been sent. You'll get a reply the same day.", cfail: "Sending isn't working right now. Please try again later.", err: "Something went wrong. Please try again.", down: "The assistant can't be reached right now. Leave a message below and we'll reply by email.", open: "Open", r1: "1 route", rn: n => n + " routes" },
  de: { mail: "Gib eine gültige E-Mail-Adresse ein.", box: "Setz das Häkchen, um E-Mails zu erhalten.", wait: "Einen Moment...", dup: "Du warst schon auf der Warteliste. Wir melden uns zum Start.", in: "Du bist auf der Warteliste. Wir sagen dir Bescheid, sobald die App da ist.", fail: "Die Anmeldung klappt gerade nicht. Versuch es später noch einmal.", cfill: "Gib deine E-Mail-Adresse und eine Nachricht ein.", sent: "Danke, deine Nachricht ist verschickt. Du bekommst noch am selben Tag eine Antwort.", cfail: "Das Senden klappt gerade nicht. Versuch es später noch einmal.", err: "Etwas ist schiefgelaufen. Versuch es noch einmal.", down: "Die Assistentin ist gerade nicht erreichbar. Hinterlass unten eine Nachricht, wir antworten per E-Mail.", open: "Öffnen", r1: "1 Route", rn: n => n + " Routen" },
}[LANG] || null;
const M = MSG || { mail: "Enter a valid email address.", box: "", wait: "...", dup: "", in: "", fail: "", cfill: "", sent: "", cfail: "", err: "", down: "", open: "Open", r1: "1 route", rn: n => n + " routes" };

// Taalkeuze onthouden: wie zelf een taal kiest, wordt nooit meer automatisch doorgestuurd.
document.querySelectorAll("a[data-lang]").forEach(a => a.addEventListener("click", () => { try { localStorage.setItem("sente.lang", a.dataset.lang); } catch {} }));
document.addEventListener("click", e => { const d = document.querySelector("details.lang[open]"); if (d && !d.contains(e.target)) d.open = false; });
const SB = "https://usewnqqhvswypxiotiih.supabase.co/rest/v1/", KEY = "sb_publishable_VXFwS2eN7lz0z1UIt9jLUA_U45CE3_t";
async function save(table, row) {
  const r = await fetch(SB + table, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(row) });
  if (r.status === 409) return "dubbel";
  if (!r.ok) throw new Error(r.status);
}

const wf = $("#waitForm");
if (wf) wf.addEventListener("submit", async e => {
  e.preventDefault();
  const m = $("#w-mail"), msg = $("#waitMsg"), b = wf.querySelector("button");
  msg.hidden = false;
  if (!m.value || !m.checkValidity()) { msg.textContent = M.mail; return; }
  if (!$("#w-ok").checked) { msg.textContent = M.box; return; }
  b.disabled = true; msg.textContent = M.wait;
  try {
    const res = await save("wachtlijst", { email: m.value.trim().toLowerCase(), telefoon: $("#w-os").value, afstand: $("#w-lvl").value });
    msg.textContent = res === "dubbel" ? M.dup : M.in;
    wf.reset();
  } catch { msg.textContent = M.fail; }
  b.disabled = false;
});

const cf = $("#contactForm");
if (cf) cf.addEventListener("submit", async e => {
  e.preventDefault();
  const msg = $("#contactMsg"), b = cf.querySelector("button");
  msg.hidden = false;
  if (!$("#c-mail").value || !$("#c-mail").checkValidity() || !$("#c-msg").value.trim()) { msg.textContent = M.cfill; return; }
  b.disabled = true; msg.textContent = M.wait;
  try {
    await save("contactberichten", { naam: $("#c-name").value.trim(), email: $("#c-mail").value.trim(), onderwerp: $("#c-sub").value, bericht: $("#c-msg").value.trim() });
    msg.textContent = M.sent;
    cf.reset();
  } catch { msg.textContent = M.cfail; }
  b.disabled = false;
});

// Chat met de Skovra-assistent (zelfde AI-klantenservice als in de app, Edge Function "support").
const log = $("#supLog");
if (log) {
  const FN = "https://usewnqqhvswypxiotiih.supabase.co/functions/v1/support";
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem("sente.sup." + k); localStorage.setItem("sente.sup." + k, v); } catch {} };
  let anon = ls("anon"); if (!anon) { anon = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join(""); ls("anon", anon); }
  let conv = ls("conv") || null, busy = false;
  const LINK = { open_planner: APP + "#plannen", start_recording: APP + "#opnemen", open_saved: APP + "#bewaard", open_profile: APP + "#lopers", login: APP + "#lopers", open_settings: APP + "#lopers", emergency_contacts: APP + "#lopers", connect_strava: APP + "#lopers", open_privacy: "privacy.html", install_app: APP + "installeer/", export_data: APP + "#lopers", delete_account: APP + "#lopers" };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const add = (role, text, buttons) => {
    const d = document.createElement("div"); d.className = "m " + role;
    d.innerHTML = esc(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>") + ((buttons || []).length ? "<div>" + buttons.map(b => `<a class="btn ghost" href="${LINK[b.action] || APP}">${esc(b.label || M.open)}</a>`).join("") + "</div>" : "");
    log.appendChild(d); log.scrollTop = log.scrollHeight; return d;
  };
  const call = body => fetch(FN, { method: "POST", headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + KEY }, body: JSON.stringify({ ...body, anon }) }).then(r => r.json());
  const send = async text => {
    text = (text || "").trim(); if (!text || busy) return; busy = true;
    $("#supQ").hidden = true; add("user", text); $("#supT").value = "";
    const w = add("assistant typing", "…");
    try {
      const j = await call({ action: "chat", conv_id: conv, message: text, channel: "site", ctx: { appv: "site", ua: navigator.userAgent, screen: innerWidth + "x" + innerHeight, lang: navigator.language, site_lang: LANG } });
      if (j.conv_id) { conv = j.conv_id; ls("conv", conv); }
      w.remove(); add("assistant", j.reply || M.err, j.buttons);
    } catch { w.remove(); add("assistant", M.down); }
    busy = false;
  };
  $("#supS").addEventListener("click", () => send($("#supT").value));
  $("#supT").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send($("#supT").value); } });
  document.querySelectorAll("#supQ button").forEach(b => b.addEventListener("click", () => send(b.textContent)));
  if (conv) call({ action: "history", conv_id: conv }).then(j => { (j.messages || []).forEach(m => add(m.role === "user" ? "user" : "assistant", m.text, m.buttons)); if ((j.messages || []).length) $("#supQ").hidden = true; }).catch(() => {});
}

const grid = $("#allRoutes");
if (grid) {
  const st = { c: "", l: "" };
  const apply = () => {
    let n = 0;
    grid.querySelectorAll(".rc").forEach(c => { const ok = (!st.c || c.dataset.c === st.c) && (st.l === "" || c.dataset.l === st.l); c.hidden = !ok; if (ok) n++; });
    $("#cnt").textContent = n === 1 ? M.r1 : M.rn(n);
  };
  const wire = (id, key) => document.querySelectorAll(`#${id} button`).forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(`#${id} button`).forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
    st[key] = b.dataset.v;
    if (key === "c") history.replaceState(null, "", b.dataset.k ? "#" + b.dataset.k : location.pathname);
    apply();
  }));
  wire("fc", "c"); wire("fl", "l");
  const fromHash = () => { const k = location.hash.slice(1); const b = k && document.querySelector(`#fc button[data-k="${k}"]`); if (b) b.click(); };
  addEventListener("hashchange", fromHash); fromHash();
}
}
