// Anoniemtest: publieke routes geven niet weg wie ze liep of wanneer, en alles wat de app ermee doet blijft werken. Op een echte tijdelijke Postgres met de echte SQL-bestanden,
// aangemeld zoals PostgREST (rol authenticator). Gebruik: node src/tests/anoniemtest.js   Nodig: PostgreSQL.
const {execFileSync:X}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os'),ROOT=path.join(__dirname,'../..');
const PG='/usr/lib/postgresql/'+fs.readdirSync('/usr/lib/postgresql').sort().pop()+'/bin/',D=fs.mkdtempSync(path.join(os.tmpdir(),'spa-')),as=process.getuid()===0?['runuser','-u','postgres','--']:[];
const sh=(...a)=>{const c=[...as,...a];return X(c[0],c.slice(1),{stdio:'pipe'}).toString()};if(as.length)X('chown',['postgres',D]);
sh(PG+'initdb','-D',D+'/db','-U','postgres','-A','trust');sh(PG+'pg_ctl','-D',D+'/db','-w','-l',D+'/log','-o',`-k ${D} -p 54993 -c listen_addresses=''`,'start');
const p=(u,s)=>X('psql',['-qXAt','-v','ON_ERROR_STOP=1','-h',D,'-p','54993','-U',u,'-d','postgres','-f','-'],{input:s,stdio:['pipe','pipe','pipe']}).toString().trim(),q=s=>p('postgres',s);
let bad=0;const ok=(c,t,x='')=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+t+(c?'':' '+JSON.stringify(x)))},f=n=>fs.readFileSync(path.join(ROOT,'src/supabase',n),'utf8');
const U=n=>`${String(n).repeat(8)}-1111-4111-8111-111111111111`,rol=(r,n,s)=>{try{return p('authenticator',`set t.uid='${n?U(n):''}';set t.role='${r}';set role ${r};${s}`)}catch(e){return'FOUT '+String(e.stderr).trim()}},run=(n,s)=>rol(n?'authenticated':'anon',n,s);
// precies wat v221 vraagt
const LEES="select id,user_id,name,place,country,track,distance_km,elev_m,offroad,created_at from community_routes where status='live' order by created_at desc limit 500",wie=n=>run(n,`select string_agg(id||':'||user_id,',' order by id) from (${LEES}) x`),deel=(n,nm,u=n)=>run(n,`insert into community_routes(user_id,name,place,country,track,distance_km,elev_m,offroad,source) values('${U(u)}','${nm}','Malmedy','België','[[50,6,300]]',12,400,.8,'sente') returning id`);
try{
 q(`create role anon;create role authenticated;create role service_role bypassrls;create role authenticator login noinherit;grant anon,authenticated,service_role to authenticator;create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.uid',true),'')::uuid$$;grant usage on schema public,auth to anon,authenticated,service_role;alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
 create table profiles(id uuid primary key references auth.users on delete cascade,name text,bio text,founder boolean not null default false);create table follows(follower uuid,followee uuid,primary key(follower,followee));create table follow_requests(follower uuid,followee uuid,primary key(follower,followee));create table reports(id bigserial,user_id uuid,route_id text,body text);create table route_status(id bigserial,note text);create table reviews(id bigserial,body text);
 alter table profiles enable row level security;create policy a on profiles for select to authenticated using(true);
 create table events(id bigserial primary key,kind text,actor uuid,target uuid,ref text,summary text,created_at timestamptz default now());create function ev_add(k text,a uuid,t uuid,r text,s text) returns void language sql security definer as $$insert into public.events(kind,actor,target,ref,summary) values(k,a,t,r,s)$$;
 insert into auth.users values('${U(1)}'),('${U(2)}'),('${U(3)}'),('${U(4)}');insert into profiles(id,name,founder) values('${U(1)}','Een',false),('${U(2)}','Twee',false),('${U(3)}','Drie',false),('${U(4)}','Stichter',true);insert into follows values('${U(2)}','${U(1)}');`);
 q(f('supabase-community-routes.sql'));q(f('supabase-blokkeren.sql'));const M=f('supabase-meldingen.sql'),i=M.indexOf('create or replace function public.ev_routes');q(M.slice(i,M.indexOf('create or replace function public.ev_support')));
 q(`insert into community_routes(user_id,name,track,distance_km,offroad,source,created_at) values('${U(1)}','Oude route','[]',10,.7,'gpx','2026-11-17 14:23:11+00'),('${U(3)}','Van Drie','[]',10,.7,'gpx','2026-11-18 08:00:00+00');insert into blocks(blocker,blocked) values('${U(2)}','${U(3)}');`);
 ok(wie(0).includes(U(1)),'voor het script: iedereen kan zien wie een route liep (dit lossen we op)');
 const S=f('supabase-publiek-anoniem.sql');ok(q(S)==='0'&&q(S)==='0','script draait, en mag opnieuw');
 const alle=[0,2,3,4].map(wie).join();ok(!alle.includes(U(1))&&/1:/.test(alle),'niemand anders ziet nog wie de route liep, ook de oprichter niet in de app',alle);ok(wie(1).includes('1:'+U(1)),'je eigen route herken je zelf wel');
 ok(!/2:/.test(wie(2))&&/2:/.test(wie(1)),'wie vroeger geblokkeerd was, blijft weg');
 ok(deel(1,'Warche en Mont')==='3'&&/FOUT/.test(deel(1,'Vals',2))&&/FOUT/.test(deel(0,'Zonder account',2)),'delen werkt, niet in naam van een ander en niet zonder account');
 ok(run(0,"select count(*) from community_routes where date_trunc('month',created_at at time zone 'utc')<>created_at at time zone 'utc'")==='0','enkel de maand staat er');
 ok(q("select count(*) from events where kind='route' and ref='3'")==='1','de oprichter krijgt nog zijn melding van een nieuwe route');ok(/FOUT/.test(deel(1,'fuck')),'ongepaste namen blijven geweigerd');
 ok(/FOUT/.test(run(2,'select 1 from community_routes_echt'))&&/FOUT/.test(run(0,'select 1 from community_routes_echt'))&&/FOUT/.test(run(2,'select 1 from route_blokkades')),'de echte tabel en de blokkades zijn dicht');
 ok(run(2,`select count(*) from community_routes where user_id='${U(1)}'`)==='0','zoeken op een account geeft niets');
 ok(run(2,'delete from community_routes where id=1 returning id')===''&&run(2,"update community_routes set name='Gekaapt' where id=1 returning id")===''&&q('select name from community_routes_echt where id=1')==='Oude route','een ander kan ze niet weghalen of aanpassen');
 // blokkeren zoals de app van nu: met wat er in user_id staat
 const code=run(2,'select user_id from community_routes where id=1');ok(!run(2,`select block_user('${code}')`)&&!/1:|3:/.test(wie(2)),'blokkeren via een route: al zijn routes weg');
 ok(run(2,'select count(*) from blocks')==='1'&&q('select count(*) from follows')==='1'&&run(2,'select route from mijn_route_blokkades()')==='Oude route','de lijst toont enkel de route, niets verraadt wie het is');
 ok(/1:/.test(wie(3)),'anderen zien ze nog');const b=run(2,'select id from mijn_route_blokkades()');run(3,`select route_deblokkeer('${b}')`);ok(!/1:/.test(wie(2)),'een ander kan je blokkade niet weghalen');run(2,`select route_deblokkeer('${b}')`);ok(/1:/.test(wie(2)),'deblokkeren');
 q(`insert into follow_requests values('${U(1)}','${U(3)}')`);ok(!run(3,`select block_user('${U(1)}')`)&&q('select count(*) from follow_requests')==='0'&&run(3,'select count(*) from blocks')==='1','een profiel blokkeren werkt zoals voorheen');ok(/1:/.test(wie(3)),'en verraadt niet welke routes van die loper zijn');
 run(2,`delete from blocks where blocked='${U(3)}'`);ok(/2:/.test(wie(2)),'oude blokkade weg: routes terug');
 ok(/FOUT/.test(run(1,`select block_user('${q('select code from community_routes_echt where id=1')}')`)),'jezelf blokkeren kan niet');
 ok(run(1,'delete from community_routes where id=1 returning id')==='1'&&q('select count(*) from community_routes_echt where id=1')==='0','je eigen route weghalen');
 ok(run(4,"update community_routes set status='hidden' where id=2 returning id")==='2'&&!/2:/.test(wie(2)),'de oprichter kan een gemelde route verbergen');
 ok(rol('service_role',0,`select count(*) from community_routes where user_id='${U(1)}'`)==='1','"Download mijn gegevens" vindt je routes');
 q(`delete from auth.users where id='${U(1)}'`);ok(q('select count(*) from community_routes_echt where id=3')==='0','account weg, routes weg');ok(run(0,'select route_anoniem()')==='t','de app weet dat het actief is');
}catch(e){bad++;console.log('✗ '+(e.stderr||e))}finally{sh(PG+'pg_ctl','-D',D+'/db','-m','immediate','stop');fs.rmSync(D,{recursive:true,force:true})}
console.log(bad?`✗ anoniemtest: ${bad} fouten`:'✓ anoniemtest ok');process.exit(bad?1:0);
