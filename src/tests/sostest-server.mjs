// Test van de Edge Function "safety", actie "sos": draait de echte functie met een nagebootste database, mail- en sms-dienst.
// Er vertrekt nooit iets naar buiten. Gebruik: node --experimental-strip-types src/tests/sostest-server.mjs
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {fileURLToPath,pathToFileURL} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url)),DB={safety_trips:[],sos_alerts:[],emergency_contacts:[],profiles:[],app_secrets:[]};let bad=0,ids=1;
const ok=(c,t,x='')=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+t+(c?'':' '+JSON.stringify(x)))};
const q=tb=>{let f=[],op='sel',val=null,one=0,cnt=0,ord=null,lim=1e9;const o={select(s,x){if(x&&x.count)cnt=1;return o},eq(k,v){f.push(r=>r[k]===v);return o},in(k,v){f.push(r=>v.includes(r[k]));return o},gte(k,v){f.push(r=>r[k]>=v);return o},lt(k,v){f.push(r=>r[k]<v);return o},is(k,v){f.push(r=>(r[k]??null)===v);return o},
  order(k,x){ord=[k,x&&x.ascending===false?-1:1];return o},limit(n){lim=n;return o},insert(v){op='ins';val=v;return o},update(v){op='upd';val=v;return o},delete(){op='del';return o},maybeSingle(){one=1;return o},single(){one=1;return o},
  then(res){let L=DB[tb].filter(r=>f.every(g=>g(r)));if(op==='ins'){if(tb==='sos_alerts'&&DB[tb].some(r=>r.id===val.id))return res({data:null,error:{message:'dubbel'}});const r={id:ids++,started_at:new Date().toISOString(),created_at:new Date().toISOString(),...(tb==='sos_alerts'?{emails:0,sms:0,lat:null,lon:null,ended_at:null}:{}),...val};DB[tb].push(r);L=[r]}if(op==='upd')L.forEach(r=>Object.assign(r,val));if(op==='del')DB[tb]=DB[tb].filter(r=>!L.includes(r));
    if(ord)L.sort((a,b)=>(a[ord[0]]>b[ord[0]]?1:-1)*ord[1]);if(cnt)return res({count:L.length,error:null});L=L.slice(0,lim).map(r=>({...r}));res({data:one?L[0]||null:L,error:null})}};return o};
globalThis.__client={from:q,auth:{getUser:async t=>({data:{user:t==='goed'?{id:'u1'}:t==='ander'?{id:'u2'}:null}})}};
const ENV={SUPABASE_URL:'x',SUPABASE_SERVICE_ROLE_KEY:'x',CRON_SECRET:'c'};let H=null,out=[],fail=false;globalThis.Deno={env:{get:k=>ENV[k]},serve:h=>{H=h}};
globalThis.fetch=async(u,o)=>{if(fail)return{ok:false};out.push({u,b:String(o.body),v:/twilio/.test(u)?Object.fromEntries(new URLSearchParams(String(o.body))):JSON.parse(o.body)});return{ok:true}};
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sos-')),f=path.join(tmp,'f.ts');fs.writeFileSync(f,fs.readFileSync(path.join(HERE,'../supabase/safety-function.ts'),'utf8').replace(/import \{ createClient \}.*\n/,'const createClient = (..._a: unknown[]) => (globalThis as any).__client;\n'));await import(pathToFileURL(f));
const call=async(b,t='goed',h={})=>{const r=await H(new Request('http://x',{method:'POST',headers:{authorization:'Bearer '+t,...h},body:JSON.stringify(b)}));return{st:r.status,...await r.json()}},id=n=>`00000000-0000-4000-8000-00000000000${n}`;
DB.profiles.push({id:'u1',name:'Test $& Loper'});DB.emergency_contacts.push({id:1,user_id:'u1',name:'A',phone:'+32 470 00 00 00',email:'a@example.com'},{id:2,user_id:'u1',name:'B',phone:'0470 00 00 01',email:null},{id:3,user_id:'u2',name:'C',phone:'+32470000002',email:null});
const P={lat:50.18345,lon:5.57512,acc:8,lang:'nl',kind:'val'};
let r=await call({action:'caps'});ok(r.ok&&!r.email&&!r.sms,'zonder sleutels belooft de server niets',r);
r=await call({action:'sos',id:id(0),...P});ok(r.st===502&&!out.length,'zonder sleutels: eerlijk "niemand bereikt"',r);DB.sos_alerts=[];DB.safety_trips=[];
Object.assign(ENV,{TWILIO_SID:'s',TWILIO_TOKEN:'t',TWILIO_FROM:'+3200',RESEND_API_KEY:'r',MAIL_DOMAIN:'example.com'});
r=await call({action:'caps'});ok(r.email&&r.sms,'met sleutels: mail en sms mogelijk',r);
r=await call({action:'sos',id:id(1),...P},'fout');ok(r.st===401&&!out.length,'zonder account geen meldingen',r);
r=await call({action:'sos',id:id(1),...P});const s=out.find(x=>/twilio/.test(x.u)),m=out.find(x=>/resend/.test(x.u));
ok(r.ok&&r.sms===1&&r.email===1&&out.length===2,'val: één sms (enkel nummers met landcode) en één mail, nooit naar contacten van een ander',[r,out.length]);
ok(s&&s.v.To==='+32470000000'&&/50\.18345,5\.57512/.test(s.v.Body)&&/Test \$& Loper is misschien gevallen/.test(s.v.Body)&&s.v.Body.includes('#volg-'+r.token),'sms bevat naam, plek en volglink',s&&s.v);
ok(s&&!/[^\x20-\x7e\n£èéùìòÇØøÅåÆæßÉÄÖÑÜäöñüà§¿¡¤¥]/.test(s.v.Body)&&s.v.Body.length<=306&&s.v.Body.includes('+/-'),'sms past in hoogstens 2 delen (enkel gsm-tekens)',s&&[s.v.Body.length,s.v.Body]);
ok(m&&m.v.to==='a@example.com','mail naar het juiste adres',m&&m.v);
r=await call({action:'sos',id:id(1),...P});ok(r.ok&&r.sms===1&&out.length===2,'opnieuw proberen stuurt geen dubbel bericht',out.length);
r=await call({action:'sos',id:id(1),...P},'ander');ok(r.st===400,'een ander kan jouw melding niet overnemen',r);
let v=await call({action:'view',token:DB.safety_trips[0].token},'');ok(v.trip.sos&&v.trip.sos.kind==='val'&&!v.trip.sos.ended&&v.trip.last_lat===P.lat&&v.trip.id===undefined,'volgpagina toont SOS en de plek',v);
r=await call({action:'sos_ok',id:id(1),lang:'fr'});ok(r.ok&&r.sms===1&&/tout va bien/.test(out[2].v.Body||out[2].v.text)&&DB.safety_trips[0].status==='veilig','vals alarm: wie een SOS kreeg, krijgt de geruststelling',[r,out.slice(2)]);
r=await call({action:'sos',id:id(1),...P});ok(r.st===409&&out.length===4,'een afgesloten melding vertrekt niet opnieuw',r);
r=await call({action:'sos',id:id(2),kind:'knop',lang:'en'});ok(r.ok&&/not known yet/.test(out[4].v.Body||out[4].v.text),'zonder gps vertrekt het bericht toch',out[4]);
r=await call({action:'sos',id:id(2),...P,lang:'en'});ok(out.length===8,'komt de plek later, dan volgt één tweede bericht',out.length);r=await call({action:'sos',id:id(2),...P});ok(out.length===8,'en daarna geen derde',out.length);
fail=true;r=await call({action:'sos',id:id(3),...P});ok(r.st===502,'dienst ligt plat: geen valse bevestiging',r);fail=false;r=await call({action:'sos',id:id(3),...P});ok(r.ok&&r.sms===1,'daarna lukt dezelfde melding alsnog',r);
r=await call({action:'sos',id:id(4),...P});r=await call({action:'sos',id:id(5),...P});r=await call({action:'sos',id:id(6),...P});ok(r.st===429,'hoogstens 5 meldingen per dag',r);
DB.safety_trips.push({id:99,user_id:'u1',token:'z'.repeat(36),runner_name:'T',status:'actief',started_at:new Date(Date.now()+1).toISOString(),expected_back:new Date(Date.now()-36e5).toISOString(),alerted_at:null});DB.sos_alerts[0].created_at='2020-01-01';const n0=DB.sos_alerts.length;
fail=true;r=await call({action:'cron'},'',{'x-cron-secret':'c'});ok(r.sent===0&&r.later===1&&DB.safety_trips.at(-1).status==='actief'&&!DB.safety_trips.at(-1).alerted_at,'te laat en de maildienst ligt plat: niet als verwittigd aangevinkt',r);fail=false;DB.sos_alerts.push({id:'oud',user_id:'u1',created_at:'2020-01-01'});DB.safety_trips.unshift({id:97,user_id:'u1',token:'x'.repeat(36),status:'veilig',started_at:'2020-01-01',expected_back:'2020-01-01',last_lat:1,last_lon:1,alerted_at:null});
r=await call({action:'cron'},'',{'x-cron-secret':'c'});ok(r.ok&&r.due===1&&r.sent===1&&DB.sos_alerts.length===n0-1,'te laat terug werkt nog, oude SOS-plekken worden gewist',r);ok(!DB.safety_trips.some(t=>t.id===97)&&DB.safety_trips.some(t=>t.id===99),'tochten met een plek ouder dan 30 dagen worden gewist, nieuwe blijven');
{const l=out.at(-1).v,t=DB.safety_trips.at(-1);DB.safety_trips.unshift({id:98,user_id:'u1',token:'y'.repeat(36),status:'actief',started_at:'2026-01-01',expected_back:'2026-01-01T10:00:00.000Z',alerted_at:null});ok(t.status==='alarm'&&/nog niet terug/.test(l.text)&&/not back yet/.test(l.text)&&/pas encore/.test(l.text)&&/noch nicht/.test(l.text)&&l.text.includes('#volg-'+t.token)&&!/undefined|null/.test(l.text),'de volgende controle verwittigt alsnog, leesbaar in de vier talen',l);const n=out.length;await call({action:'cron'},'',{'x-cron-secret':'c'});ok(out.length===n,'en daarna geen tweede mail')}
// telefoonnummers: ook wat al fout bewaard is, komt juist aan. Er vertrekt niets: fetch is nagebootst
{const T=[['+32 (0)470 00 00 00','+32470000000'],['+32 0470/00.00.00','+32470000000'],['0032 (0) 470 00 00 00','+32470000000'],['+32470000000','+32470000000'],['+352 621 000 000','+352621000000'],['+33 (0)6 00 00 00 00','+33600000000'],['+44 (0)7700 900000','+447700900000'],
  ['+49 (0)151 00000000','+4915100000000'],['+420 600 000 000','+420600000000'],['+353 (0)85 000 0000','+353850000000'],['+36 (06) 20 000 0000','+36200000000'],['+1 202 555 0100','+12025550100'],['+1 210 055 0100','+12100550100'],['+36 20 000 0000','+36200000000'],['+34 600 000 000','+34600000000'],
  ['+39 06 0000 0000','+390600000000'],['+39 (0)6 0000 0000','+390600000000'],['+39 (0)347 000 0000','+393470000000'],['+39 347 000 0000','+393470000000'],['+378 0549 000000','+3780549000000'],['+225 01 00 00 00 00','+2250100000000'],['+229 01 95 00 00 00','+2290195000000'],
  ['+32 470 00 00 00 ; +32 471 00 00 00','+32470000000'],['0470 00 00 00',null],['+32 (0)',null],['',null]];
 for(const k in ENV)if(/^RESEND/.test(k))delete ENV[k];
 const S=fs.readFileSync(path.join(HERE,'../sos.js'),'utf8'),i=S.indexOf('const TEL0='),app=new Function(S.slice(i,S.indexOf('function smsUrl',i))+';return{telNet,telOk}')();
 for(const[p,w]of T){DB.emergency_contacts=[{id:1,user_id:'u1',name:'A',phone:p,email:null}];DB.sos_alerts=[];DB.safety_trips=[];out=[];r=await call({action:'sos',id:id(7),...P});const to=out[0]?out[0].v.To:null;
  ok(to===w&&(w?app.telNet(p)===w&&app.telOk(p):!app.telOk(p)),`nummer "${p}" → ${w||'geen sms'}, server en app gelijk`,[to,app.telNet(p)])}}
fs.rmSync(tmp,{recursive:true});if(bad){console.log(bad+' fout(en)');process.exit(1)}console.log('SOS-server ok');
