// Batterij (Jonah, 25/12): een stil scherm hoort bijna niets te tekenen, en de gps rust als geen enkel scherm ze nodig heeft. Meet wat er per scherm gebeurt
// terwijl de gps elke seconde een punt geeft dat wat trilt, zoals bij een echte iPhone die stil ligt. Telt kaartbeelden, geen rekentijd: die hangt van de computer af.
// Gebruik: node src/tests/batterijtest.js http://localhost:8777/test.html   (V=1 toont de cijfers)
const L=(()=>{try{return require('puppeteer-core')}catch{return require('playwright').chromium}})(),PW=!L.defaultArgs,w=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const ok=(c,m,x)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+m+(c&&!process.env.V?'':' '+JSON.stringify(x)))},LA=51.06,LO=4.36;
const INIT=([LA,LO])=>{const cb=new Map();let n=0,dt=0;const dn=Date.now.bind(Date);Date.now=()=>dn()+dt;
 window.__T={gl:0,vol:0,ws:cb,later:ms=>{dt+=ms},stil:1,p:[LA,LO]};
 const punt=()=>({coords:{latitude:__T.p[0]+(__T.stil?(Math.random()-.5)*3e-5:0),longitude:__T.p[1]+(__T.stil?(Math.random()-.5)*3e-5:0),accuracy:6+Math.random(),altitude:12,heading:null,speed:0},timestamp:Date.now()});
 Object.defineProperty(navigator,'geolocation',{configurable:true,value:{watchPosition:ok=>{cb.set(++n,ok);return n},clearWatch:i=>cb.delete(i),getCurrentPosition:ok=>setTimeout(()=>ok(punt()),50)}});
 setInterval(()=>{if(!__T.stil)__T.p[0]+=2.8/111200;const q=punt();[...cb.values()].forEach(f=>f(q))},1000);
 // één beeld = alles wat een kaart binnen dezelfde schermverversing tekent
 for(const C of[window.WebGLRenderingContext,window.WebGL2RenderingContext])for(const m of C?['drawElements','drawArrays','clear']:[]){const o=C.prototype[m];C.prototype[m]=function(...a){if(!__T.vol){__T.vol=1;__T.gl++;requestAnimationFrame(()=>{__T.vol=0})}return o.apply(this,a)}}
 window.__weg=h=>{for(const[k,v]of[['hidden',h],['visibilityState',h?'hidden':'visible']])Object.defineProperty(document,k,{get:()=>v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))};
 const trk=[...Array(300)].map((_,i)=>[LA+i*2.5e-5*(i<150?1:0)+(i<150?0:150*2.5e-5),LO+(i<150?0:(i-150)*4e-5),5]);
 const S={lang:'nl','gps.asked':true,'gps.ok':true,'ses.n':1,'ibar.until':9e15,'me.lvl':2,'pace.ask':{no:3,t:9e15},'map.last':[LA,LO,14],mine:[{id:'p1',n:'Testlus',w:'Test',c:'Eigen routes',d:1,e:0,ev:3,fx2:1,date:'2026-01-01',surf:{single:1},trk}]};
 for(const k in S)if(localStorage.getItem('trail.'+k)==null)localStorage.setItem('trail.'+k,JSON.stringify(S[k]))};
(async()=>{const args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],b=await L.launch(PW?{args}:{executablePath:process.env.CHROME||'/usr/bin/google-chrome',args});
 const stijl=JSON.stringify({version:8,sources:{},layers:[{id:'background',type:'background',paint:{'background-color':'#234'}}]}),H={'access-control-allow-origin':'*'},antw=u=>/openfreemap\.org\/styles/.test(u)?{headers:H,contentType:'application/json',body:stijl}:null;
 const open=async hash=>{const c=PW?await b.newContext({viewport:{width:393,height:852},locale:'nl-BE'}):await(b.createBrowserContext||b.createIncognitoBrowserContext).call(b),p=await c.newPage();
  if(PW){await p.route(/^https?:\/\/(?!localhost)/,r=>{const a=antw(r.request().url());a?r.fulfill(a):r.abort()});await p.addInitScript(INIT,[LA,LO])}
  else{await p.setViewport({width:393,height:852});await p.setRequestInterception(true);p.on('request',r=>{if(!/^https?:\/\/(?!localhost)/.test(r.url()))return r.continue();const a=antw(r.url());a?r.respond(a):r.abort()});await p.evaluateOnNewDocument(INIT,[LA,LO])}
  p.on('pageerror',e=>{if(!/_leaflet_pos/.test(e.message)){bad++;console.log('✗ fout in de app:',e.message.slice(0,200))}});
  await p.goto((process.argv[2]||'http://localhost:8777/test.html')+'?remote#kaart',{waitUntil:'domcontentloaded'});for(let i=0;i<200&&!await p.evaluate(()=>window.__run&&__run.R().some(r=>r.id==='p1')&&__T.ws.size).catch(()=>0);i++)await w(100);
  if(hash!=='kaart'){await w(1500);await p.evaluate(h=>{location.hash=h},hash)}return{p,klaar:()=>c.close()}};
 // drie keer meten en de rustigste telt: op een drukke computer laadt een scherm soms nog na, een echte lus blijft altijd tekenen
 const meet=async(p,s=8,max=5)=>{let r;for(let i=0;i<3;i++){const x=await meet1(p,s);if(!r||x.beelden<r.beelden)r=x;if(r.beelden<=max)break}return r};
 const meet1=async(p,s)=>{await p.evaluate(()=>{__T.gl=0});await w(s*1000);return p.evaluate(()=>({beelden:__T.gl,animaties:document.getAnimations().filter(a=>a.playState==='running'&&a.effect.getComputedTiming().iterations===Infinity&&a.effect.target&&a.effect.target.checkVisibility()).map(a=>a.animationName)}))};
 const stil=(naam,hash)=>async()=>{const{p,klaar}=await open(hash);await w(12000);const r=await meet(p);ok(r.beelden<=5&&!r.animaties.length,naam+' ligt stil: bijna niets getekend',r);await klaar()};
 const J=[stil('kaart','kaart'),stil('planner','plannen'),stil('profiel','profiel'),stil('routepagina','route-p1'),
 // de stip volgt nog wel als je echt wandelt
 async()=>{const{p,klaar}=await open('kaart');await w(5000);const y=()=>p.evaluate(()=>{const r=document.querySelector('#map .me').getBoundingClientRect();return r.top});const a=await y();await p.evaluate(()=>{__T.p[0]+=.02});await w(2500);const z=await y();ok(a-z>15,'kaart: de stip schuift mee als je 2 km verder staat',{a,z});
  await p.evaluate(()=>{location.hash='lopers'});await w(1500);await p.evaluate(()=>{__T.p[0]+=.02});await w(1500);await p.evaluate(()=>{location.hash='kaart'});await w(1500);const q=await y();ok(z-q>15,'kaart: terug van een ander scherm staat de stip meteen juist',{z,q});await klaar()},
 // navigatie: stip elke seconde juist, kaart volgt, maar tekent niet onafgebroken
 async()=>{const{p,klaar}=await open('nav-p1');await w(5000);await p.evaluate(()=>{__T.stil=0});await w(5000);const r=await meet(p,10,60),s=await p.evaluate(()=>{const m=SENTE_MAPS.find(m=>m.getContainer().id==='nmap'),n=__run.nav,me=n.me.getLatLng(),d=document.querySelector('#nmap .me').getBoundingClientRect(),T=document.getElementById('nban').getBoundingClientRect().bottom,O=document.querySelector('#v-nav .nbot').getBoundingClientRect().top;
   return{km:n.k,stip:Math.round(Math.hypot((me.lat-__T.p[0])*111200,(me.lng-__T.p[1])*70000)),x:Math.round(d.x+d.width/2-innerWidth/2),inBeeld:d.top>T&&d.bottom<O}});ok(s.stip<=3&&s.inBeeld&&Math.abs(s.x)<=14,'navigeren: stip staat juist en in beeld',s);ok(r.beelden<=60&&!r.animaties.length,'navigeren: kaart tekent enkel als ze opschuift',r);await klaar()},
 // opnemen met het scherm uit: niets tekenen, elk punt bewaren
 async()=>{const{p,klaar}=await open('opnemen');await w(3000);await p.evaluate(()=>document.getElementById('rgo').click());await w(1500);await p.evaluate(()=>{__T.stil=0;__weg(true)});await w(2500);const n0=await p.evaluate(()=>__run.rec.dist*1000),r=await meet1(p,10),n=await p.evaluate(()=>({n:__run.rec.dist*1000,st:__run.rec.state,gps:__T.ws.size}));
  const r2=r.beelden<=1?r:await meet1(p,6);ok(r2.beelden<=1,'opnemen met scherm uit: niets getekend',r2);ok(n.n-n0>=20&&n.n-n0<=36&&n.st==='run'&&n.gps>=1,'opnemen met scherm uit: de gelopen meters tellen gewoon door',{n0,...n});await klaar()},
 // gps rust zonder run
 async()=>{const{p,klaar}=await open('kaart');await w(2000);const g=()=>p.evaluate(()=>__T.ws.size),a=await g();await p.evaluate(()=>__weg(true));await w(300);const u=await g();await p.evaluate(()=>__weg(false));await w(300);const t=await g();ok(a>0&&u===0&&t>0,'gps gaat uit als je de app verlaat zonder run, en weer aan als je terugkomt',{a,u,t});
  await p.evaluate(()=>{location.hash='lopers'});await w(10500);await p.evaluate(()=>__T.later(4e4));await w(10500);const s=await g();await p.evaluate(()=>{location.hash='kaart'});await w(500);const k=await g();ok(s===0&&k>0,'gps rust op een scherm zonder kaart, en gaat aan op de kaart',{s,k});await p.evaluate(()=>document.getElementById('sharesheet').classList.add('on'));await w(10500);await p.evaluate(()=>__T.later(4e4));await w(10500);const d=await g();await p.evaluate(()=>document.getElementById('sharesheet').classList.remove('on'));await w(2000);const o=await g();ok(d===0&&o>0,'gps rust onder het deelscherm, en gaat weer aan als je het sluit',{d,o});await klaar()},
 // 13:45 op 25/12: een half geopende kaart zonder geldige zoom liep miljoenen vakken af
 async()=>{const{p,klaar}=await open('plannen');await w(4000);const r=await Promise.race([p.evaluate(async()=>{const m=SENTE_MAPS.find(m=>m.getContainer().id==='pmap'),b=L.latLngBounds([-126,-99036],[126,99036]);m.getZoom=()=>NaN;m.getBounds=()=>b;const t=performance.now();await m._tl.upd();return Math.round(performance.now()-t)}),w(8000).then(()=>'vast')]);
  ok(r!=='vast'&&r<500,'planner met een stukke zoom zet de app niet vast',{ms:r});if(r!=='vast')await klaar()}];
 let i=0;await Promise.all([0,1,2].map(async()=>{while(i<J.length)await J[i++]().catch(e=>{bad++;console.log('✗ test brak af:',e.message.slice(0,200))})}));
 console.log(bad?`✗ ${bad} fout`:'✓ batterijtest goed');b.close().catch(()=>{});setTimeout(()=>process.exit(bad?1:0),500)})();
