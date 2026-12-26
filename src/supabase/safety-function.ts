// Supabase Edge Function "safety": noodcontacten zien via een geheime link waar de loper is en of hij op tijd terug is.
// Verify JWT: UIT (de link wordt geopend door noodcontacten zonder account). Secrets: optioneel RESEND_API_KEY (e-mailalarm),
// (secrets voor SOS: zie verder) CRON_SECRET (voor de automatische controle). SUPABASE_URL en SUPABASE_SERVICE_ROLE_KEY zijn er automatisch.
import { createClient } from "npm:@supabase/supabase-js@2";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret", "Access-Control-Allow-Methods": "POST, GET, OPTIONS" };
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
// Secret APP_URL wint van dit adres; laat het leeg of zet het mee om bij een nieuw domein.
const APP = Deno.env.get("APP_URL") || "https://app.skovra.app/";


// ---------- SOS (knop of valdetectie): noodcontacten verwittigen ----------
// Secrets, allemaal optioneel. Wat ontbreekt, meldt de app ook niet als mogelijkheid (actie "caps"):
//   RESEND_API_KEY + MAIL_DOMAIN                         e-mail
//   TWILIO_SID + TWILIO_TOKEN + TWILIO_FROM              sms (FROM = gekocht nummer in +-formaat, of MG… van een Messaging Service)
const env = (k: string) => (Deno.env.get(k) || "").trim();
const canMail = () => !!(env("RESEND_API_KEY") && env("MAIL_DOMAIN"));
const canSms = () => !!(env("TWILIO_SID") && env("TWILIO_TOKEN") && env("TWILIO_FROM"));
// "+32 (0)470" en "+32 0470": die nul hoort er met landcode niet bij. TEL0: landen waar ze wel blijft (Italië, Ivoorkust, Benin...).
// Zelfde regels als telNet in src/sos.js; src/tests/sostest-server.mjs vergelijkt ze.
const TEL0 = /^\+(39|378|379|22[5679]|24[12]|250|267|676|992)/;
function telNet(p: string | null) {
  const s = String(p || "").split(/[;,]/)[0];
  let x = s.replace(/[^\d+]/g, "").replace(/^00/, "+").replace(/(\d)\+.*/, "$1");
  if (/^[^(]*\(\s*0\s*\)/.test(s)) x = x.replace(/^\+390(3\d{9})$/, "+39$1"); // een Italiaanse gsm begint met 3
  if (x[0] !== "+" || TEL0.test(x)) return x;
  return x.replace(/^\+3606/, "+36").replace(/^\+(1|7|2[07]|3[0-469]|4[013-9]|5[1-8]|6[0-6]|8[1246]|9[0-58]|2[1-689]\d|3[578]\d|42\d|5[09]\d|6[7-9]\d|8[0578]\d|9[679]\d)0/, "+$1");
}
const e164 = (p: string | null) => { const x = telNet(p); return /^\+[1-9]\d{7,14}$/.test(x) ? x : null; };
type Txt = { knop: string; val: string; place: (l: string) => string; noplace: string; live: (l: string) => string; call: string; ok: string; subj: string; oksubj: string };
const TX: Record<string, Txt> = {
  nl: { knop: "SOS: # vraagt om hulp.", val: "SOS: # is misschien gevallen en reageert niet.", place: (l) => `Plek: ${l}`, noplace: "Plek nog onbekend.", live: (l) => `Volg: ${l}`, call: "Bel eerst zelf. Geen antwoord? Bel 112.", ok: "# laat weten: alles is oké.", subj: "SOS van #", oksubj: "# is oké" },
  fr: { knop: "SOS : # demande de l'aide.", val: "SOS : # a peut-être fait une chute et ne répond pas.", place: (l) => `Position : ${l}`, noplace: "Position encore inconnue.", live: (l) => `Suivi : ${l}`, call: "Appelle d'abord. Pas de réponse ? Appelle le 112.", ok: "# signale que tout va bien.", subj: "SOS de #", oksubj: "# va bien" },
  en: { knop: "SOS: # is asking for help.", val: "SOS: # may have fallen and is not responding.", place: (l) => `Position: ${l}`, noplace: "Position not known yet.", live: (l) => `Follow: ${l}`, call: "Call them first. No answer? Call 112.", ok: "# says: everything is OK.", subj: "SOS from #", oksubj: "# is OK" },
  de: { knop: "SOS: # bittet um Hilfe.", val: "SOS: # ist vielleicht gestürzt und reagiert nicht.", place: (l) => `Position: ${l}`, noplace: "Position noch unbekannt.", live: (l) => `Verfolgen: ${l}`, call: "Ruf zuerst selbst an. Keine Antwort? Ruf 112 an.", ok: "# meldet: alles in Ordnung.", subj: "SOS von #", oksubj: "# geht es gut" },
};
async function mail(to: string, subject: string, text: string, van = "SOS") {
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + env("RESEND_API_KEY"), "Content-Type": "application/json" }, body: JSON.stringify({ from: `${van} <alarm@${env("MAIL_DOMAIN")}>`, to, subject, text }) }).catch(() => null);
  return !!r?.ok;
}
// Eén teken buiten het gsm-alfabet (± of ê) maakt van 153 tekens per sms-deel er 67: dubbele kost en trager. Zulke tekens vervangen.
const GSM = /[A-Za-z0-9 \n@£$¥èéùìòÇØøÅåÆæßÉ!"#¤%&'()*+,\-.\/:;<=>?¡ÄÖÑÜ§¿äöñüà_]/;
const gsm = (x: string) => Array.from(x.normalize("NFC").replace(/±/g, "+/-").replace(/[’‘]/g, "'").replace(/[“”«»]/g, '"').replace(/[–—]/g, "-").replace(/\u00a0|\u202f/g, " "), (c) => {
  if (GSM.test(c)) return c;
  const b = c.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return b && b !== c && Array.from(b).every((d) => GSM.test(d)) ? b : c;
}).join("");
async function sms(to: string, text: string) {
  const from = env("TWILIO_FROM"), f = new URLSearchParams({ To: to, Body: gsm(text), [from.startsWith("MG") ? "MessagingServiceSid" : "From"]: from });
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env("TWILIO_SID")}/Messages.json`, { method: "POST", headers: { Authorization: "Basic " + btoa(env("TWILIO_SID") + ":" + env("TWILIO_TOKEN")), "Content-Type": "application/x-www-form-urlencoded" }, body: f }).catch(() => null);
  return !!r?.ok;
}
type Contact = { name: string; phone: string | null; email: string | null };
async function tell(cs: Contact[], subject: string, text: string) {
  const jobs: Promise<["m" | "s", boolean]>[] = [];
  for (const c of cs.slice(0, 5)) {
    const p = e164(c.phone);
    if (p && canSms()) jobs.push(sms(p, text).then((ok) => ["s", ok]));
    if (c.email && canMail()) jobs.push(mail(c.email, subject, text).then((ok) => ["m", ok]));
  }
  const r = await Promise.all(jobs);
  return { email: r.filter((x) => x[0] === "m" && x[1]).length, sms: r.filter((x) => x[0] === "s" && x[1]).length };
}
// Te laat terug. We kennen de taal van het contact niet, dus staat het er in de vier talen van de app.
const lateTxt = (nm: string, rt: string, back: string, place: string, link: string) => [
  `${nm || "Je contact"} is nog niet terug van een trailrun${rt}. Verwacht terug: ${back}. Bel eerst zelf. Geen antwoord en ongerust? Bel 112.`,
  `${nm || "Ton contact"} n'est pas encore rentré(e) d'un trail${rt}. Retour prévu : ${back}. Appelle d'abord. Pas de réponse et inquiet ? Appelle le 112.`,
  `${nm || "Your contact"} is not back yet from a trail run${rt}. Expected back: ${back}. Call them first. No answer and worried? Call 112.`,
  `${nm || "Dein Kontakt"} ist noch nicht von einem Trailrun zurück${rt}. Zurück erwartet: ${back}. Ruf zuerst selbst an. Keine Antwort und besorgt? Ruf 112 an.`,
  place ? `Laatste plek / Dernière position / Last position / Letzte Position:\n${place}` : "Geen plek bekend / Position inconnue / Position unknown / Position unbekannt",
  `Volg / Suivre / Follow / Verfolgen:\n${link}`, "Skovra"].join("\n\n");
const num = (v: unknown, a: number, b: number) => typeof v === "number" && isFinite(v) && v >= a && v <= b ? v : null;

// deno-lint-ignore no-explicit-any
async function sos(admin: any, req: Request, body: any) {
  const { data: u } = await admin.auth.getUser((req.headers.get("authorization") || "").replace(/^Bearer /i, ""));
  const uid = u?.user?.id;
  if (!uid) return J({ error: "Log in" }, 401);
  if (typeof body.id !== "string" || !/^[0-9a-f-]{36}$/i.test(body.id)) return J({ error: "id" }, 400);
  const t = TX[body.lang] || TX.en;
  const { data: old } = await admin.from("sos_alerts").select("*").eq("id", body.id).maybeSingle();
  if (old && old.user_id !== uid) return J({ error: "id" }, 400);
  const { data: prof } = await admin.from("profiles").select("name").eq("id", uid).maybeSingle();
  const name = String(prof?.name || "Je contact").replace(/[\r\n]+/g, " ").slice(0, 60), T = (x: string) => x.replace("#", () => name);
  const { data: cs } = await admin.from("emergency_contacts").select("name,phone,email").eq("user_id", uid).order("id");

  if (body.action === "sos_ok") {
    if (!old || old.ended_at) return J({ ok: true, email: 0, sms: 0 });
    // enkel wie een SOS kreeg, krijgt ook de geruststelling
    const n = old.emails + old.sms > 0 ? await tell(cs || [], T(t.oksubj), T(t.ok)) : { email: 0, sms: 0 };
    if (old.emails + old.sms > 0 && !n.email && !n.sms) return J({ error: "niet verstuurd" }, 502);
    await admin.from("sos_alerts").update({ ended_at: new Date().toISOString() }).eq("id", old.id);
    if (old.trip_id && old.own_trip) await admin.from("safety_trips").update({ status: "veilig" }).eq("id", old.trip_id);
    return J({ ok: true, ...n });
  }

  const lat = num(body.lat, -90, 90), lon = num(body.lon, -180, 180), has = lat !== null && lon !== null, acc = num(body.acc, 0, 1e5);
  const seenN = num(body.seen, Date.now() - 864e5, Date.now() + 6e5), seen = has ? new Date(seenN ?? Date.now()).toISOString() : null;
  const kind = body.kind === "val" ? "val" : "knop";
  if (old?.ended_at) return J({ error: "afgesloten" }, 409);
  let row = old;
  const tripTok = async (id: number) => (await admin.from("safety_trips").select("token").eq("id", id).maybeSingle()).data?.token;
  // zelfde melding opnieuw (antwoord kwam niet aan): niet nog eens sturen, behalve als er nu wel een plek is
  if (row && row.emails + row.sms > 0 && !(row.lat === null && has)) return J({ ok: true, email: row.emails, sms: row.sms, token: await tripTok(row.trip_id) });
  if (!row) {
    // rem op misbruik: hoogstens 5 meldingen per dag
    const { count } = await admin.from("sos_alerts").select("id", { count: "exact", head: true }).eq("user_id", uid).gte("created_at", new Date(Date.now() - 864e5).toISOString());
    if ((count || 0) >= 5) return J({ error: "Te veel meldingen vandaag" }, 429);
    let { data: trip } = await admin.from("safety_trips").select("id,token").eq("user_id", uid).in("status", ["actief", "alarm"]).gte("started_at", new Date(Date.now() - 864e5).toISOString()).order("started_at", { ascending: false }).limit(1).maybeSingle();
    let own = false;
    if (!trip) {
      const tok = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, "0")).join(""), now = new Date().toISOString();
      const r = await admin.from("safety_trips").insert({ user_id: uid, token: tok, runner_name: name, route_name: "een trailrun", expected_back: now, status: "alarm", alerted_at: now }).select("id,token").single();
      trip = r.data; own = !!trip;
    }
    const r = await admin.from("sos_alerts").insert({ id: body.id, user_id: uid, trip_id: trip?.id ?? null, kind, own_trip: own }).select("*").single();
    if (r.error) return J({ error: "opslaan lukte niet" }, 500);
    row = r.data;
  }
  if (has && row.trip_id) await admin.from("safety_trips").update({ last_lat: lat, last_lon: lon, last_seen: seen }).eq("id", row.trip_id);
  const tok = row.trip_id ? await tripTok(row.trip_id) : null;
  // een oude plek nooit als "hier is hij nu" doorgeven
  const min = seenN ? Math.round((Date.now() - seenN) / 6e4) : 0, ago = min < 5 ? "" : ({ nl: ` (${min} minuten geleden)`, fr: ` (il y a ${min} minutes)`, de: ` (vor ${min} Minuten)` } as Record<string, string>)[body.lang] || ` (${min} minutes ago)`;
  const text = [T(t[row.kind as "knop" | "val"]), has ? t.place(`https://maps.google.com/?q=${lat!.toFixed(5)},${lon!.toFixed(5)}`) + (acc ? ` (±${Math.round(acc)} m)` : "") + ago : t.noplace, tok ? t.live(`${APP}#volg-${tok}`) : "", t.call].filter(Boolean).join("\n");
  const n = await tell(cs || [], T(t.subj), text);
  await admin.from("sos_alerts").update({ ...(has ? { lat, lon, acc, seen_at: seen } : {}), emails: row.emails + n.email, sms: row.sms + n.sms }).eq("id", row.id);
  if (!n.email && !n.sms && row.emails + row.sms === 0) return J({ error: "niemand bereikt" }, 502);
  return J({ ok: true, email: Math.max(n.email, row.emails), sms: Math.max(n.sms, row.sms), token: tok });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const body = await req.json().catch(() => ({}));

  // wat kan deze server echt versturen? De app belooft nooit meer dan dit.
  if (body.action === "caps") return J({ ok: true, email: canMail(), sms: canSms() });
  if (body.action === "sos" || body.action === "sos_ok") return await sos(admin, req, body);

  if (body.action === "view") {
    if (typeof body.token !== "string" || body.token.length < 20) return J({ error: "Ongeldige link" }, 400);
    const { data: t } = await admin.from("safety_trips").select("id,runner_name,route_id,route_name,started_at,expected_back,last_lat,last_lon,last_seen,status").eq("token", body.token).maybeSingle();
    if (!t) return J({ error: "Deze link bestaat niet (meer)." }, 404);
    // nog niet terug gemeld: de laatste plek blijft een week zichtbaar, die kan dan net nodig zijn
    const old = Math.max(Date.parse(t.started_at), t.status === "veilig" ? 0 : Date.parse(t.expected_back)) < Date.now() - (t.status === "veilig" ? 2 : 7) * 864e5;
    if (old) return J({ error: "Deze tocht is afgelopen." }, 410);
    const { data: a } = await admin.from("sos_alerts").select("kind,created_at,ended_at").eq("trip_id", t.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    delete (t as Record<string, unknown>).id;
    return J({ ok: true, trip: { ...t, sos: a ? { kind: a.kind, at: a.created_at, ended: a.ended_at } : null, late: t.status === "actief" && Date.now() > Date.parse(t.expected_back) } });
  }

  if (body.action === "cron") {
    // Geheim staat ofwel als secret CRON_SECRET, ofwel (aangemaakt in de database, door niemand gezien) in public.app_secrets.
    let cronSecret = Deno.env.get("CRON_SECRET") || "";
    if (!cronSecret) { const { data: s } = await admin.from("app_secrets").select("value").eq("name", "cron").maybeSingle(); cronSecret = s?.value || ""; }
    if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) return J({ error: "nee" }, 401);
    // SOS-meldingen met een plek erin niet langer dan 30 dagen bewaren
    await admin.from("sos_alerts").delete().lt("created_at", new Date(Date.now() - 30 * 864e5).toISOString());
    // ook oude tochten van Veilig onderweg (laatst bekende plek) gaan na 30 dagen weg
    await admin.from("safety_trips").delete().lt("expected_back", new Date(Date.now() - 30 * 864e5).toISOString());
    const limit = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { data: due } = await admin.from("safety_trips").select("*").eq("status", "actief").lt("expected_back", limit).is("alerted_at", null)
      // de nieuwste eerst, en na een dag stoppen: een adres dat blijft weigeren mag nieuwe alarmen niet tegenhouden
      .gte("expected_back", new Date(Date.now() - 864e5).toISOString()).order("expected_back", { ascending: false }).limit(50);
    let sent = 0, later = 0;
    const uur = (d: string) => new Date(d).toLocaleString("nl-BE", { timeZone: "Europe/Brussels", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZoneName: "short" });
    for (const t of due || []) {
      const { data: cs, error } = await admin.from("emergency_contacts").select("name,email").eq("user_id", t.user_id).order("id");
      if (error) { later++; continue; }
      const to = canMail() ? (cs || []).filter((c) => c.email).slice(0, 5) : [];
      const nm = String(t.runner_name || "").replace(/[\r\n]+/g, " ").slice(0, 60), rt = t.route_name && t.route_name !== "een trailrun" ? ` (${String(t.route_name).replace(/[\r\n]+/g, " ").slice(0, 120)})` : "";
      const text = lateTxt(nm, rt, uur(t.expected_back), t.last_lat != null && t.last_lon != null ? `https://www.openstreetmap.org/?mlat=${t.last_lat}&mlon=${t.last_lon}#map=16/${t.last_lat}/${t.last_lon} (${uur(t.last_seen || t.started_at)})` : "", APP + "#volg-" + t.token);
      const n = (await Promise.all(to.map((c) => mail(c.email, `${nm || "Skovra"}: nog niet terug / pas encore de retour / not back yet / noch nicht zurück`, text, "Skovra")))).filter(Boolean).length;
      sent += n;
      // geen enkele mail vertrokken (maildienst even plat): niet als "verwittigd" aanvinken, de volgende controle probeert opnieuw
      if (to.length && !n) { later++; continue; }
      // intussen veilig terug gemeld of een uur later gekozen: dat laten staan
      await admin.from("safety_trips").update({ status: "alarm", alerted_at: new Date().toISOString() }).eq("id", t.id).eq("status", "actief").eq("expected_back", t.expected_back);
    }
    return J({ ok: true, due: (due || []).length, sent, later });
  }
  return J({ error: "onbekende actie" }, 400);
});
