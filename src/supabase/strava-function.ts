// Supabase Edge Function "strava": koppelt een Skovra-account aan Strava en uploadt opnames.
// Secrets (Supabase > Edge Functions > Secrets): STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET.
// SUPABASE_URL en SUPABASE_SERVICE_ROLE_KEY zijn er automatisch.
// Webhook (auto-import van nieuwe Strava-trailruns): Strava roept deze functie zelf aan (GET = controle, POST = gebeurtenis).
// Het abonnement wordt automatisch aangemaakt via action "hook" (de app roept die aan zodra iemand gekoppeld is).
import { createClient } from "npm:@supabase/supabase-js@2";

// Toegelaten app-adressen: het huidige (uit src/merk.json) en alle vroegere, want daar blijft de app ook draaien.
const ORIGINS = [...new Set(["https://app.skovra.app", "https://skovra.app", "https://www." + "skovra.app"].concat(
  ["https://sentetrail.github.io", "https://app.sentetrail.com", "https://sentetrail.com", "https://www.sentetrail.com", "https://app.sentetrail.be", "https://sentetrail.be"]))]; // merk:vast
const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": ORIGINS[0],
  "Vary": "Origin",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });


// Jonah (2026-12-20): voorlopig ALLEEN uploaden naar Strava, geen import. Zet secret STRAVA_IMPORT=1 om de import (7-dagen-cache) weer aan te zetten,
// pas na overleg met Strava (scope activity:read nodig).
const IMPORT = Deno.env.get("STRAVA_IMPORT") === "1";
const VERIFY = Deno.env.get("STRAVA_VERIFY_TOKEN") || "sente-strava-hook";
const HOOK_URL = Deno.env.get("SUPABASE_URL") + "/functions/v1/strava";

async function tokenFor(admin: any, row: any) {
  if (row.expires_at > Date.now() / 1000 + 120) return row.access_token;
  const r = await fetch("https://www.strava.com/oauth/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: Deno.env.get("STRAVA_CLIENT_ID")!, client_secret: Deno.env.get("STRAVA_CLIENT_SECRET")!, grant_type: "refresh_token", refresh_token: row.refresh_token }) });
  const t = await r.json();
  if (!r.ok) throw new Error(t.message || "Strava weigert");
  await admin.from("strava_tokens").update({ access_token: t.access_token, refresh_token: t.refresh_token, expires_at: t.expires_at, updated_at: new Date().toISOString() }).eq("user_id", row.user_id);
  return t.access_token;
}

// Eén Strava-activiteit als run in Skovra zetten. Enkel trailruns, nooit iets dat Skovra zelf uploadde, nooit dubbel.
// Strava API Policy 2026: enkel tonen aan de loper zelf ('private', §2.3) en hoogstens 7 dagen bewaren (strava_api = cache, §6.2;
// de database ruimt elk uur op, zie supabase-strava-review.sql). Geen AI, geen analyses voor anderen, nooit publiek te maken.
async function importAct(admin: any, row: any, id: number) {
  const { data: ex } = await admin.from("runs").select("id").eq("user_id", row.user_id).eq("strava_id", id).maybeSingle();
  if (ex) return "bestaat al";
  const tok = await tokenFor(admin, row);
  const H = { Authorization: "Bearer " + tok };
  const a = await fetch("https://www.strava.com/api/v3/activities/" + id, { headers: H }).then((x) => x.json());
  if (!a || a.errors) return "niet gevonden";
  // Jonah: TrailRun altijd; een gewone Run enkel als hij grotendeels offroad is (≥60% paden/bospaden volgens OpenStreetMap)
  if (a.sport_type !== "TrailRun" && a.sport_type !== "Run") return "geen loop";
  if (a.sport_type === "Run" && (a.distance || 0) < 5000) return "te kort";
  if (String(a.external_id || "").startsWith("sente-")) return "komt van Skovra";
  const st = await fetch(`https://www.strava.com/api/v3/activities/${id}/streams?keys=latlng,altitude&key_by_type=true`, { headers: H }).then((x) => x.json()).catch(() => null);
  const ll: number[][] = st?.latlng?.data || [], alt: number[] = st?.altitude?.data || [];
  const step = Math.max(1, Math.ceil(ll.length / 3000));
  if (a.sport_type === "Run") {
    const off = await offroadShare(ll).catch(() => null);
    if (off === null || off < 0.6) return "niet offroad genoeg (" + (off === null ? "?" : Math.round(off * 100) + "%") + ")";
  }
  const track = ll.filter((_, i) => i % step === 0 || i === ll.length - 1).map((p, j) => [+p[0].toFixed(6), +p[1].toFixed(6), Math.round(alt[Math.min(j * step, alt.length - 1)] ?? 0)]);
  const { error } = await admin.from("runs").insert({
    user_id: row.user_id, strava_id: id, route_id: null, title: (a.location_city ? a.location_city + " – " : "") + "trail " + Math.round((a.distance || 0) / 1000) + " km", distance_m: Math.round(a.distance || 0),
    duration_s: a.moving_time || a.elapsed_time || 0, elev_gain_m: Math.round(a.total_elevation_gain || 0),
    started_at: a.start_date, ran_on: String(a.start_date_local || a.start_date).slice(0, 10), track: track.length > 1 ? track : null, visibility: "private", strava_api: true,
  });
  return error ? "fout: " + error.message : "toegevoegd";
}

// zelfde logica als in de app (classify + dichtste weg binnen 25 m)
function classify(t: Record<string, string>) {
  const s = (t.surface || "").toLowerCase(), h = t.highway || "";
  if (/^(asphalt|paved|concrete|concrete:.*|paving_stones|sett|cobblestone|metal|chipseal)$/.test(s)) return "verhard";
  if (/gravel|fine_gravel|compacted|pebblestone/.test(s)) return h === "path" || h === "footway" ? "single" : "grind";
  if (/ground|dirt|earth|grass|mud|sand|rock|unpaved|woodchips|roots/.test(s)) return h === "track" ? "bos" : "single";
  if (h === "path" || h === "bridleway" || (h === "footway" && !s) || h === "steps") return "single";
  if (h === "track") return "bos";
  if (/^(residential|tertiary|secondary|primary|unclassified|living_street|trunk|service|cycleway)$/.test(h)) return "verhard";
  return "onb";
}
const hav = (a: number[], b: number[]) => { const R = 6371, d = Math.PI / 180, x = Math.sin((b[0] - a[0]) * d / 2) ** 2 + Math.cos(a[0] * d) * Math.cos(b[0] * d) * Math.sin((b[1] - a[1]) * d / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
async function offroadShare(ll: number[][]) {
  if (ll.length < 10) return null;
  const S = [ll[0]]; let acc = 0;
  for (let i = 1; i < ll.length; i++) { acc += hav(ll[i - 1], ll[i]); if (acc >= 0.1) { S.push(ll[i]); acc = 0; } }
  const smp = S.filter((_, i) => i % Math.ceil(S.length / 200) === 0);
  const line = smp.map((p) => p[0].toFixed(5) + "," + p[1].toFixed(5)).join(",");
  let j: any = null;
  for (const u of ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"]) {
    try { const r = await fetch(u, { method: "POST", body: "data=" + encodeURIComponent(`[out:json][timeout:60];way["highway"](around:25,${line});out tags geom;`) }); if (r.ok) { j = await r.json(); break; } } catch { /* volgende */ }
  }
  if (!j) return null;
  const cl = Math.cos(ll[0][0] * Math.PI / 180);
  const ways = (j.elements || []).filter((e: any) => e.geometry).map((e: any) => ({ c: classify(e.tags || {}), g: e.geometry.map((q: any) => [q.lon * cl * 111.32, q.lat * 110.57]) }));
  const cnt: Record<string, number> = { single: 0, bos: 0, grind: 0, verhard: 0, onb: 0 };
  for (const p of smp) {
    const P = [p[1] * cl * 111.32, p[0] * 110.57]; let best = 0.025, bc = "onb";
    for (const w of ways) for (let k = 0; k < w.g.length - 1; k++) {
      const a = w.g[k], b = w.g[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-12;
      const t = Math.max(0, Math.min(1, ((P[0] - a[0]) * dx + (P[1] - a[1]) * dy) / L2)), d = Math.hypot(a[0] + t * dx - P[0], a[1] + t * dy - P[1]);
      if (d < best) { best = d; bc = w.c; }
    }
    cnt[bc]++;
  }
  const known = smp.length - cnt.onb;
  if (known < smp.length * 0.5) return null;
  return (cnt.single + cnt.bos + cnt.grind * 0.5) / known;
}

// Ontkoppelen (in Skovra of op Strava): tokens en alle Strava-data van deze loper meteen weg (§7.4).
async function forget(admin: any, uid: string) {
  await admin.from("runs").delete().eq("user_id", uid).eq("strava_api", true);
  await admin.from("strava_tokens").delete().eq("user_id", uid);
}

async function ensureHook() {
  const cid = Deno.env.get("STRAVA_CLIENT_ID")!, sec = Deno.env.get("STRAVA_CLIENT_SECRET")!;
  const list = await fetch(`https://www.strava.com/api/v3/push_subscriptions?client_id=${cid}&client_secret=${sec}`).then((x) => x.json()).catch(() => []);
  if (Array.isArray(list) && list.some((s: any) => s.callback_url === HOOK_URL)) return "actief";
  const r = await fetch("https://www.strava.com/api/v3/push_subscriptions", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: cid, client_secret: sec, callback_url: HOOK_URL, verify_token: VERIFY }) });
  const j = await r.json().catch(() => ({}));
  return r.ok ? "aangemaakt" : "mislukt: " + JSON.stringify(j).slice(0, 200);
}

// Het nummer van onze webhook bij Strava, een uur onthouden (bij een onbekend nummer hoogstens één keer per minuut opnieuw gevraagd).
let hookIds: number[] = [], hookAt = 0;
async function ownHook(id: unknown): Promise<boolean | null> {
  if (typeof id !== "number") return false;
  const age = Date.now() - hookAt;
  if (age > 36e5 || (!hookIds.includes(id) && age > 6e4)) {
    hookAt = Date.now();
    const list = await fetch(`https://www.strava.com/api/v3/push_subscriptions?client_id=${Deno.env.get("STRAVA_CLIENT_ID")}&client_secret=${Deno.env.get("STRAVA_CLIENT_SECRET")}`).then((x) => x.json()).catch(() => null);
    if (Array.isArray(list)) hookIds = list.filter((s) => s.callback_url === HOOK_URL).map((s) => s.id);
    else if (!hookIds.length) { hookAt = 0; return null; }
  }
  return hookIds.includes(id);
}
// "Ontkoppeld bij Strava": zelf nakijken. Werkt de toegang nog, dan klopt het bericht niet.
// deno-lint-ignore no-explicit-any
async function stillLinked(admin: any, row: any) {
  try { return (await fetch("https://www.strava.com/api/v3/athlete", { headers: { Authorization: "Bearer " + await tokenFor(admin, row) } })).ok; } catch { return false; }
}

Deno.serve(async (req) => {
  const og = req.headers.get("origin") || "";
  if (ORIGINS.includes(og)) CORS["Access-Control-Allow-Origin"] = og;
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // Strava controleert de webhook-URL
  if (req.method === "GET") {
    const u = new URL(req.url);
    if (u.searchParams.get("hub.mode") === "subscribe" && u.searchParams.get("hub.verify_token") === VERIFY)
      return new Response(JSON.stringify({ "hub.challenge": u.searchParams.get("hub.challenge") }), { headers: { "Content-Type": "application/json" } });
    return new Response("Skovra", { status: 200 });
  }
  const body = await req.json().catch(() => ({}));
  // Gebeurtenis van Strava: snel 200 antwoorden, verwerking op de achtergrond
  if (body.object_type && body.owner_id && body.aspect_type && !body.action) {
    const work = (async () => {
      // iedereen kan naar dit adres sturen: enkel berichten van onze eigen webhook verwerken
      const own = await ownHook(body.subscription_id), gone = body.object_type === "athlete" && body.updates?.authorized === "false";
      // Strava even niet bereikbaar om het nummer na te kijken: een ontkoppeling mag toch door, want die kijken we hieronder zelf na
      if (own === false || (own === null && !gone)) return;
      const { data: row } = await admin.from("strava_tokens").select("*").eq("athlete_id", body.owner_id).maybeSingle();
      if (!row) return;
      if (gone) { if (await stillLinked(admin, row)) return; await forget(admin, row.user_id); return; }
      if (body.object_type !== "activity") return;
      if (body.aspect_type === "create") { if (IMPORT) await importAct(admin, row, body.object_id); }
      else if (body.aspect_type === "delete") await admin.from("runs").delete().eq("user_id", row.user_id).eq("strava_id", body.object_id).eq("strava_api", true);
      else if (body.aspect_type === "update") {
        if (body.updates?.title) await admin.from("runs").update({ title: body.updates.title }).eq("user_id", row.user_id).eq("strava_id", body.object_id).eq("strava_api", true);
        if (body.updates?.private === "true") await admin.from("runs").delete().eq("user_id", row.user_id).eq("strava_id", body.object_id).eq("strava_api", true);
        if (IMPORT && (body.updates?.type || body.updates?.sport_type)) await importAct(admin, row, body.object_id);
      }
    })().catch((e) => console.error("strava hook", e));
    // @ts-ignore EdgeRuntime bestaat in Supabase
    if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(work); else await work;
    return new Response("ok");
  }
  // Terugkeer van Strava kan in Safari zonder Skovra-sessie gebeuren (iPhone-beginschermapp):
  // dan vinden we de gebruiker via de eenmalige state-code die de app vooraf aanmaakte.
  let uid = "";
  if (body.action === "exchange" && typeof body.state === "string" && body.state.length > 20) {
    const { data: st } = await admin.from("strava_states").select("*").eq("state", body.state).maybeSingle();
    if (!st) return J({ error: "Deze koppellink is verlopen of al gebruikt. Probeer opnieuw vanuit de app." }, 400);
    await admin.from("strava_states").delete().eq("state", body.state);
    if (Date.parse(st.created_at) < Date.now() - 30 * 60 * 1000) return J({ error: "Deze koppellink is verlopen. Probeer opnieuw vanuit de app." }, 400);
    uid = st.user_id;
  } else {
    const jwt = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return J({ error: "Je bent niet ingelogd in Skovra." }, 401);
    uid = u.user.id;
  }
  const cid = Deno.env.get("STRAVA_CLIENT_ID")!, sec = Deno.env.get("STRAVA_CLIENT_SECRET")!;

  const tokenCall = async (params: Record<string, string>) => {
    const r = await fetch("https://www.strava.com/oauth/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: cid, client_secret: sec, ...params }) });
    const t = await r.json();
    if (!r.ok) throw new Error(t.message || "Strava weigert");
    return t;
  };
  const save = (t: any, athlete?: number) => admin.from("strava_tokens").upsert({ user_id: uid, athlete_id: athlete ?? t.athlete?.id ?? null, access_token: t.access_token, refresh_token: t.refresh_token, expires_at: t.expires_at, updated_at: new Date().toISOString() });

  try {
    if (body.action === "start") {
      const state = crypto.randomUUID() + crypto.randomUUID().slice(0, 8);
      await admin.from("strava_states").delete().lt("created_at", new Date(Date.now() - 3600 * 1000).toISOString());
      const { error } = await admin.from("strava_states").insert({ state, user_id: uid, want_avatar: !!body.avatar });
      if (error) return J({ error: "Koppeling voorbereiden lukte niet: " + error.message }, 500);
      return J({ ok: true, state });
    }
    if (body.action === "exchange") {
      const t = await tokenCall({ code: body.code, grant_type: "authorization_code" });
      if (!String(t.scope || body.scope || "").includes("activity:write") && !String(body.scope || "").includes("activity:write")) return J({ error: "Geef Skovra toestemming om activiteiten te uploaden." }, 400);
      const sv = await save(t);
      if (sv.error) return J({ error: "Opslaan van de koppeling lukte niet: " + sv.error.message }, 500);
      // Strava-profielfoto wordt niet meer overgenomen: Strava-data tonen we enkel aan de loper zelf.
      return J({ ok: true, athlete: t.athlete?.firstname || "" });
    }
    if (body.action === "hook") {
      // webhook aanzetten (eenmalig voor de hele app) + recente trailruns ophalen voor deze loper
      const hook = await ensureHook();
      let added = 0;
      if (IMPORT && body.backfill) {
        const { data: row } = await admin.from("strava_tokens").select("*").eq("user_id", uid).maybeSingle();
        if (row) {
          const tok = await tokenFor(admin, row);
          const after = Math.floor(Date.now() / 1000) - 7 * 86400; // cache van max. 7 dagen
          const acts = await fetch(`https://www.strava.com/api/v3/athlete/activities?after=${after}&per_page=50`, { headers: { Authorization: "Bearer " + tok } }).then((x) => x.json()).catch(() => []);
          for (const a of Array.isArray(acts) ? acts.filter((a: any) => a.sport_type === "TrailRun" || (a.sport_type === "Run" && a.total_elevation_gain > 100)).slice(0, 15) : []) if ((await importAct(admin, row, a.id)) === "toegevoegd") added++;
        }
      }
      return J({ ok: true, hook, added });
    }
    if (body.action === "disconnect") {
      const { data: row } = await admin.from("strava_tokens").select("*").eq("user_id", uid).maybeSingle();
      if (row) await fetch("https://www.strava.com/oauth/deauthorize", { method: "POST", headers: { Authorization: "Bearer " + row.access_token } }).catch(() => {});
      await forget(admin, uid);
      return J({ ok: true, deleted: true });
    }
    if (body.action === "upload") {
      let { data: row } = await admin.from("strava_tokens").select("*").eq("user_id", uid).maybeSingle();
      if (!row) return J({ error: "Nog niet gekoppeld met Strava" }, 400);
      if (row.expires_at < Date.now() / 1000 + 120) {
        const t = await tokenCall({ grant_type: "refresh_token", refresh_token: row.refresh_token });
        await save(t, row.athlete_id);
        row = { ...row, access_token: t.access_token };
      }
      const fd = new FormData();
      fd.append("file", new Blob([body.gpx], { type: "application/gpx+xml" }), "skovra.gpx");
      fd.append("data_type", "gpx");
      // trailrun, wandeling of hike: de loper kiest in de app. Oudere app-versies sturen niets mee.
      const sport = ["TrailRun", "Walk", "Hike"].includes(body.sport) ? body.sport : "TrailRun";
      fd.append("sport_type", sport);
      fd.append("name", body.name || "Trailrun met Skovra");
      fd.append("description", (body.description ?? "Opgenomen met Skovra").trim());
      fd.append("external_id", "sente-" + uid.slice(0, 8) + "-" + Date.now());
      const r = await fetch("https://www.strava.com/api/v3/uploads", { method: "POST", headers: { Authorization: "Bearer " + row.access_token }, body: fd });
      const up = await r.json();
      if (!r.ok) return J({ error: up.message || "Upload mislukt" }, 400);
      // even wachten op verwerking (een "duplicate" van Strava komt soms pas na een tiental seconden) en het type nog eens zetten
      for (let i = 0; i < 14 && !up.activity_id; i++) {
        await new Promise((s) => setTimeout(s, 1500));
        const s = await fetch("https://www.strava.com/api/v3/uploads/" + up.id, { headers: { Authorization: "Bearer " + row.access_token } }).then((x) => x.json());
        if (s.error) return J({ error: s.error }, 400);
        up.activity_id = s.activity_id;
      }
      if (up.activity_id) await fetch("https://www.strava.com/api/v3/activities/" + up.activity_id, { method: "PUT", headers: { Authorization: "Bearer " + row.access_token, "Content-Type": "application/json" }, body: JSON.stringify({ sport_type: sport }) }).catch(() => {});
      return J({ ok: true, activity_id: up.activity_id || null, upload_id: up.id, sport });
    }
    return J({ error: "onbekende actie" }, 400);
  } catch (e) {
    return J({ error: String((e as Error).message || e) }, 500);
  }
});
