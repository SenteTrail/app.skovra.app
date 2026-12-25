// Edge Function "meldlees" (Verify JWT UIT): geeft de sleutel uit de kop Authorization door aan meld_lees (supabase-meldlees.sql).
// Nodig omdat de databank zelf in die kop enkel een login aanvaardt. De functie heeft zelf geen rechten: ze gebruikt enkel de openbare sleutel van de app, nooit service_role.
declare const Deno: any;
const antw = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
Deno.serve(async (req: Request) => {
  if (req.method !== "GET") return antw({ fout: "enkel lezen" }, 405);
  const s = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""), na = Number(new URL(req.url).searchParams.get("na") || 0);
  if (!/^skm_[0-9a-f]{64}$/.test(s)) return antw({ fout: "sleutel ontbreekt of klopt niet" }, 401);
  if (!Number.isSafeInteger(na) || na < 0) return antw({ fout: "na is geen nummer" }, 400);
  const r = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/rpc/meld_lees", { method: "POST", headers: { "Content-Type": "application/json", apikey: Deno.env.get("SUPABASE_ANON_KEY") }, body: JSON.stringify({ s, na }) });
  if (!r.ok) return antw({ fout: "databank antwoordt niet" }, 502);
  const d = await r.json();
  return d === null ? antw({ fout: "sleutel klopt niet of is ingetrokken" }, 401) : antw(d);
});
