// Sente login-test: na lang niet openen is de login verlopen en weigert de server ze te vernieuwen.
// De loper mag dan niet stil op "Maak je account" belanden (kans op een tweede account): hij krijgt uitleg en het tabblad Inloggen,
// en de runs op het toestel blijven zichtbaar. Wie nooit een account had, ziet gewoon "Nieuw account".
// De server is nagebootst en geeft de echte foutantwoorden van Supabase terug. Gebruik: node src/tests/logintest.js [url]
const BASE=process.argv[2]||'http://localhost:8777/test.html';let L;try{L=require(process.env.PP||'puppeteer-core')}catch{L=require('playwright')}const PW=!!L.chromium;
const w=ms=>new Promise(r=>setTimeout(r,ms));let bad=0;const ok=(c,t,x='')=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+t+(c?'':' '+JSON.stringify(x)))};
const UID='11111111-1111-4111-8111-111111111111',b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const SES={access_token:b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:UID,exp:1})+'.x',refresh_token:'oud',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)-40*86400,user:{id:UID,email:'loper@example.com',app_metadata:{provider:'email'},user_metadata:{name:'Testloper'}}};
const INIT=([st,ses])=>{for(const k in st)if(localStorage.getItem('trail.'+k)==null)localStorage.setItem('trail.'+k,JSON.stringify(st[k]));if(ses&&!sessionStorage.getItem('t1')){sessionStorage.setItem('t1','1');const m=(document.documentElement.innerHTML.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)||[])[1];window.__sesKey=m}
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{watchPosition:()=>1,clearWatch(){},getCurrentPosition(){}}})};
const REC={id:'t1',name:'Testrun',t0:Date.now()-864e5,dist:5200,dur:1900,up:120,pts:Array.from({length:40},(_,i)=>[47.55+i*3e-4,9.7,600+i,Date.now()-864e5+i*40e3])};
(async()=>{const args=['--no-sandbox'],b=PW?await L.chromium.launch({args}):await L.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args});
 const open=async kend=>{const c=PW?await b.newContext({viewport:{width:390,height:844},locale:'nl-BE'}):await (b.createBrowserContext||b.createIncognitoBrowserContext).call(b),p=await c.newPage();if(!PW)await p.setViewport({width:390,height:844});
  const F=[];p.on('pageerror',e=>{if(!/_leaflet_pos/.test(e.message))F.push(e.message.slice(0,120))});
  const net=(u,me,go,stop,ful)=>{if(/^http:\/\/localhost/.test(u))return go();if(!/supabase\.co/.test(u))return stop();if(me==='OPTIONS')return ful(200,'{}');
   if(/\/auth\/v1\/token/.test(u))return ful(400,'{"code":400,"error_code":"refresh_token_not_found","msg":"Invalid Refresh Token: Refresh Token Not Found"}');if(/\/auth\/v1\/settings/.test(u))return ful(200,'{"external":{}}');
   if(/\/auth\//.test(u))return ful(403,'{"code":403,"error_code":"bad_jwt","msg":"invalid JWT"}');return ful(401,'{"code":"PGRST303","message":"JWT expired"}')};
  const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
  if(PW)await p.route('**/*',r=>net(r.request().url(),r.request().method(),()=>r.continue(),()=>r.abort(),(s,bd)=>r.fulfill({status:s,contentType:'application/json',headers:H,body:bd})));
  else{await p.setRequestInterception(true);p.on('request',r=>net(r.url(),r.method(),()=>r.continue(),()=>r.abort(),(s,bd)=>r.respond({status:s,contentType:'application/json',headers:H,body:bd})))}
  const st={'gps.asked':true,lang:'nl','ses.n':1,'ibar.until':9e15,'pace.ask':{no:3,t:9e15},'me.lvl':2,'sente.recs':[REC],...(kend?{'sb.last':UID}:{})};
  await(PW?p.addInitScript(INIT,[st,null]):p.evaluateOnNewDocument(INIT,[st,null]));
  // eerste keer laden om de sleutel van de login te kennen, dan de verlopen login klaarzetten en opnieuw openen (zoals na weken)
  await p.goto(BASE+'?remote=1#jij',{waitUntil:'domcontentloaded'});await w(1500);
  if(kend){await p.evaluate(s=>{const m=(document.documentElement.innerHTML.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)||[])[1];localStorage.setItem('sb-'+m+'-auth-token',JSON.stringify(s))},SES);await p.reload({waitUntil:'domcontentloaded'})}
  await w(7000);return{p,F,c}};
 const lees=p=>p.evaluate(()=>{const v=document.querySelector('.view.on'),g=s=>v.querySelector(s);return{uitleg:(g('.accw')||{}).textContent||'',tab:(g('[role=tab][aria-selected=true]')||{dataset:{}}).dataset.m||'',kop:(g('form.acc h2')||{}).textContent||'',runs:/Testrun/.test(v.innerText),sessie:Object.keys(localStorage).some(k=>/^sb-.*-auth-token$/.test(k))}});
 { const {p,F,c}=await open(1);let s=await lees(p);
  ok(!s.sessie,'verlopen login die de server weigert: afgemeld',s);ok(/afgemeld/.test(s.uitleg),'er staat uitleg dat je afgemeld bent',s);ok(s.tab==='in'&&/Welkom terug/.test(s.kop),'het tabblad Inloggen staat open, niet "Maak je account"',s);ok(s.runs,'de runs op het toestel blijven zichtbaar',s);
  await p.evaluate(()=>document.querySelector('.view.on [data-m=new]').click());await w(1200);s=await lees(p);ok(s.tab==='new','wie toch een nieuw account wil, kan dat kiezen en het blijft staan',s);
  await p.evaluate(()=>document.querySelector('.view.on [data-m=in]').click());await w(400);await p.evaluate(()=>{document.getElementById('sbe').value='loper@example.com';document.getElementById('sbp').value='foutwachtwoord1';const f=document.getElementById('sbe').closest('form');f.requestSubmit?f.requestSubmit():f.querySelector('button.btn').click()});await w(1500);
  const t=await p.evaluate(()=>[...document.querySelectorAll('.toast,#toast')].filter(e=>e.offsetHeight).map(e=>e.textContent).join(' '));ok(t.length>5&&!/undefined|\[object/.test(t),'weigert de server het inloggen, dan staat er een melding',t);
  ok(!F.length,'geen JavaScript-fout',F.slice(0,3));await c.close()}
 { const {p,F,c}=await open(0);const s=await lees(p);ok(s.tab==='new'&&!s.uitleg,'nooit een account gehad: gewoon "Nieuw account", zonder uitleg',s);ok(await p.evaluate(()=>{const d=document.querySelector('.view.on .lpuit'),f=document.querySelector('.view.on form.acc');return!!d&&!!f&&d.getBoundingClientRect().top<f.getBoundingClientRect().top&&/Testrun/.test(d.innerText)}),'zonder account staan je runs boven het formulier');ok(!F.length,'geen JavaScript-fout (nieuw)',F.slice(0,3));await c.close()}
 await b.close();console.log(bad?`✗ login-test: ${bad} fout(en)`:'Login-test ok: verlopen login geeft uitleg en Inloggen');process.exit(bad?1:0)})();
