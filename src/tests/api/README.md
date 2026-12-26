# Test van de partner-API
`src/tests/api/run.sh` start een lege, tijdelijke Postgres met supabase-partner-api.sql, een nagebootste Supabase REST-laag (rpc.js),
de echte Edge Function in Deno en een webpagina met het inbouwblok. Raakt niets online. Draait mee in `tools/release.sh`.
Nodig: Postgres, node en Playwright. Deno installeert het script zelf met npm in /tmp/dn (of geef DENO=pad).
