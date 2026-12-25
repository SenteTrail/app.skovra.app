// Sente app-test: de iPhone-app geeft bij de gps-plugin niet altijd een belofte terug. Op iOS geeft addWatcher meteen de id als tekst.
// Daarop stopte de planner halfweg het openen (Jonah, 25/12: zwarte kaart, geen enkele knop werkte) en kreeg de opname haar gps-id nooit.
// Deze test bootst de app na met vier soorten antwoord (tekst, belofte, niets, fout) en opent telkens de planner en een opname.
// Gebruik: python3 src/build.py --test && (python3 -m http.server 8777 &) && node src/tests/apptest.js [url]
const BASE=process.argv[2]||'http://localhost:8777/test.html';let L;try{L=require(process.env.PP||'puppeteer-core')}catch{L=require('playwright')}const PW=!!L.chromium;
const w=ms=>new Promise(r=>setTimeout(r,ms));let bad=0;const ok=(c,t,x='')=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+t+(c?'':' '+JSON.stringify(x)))};
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const INIT=([st,aw])=>{for(const k in st)if(localStorage.getItem('trail.'+k)==null)localStorage.setItem('trail.'+k,JSON.stringify(st[k]));
  let n=0;window.__w={aan:0,uit:0};const T={},BG={addWatcher(o,f){const id='w'+(++n);__w.aan++;if(aw==='fout')throw new Error('proef: plugin stuk');let i=0;T[id]=setInterval(()=>f({latitude:50.1836+(i++)*3e-5,longitude:5.5752,accuracy:6,altitude:250,speed:3,time:Date.now()}),500);
      return aw==='belofte'?Promise.resolve(id):aw==='niets'?undefined:id},removeWatcher(o){__w.uit++;clearInterval(T[o&&o.id]);return aw==='belofte'?Promise.resolve():undefined},openSettings(){}};
  const P=new Proxy({BackgroundGeolocation:BG},{get:(t,k)=>t[k]||new Proxy({},{get:(_,m)=>m==='then'?undefined:()=>Promise.resolve({})})});window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',isPluginAvailable:()=>true,Plugins:P}};
(async()=>{const args=['--no-sandbox'],b=PW?await L.chromium.launch({args}):await L.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args});
 for(const aw of['tekst','belofte','niets','fout']){
  const c=PW?await b.newContext({viewport:{width:390,height:844},userAgent:UA,locale:'nl-BE'}):await (b.createBrowserContext||b.createIncognitoBrowserContext).call(b),p=await c.newPage();if(!PW){await p.setViewport({width:390,height:844});await p.setUserAgent(UA)}
  const F=[];p.on('pageerror',e=>F.push(String(e.message||e).slice(0,120)));
  if(PW)await p.route('**/*',r=>/^http:\/\/localhost/.test(r.request().url())?r.continue():r.abort());else{await p.setRequestInterception(true);p.on('request',r=>/^http:\/\/localhost/.test(r.url())?r.continue():r.abort())}
  const s=[{'gps.asked':true,lang:'nl','ses.n':1,'ibar.until':9e15,'pace.ask':{no:3,t:9e15},'me.lvl':2},aw];await(PW?p.addInitScript(INIT,s):p.evaluateOnNewDocument(INIT,s));
  await p.goto(BASE+'#plannen',{waitUntil:'domcontentloaded'});await w(5000);
  const st=await p.evaluate(()=>{const g=i=>document.getElementById(i);return{auto:g('pm-disc').getAttribute('aria-pressed'),teken:g('pm-draw').getAttribute('aria-pressed'),klas:g('v-plan').className,fout:(g('pfout')||{hidden:1}).hidden?'':g('pfout').innerText}});
  ok(st.auto==='true'||st.teken==='true',`[${aw}] planner is opgestart (Auto of Tekenen gekozen)`,st);ok(!st.fout,`[${aw}] geen foutmelding in de planner`,st.fout);
  await p.evaluate(()=>document.getElementById('pm-draw').click());await w(600);ok(await p.evaluate(()=>document.getElementById('pm-draw').getAttribute('aria-pressed')==='true'),`[${aw}] Tekenen reageert`);
  await p.evaluate(()=>document.querySelector('#v-plan .back,#v-plan [data-back],#pback')?.click());await w(300);await p.evaluate(()=>{location.hash='#opnemen'});await w(2500);await p.evaluate(()=>document.getElementById('rgo').click());await w(4500);
  const r=await p.evaluate(()=>({tijd:(document.getElementById('rtime')||{}).textContent,w:window.__w}));
  if(aw!=='fout')ok(/[1-9]/.test(r.tijd||''),`[${aw}] opname loopt (tijd telt)`,r);
  ok(!F.length,`[${aw}] geen enkele JavaScript-fout`,[...new Set(F)].slice(0,3));await p.close()}
 await b.close();console.log(bad?`✗ app-test: ${bad} fout(en)`:'App-test ok: planner en opname werken met elk antwoord van de gps-plugin');process.exit(bad?1:0)})();
