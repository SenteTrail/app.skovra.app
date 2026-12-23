# Test van de partner-API
`src/tests/api/run.sh` start een lege, tijdelijke Postgres met supabase-partner-api.sql, een nagebootste Supabase REST-laag (rpc.js),
de echte Edge Function in Deno en een webpagina met het inbouwblok. Raakt niets online. Nodig: Postgres 16, node, `npm i deno` (DENO=pad) en Playwright.
