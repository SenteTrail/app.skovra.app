// Chaostest: willekeurige lange tochten in de nagebootste store-app. Pauzes, app hard afgesloten, slechte gps, sprongen, gebundelde punten, tikken op andere schermen.
// Klopt altijd: er gaat geen run verloren, er komen er geen dubbel bij, en de afstand klopt met wat er echt gelopen is.
// Gebruik: python3 src/build.py --test && (python3 -m http.server 8777 &) && node src/tests/chaostest.js [url]   SEED=1 (begin) N=6 (aantal tochten)
const BASE=process.argv[2]||'http://localhost:8777/test.html';let L;try{L=require(process.env.PP||'puppeteer-core')}catch{L=require('playwright')}const PW=!!L.chromium;
const w=ms=>new Promise(r=>setTimeout(r,ms));let bad=0;const S0=+(process.env.SEED||1),N=+(process.env.N||6);
const INIT=()=>{if(!/\.html/.test(location.pathname))return;const D=Date,off=()=>+(localStorage.getItem('T.off')||0);window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+off())}static now(){return D.now()+off()}};
  window.__vooruit=ms=>localStorage.setItem('T.off',off()+ms);
  for(const[k,v]of Object.entries({lang:'nl','gps.asked':true,'ses.n':1,'ibar.until':9e15,'me.lvl':2,'pace.ask':{no:3,t:9e15}}))if(localStorage.getItem('trail.'+k)==null)localStorage.setItem('trail.'+k,JSON.stringify(v));
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{watchPosition:()=>1,clearWatch(){},getCurrentPosition(){}}});
  const W=new Map();let n=0;window.__geo=(la,lo,acc,t,alt)=>W.forEach(f=>f({latitude:la,longitude:lo,accuracy:acc,altitude:alt,speed:2.5,bearing:null,time:t}));window.__gps=()=>W.size;
  window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:new Proxy({BackgroundGeolocation:{addWatcher:async(o,f)=>{const id='w'+(++n);W.set(id,f);return id},removeWatcher:async({id})=>{W.delete(id)},openSettings:async()=>{}}},{get:(t,k)=>t[k]||new Proxy({},{get:(_,m)=>m==='then'?undefined:async()=>({})})})}};
(async()=>{const args=['--no-sandbox'],b=PW?await L.chromium.launch({args}):await L.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args});
 const tocht=async seed=>{let s=seed*7919+17;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,pick=a=>a[Math.floor(rnd()*a.length)],log=[];
  const c=PW?await b.newContext({viewport:{width:390,height:844}}):await (b.createBrowserContext||b.createIncognitoBrowserContext).call(b),p=await c.newPage();if(!PW)await p.setViewport({width:390,height:844});const fout=[];
  p.on('pageerror',e=>{if(!/_leaflet_pos/.test(e.message))fout.push('app: '+e.message.slice(0,140))});p.on('dialog',d=>d.accept().catch(()=>{}));
  if(PW)await p.route('**/*',r=>/^http:\/\/localhost/.test(r.request().url())?r.continue():r.abort());else{await p.setRequestInterception(true);p.on('request',r=>/^http:\/\/localhost/.test(r.url())?r.continue():r.abort())}await(PW?p.addInitScript(INIT):p.evaluateOnNewDocument(INIT));
  const until=async(f,a,ms=12000)=>{const t=Date.now();while(Date.now()-t<ms){if(await p.evaluate(f,a).catch(()=>0))return true;await w(80)}return false},klaar=async()=>{await until(()=>window.__run&&__run.R().length>60&&getComputedStyle(document.getElementById('splash')).visibility==='hidden')};
  const klik=q=>p.evaluate(q=>{const e=document.querySelector(q);if(e)e.click();return!!e},q);
  const nav=seed%2===0;await p.goto(BASE+'#kaart',{waitUntil:'domcontentloaded'});await klaar();
  // de weg: een echte route bij navigeren, anders een slingerend pad
  const T=await p.evaluate(nav=>{if(!nav)return null;const L=__run.R().filter(x=>x.trk&&x.d>8&&x.d<20),x=L[nav%L.length];return{id:x.id,t:x.trk.map(q=>[q[0],q[1],q[2]||0])}},nav?seed:0);
  const hav=(a,b)=>Math.hypot((b[0]-a[0])*111.2,(b[1]-a[1])*111.32*Math.cos(a[0]*Math.PI/180));let pos=T?T.t[0].slice():[47,10,900],ti=1,hoek=rnd()*6,echt=0;
  const stap=()=>{const m=.0085;if(T){let r=m;while(r>0&&ti<T.t.length){const d=hav(pos,T.t[ti]);if(d<=r){pos=T.t[ti++].slice();r-=d}else{const f=r/d;pos=pos.map((v,i)=>v+(T.t[ti][i]-v)*f);r=0}}return m-Math.max(0,r)}hoek+=(rnd()-.5)*.35;pos=[pos[0]+Math.cos(hoek)*m/111.2,pos[1]+Math.sin(hoek)*m/(111.32*Math.cos(pos[0]*Math.PI/180)),pos[2]+(rnd()-.48)*2];return m};
  // n punten lopen (één om de 3 s). tel: telt mee als gelopen; acc: nauwkeurigheid; bundel: de telefoon levert ze pas aan het einde af
  const loop=async(n,{tel=1,acc=6,stil=0,sprong=0}={})=>{const P=[];for(let i=0;i<n;i++){let d=0;if(!stil)d=stap();if(tel)echt+=d;const e=acc/111200*.35,g=[pos[0]+(rnd()-.5)*e,pos[1]+(rnd()-.5)*e];if(sprong&&i%25===12)g[0]+=.02;P.push([...g,acc,pos[2]])}
    await p.evaluate(P=>{for(const q of P){__vooruit(3000);__geo(q[0],q[1],q[2],Date.now(),q[3])}},P)};
  const start=async()=>{if(nav){await p.evaluate(i=>{location.hash='nav-'+i},T.id);await until(()=>!!__run.nav&&__gps()>0)}else{await p.evaluate(()=>{location.hash='opnemen'});await until(()=>!!document.getElementById('rgo')&&__gps()>0);await loop(2,{tel:0,stil:1});await w(450);await klik('#rgo')}await loop(3,{tel:0,stil:1})};
  const loopt=()=>p.evaluate(()=>!!(__run.rec&&__run.rec.state==='run'||__run.nav&&__run.nav.mode==='run'));
  await start();await loop(40);
  const D={lopen:()=>loop(60+Math.floor(rnd()*160)),
   rust:async()=>{await loop(1);await p.evaluate(()=>__vooruit(24*6e4));await loop(3,{stil:1});await loop(40)},
   bos:async()=>{const v=pos.slice();await loop(30,{tel:0,acc:pick([45,60,90])});echt+=hav(v,pos);await loop(12)},sprong:()=>loop(60,{sprong:1}),
   stilte:async()=>{const k=20+Math.floor(rnd()*60);const v=pos.slice();for(let i=0;i<k;i++)stap();echt+=hav(v,pos)/* zonder gps is de rechte lijn het enige eerlijke */;await p.evaluate(k=>__vooruit(k*3000),k);await loop(10)},
   pauze:async()=>{if(nav)return loop(30);await p.evaluate(()=>{if(location.hash!=='#opnemen')location.hash='opnemen'});await w(120);await klik('#rpause');await loop(25,{tel:0});await klik('#rres');await loop(30)},
   elders:async()=>{if(nav)return loop(30);await p.evaluate(h=>{location.hash=h},pick(['kaart','lopers','plannen','bewaard']));await loop(50);await w(150);await p.evaluate(()=>{location.hash='opnemen'});await w(150)},
   sos:async()=>{await klik(nav?'#v-nav [data-sos]':'#v-rec [data-sos]');await loop(20);await klik('#sosx');await loop(10)},
   dicht:async()=>{/* hard afgesloten: niets van "pagehide" mag nodig zijn */const st=await p.evaluate(()=>JSON.stringify(localStorage));await p.goto(BASE.replace(/[^/]*$/,'')+'robots.txt').catch(()=>{});await p.evaluate(s=>{localStorage.clear();for(const[k,v]of Object.entries(JSON.parse(s)))localStorage.setItem(k,v)},st).catch(()=>{});
     await p.goto(BASE+(nav?'#nav-'+T.id:'#opnemen'),{waitUntil:'domcontentloaded'});await klaar();if(nav){await until(()=>!!__run.nav&&__gps()>0,0,5000);await loop(4,{tel:0,stil:1})}else{if(await until(()=>[...document.querySelectorAll('.sheet.on [data-a=go]')].length>0,0,8000))await klik('.sheet.on [data-a=go]');await until(()=>!!document.getElementById('rres')&&__gps()>0,0,5000);await klik('#rres');await loop(3,{tel:0,stil:1})}await loop(30)}};
  const wat=Object.keys(D);let dichts=0;for(let i=0;i<7;i++){let k=pick(wat);if(k==='dicht'&&dichts++>1)k='lopen';log.push(k);await D[k]();if(!await loopt()){fout.push('opname loopt niet meer na '+k);break}}
  await klik('#idle [data-a=go]');if(nav)await klik('#nstop');else{await p.evaluate(()=>{location.hash='opnemen'});await w(120);await klik('#rpause');await p.evaluate(()=>__run.rec&&__run.rec.stopNow())}await w(600);
  const R=await p.evaluate(()=>__run.recs.all().filter(x=>x.dist>50).map(x=>({d:x.dist/1000,draft:x.draft,n:x.pts.length,min:(x.pts.at(-1)[3]-x.pts[0][3])/6e4,terug:x.pts.some((q,i)=>i&&q[3]<x.pts[i-1][3])})));
  if(R.length!==1)fout.push(R.length+' runs in plaats van 1');const r=R[0]||{d:0};if(r.draft)fout.push('niet bewaard');if(r.terug)fout.push('tijd loopt terug');/* na hard afsluiten mag hoogstens 45 s ontbreken */const af=r.d/echt-1;if(af<-.05-dichts*.02||af>.05)fout.push(`afstand ${r.d.toFixed(2)} in plaats van ${echt.toFixed(2)} km`);
  if(fout.length)bad++;console.log((fout.length?'✗ ':'✓ ')+`tocht ${seed} (${nav?'navigeren':'opnemen'}): ${log.join(', ')} · ${echt.toFixed(1)} km, ${(af*100).toFixed(1)}%`+(fout.length?' · '+fout.join(' · '):''));await c.close()};
 // drie tegelijk
 const Q=Array.from({length:N},(_,i)=>S0+i);await Promise.all([0,1,2].map(async()=>{while(Q.length){const s=Q.shift();try{await tocht(s)}catch(e){bad++;console.log(`✗ tocht ${s}: ${String(e.message).slice(0,200)}`)}}}));
 await b.close();console.log(bad?`✗ chaostest: ${bad} tochten met een fout`:'Chaostest ok');process.exit(bad?1:0)})();
