// Test van de serverfuncties "support" (account wissen) en "strava" (webhook) met een nagebootste database en opslag. Er vertrekt niets naar buiten.
// Gebruik: node --experimental-strip-types --no-warnings src/tests/servertest.mjs
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {fileURLToPath,pathToFileURL} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url)),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'srv-'));let bad=0;const ok=(c,t,x='')=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+t+(c?'':' '+JSON.stringify(x)))};
const U='11111111-1111-4111-8111-111111111111',V='22222222-2222-4222-8222-222222222222',log=[];
let DB,ST,stuk=false,weg=[];const reset=()=>{weg=[];log.length=0;stuk=false;
  ST={avatars:[U+'/avatar-1.jpg',V+'/avatar-2.jpg'],photos:[...Array.from({length:230},(_,i)=>`${U}/r${i%3}/${i}.jpg`),V+'/r9/1.jpg']};
  DB={strava_tokens:[{user_id:U,athlete_id:77,access_token:'a',refresh_token:'r',expires_at:9e9}],runs:[{user_id:U,strava_api:true,strava_id:5},{user_id:U,strava_api:false,strava_id:6}],ideas:[{user_id:U},{user_id:V}],events:[{actor:U,target:V},{actor:V,target:null}]}};
const from=tb=>{const f=[];let op='sel',val=null,one=0;const o={select:()=>o,eq(k,v){f.push(r=>r[k]===v);return o},or(x){const L=x.split(',').map(y=>y.split('.eq.'));f.push(r=>L.some(([k,v])=>r[k]===v));return o},in:()=>o,order:()=>o,limit:()=>o,gte:()=>o,update(v){op='upd';val=v;return o},insert(v){op='ins';val=v;return o},delete(){op='del';return o},maybeSingle(){one=1;return o},single(){one=1;return o},
  then(res){const T=DB[tb]=DB[tb]||[],L=T.filter(r=>f.every(g=>g(r)));if(op==='del')DB[tb]=T.filter(r=>!L.includes(r));if(op==='upd')L.forEach(r=>Object.assign(r,val));res({data:one?L[0]||null:L,error:null})}};return o};
const bucket=b=>({list:async(dir,{limit=100,offset=0}={})=>{const m=new Map();for(const p of ST[b])if(p.startsWith(dir+'/')){const [n,...rest]=p.slice(dir.length+1).split('/');m.set(n,rest.length?null:'id')}return{data:[...m].map(([name,id])=>({name,id})).slice(offset,offset+limit),error:null}},
  /* zoals de echte opslag: een mapnaam wissen geeft geen fout en doet niets */remove:async L=>{if(stuk)return{data:null,error:{message:'plat'}};ST[b]=ST[b].filter(p=>!L.includes(p));return{data:[],error:null}}});
globalThis.__client={from,storage:{from:bucket},auth:{getUser:async t=>({data:{user:t==='goed.a.b'?{id:U}:null}}),admin:{deleteUser:async id=>{weg.push(id);return{error:null}},getUserById:async()=>({data:{user:{id:U,email:'x@example.com',identities:[]}}})}}};
const ENV={SUPABASE_URL:'https://x.example',SUPABASE_SERVICE_ROLE_KEY:'x',STRAVA_CLIENT_ID:'1',STRAVA_CLIENT_SECRET:'s'};let H,strava='ok',plat=true;globalThis.Deno={env:{get:k=>ENV[k]},serve:h=>{H=h}};
globalThis.fetch=async(u)=>{log.push(String(u));const r=(s,b)=>({ok:s<300,status:s,json:async()=>b});return/push_subscriptions/.test(u)?plat?r(500,{message:'plat'}):r(200,[{id:42,callback_url:'https://x.example/functions/v1/strava'},{id:43,callback_url:'https://ander.example'}]):/\/athlete$/.test(u)?r(strava==='ok'?200:401,{}):r(200,{})};
const laad=async n=>{const f=path.join(tmp,n+'.ts');fs.writeFileSync(f,fs.readFileSync(path.join(HERE,'../supabase',n+'-function.ts'),'utf8').replace(/import \{ createClient \}.*\n/,'const createClient = (..._a: unknown[]) => (globalThis as any).__client;\n').replace(/^import .*Anthropic.*\n/m,'const Anthropic: any = class {};\n'));await import(pathToFileURL(f));return H};
const roep=async(h,b,t='goed.a.b')=>{const r=await h(new Request('http://x',{method:'POST',headers:{authorization:'Bearer '+t},body:JSON.stringify(b)})),x=await r.text();try{return{st:r.status,...JSON.parse(x)}}catch{return{st:r.status,x}}};
reset();const sup=await laad('support');
let r=await roep(sup,{action:'delete_account',confirm:'VERWIJDER'},'fout');ok(r.st===401&&ST.photos.length===231,'zonder login wordt er niets gewist',r);
r=await roep(sup,{action:'delete_account'});ok(r.st===400&&ST.photos.length===231,'zonder bevestiging ook niet',r);
stuk=true;r=await roep(sup,{action:'delete_account',confirm:'VERWIJDER'});ok(r.st===500&&!weg.length&&!log.some(u=>/deauthorize/.test(u)),'opslag ligt plat: niet doen alsof, het account blijft tot alles weg is',r);stuk=false;
r=await roep(sup,{action:'delete_account',confirm:'VERWIJDER'});ok(r.ok&&weg.join()===U,'account gewist',r);
ok(ST.photos.join()===V+'/r9/1.jpg'&&ST.avatars.join()===V+'/avatar-2.jpg',"ook alle foto's en video's van runs, en niets van een ander",[ST.photos.length,ST.avatars]);
ok(DB.ideas.length===1&&DB.events.length===1,'ideeën en meldingen van dit account ook',[DB.ideas,DB.events]);
reset();const str=await laad('strava'),ath=x=>({object_type:'athlete',owner_id:77,aspect_type:'update',updates:{authorized:'false'},...x}),n=()=>DB.strava_tokens.length;
await roep(str,ath({}));ok(n()===1,'Strava-bericht zonder nummer: genegeerd');await roep(str,{object_type:'activity',owner_id:77,object_id:5,aspect_type:'delete',subscription_id:42});ok(DB.runs.length===2,'nummer nu niet na te kijken: niets wissen');await roep(str,ath({subscription_id:42}));ok(n()===1,'ook geen ontkoppeling zolang de toegang nog werkt');plat=false;await roep(str,ath({subscription_id:43}));ok(n()===1,'nummer van een andere webhook: genegeerd');
await roep(str,ath({subscription_id:42}));ok(n()===1,'"ontkoppeld" terwijl de toegang nog werkt: genegeerd');
await roep(str,{object_type:'activity',owner_id:77,object_id:5,aspect_type:'delete',subscription_id:9});ok(DB.runs.length===2,'vreemde kan geen run laten wissen');
await roep(str,{object_type:'activity',owner_id:77,object_id:5,aspect_type:'delete',subscription_id:42});ok(DB.runs.length===1&&!DB.runs[0].strava_api,'echt bericht van Strava werkt wel, en eigen runs blijven');
strava='weg';await roep(str,ath({subscription_id:42}));ok(n()===0&&DB.runs.length===1,'echt ontkoppeld bij Strava: toegang gewist');
// upload: het gekozen soort gaat mee, een dubbele wordt gemeld
{reset();const oud=globalThis.fetch,vraag=[];let fout=null;globalThis.fetch=async(u,o={})=>{vraag.push([String(u),o]);const r=(s,b)=>({ok:s<300,status:s,json:async()=>b});return/\/uploads$/.test(u)?r(201,{id:5}):/\/uploads\/5/.test(u)?r(200,fout?{error:fout}:{activity_id:99}):r(200,{})};
 const up=b=>roep(str,{action:'upload',gpx:'<gpx/>',name:'x',description:'y',...b}),soort=()=>[vraag.find(x=>/\/uploads$/.test(x[0]))[1].body.get('sport_type'),JSON.parse(vraag.find(x=>x[1].method==='PUT')[1].body).sport_type].join();
 let a=await up({sport:'Walk'});ok(a.activity_id===99&&a.sport==='Walk'&&soort()==='Walk,Walk','Strava: wandeling blijft wandeling',a);vraag.length=0;a=await up({});ok(a.sport==='TrailRun'&&soort()==='TrailRun,TrailRun','zonder soort (oude app): trailrun');vraag.length=0;a=await up({sport:'Ride'});ok(a.sport==='TrailRun','onbekend soort wordt trailrun');
 fout="x.gpx duplicate of <a href='/activities/12345678'>x</a>";a=await up({});ok(a.st===400&&/duplicate/.test(a.error),'dubbel op Strava: fout komt terug',a);globalThis.fetch=oud}
fs.rmSync(tmp,{recursive:true});if(bad){console.log(bad+' fout(en)');process.exit(1)}console.log('Servertest ok');
