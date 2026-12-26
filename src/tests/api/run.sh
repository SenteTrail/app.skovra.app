#!/bin/bash
# Test de partner-API van begin tot eind op een tijdelijke database. Zie README.md.
set -e
cd "$(dirname "$0")/../../.."; R=$PWD; B=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1); D=$(mktemp -d); 
[ -n "$B" ] && command -v psql >/dev/null || { echo "✗ API-test: Postgres ontbreekt (apt install postgresql)"; exit 1; }
DENO=${DENO:-$(command -v deno || echo /tmp/dn/node_modules/.bin/deno)}; command -v $DENO >/dev/null || (mkdir -p /tmp/dn && cd /tmp/dn && npm i --silent --no-audit --no-fund deno) || { echo "✗ API-test: Deno installeren lukt niet"; exit 1; }
chmod 755 $D; [ "$(id -u)" = 0 ] && { chown postgres $D; AS="runuser -u postgres --"; }
export PGHOST=$D PGPORT=54991 PGUSER=postgres PGDATABASE=postgres
$AS $B/initdb -D $D/db -U postgres -A trust >/dev/null; $AS $B/pg_ctl -D $D/db -w -l $D/log -o "-k $D -p 54991 -c listen_addresses=''" start >/dev/null
trap 'kill $P1 $P2 2>/dev/null; $AS $B/pg_ctl -D $D/db -m immediate stop >/dev/null; rm -rf $D' EXIT
psql -qX -v ON_ERROR_STOP=1 <<'S'
create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as 'select null::uuid';
create table public.profiles(id uuid, founder boolean);
grant usage on schema public to anon, authenticated, service_role;
S
psql -qX -v ON_ERROR_STOP=1 -f src/supabase/supabase-sente-suggesties.sql 2>/dev/null
psql -qX -v ON_ERROR_STOP=1 -c "create table public.route_status(id bigint generated always as identity, route_id text, user_id uuid, kind text, note text, created_at timestamptz default now())"
psql -qX -v ON_ERROR_STOP=1 -f src/supabase/supabase-partner-api.sql 2>/dev/null; psql -qX -v ON_ERROR_STOP=1 -f src/supabase/supabase-partner-api.sql 2>/dev/null
# vooraf: één route verborgen, één gecheckt, één gemeld door een loper (de functie onthoudt dit 5 minuten)
psql -qX -v ON_ERROR_STOP=1 -c "insert into sug_status(id,status) select 's'||x,st from (values ($(node -e 'const r=JSON.parse(require("fs").readFileSync("sug.json"));const q=i=>"\x27"+r[i].id.slice(1)+"\x27";process.stdout.write(q(0)+",\x27verborgen\x27),("+q(1)+",\x27gecheckt\x27")'))) v(x,st); insert into route_status(route_id,kind,note) values ('$(node -p 'JSON.parse(require("fs").readFileSync("sug.json"))[2].id')','afgesloten','geheime notitie')"
node src/tests/api/rpc.js & P1=$!
SUPABASE_URL=http://localhost:8991 SUPABASE_SERVICE_ROLE_KEY=test-service API_DATA_URL=http://localhost:8991/ DENO_SERVE_ADDRESS=tcp:127.0.0.1:8992 $DENO run --no-config -A src/supabase/routes-api-function.ts >$R/.api-test.log 2>&1 & P2=$!
for i in $(seq 50); do curl -s -o /dev/null http://127.0.0.1:8992/ && break; sleep .2; done
s=0; NODE_PATH=${NODE_PATH:-$(npm root -g)} node src/tests/api/test.js || s=$?; [ $s = 0 ] || tail -5 $R/.api-test.log; rm -f $R/.api-test.log; exit $s
