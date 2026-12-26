// Loperssqltest: duimen, wie je runs ziet, de drie bijzondere dingen en de uitnodigingslink, op een echte tijdelijke Postgres met de echte SQL-bestanden.
// Gebruik: node src/tests/loperssqltest.js   Nodig: PostgreSQL.
const {execFileSync:X}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os'),ROOT=path.join(__dirname,'../..');
const PG='/usr/lib/postgresql/'+fs.readdirSync('/usr/lib/postgresql').sort().pop()+'/bin/',D=fs.mkdtempSync(path.join(os.tmpdir(),'spg-')),as=process.getuid()===0?['runuser','-u','postgres','--']:[];
const sh=(...a)=>{const c=[...as,...a];return X(c[0],c.slice(1),{stdio:'pipe'}).toString()};if(as.length)X('chown',['postgres',D]);
sh(PG+'initdb','-D',D+'/db','-U','postgres','-A','trust');sh(PG+'pg_ctl','-D',D+'/db','-w','-l',D+'/log','-o',`-k ${D} -p 54994 -c listen_addresses=''`,'start');
const q=s=>X('psql',['-qXAt','-v','ON_ERROR_STOP=1','-h',D,'-p','54994','-U','postgres','-f','-'],{input:s,stdio:['pipe','pipe','pipe']}).toString().trim();
let bad=0;const ok=(c,t,x='')=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+t+(c?'':' '+JSON.stringify(x)))},f=n=>fs.readFileSync(path.join(ROOT,'src/supabase',n),'utf8');
const U=n=>`${String(n).repeat(8)}-1111-4111-8111-111111111111`,run=(n,s)=>{try{return q(`set t.uid='${n?U(n):''}';set t.role='${n?'authenticated':'anon'}';set role ${n?'authenticated':'anon'};${s}`)}catch(e){return'FOUT '+String(e.stderr).trim()}};
try{
 q(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.uid',true),'')::uuid$$;create function auth.role() returns text language sql stable as $$select current_setting('t.role',true)$$;
 grant usage on schema public,auth to anon,authenticated,service_role;alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
 create table public.profiles(id uuid primary key references auth.users on delete cascade,name text not null,is_16_plus boolean not null,created_at timestamptz not null default now(),founder boolean not null default false);
 create table public.follows(follower uuid not null references auth.users on delete cascade,followee uuid not null references auth.users on delete cascade,created_at timestamptz not null default now(),primary key(follower,followee),check(follower<>followee));
 create table public.runs(id bigint generated always as identity,user_id uuid,visibility text not null default 'followers',title text,strava_api boolean not null default false,primary key(id));
 create table public.events(id bigserial primary key,kind text not null,actor uuid,target uuid,ref text,summary text,created_at timestamptz not null default now());
 alter table profiles enable row level security;alter table follows enable row level security;alter table runs enable row level security;
 create policy a on profiles for select to authenticated using(true);create policy b on profiles for insert to authenticated with check(id=auth.uid());create policy c on profiles for update to authenticated using(id=auth.uid());
 create policy "follows read" on follows for select to authenticated using(true);create policy "follows insert own" on follows for insert to authenticated with check(follower=auth.uid());create policy "follows delete own" on follows for delete to authenticated using(follower=auth.uid());
 create policy ri on runs for insert to authenticated with check(user_id=auth.uid());create policy rd on runs for delete to authenticated using(user_id=auth.uid());
 create policy "runs read" on runs for select to authenticated using(user_id=auth.uid() or visibility='public' or (visibility='followers' and exists(select 1 from follows f where f.follower=auth.uid() and f.followee=runs.user_id)));`);
 const M=f('supabase-meldingen.sql'),B=f('supabase-blokkeren.sql');q(M.slice(M.indexOf('create or replace function public.ev_add'),M.indexOf('create or replace function public.ev_profiles')));q(M.slice(M.indexOf('create or replace function public.ev_follows'),M.indexOf('create or replace function public.ev_checks')));q(B.slice(0,B.indexOf('create or replace function public.tekst_guard')));
 q(`insert into auth.users select ('${U(1)}'::text)::uuid union select '${U(2)}' union select '${U(3)}' union select '${U(4)}';insert into profiles(id,name,is_16_plus) values('${U(1)}','Oud',true),('${U(2)}','Twee',true),('${U(3)}','Drie',true),('${U(4)}','Vier',true);insert into runs(user_id) values('${U(1)}');insert into follows values('${U(2)}','${U(1)}');`);
 q(f('supabase-volgverzoeken.sql'));const S=f('supabase-lopers.sql');q(S);const n0=q(S);ok(n0==='0|0'&&q('select visibility from runs')==='followers','bestaande lopers: niets verandert, bestand mag opnieuw',n0);
 const du=(n,r)=>run(n,`insert into kudos(run_id,user_id) values(${r},'${U(n)}')`),nk=r=>q(`select count(*) from kudos where run_id=${r}`),ev=k=>q(`select count(*) from events where kind='${k}'`);
 q(`update profiles set follow_ask=true where id in('${U(3)}','${U(4)}')`);
 // 1 volgt niemand, 2 volgt 1, 3 en 4 volgen niemand
 ok(!du(2,1)&&nk(1)==='1'&&ev('kudos')==='1','volger geeft een duim, de loper krijgt een melding');
 ok(/FOUT/.test(du(3,1))&&run(3,'select count(*) from kudos')==='0'&&nk(1)==='1','wie de run niet mag zien, kan geen duim geven en ziet er geen');
 ok(/FOUT/.test(du(1,1)),'geen duim op je eigen run');
 ok(/FOUT/.test(run(2,`insert into kudos(run_id,user_id) values(1,'${U(3)}')`))&&/FOUT/.test(du(2,1))&&nk(1)==='1','niet in naam van een ander en niet twee keer');
 ok(/FOUT/.test(run(0,'select 1 from kudos'))&&/FOUT/.test(run(0,'select 1 from invites'))&&/FOUT/.test(run(2,'select 1 from invites')),'zonder account geen duimen te zien, en niemand kan links van anderen lezen');
 run(1,`delete from kudos where run_id=1`);ok(nk(1)==='1','een ander zijn duim weghalen kan niet');
 run(2,`delete from kudos where run_id=1`);du(2,1);ok(nk(1)==='1'&&ev('kudos')==='1','aan, uit, aan: één melding',ev('kudos'));
 // wie ziet je runs
 const zie=n=>run(n,`select count(*) from runs where user_id='${U(1)}' and not strava_api`),zet=z=>run(1,`select runs_zien_zet('${z}')`);
 q(`insert into runs(user_id,visibility,strava_api) values('${U(1)}','private',true)`);
 ok(zet('public')==='public'&&zie(3)==='1'&&run(3,'select count(*) from runs where strava_api')==='0','iedereen: ook de oude runs meteen, runs van Strava nooit');
 ok(!du(3,1)&&nk(1)==='2','op een run voor iedereen kan elke loper een duim geven');
 run(1,`insert into runs(user_id,title) values('${U(1)}','Warche en Mont')`);ok(zie(4)==='2','een nieuwe run volgt je keuze');
 ok(zet('private')==='private'&&zie(2)==='0'&&zie(1)==='2'&&run(2,'select count(*) from kudos')==='0','enkel jij: ook volgers zien niets meer, ook geen duimen');
 ok(/FOUT/.test(zet('iets'))&&/FOUT/.test(run(0,`select runs_zien_zet('public')`)),'enkel de drie keuzes, enkel met account');
 zet('followers');ok(zie(2)==='2'&&zie(3)==='0','terug naar volgers');
 // bijzondere dingen en titels: een run gaat nooit verloren
 const bz=(j,t='Run')=>q(`insert into runs(user_id,title,hl) values('${U(1)}','${t}',$j$${j}$j$) returning coalesce(hl::text,'leeg')||'|'||title`);
 ok(/Warche/.test(bz('[{"k":"riv","n":"Warche","v":2},{"k":"klim","v":624}]')),'drie dingen worden bewaard');
 ok(['[1]','{"k":"klim"}','[{"k":"klim","la":50.1}]','[{"k":"klim"},{"k":"klim"},{"k":"klim"},{"k":"klim"}]','[{"k":"top","n":"Fuck"}]','[{"k":"<b>"}]','[{"k":"klim","v":"x"}]',`[{"k":"top","n":"${'ab '.repeat(26)}"},{"k":"val","n":"${'ab '.repeat(26)}"},{"k":"riv","n":"${'ab '.repeat(26)}"},{"k":"riv","n":"${'ab '.repeat(120)}"}]`].every(j=>/^leeg\|Run/.test(bz(j))),'foute of ongepaste dingen vallen weg, de run zelf blijft');
 ok(/\|Trailrun$/.test(bz('[]','fuck you')),'ongepaste titel wordt Trailrun');
 // uitnodigen
 const tk=run(3,'select invite_make()'),info=n=>run(n,`select invite_info('${tk}')`),acc=n=>run(n,`select invite_accept('${tk}')`),vlg=(a,b)=>q(`select count(*) from follows where follower='${U(a)}' and followee='${U(b)}'`);
 ok(/^[0-9a-f]{24}$/.test(tk)&&run(3,'select invite_make()')===tk,'één link per loper, telkens dezelfde',tk);
 ok(/Drie/.test(info(0))&&!info(0).includes(U(3))&&info(4).includes(U(3))&&run(0,`select invite_info('fout')`)==='','link toont enkel de naam, een foute link niets',info(0));
 ok(/FOUT/.test(acc(0))&&/FOUT/.test(run(0,'select invite_make()')),'aannemen kan enkel met account');
 const v0=ev('follow_ok');ok(acc(4)===U(3)&&vlg(3,4)==='1'&&vlg(4,3)==='1'&&q('select count(*) from follow_requests')==='0'&&ev('invite')==='1'&&ev('follow_ok')===v0,'één tik: jullie volgen elkaar, ook als beiden volgers eerst goedkeuren, met één melding');
 acc(4);ok(ev('invite')==='1'&&q('select uses from invites')==='1','twee keer tikken telt één keer');ok(acc(3)===U(3)&&vlg(3,3)==='0','je eigen link doet niets');
 run(3,`select block_user('${U(2)}')`);ok(acc(2)===''&&vlg(2,3)==='0','geblokkeerd: de link werkt niet');
 q('update invites set uses=20');ok(acc(1)===''&&info(1)==='','na 20 lopers werkt de link niet meer');const t2=run(3,'select invite_make()');ok(t2!==tk&&/^[0-9a-f]{24}$/.test(t2),'dan komt er een nieuwe link');
 q(`update invites set created_at=now()-interval '31 days'`);ok(run(1,`select invite_accept('${t2}')`)===''&&vlg(1,3)==='0','na 30 dagen is de link verlopen');
 // blokkeren
 run(1,`select block_user('${U(2)}')`);ok(q(`select count(*) from kudos where user_id='${U(2)}'`)==='0','blokkeren haalt de duimen weg');zet('public');ok(/duim kan niet/.test(du(2,1)),'geblokkeerd: geen duim, ook niet op een run voor iedereen');
 run(1,`delete from runs where id=1`);q(`delete from auth.users where id='${U(3)}'`);ok(q('select count(*) from kudos')==='0'&&q(`select count(*) from invites`)==='0','run of account weg: duimen en link gaan mee');
}catch(e){bad++;console.log('✗',String(e.stderr||e.message).slice(0,600))}finally{try{sh(PG+'pg_ctl','-D',D+'/db','-m','immediate','stop')}catch{}fs.rmSync(D,{recursive:true,force:true})}
console.log(bad?`✗ loperssqltest: ${bad} fouten`:'Loperssqltest ok');process.exit(bad?1:0);
