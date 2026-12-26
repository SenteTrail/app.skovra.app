// Partnertest: speelt de codestroom na op een echte tijdelijke Postgres met de echte SQL-bestanden, van link tot Premium en label.
// Gebruik: python3 src/build.py --test && (python3 -m http.server 8777 &) && node src/tests/partnertest.js
// Nodig: playwright, PostgreSQL. OLD=1 slaat supabase-partner-label.sql over (toestand voor de update). SHOT=/map voor beelden.
const {chromium}=require(process.env.PW||'playwright'),{execFileSync:X}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os');
const ROOT=path.join(__dirname,'../..'),BASE=process.argv[2]||'http://localhost:8777/test.html?remote=1',w=ms=>new Promise(r=>setTimeout(r,ms));
const PG='/usr/lib/postgresql/'+fs.readdirSync('/usr/lib/postgresql').sort().pop()+'/bin/',D=fs.mkdtempSync(path.join(os.tmpdir(),'spg-')),as=process.getuid()===0?['runuser','-u','postgres','--']:[];
const sh=(...a)=>{const c=[...as,...a];return X(c[0],c.slice(1),{stdio:'pipe'}).toString()};if(as.length)X('chown',['postgres',D]);
sh(PG+'initdb','-D',D+'/db','-U','postgres','-A','trust');sh(PG+'pg_ctl','-D',D+'/db','-w','-l',D+'/log','-o',`-k ${D} -p 54992 -c listen_addresses=''`,'start');
const q=s=>X('psql',['-qXAt','-v','ON_ERROR_STOP=1','-h',D,'-p','54992','-U','postgres','-f','-'],{input:s,stdio:['pipe','pipe','pipe']}).toString().trim();
const lit=v=>v==null?'null':typeof v==='object'?`'${JSON.stringify(v).replace(/'/g,"''")}'`:`'${String(v).replace(/'/g,"''")}'`;
let bad=0;const ok=(c,t)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+t)};
q(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create schema storage;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.uid',true),'')::uuid$$;
create function auth.role() returns text language sql stable as $$select current_setting('t.role',true)$$;
grant usage on schema public,auth to anon,authenticated,service_role;alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
create table public.profiles(id uuid primary key references auth.users on delete cascade,name text not null check(char_length(name) between 2 and 40),is_16_plus boolean not null check(is_16_plus),created_at timestamptz not null default now(),avatar_url text,founder boolean not null default false,bio text,region text,utmb_url text,utmb_index int);
create table public.follows(follower uuid,followee uuid);create table public.runs(id bigint generated always as identity,user_id uuid,route_id text,ran_on date,started_at timestamptz);
alter table public.profiles enable row level security;
create policy a on public.profiles for select to authenticated using(true);create policy b on public.profiles for insert to authenticated with check(id=auth.uid());create policy c on public.profiles for update to authenticated using(id=auth.uid());`);
const f=n=>fs.readFileSync(path.join(ROOT,'src/supabase',n),'utf8');q(f('supabase-premium-codes.sql'));
q(f('supabase-beveiliging.sql').split('-- 2. meldingen enkel')[0]);if(!process.env.OLD){q(f('supabase-partner-label.sql'));q(f('supabase-partner-label.sql'))}
const U=n=>`${String(n).repeat(8)}-1111-4111-8111-111111111111`,F=U(1);
q(`insert into auth.users(id) values ${[1,2,3,4,5,6,7].map(n=>`('${U(n)}')`).join(',')};insert into profiles(id,name,is_16_plus,founder) values('${F}','Oprichter',true,true);`);
const run=(uid,s)=>q(`set t.uid='${uid||''}';set t.role='${uid?'authenticated':'anon'}';set role ${uid?'authenticated':'anon'};${s}`);
const try_=(uid,s)=>{try{return{d:run(uid,s)}}catch(e){return{e:String(e.stderr||e).trim()}}};
// ---- mini-PostgREST
const id=s=>{if(!/^\w+$/.test(s))throw Error(s);return s};
function rest(uid,m,U0,body,pref){const t=id(U0.pathname.split('/').pop()),P=[...U0.searchParams],wh=P.filter(([k,v])=>/^eq\./.test(v)).map(([k,v])=>`${id(k)}=${lit(v.slice(3))}`).join(' and ')||'true';
  if(/\/rpc\//.test(U0.pathname)){const a=Object.entries(body||{}).map(([k,v])=>`${id(k)}=>${lit(v)}`).join(',');return t==='code_stats'?`select coalesce(json_agg(x),'[]') from code_stats() x`:`select coalesce(${t}(${a})::text,'null')`}
  const cols=(U0.searchParams.get('select')||'*').split(',').map(c=>c==='*'?c:id(c)).join(',');
  if(m==='GET')return`select coalesce(json_agg(x),'[]') from (select ${cols} from ${t} where ${wh} limit 500) x`;
  const ks=Object.keys([].concat(body)[0]||{}).map(id);
  if(m==='PATCH')return`with x as (update ${t} set ${ks.map(k=>`${k}=${lit(body[k])}`).join(',')} where ${wh} returning *) select coalesce(json_agg(x),'[]') from x`;
  if(m==='POST')return`with x as (insert into ${t}(${ks}) values ${[].concat(body).map(b=>`(${ks.map(k=>lit(b[k]))})`)} ${/merge/.test(pref)?`on conflict (id) do update set ${ks.map(k=>`${k}=excluded.${k}`)}`:''} returning *) select coalesce(json_agg(x),'[]') from x`;return`select '[]'`}
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const sess=(uid,prov,name)=>({access_token:b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:uid,exp:4e9,role:'authenticated',aud:'authenticated'})+'.x',refresh_token:'r',token_type:'bearer',expires_in:86400,expires_at:Math.floor(Date.now()/1000)+86400,user:{id:uid,aud:'authenticated',role:'authenticated',email:'t@example.com',user_metadata:{...(prov==='email'?{name}:{full_name:name})},app_metadata:{provider:prov},identities:[],created_at:new Date().toISOString()}});
(async()=>{const br=await chromium.launch();
 const open=async(o={})=>{const ctx=await br.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,locale:'nl-BE',serviceWorkers:'block',deviceScaleFactor:2});
  await ctx.route(/^https?:\/\/(?!localhost)/,async r=>{const rq=r.request(),u=new URL(rq.url()),H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};if(!/supabase\.co/.test(u.host))return r.abort();if(rq.method()==='OPTIONS')return r.fulfill({status:200,headers:H});
   const js=(b,s=200)=>r.fulfill({status:s,contentType:'application/json',headers:H,body:typeof b==='string'?b:JSON.stringify(b)}),body=rq.postData()?JSON.parse(rq.postData()):null;
   if(/\/auth\/v1\/signup/.test(u.pathname))return js(sess(o.uid,'email',body.data.name));if(/\/auth\/v1\/settings/.test(u.pathname))return js({external:{}});if(/\/auth\//.test(u.pathname))return js(o.ses?o.ses.user:{});
   let uid=null;try{uid=JSON.parse(Buffer.from(rq.headers().authorization.split('.')[1],'base64url')).sub||null}catch{}
   const x=(()=>{try{return try_(uid,rest(uid,rq.method(),u,body,rq.headers().prefer||''))}catch(e){return{e:String(e)}}})();if(o.log)console.log(rq.method(),u.pathname,uid&&uid[0],(x.d||x.e).slice(0,150));if(x.e)return js({message:x.e,code:'P0001'},400);
   const one=/vnd\.pgrst\.object/.test(rq.headers().accept||'');if(one){const a=JSON.parse(x.d);return a.length?js(a[0]):js({code:'PGRST116',message:'0 rows',details:'0 rows'},406)}js(x.d)});
  await ctx.addInitScript(([s])=>{localStorage.setItem('trail.gps.asked','true');localStorage.setItem('trail.lang','"nl"');localStorage.setItem('trail.ibar.until','9e15');if(s&&!sessionStorage.getItem('t')){sessionStorage.setItem('t',1);localStorage.setItem('sb-usewnqqhvswypxiotiih-auth-token',JSON.stringify(s))}
   window.__toasts=[];addEventListener('DOMContentLoaded',()=>new MutationObserver(()=>document.querySelectorAll('[class*=toast],[id*=toast]').forEach(e=>{const t=e.textContent.trim();if(t&&__toasts[__toasts.length-1]!==t)__toasts.push(t)})).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true}))},[o.ses||null]);
  const pg=await ctx.newPage();pg.errs=[];pg.on('pageerror',e=>pg.errs.push(e.message));await pg.goto(BASE+(o.hash||''),{waitUntil:'domcontentloaded'});await w(o.wait||6500);return pg};
 const P=u=>JSON.parse(q(`select row_to_json(p) from profiles p where id='${u}'`)||'null'),mnd=p=>p?Math.round((Date.parse(p.premium_until)-Date.now())/864e5/30.44*10)/10:null,NW=!process.env.OLD;
 const shot=async(pg,n)=>{if(process.env.SHOT)await pg.screenshot({path:path.join(process.env.SHOT,n+'.png')})};
 try{
 // 1. oprichter maakt codes via het echte scherm
 let pg=await open({ses:sess(F,'email','Oprichter')});const mk=async(k,n,c)=>pg.evaluate(async([k,n,c])=>{const f=document.getElementById('cdf');f.k.value=k;f.k.dispatchEvent(new Event('change'));f.n.value=n;f.c.value=c;f.requestSubmit();await new Promise(r=>setTimeout(r,900))},[k,n,c]);
 await pg.evaluate(()=>{const b=document.createElement('button');b.dataset.go='codes';document.body.appendChild(b);b.click();b.remove()});await w(900);
 if(NW)await mk('team','Testwinkel','TESTTEAM');await mk('partner','Testwinkel','TESTKLANT');ok(q(`select count(*) from promo_codes`)===(NW?'2':'1'),'codes gemaakt in de app: '+q(`select string_agg(code||':'||months||':'||coalesce(max_uses::text,'-'),' ') from promo_codes`));await shot(pg,'codes');
 const T=NW?'TESTTEAM':'TESTKLANT';
 // 2. nieuw account met e-mail via de link
 pg=await open({uid:U(2),hash:'#code-'+T});const wel=await pg.evaluate(()=>document.querySelector('.sheet.on')?.textContent||'');ok(/Welkom via/.test(wel)&&/Testwinkel/.test(wel)&&/12 maanden/.test(wel),'welkomstscherm via de link');if(NW)ok(/label Partner/.test(wel),'welkomstscherm meldt het label vooraf');await shot(pg,'welkom');
 await pg.evaluate(()=>document.querySelector('.sheet.on [data-a]').click());await w(1500);await pg.fill('#sbn','Eva Test');await pg.fill('#sbe','eva@example.com');await pg.fill('#sbp','langgenoeg1');await pg.check('#sb16');await pg.click('#sbf .btn.p');await w(4500);
 let p=P(U(2));ok(p&&p.via_code===T&&mnd(p)>14.5,'e-mailaccount: Premium '+mnd(p)+' maanden (3 proef + 12)');if(NW){ok(p.partner===true,'label in de database');await pg.evaluate(()=>document.querySelector('[data-pt=act]').click());ok(await pg.evaluate(()=>!!document.querySelector('#runv .ptc')),'label meteen zichtbaar op eigen profiel');await shot(pg,'profiel')}
 // 3. Google-login: profiel moet eerst afgemaakt worden
 pg=await open({ses:sess(U(3),'google','Gus Test'),hash:'#code-'+T});await pg.evaluate(()=>{location.hash='lopers'});await w(1500);
 await pg.check('#sb16');await pg.click('#sbf .btn.p');await w(4500);p=P(U(3));ok(p&&p.via_code===T&&mnd(p)>14.5,'Google-account: Premium '+mnd(p)+' maanden, code '+(p&&p.via_code));
 // 4. bestaand account dat al is ingelogd
 q(`insert into profiles(id,name,is_16_plus,premium_until) values('${U(4)}','Bas Test',true,now()+interval '3 months')`);pg=await open({ses:sess(U(4),'email','Bas Test'),hash:'#code-'+T});let ts=await pg.evaluate(()=>__toasts);p=P(U(4));ok(p.via_code===T&&mnd(p)>14.5,'bestaand account: Premium '+mnd(p)+' maanden');ok(ts.some(t=>/Premium staat aan/.test(t))&&!ts.some(t=>/al een code gebruikt/.test(t)),'juiste melding: '+JSON.stringify(ts));
 // 5. link geopend terwijl Sente al openstaat
 q(`insert into profiles(id,name,is_16_plus,premium_until) values('${U(5)}','Cis Test',true,now()+interval '3 months')`);pg=await open({ses:sess(U(5),'email','Cis Test')});await pg.evaluate(()=>{location.hash='code-TESTKLANT'});await w(4500);p=P(U(5));ok(p.via_code==='TESTKLANT','link in een open Sente werkt');if(NW)ok(p.partner===false,'klantencode geeft geen label');
 if(NW){
 // 6. andere loper ziet het label, zelf aanzetten kan niet
 await pg.evaluate(()=>{location.hash='lopers'});await w(800);await pg.evaluate(u=>{const b=document.createElement('button');b.dataset.go='runner:'+u;document.body.appendChild(b);b.click();b.remove()},U(2));await w(900);ok(await pg.evaluate(()=>!!document.querySelector('#rnsheet .ptc')),'andere loper ziet het label op het profiel');await shot(pg,'loper');
 try_(U(5),`update profiles set partner=true,via_code='TESTTEAM',founder=true where id='${U(5)}'`);p=P(U(5));ok(!p.partner&&p.via_code==='TESTKLANT'&&!p.founder,'niemand kan het label of een code zelf zetten');
 try_(U(6),`insert into profiles(id,name,is_16_plus,partner,via_code) values('${U(6)}','Dief',true,true,'TESTTEAM')`);p=P(U(6));ok(p&&!p.partner&&!p.via_code,'ook niet bij een nieuw profiel');
 ok(/used/.test(run(U(5),`select redeem_code('TESTTEAM')`)),'tweede code op hetzelfde account geweigerd');
 q(`update promo_codes set max_uses=3 where code='TESTTEAM'`);ok(/full/.test(run(U(6),`select redeem_code('TESTTEAM')`)),'volle code geweigerd');
 ok(/profile/.test(run(U(7),`select redeem_code('TESTKLANT')`))&&q(`select count(*) from promo_redemptions where user_id='${U(7)}'`)==='0','zonder profiel gaat de code niet verloren');
 // 7. partner heeft geen beheer: ziet geen codes, inwisselingen of tellingen van anderen
 ok(run(U(2),`select count(*) from promo_codes`)==='0'&&run(U(2),`select count(*) from code_stats()`)==='0'&&run(U(2),`select count(*) from promo_redemptions`)==='1','partner heeft geen beheer en ziet niets van anderen');ok(!!try_(U(2),`insert into route_labels(route_id,kind,name) values('x','partner','X Y')`).e,'partner kan zelf geen routelabel zetten');
 // 8. stoppen via het scherm
 pg=await open({ses:sess(F,'email','Oprichter')});await pg.evaluate(()=>{const b=document.createElement('button');b.dataset.go='codes';document.body.appendChild(b);b.click();b.remove()});await w(1000);await pg.click('[data-act=TESTTEAM]');await w(1000);ok(!P(U(2)).partner&&mnd(P(U(2)))>14.5,'teamcode gestopt: label weg, Premium blijft');await pg.click('[data-act=TESTTEAM]');await w(1000);ok(P(U(2)).partner,'teamcode weer aan: label terug');
 // 9. voorbeeld: enkel de oprichter
 const S=JSON.parse(fs.readFileSync(path.join(ROOT,'sug.json'))).slice(0,3).map(x=>x.id),H='#voorbeeld-'+b64({n:'Voorbeeldwinkel',r:S});
 await Promise.all([(async()=>{const g=await open({ses:sess(F,'email','Oprichter'),hash:H,wait:3000});await g.waitForFunction(()=>document.querySelectorAll('#lbsheet .rcard').length===3,null,{timeout:12000}).catch(()=>{});ok(await g.evaluate(()=>/Voorbeeldwinkel/.test(document.querySelector('#lbsheet')?.textContent||'')&&document.querySelectorAll('#lbsheet .rcard').length===3&&/Voorbeeld/.test(document.querySelector('#lbsheet .pvt').textContent)),'oprichter ziet de partnerpagina met 3 routes en "Voorbeeld"');
   await g.click('#lbsheet .rcard');await w(1500);ok(await g.evaluate(()=>/Voorbeeldwinkel-ronde · Voorbeeld/.test(document.querySelector('#v-detail .srct.lab')?.textContent||'')),'label met "Voorbeeld" op de routepagina')})(),
  ...[['gewone loper',sess(U(5),'email','Cis')],['uitgelogd',null]].map(async([n,ses])=>{const g=await open({ses,hash:H,wait:8000});ok(await g.evaluate(async i=>{location.hash='route-'+i;await new Promise(r=>setTimeout(r,1500));return !/Voorbeeldwinkel/.test(document.body.innerText)&&!localStorage.getItem('trail.pv')},S[0]),n+' ziet niets van het voorbeeld')})]);
 }
 ok(!pg.errs.length,'geen JavaScript-fouten '+pg.errs.join('|'));
 }catch(e){bad++;console.log('✗ '+e.stack)}
 await br.close();sh(PG+'pg_ctl','-D',D+'/db','-m','immediate','stop');fs.rmSync(D,{recursive:true,force:true});console.log(bad?`✗ ${bad} fouten`:'✓ partnertest geslaagd');process.exit(bad?1:0)})();
