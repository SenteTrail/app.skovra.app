// Volgtest: volgers eerst goedkeuren, op een echte tijdelijke Postgres met de echte SQL-bestanden (rechten, verzoeken, blokkeren, runs).
// Gebruik: node src/tests/volgtest.js   Nodig: PostgreSQL.
const {execFileSync:X}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os'),ROOT=path.join(__dirname,'../..');
const PG='/usr/lib/postgresql/'+fs.readdirSync('/usr/lib/postgresql').sort().pop()+'/bin/',D=fs.mkdtempSync(path.join(os.tmpdir(),'spg-')),as=process.getuid()===0?['runuser','-u','postgres','--']:[];
const sh=(...a)=>{const c=[...as,...a];return X(c[0],c.slice(1),{stdio:'pipe'}).toString()};if(as.length)X('chown',['postgres',D]);
sh(PG+'initdb','-D',D+'/db','-U','postgres','-A','trust');sh(PG+'pg_ctl','-D',D+'/db','-w','-l',D+'/log','-o',`-k ${D} -p 54993 -c listen_addresses=''`,'start');
const q=s=>X('psql',['-qXAt','-v','ON_ERROR_STOP=1','-h',D,'-p','54993','-U','postgres','-f','-'],{input:s,stdio:['pipe','pipe','pipe']}).toString().trim();
let bad=0;const ok=(c,t,x='')=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+t+(c?'':' '+JSON.stringify(x)))},f=n=>fs.readFileSync(path.join(ROOT,'src/supabase',n),'utf8');
const U=n=>`${String(n).repeat(8)}-1111-4111-8111-111111111111`,run=(n,s)=>{try{return q(`set t.uid='${n?U(n):''}';set t.role='${n?'authenticated':'anon'}';set role ${n?'authenticated':'anon'};${s}`)}catch(e){return'FOUT '+String(e.stderr).trim()}};
try{
 q(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.uid',true),'')::uuid$$;create function auth.role() returns text language sql stable as $$select current_setting('t.role',true)$$;
 grant usage on schema public,auth to anon,authenticated,service_role;alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
 create table public.profiles(id uuid primary key references auth.users on delete cascade,name text not null,is_16_plus boolean not null,created_at timestamptz not null default now(),founder boolean not null default false);
 create table public.follows(follower uuid not null references auth.users on delete cascade,followee uuid not null references auth.users on delete cascade,created_at timestamptz not null default now(),primary key(follower,followee),check(follower<>followee));
 create table public.runs(id bigint generated always as identity,user_id uuid,visibility text default 'followers');
 create table public.events(id bigserial primary key,kind text not null,actor uuid,target uuid,ref text,summary text,created_at timestamptz not null default now());
 alter table profiles enable row level security;alter table follows enable row level security;alter table runs enable row level security;
 create policy a on profiles for select to authenticated using(true);create policy b on profiles for insert to authenticated with check(id=auth.uid());create policy c on profiles for update to authenticated using(id=auth.uid());
 create policy "follows read" on follows for select to authenticated using(true);create policy "follows insert own" on follows for insert to authenticated with check(follower=auth.uid());create policy "follows delete own" on follows for delete to authenticated using(follower=auth.uid());
 create policy "runs read" on runs for select to authenticated using(user_id=auth.uid() or visibility='public' or (visibility='followers' and exists(select 1 from follows f where f.follower=auth.uid() and f.followee=runs.user_id)));`);
 const M=f('supabase-meldingen.sql'),B=f('supabase-blokkeren.sql');q(M.slice(M.indexOf('create or replace function public.ev_add'),M.indexOf('create or replace function public.ev_profiles')));q(M.slice(M.indexOf('create or replace function public.ev_follows'),M.indexOf('create or replace function public.ev_checks')));q(B.slice(0,B.indexOf('-- 4.')));
 q(`insert into auth.users select ('${U(1)}'::text)::uuid union select '${U(2)}' union select '${U(3)}' union select '${U(4)}';insert into profiles(id,name,is_16_plus) values('${U(1)}','Oud',true),('${U(2)}','Twee',true);insert into runs(user_id) values('${U(1)}'),('${U(3)}');insert into follows values('${U(2)}','${U(1)}');`);
 const S=f('supabase-volgverzoeken.sql');q(S);const n0=q(S);ok(n0==='0|1','bestaande lopers: niets verandert, volgers blijven, bestand mag opnieuw',n0);
 const vlg=(a,b)=>run(a,`insert into follows(follower,followee) values('${U(a)}','${U(b)}')`),runs=(a,b)=>run(a,`select count(*) from runs where user_id='${U(b)}'`),ev=()=>q("select string_agg(kind,',' order by id) from events");
 run(3,`insert into profiles(id,name,is_16_plus) values('${U(3)}','Nieuw',true)`);run(4,`insert into profiles(id,name,is_16_plus) values('${U(4)}','Vier',true)`);ok(q(`select follow_ask from profiles where id='${U(3)}'`)==='t','nieuwe loper: goedkeuren staat aan');
 const a=vlg(4,3);ok(!a&&runs(4,3)==='0'&&run(3,'select count(*) from follow_requests')==='1'&&/follow_ask$/.test(ev()),'volgen wordt een verzoek: nog geen runs te zien, wel een melding',[a,ev()]);
 vlg(4,3);ok(q('select count(*) from follow_requests')==='1'&&ev().split('follow_ask').length===2,'twee keer tikken: één verzoek, één melding',ev());
 ok(run(2,'select count(*) from follow_requests')==='0'&&/FOUT/.test(run(0,'select 1 from follow_requests')),'een ander ziet het verzoek niet');
 ok(run(4,`select follow_accept('${U(4)}')`)==='f'&&run(2,`select follow_accept('${U(4)}')`)==='f'&&/FOUT/.test(run(4,'update follow_requests set ok=true'))&&/FOUT/.test(run(4,`insert into follow_requests values('${U(4)}','${U(1)}',true)`))&&runs(4,3)==='0','zelf goedkeuren of een ander zijn verzoek goedkeuren kan niet');
 ok(run(3,`select follow_accept('${U(4)}')`)==='t'&&runs(4,3)==='1'&&q('select count(*) from follow_requests')==='0'&&/follow_ok$/.test(ev()),'goedgekeurd: runs zichtbaar en de vrager krijgt een melding',ev());
 run(3,`delete from follows where follower='${U(4)}' and followee='${U(3)}'`);ok(runs(4,3)==='0','volger verwijderd: runs meteen weg');
 run(2,`delete from follows where follower='${U(4)}'`);vlg(4,1);run(2,`delete from follows where follower='${U(4)}'`);ok(runs(4,1)==='1'&&/follow$/.test(ev()),'staat het uit, dan volg je meteen, en een ander kan dat niet wissen',ev());
 vlg(4,3);run(3,`delete from follow_requests where follower='${U(4)}'`);ok(q('select count(*) from follow_requests')==='0'&&runs(4,3)==='0','geweigerd: verzoek weg, geen runs');
 vlg(4,3);run(4,`delete from follow_requests where followee='${U(3)}'`);ok(q('select count(*) from follow_requests')==='0','zelf intrekken kan');
 vlg(4,3);run(3,`select block_user('${U(4)}')`);ok(q('select count(*) from follow_requests')==='0'&&/volgen kan niet/.test(vlg(4,3)),'blokkeren wist het verzoek en een nieuw kan niet');
 run(1,`update profiles set follow_ask=true where id='${U(1)}'`);ok(q(`select follow_ask from profiles where id='${U(1)}'`)==='t'&&runs(2,1)==='1','zelf aanzetten kan, huidige volgers blijven');
 run(2,`update profiles set follow_ask=false where id='${U(1)}'`);ok(q(`select follow_ask from profiles where id='${U(1)}'`)==='t','een ander kan jouw keuze niet wijzigen');
 q(`delete from auth.users where id='${U(4)}'`);ok(true,'account verwijderen loopt door');
}catch(e){bad++;console.log('✗',String(e.stderr||e.message).slice(0,600))}finally{try{sh(PG+'pg_ctl','-D',D+'/db','-m','immediate','stop')}catch{}fs.rmSync(D,{recursive:true,force:true})}
console.log(bad?`✗ volgtest: ${bad} fouten`:'Volgtest ok');process.exit(bad?1:0);
