// Tagsqltest: vrienden taggen op een run (supabase-run-tags.sql), op een echte tijdelijke Postgres met de echte SQL-bestanden.
// Gebruik: node src/tests/tagsqltest.js   Nodig: PostgreSQL.
const {execFileSync:X}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os'),ROOT=path.join(__dirname,'../..');
const PG='/usr/lib/postgresql/'+fs.readdirSync('/usr/lib/postgresql').sort().pop()+'/bin/',D=fs.mkdtempSync(path.join(os.tmpdir(),'spg-')),as=process.getuid()===0?['runuser','-u','postgres','--']:[];
const sh=(...a)=>{const c=[...as,...a];return X(c[0],c.slice(1),{stdio:'pipe'}).toString()};if(as.length)X('chown',['postgres',D]);
sh(PG+'initdb','-D',D+'/db','-U','postgres','-A','trust');sh(PG+'pg_ctl','-D',D+'/db','-w','-l',D+'/log','-o',`-k ${D} -p 54995 -c listen_addresses=''`,'start');
const q=s=>X('psql',['-qXAt','-v','ON_ERROR_STOP=1','-h',D,'-p','54995','-U','postgres','-f','-'],{input:s,stdio:['pipe','pipe','pipe']}).toString().trim();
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
 q(f('supabase-volgverzoeken.sql'));q(f('supabase-lopers.sql'));const S=f('supabase-run-tags.sql');q(S);ok(q(S)==='0','bestand mag opnieuw');
 // 1 en 2 volgen elkaar, 3 volgt 1, 4 volgt niemand, 5 volgt 2
 q(`insert into auth.users values('${U(5)}');insert into profiles(id,name,is_16_plus) values('${U(5)}','Vijf',true);insert into follows values('${U(1)}','${U(2)}'),('${U(3)}','${U(1)}'),('${U(5)}','${U(2)}') on conflict do nothing;insert into runs(user_id,visibility,strava_api) values('${U(1)}','private',true)`);
 const tag=(n,r,u)=>run(n,`select run_tag(${r},'${U(u)}')`),antw=(n,r,ja)=>run(n,`select run_tag_antw(${r},${ja})`),zie=n=>run(n,'select count(*) from run_tags where run_id=1'),ev=()=>q(`select count(*) from events where kind='tag'`);
 ok(/FOUT/.test(tag(1,1,3))&&/FOUT/.test(tag(1,1,4))&&/FOUT/.test(tag(1,1,1)),'enkel wie je elkaar volgt, en niet jezelf');
 ok(/FOUT/.test(tag(2,1,1))&&/FOUT/.test(tag(0,1,2))&&/FOUT/.test(tag(1,2,2)),'enkel op je eigen run, met account, niet op een run van Strava');
 ok(/FOUT/.test(run(1,`insert into run_tags(run_id,user_id,s) values(1,'${U(2)}',1)`))&&/FOUT/.test(run(2,'update run_tags set s=1')),'niet rechtstreeks in de tabel, dus nooit een ja in naam van een ander');
 ok(tag(1,1,2)==='t'&&ev()==='1'&&zie(1)==='1'&&zie(2)==='1'&&zie(3)==='0'&&zie(5)==='0'&&/FOUT/.test(zie(0)),'gevraagd: enkel jullie twee zien de tag, met één melding');
 ok(antw(3,1,true)==='f'&&zie(3)==='0','een ander kan niet voor jou ja zeggen');
 ok(antw(2,1,true)==='t'&&zie(3)==='1'&&zie(4)==='0'&&zie(5)==='0','na de ja: ook volgers van de loper, niet wie de run niet mag zien');
 q(`update runs set visibility='public' where id=1`);ok(zie(4)==='0'&&zie(5)==='1'&&run(4,'select count(*) from runs where id=1')==='1','openbare run: een vreemde ziet de run maar niet met wie, een volger van de getagde wel');
 q(`update runs set visibility='private' where id=1`);ok(zie(3)==='0'&&zie(2)==='1','run op enkel jij: niemand anders ziet de tag nog, de getagde kan zich wel weghalen');q(`update runs set visibility='followers' where id=1`);
 run(2,'delete from run_tags where run_id=1');run(3,'delete from run_tags where run_id=1');ok(zie(1)==='1','rechtstreeks wissen kan enkel de eigenaar van de run');
 ok(antw(2,1,false)==='t'&&zie(1)==='0'&&zie(2)==='0'&&zie(3)==='0','jezelf weghalen: overal weg');
 ok(tag(1,1,2)==='t'&&zie(1)==='0'&&ev()==='1'&&antw(2,1,true)==='f','na een nee opnieuw vragen doet niets en verklapt niets');
 run(1,'delete from run_tags where run_id=1');ok(q('select count(*) from run_tags')==='1','de nee zelf kan je niet wissen');
 // eigenaar haalt weg, en tagt opnieuw: geen tweede melding
 run(1,`insert into runs(user_id,title) values('${U(1)}','Tweede')`);const r2=q('select max(id) from runs'),n2=()=>q(`select count(*) from run_tags where run_id=${r2}`);tag(1,r2,2);const e2=ev();run(1,`delete from run_tags where run_id=${r2}`);ok(n2()==='0','eigenaar haalt zijn tag weg');tag(1,r2,2);ok(n2()==='1'&&ev()===e2,'opnieuw taggen geeft geen tweede melding');
 antw(2,r2,true);run(2,`select block_user('${U(1)}')`);ok(q('select count(*) from run_tags')==='0'&&/FOUT/.test(tag(1,r2,2)),'blokkeren haalt alle tags weg en taggen kan niet meer');
 q(`delete from blocks;insert into follows values('${U(1)}','${U(2)}'),('${U(2)}','${U(1)}') on conflict do nothing`);tag(1,r2,2);q(`delete from runs where id=${r2}`);ok(q('select count(*) from run_tags')==='0','run gewist: tag weg');
 q(`insert into auth.users select (repeat(to_hex(g),8)||'-2222-4111-8111-111111111111')::uuid from generate_series(1,11) g;insert into follows select '${U(1)}',id from auth.users where id::text like '%-2222-%';insert into follow_requests(follower,followee,ok) select id,'${U(1)}',true from auth.users where id::text like '%-2222-%' on conflict do nothing;insert into follows select id,'${U(1)}' from auth.users where id::text like '%-2222-%' on conflict do nothing`);
 const L=q(`select id from auth.users where id::text like '%-2222-%'`).split('\n').map(u=>run(1,`select run_tag(1,'${u}')`));ok(L.filter(x=>x==='t').length===10&&/te veel/.test(L[10]),'hoogstens 10 lopers per run',L);
 q(`delete from auth.users where id='${U(1)}'`);
}catch(e){bad++;console.log('✗',String(e.stderr||e.message).slice(0,600))}finally{try{sh(PG+'pg_ctl','-D',D+'/db','-m','immediate','stop')}catch{}fs.rmSync(D,{recursive:true,force:true})}
console.log(bad?`✗ tagsqltest: ${bad} fouten`:'Tagsqltest ok');process.exit(bad?1:0);
