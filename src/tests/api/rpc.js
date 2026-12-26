// Nagebootste Supabase: /rest/v1/rpc/<functie> voert de functie uit in de testdatabase als service_role; al de rest = bestanden uit de repo.
const http = require("http"), fs = require("fs"), path = require("path"), { execFile } = require("child_process");
const ROOT = path.join(__dirname, "../../.."), OK = ["api_gate", "api_route_flags"];
let down = false;
// de vierde route zogezegd nog niet nagekeken op water: de API moet dat dan zeggen
const ongekeken = (b) => { const j = JSON.parse(b); delete j.routes[3].wt; return JSON.stringify(j); };
http.createServer((q, s) => {
  const u = new URL(q.url, "http://x");
  if (u.pathname === "/_down") { down = u.search === "?1"; return s.end("ok"); }
  const m = u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
  if (!m) { const f = path.join(ROOT, path.normalize(u.pathname)); return fs.readFile(f, (e, b) => { s.writeHead(e ? 404 : 200, { "Content-Type": f.endsWith(".js") ? "text/javascript" : f.endsWith(".html") ? "text/html" : "application/json" }); s.end(e ? "" : f.endsWith("sug-api.json") ? ongekeken(b) : b); }); }
  let b = ""; q.on("data", (d) => b += d).on("end", () => {
    if (down || !OK.includes(m[1]) || q.headers.apikey !== "test-service") { s.writeHead(500); return s.end("{}"); }
    const lit = (v) => v === null ? "null" : typeof v === "number" ? String(v) : "'" + v.replace(/'/g, "''") + "'";
    const sql = `set role service_role; select public.${m[1]}(${Object.entries(JSON.parse(b)).map(([k, v]) => k + " => " + lit(v)).join(", ")});`;
    execFile("psql", ["-qAtX", "-v", "ON_ERROR_STOP=1", "-c", sql], (e, o, r) => { s.writeHead(e ? 500 : 200, { "Content-Type": "application/json" }); s.end(e ? JSON.stringify({ message: r }) : o); });
  });
}).listen(8991);
