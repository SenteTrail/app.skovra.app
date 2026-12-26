// Opnametest: een echte of nagemaakte tocht punt voor punt afspelen in een nagebootste iPhone-app, telkens met andere pech onderweg.
// Klopt altijd: elk goed gps-punt dat de telefoon gaf staat in de bewaarde run, niets dubbel, niets verzonnen, tijd loopt vooruit, afstand is de som van
// de punten zonder de gaten, hoogtemeters onderweg = erna = op de pagina, GPX bevat elk punt, en er is precies één run.
// Gebruik: python3 src/build.py --test && node src/tests/opnametest.js [url]   SEED=1 N=12   TOCHT=/pad/punten.json (echte sporen NOOIT in deze map bewaren)
const BASE=process.argv[2]||'http://localhost:8777/test.html';let L;try{L=require(process.env.PP||'puppeteer-core')}catch{L=require('playwright')}const PW=!!L.chromium,fs=require('fs');
const w=ms=>new Promise(r=>setTimeout(r,ms)),S0=+(process.env.SEED||1),N=+(process.env.N||12);let bad=0;
const hav=(a,b)=>{const r=Math.PI/180,x=Math.sin((b[0]-a[0])*r/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin((b[1]-a[1])*r/2)**2;return 12742*Math.asin(Math.sqrt(x))};
const INIT=()=>{if(!/\.html/.test(location.pathname))return;const D=Date,off=()=>+(localStorage.getItem('T.off')||0);window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+off())}static now(){return D.now()+off()}};
  window.__zet=t=>localStorage.setItem('T.off',Math.round(t-D.now()));
  for(const[k,v]of Object.entries({lang:'nl','gps.asked':true,'ses.n':1,'ibar.until':9e15,'me.lvl':2,'pace.ask':{no:3,t:9e15}}))if(localStorage.getItem('trail.'+k)==null)localStorage.setItem('trail.'+k,JSON.stringify(v));
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{watchPosition:()=>1,clearWatch(){},getCurrentPosition(){}}});
  // zoals de echte iPhone: addWatcher geeft het id als tekst, geen belofte; "all" ruimt alles op; met T.pts hield de telefoon zelf de punten bij
  const W=new Map();let n=0;window.__gps=()=>W.size;window.__geo=(q,acc)=>W.forEach(f=>f({latitude:q[0],longitude:q[1],accuracy:acc,altitude:q[2],speed:1.5,bearing:null,time:q[3]}));
  const nat=()=>JSON.parse(localStorage.getItem('T.pts')||'null'),P={addWatcher:(o,f)=>{const id='w'+(++n);W.set(id,f);return id},removeWatcher:async({id})=>{id==='all'?W.clear():W.delete(id)},openSettings:async()=>{}};
  if(nat()){P.points=async({since})=>({points:nat().filter(q=>q[3]>since).map(q=>({latitude:q[0],longitude:q[1],altitude:q[2],accuracy:5,time:q[3]}))});P.state=async()=>({orphan:true,authorized:true})}
  window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:new Proxy({BackgroundGeolocation:P},{get:(t,k)=>t[k]||new Proxy({},{get:(_,m)=>m==='then'?undefined:async()=>({})})})};
  window.__weg=v=>{Object.defineProperty(document,'hidden',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}};
// nagemaakte wandeling in de vorm van een echte: elke 3 tot 12 s een punt, lange stops, klimmen en dalen (geen echte plek)
const maak=(n,s)=>{const R=()=>(s=(s*16807)%2147483647)/2147483647,P=[];let la=47,lo=10,z=900,t=1.79e12,h=1;for(let i=0;i<n;i++){P.push([+la.toFixed(6),+lo.toFixed(6),+z.toFixed(1),Math.round(t)]);const m=.0045+R()*.007;h+=(R()-.5)*.5;la+=Math.cos(h)*m/111.2;lo+=Math.sin(h)*m/(111.2*Math.cos(la*Math.PI/180));z+=Math.sin(i/90)*1.1+(R()-.5)*1.4;t+=m*1000/(1+R()*.6)*1000+(R()<.02?R()*3e5:0)}return P};
(async()=>{const args=['--no-sandbox'],b=PW?await L.chromium.launch({args}):await L.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args});
 const echt=process.env.TOCHT?JSON.parse(fs.readFileSync(process.env.TOCHT)):null;
 const speel=async seed=>{let s=seed*7919+13;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,kies=a=>a[Math.floor(rnd()*a.length)];const fout=[],wat=[];
  const T=(echt||maak(700,seed+77)).map(q=>q.slice()),M=T.length,K=Object.create(null),AL=['dood','dood','doodnat','scherm','bundel','dubbel','laat','bos','sprong','stil','pauze','vol','hoogte'];
  // seed 0 = de tocht zoals ze was, zonder pech
  if(seed)for(let i=0;i<3+Math.floor(rnd()*3);i++){const k=kies(AL),at=20+Math.floor(rnd()*(M-120));wat.push(k);(K[at]=K[at]||[]).push(k)}
  const c=PW?await b.newContext({viewport:{width:390,height:844}}):await (b.createBrowserContext||b.createIncognitoBrowserContext).call(b),p=await c.newPage();if(!PW)await p.setViewport({width:390,height:844});
  p.on('pageerror',e=>{if(!/_leaflet_pos/.test(e.message))fout.push('app: '+e.message.slice(0,140))});p.on('dialog',d=>d.accept().catch(()=>{}));
  const stop=r=>/^http:\/\/localhost/.test(PW?r.request().url():r.url())?r.continue():r.abort();if(PW)await p.route('**/*',stop);else{await p.setRequestInterception(true);p.on('request',stop)}await(PW?p.addInitScript(INIT):p.evaluateOnNewDocument(INIT));
  const until=async(f,ms=12000)=>{const t=Date.now();while(Date.now()-t<ms){if(await p.evaluate(f).catch(()=>0))return true;await w(60)}return false};
  await p.goto(BASE+'#opnemen',{waitUntil:'domcontentloaded'});if(!await until(()=>window.__run&&__run.rec&&__gps()>0))fout.push('opnamescherm kwam niet');
  await p.evaluate(q=>{__zet(q[3]);__geo(q,5)},[...T[0].slice(0,3),T[0][3]-2000]);await w(450);await p.evaluate(()=>document.getElementById('rgo').click());
  let moet=[],mag=new Set(),i=0,acc=5,rest=0,hid=false;const buf=[];
  const stuur=async(P,a=acc,extra={})=>{if(P.length)await p.evaluate(([P,a,e])=>{if(e.klaar)__zet(P[P.length-1][3]);for(const q of P){if(!e.klaar)__zet(q[3]);__geo(q,a);if(e.dub){__geo(q,a);__geo(q,a)}}},[P,a,extra])};
  const dood=async nat=>{/* lang geen punt (stil, geen signaal): de app leefde al die tijd wel en liet dat elke 15 s weten */if(i<M&&moet.length&&T[i-1][3]-moet.at(-1)[3]>6e4){await p.evaluate(t=>__zet(t),T[i-1][3]);await w(1200)}
    const st=await p.evaluate(()=>JSON.stringify(localStorage)),t=T[i-1][3],over=nat?T.slice(i,i+30):[];await p.goto(BASE.replace(/[^/]*$/,'')+'robots.txt').catch(()=>{});
    await p.evaluate(([s,o])=>{localStorage.clear();for(const[k,v]of Object.entries(JSON.parse(s)))localStorage.setItem(k,v);if(o){/* na "vol" past dit hulpje van de test er niet bij: op een echte telefoon staan die punten buiten de browser */for(;;)try{localStorage.setItem('T.pts',JSON.stringify(o));break}catch(e){const v=Object.keys(localStorage).filter(k=>/^vol/.test(k)).sort((a,b)=>localStorage[a].length-localStorage[b].length)[0];if(!v)throw e;localStorage.removeItem(v)}}else localStorage.removeItem('T.pts')},[st,nat?T.slice(Math.max(0,i-1500),i+30):null]);
    if(nat){moet.push(...over);i+=over.length}else{/* tien seconden om weer op te starten */while(i<M&&T[i][3]<t+1e4){mag.add(T[i][3]);i++}}
    await p.evaluate(t=>localStorage.setItem('T.off',Math.round(t-Date.now())),T[Math.min(i,M-1)][3]);
    await p.goto(BASE+'#kaart',{waitUntil:'domcontentloaded'});hid=false;if(!await until(()=>window.__run&&__run.rec&&__run.rec.state==='run'&&__gps()>0))fout.push('liep niet vanzelf verder na '+(nat?'doodnat':'dood'));await w(200)};
  while(i<M){const E=K[i]||[];delete K[i];let gedaan=false;for(const k of E){
     if(k==='dood')await dood(false);if(k==='doodnat')await dood(true);
     if(k==='scherm'){hid=!hid;await p.evaluate(v=>__weg(v),hid)}
     if(k==='bundel'){const P=T.slice(i,i+40);await stuur(P,5,{klaar:1});moet.push(...P);i+=P.length}
     if(k==='dubbel'){const P=T.slice(i,i+40);await stuur(P,5,{dub:1});moet.push(...P);i+=P.length}
     if(k==='laat'){/* oude punten komen nog eens binnen */const P=T.slice(i,i+10);await stuur(P);moet.push(...P);i+=P.length;await p.evaluate(P=>{for(const q of P)__geo(q,5)},P.slice(0,8))}
     if(k==='bos'){/* onbruikbare gps: die punten mogen er niet in */const P=T.slice(i,i+25);await stuur(P.map(q=>[q[0]+(rnd()-.5)*.001,q[1]+(rnd()-.5)*.001,q[2],q[3]]),60);i+=P.length}
     if(k==='sprong'){const q=T[i-1];await stuur([[q[0]+.03,q[1],q[2],q[3]+900]])}
     if(k==='stil')i+=Math.min(30,M-i-2);/* geen signaal, bv. tijdens een telefoongesprek */
     if(k==='pauze'){await p.evaluate(()=>{__weg(false);document.getElementById('rpause').click()});const P=T.slice(i,i+20);await stuur(P);i+=P.length;await p.evaluate(t=>{__zet(t);document.getElementById('rres').click()},T[Math.min(i,M-1)][3]-500);hid=false}
     if(k==='vol')await p.evaluate(()=>{let n=2e6;for(let j=0;n>2e3;j++){try{localStorage.setItem('vol'+j,'x'.repeat(n))}catch{n=n>>1}}});
     if(k==='hoogte')for(let j=i;j<Math.min(M,i+15);j++)T[j][2]=null}
    const n=Math.min(M,...Object.keys(K).map(Number).filter(x=>x>=i));if(n>i){const P=T.slice(i,n);await stuur(P);moet.push(...P);i=n}for(const k of Object.keys(K))if(+k<i){(K[i]=K[i]||[]).push(...K[k]);if(+k!==i)delete K[k]}if(i>=M)break}
  await w(150);const live=await p.evaluate(()=>{if(document.hidden)__weg(false);const r=__run.rec;return r&&{n:r.pts.length,up:r.up,d:r.dist,id:r.id,st:r.state}});if(!live||live.st!=='run'){fout.push('opname liep niet meer');}
  else{await p.evaluate(()=>{document.querySelectorAll('#idle').forEach(x=>x.remove());location.hash='opnemen';__run.rec.stopNow()});await w(500);
   // app helemaal herstarten: wat er nu nog staat, is wat telt
   const scherm=await p.evaluate(()=>document.getElementById('rstats').innerText.replace(/\s+/g,' '));await p.goto(BASE+'#lopers',{waitUntil:'domcontentloaded'});await p.reload({waitUntil:'domcontentloaded'});await until(()=>window.__run&&__run.R().length>5);await w(500);
   const R=await p.evaluate(()=>__run.recs.all().filter(x=>x.dist>50).map(x=>({id:x.id,draft:x.draft,d:x.dist/1000,up:x.up,dur:x.dur,pts:x.pts,gi:x.gi||[],gpx:(__run.samen.gpx(x)+'').split('<trkpt').length-1})));
   if(R.length!==1)fout.push(R.length+' runs in plaats van 1');const r=R[0];if(r){if(r.draft)fout.push('niet bewaard');const H=new Map(r.pts.map(q=>[Math.round(q[3]/1000),q])),IN=new Map([...T].map(q=>[Math.round(q[3]/1000),q]));
     // punten die de app bewust weglaat (minder dan 4 m verder dan het vorige) tellen niet als verloren
     let mis=[],vorig=moet[0];for(const q of moet.slice(1)){/* het eerste is het startpunt, dat krijgt de tijd van de tik */const h=H.get(Math.round(q[3]/1000))||H.get(Math.round(q[3]/1000)-1)||H.get(Math.round(q[3]/1000)+1);if(h&&hav(h,q)<.003){vorig=h;continue}if(vorig&&hav(vorig,q)<.0043)continue;mis.push(q)}
     if(mis.length>(seed?wat.filter(k=>/dood|pauze|sprong|stil|bos/.test(k)).length:0))fout.push(mis.length+' punten kwijt, eerste op '+moet.indexOf(mis[0])+' van '+moet.length);
     const vals=r.pts.slice(1,-1).filter(q=>{const k=Math.round(q[3]/1000),x=[k,k-1,k+1].map(a=>IN.get(a)).filter(Boolean);return!x.some(z=>hav(z,q)<.003)});if(vals.length)fout.push(vals.length+' punten die er nooit waren');
     if(r.pts.some((q,j)=>j&&q[3]<r.pts[j-1][3]))fout.push('tijd loopt terug');let d=0,mx=0;for(let j=1;j<r.pts.length;j++){const x=hav(r.pts[j-1],r.pts[j]);if(!r.gi.includes(j)){d+=x;mx=Math.max(mx,x/((r.pts[j][3]-r.pts[j-1][3])/3.6e6||1e-9))}}
     if(Math.abs(d-r.d)>.01+r.d*.003)fout.push(`afstand ${r.d.toFixed(3)} tegen som ${d.toFixed(3)}`);if(mx>40)fout.push('sprong van '+mx.toFixed(0)+' km/u');if(Math.abs(live.up-r.up)>6)fout.push(`hoogte onderweg ${live.up}, erna ${r.up}`);if(r.gpx!==r.pts.length)fout.push(`gpx ${r.gpx} van ${r.pts.length} punten`);
     const du=(r.pts.at(-1)[3]-r.pts[0][3])/1000;if(r.dur>du+15)fout.push(`tijd ${r.dur} langer dan de tocht ${Math.round(du)}`);
     if(fout.length)bad++;console.log((fout.length?'✗':'✓')+` ${seed}: ${wat.join(', ')||'zoals het was'} · ${r.d.toFixed(2)} km, ${r.up} hm, ${r.pts.length}/${moet.length} punten`+(process.env.V?' · '+scherm.slice(0,160):'')+(fout.length?' · '+fout.join(' · '):''));await c.close();return}}
  bad++;console.log(`✗ ${seed}: ${wat.join(', ')} · ${fout.join(' · ')}`);await c.close()};
 const Q=[...new Set([/* minuten zonder signaal en dan valt de app weg */...(echt?[]:[9103]),...Array.from({length:N},(_,i)=>S0+i)])];await Promise.all([0,1,2].map(async()=>{while(Q.length){const s=Q.shift();try{await speel(s)}catch(e){bad++;console.log(`✗ ${s}: ${String(e.message).slice(0,200)}`)}}}));
 await b.close();console.log(bad?`✗ opnametest: ${bad} tochten met een fout`:'Opnametest ok');process.exit(bad?1:0)})();
