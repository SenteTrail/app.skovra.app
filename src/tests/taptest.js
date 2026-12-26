// Sente tap-test: opent elk scherm op iPhone-formaat (touch) en controleert dat elke zichtbare knop
// niet bedekt is (elementFromPoint) en dat "‹ Kaart" in de planner ook tijdens het laden werkt.
// Gebruik: node tests/taptest.js [http://localhost:8765/test.html]   (puppeteer-core + Chrome nodig)
const p=require(process.env.PP||'puppeteer-core');
const BASE=process.argv[2]||'http://localhost:8765/test.html';
const SCREENS=['kaart','ontdek','bewaard','lopers','jij','plannen','opnemen'];
(async()=>{const b=await p.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
 const pg=await b.newPage();await pg.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
 const errs=[];pg.on('pageerror',e=>errs.push(String(e.stack||e.message).split('\n').slice(0,12).join(' < ')));
 await pg.setRequestInterception(true);
 // routeserver traag laten antwoorden: zo testen we knoppen tijdens het laden
 pg.on('request',r=>{const u=r.url();if(u.includes('brouter.de'))return setTimeout(()=>r.respond({status:503,headers:{'Access-Control-Allow-Origin':'*'},body:''}),8000);
   if(/supabase|openstreetmap|openfreemap|photon|open-meteo|overpass|arcgis|cartocdn/.test(u))return r.abort();r.continue()});
 const w=ms=>new Promise(r=>setTimeout(r,ms));let bad=0;
 await pg.evaluateOnNewDocument(()=>{try{localStorage.setItem('trail.gps.asked','true')}catch{}});await pg.goto(BASE,{waitUntil:'domcontentloaded'});if(!await pg.evaluate(()=>!!document.querySelector('#splash svg.wm'))){console.log('✗ woordmerk ontbreekt op opstartscherm');bad++}await w(3500);
 for(const s of SCREENS){await pg.evaluate(h=>location.hash=h,s);await w(1500);
   const res=await pg.evaluate(()=>{const out=[];document.querySelectorAll('button,a[href],[role=button],input[type=range]').forEach(el=>{
     if(el.closest('.leaflet-marker-icon,.maplibregl-marker,details:not([open])'))return;const r=el.getBoundingClientRect();if(!r.width||!r.height||el.closest('[hidden]')||getComputedStyle(el).visibility==='hidden')return;
     const x=r.left+r.width/2,y=r.top+r.height/2;if(x<0||y<0||x>innerWidth||y>innerHeight)return;
     const t=document.elementFromPoint(x,y);if(!t)return;const sc=el.closest('.races,.cards,.dopts,.chips,.wlist,.nbot,.rsum,#ptab');if(sc){const q=sc.getBoundingClientRect();if(x>q.right-2||x<q.left+2||y>q.bottom-2||y<q.top+2)return}if(t===el||el.contains(t)||t.contains(el))return;if(t.closest('nav.tabs')&&!el.closest('nav.tabs'))return;
     // bedekt door een ander bedieningselement in dezelfde scrollende lijst is ok als het buiten beeld valt
     out.push((el.id||el.textContent.trim().slice(0,24)||el.className)+' -> bedekt door '+(t.id||t.className||t.tagName))});return out});
   if(res.length){bad+=res.length;console.log('✗',s,res)}else console.log('✓',s)}
 // planner: Kaart-knop tijdens het lussen zoeken
 await pg.evaluate(()=>location.hash='plannen');await w(800);
 await pg.evaluate(()=>{const p=__pmap();p.fire('click',{latlng:p.getCenter()})});await w(500);
 const bb=await (await pg.$('#pback')).boundingBox();await pg.touchscreen.tap(bb.x+bb.width/2,bb.y+bb.height/2);await w(700);
 const h=await pg.evaluate(()=>location.hash+'|'+document.querySelector('.view.on')?.id);
 if(!/kaart\|v-map/.test(h)){bad++;console.log('✗ Kaart-knop tijdens laden:',h)}else console.log('✓ Kaart-knop tijdens laden');
 // Tik op wat je ziet (Jonah): waarden op routepagina en profiel moeten aantikbaar zijn en ergens naartoe gaan
 const goCheck=async(lbl,open,must)=>{await open();await w(900);const miss=await pg.evaluate(m=>m.filter(q=>{const e=document.querySelector(q);return !e||!e.closest('[data-go]')}),must);
   if(miss.length){bad+=miss.length;console.log('✗ niet aantikbaar op',lbl,miss)}
   const n=await pg.evaluate(()=>[...document.querySelectorAll('.view.on [data-go]')].filter(e=>e.offsetParent&&!/^(photo|privacy|settings|acts|watch)/.test(e.dataset.go)).length);let dead=0;
   for(let i=0;i<n;i++){await open();await w(500);const ok=await pg.evaluate(i=>{const g=[...document.querySelectorAll('.view.on [data-go]')].filter(e=>e.offsetParent&&!/^(photo|privacy|settings|acts|watch)/.test(e.dataset.go))[i];if(!g)return true;const b=window.__goN||0;g.click();return (window.__goN||0)>b},i);if(!ok)dead++}
   if(dead){bad+=dead;console.log('✗',lbl,dead,'waarden reageren niet')}else console.log('✓ tik-op-wat-je-ziet',lbl,'('+n+')')};
 await goCheck('routepagina',async()=>{await pg.evaluate(()=>location.hash='route-'+document.querySelector('[data-cid]')?.dataset.cid||'')},['.dhead .big > div:nth-child(1)','.dhead .big > div:nth-child(2)','.dhead .big > div:nth-child(3)','.dhead .big > div:nth-child(4)','.dhead .where','.dhead .lvl']);
 await goCheck('profiel',async()=>{await pg.evaluate(()=>{location.hash='lopers'});await w(700);await pg.evaluate(()=>{const p={id:'u1',name:'Test',created_at:'2026-01-01'};__profTest({id:'u1',identities:[]},p,{uid:'u1',profiles:[p],follows:[],runs:[],myRuns:[]});document.querySelector('[data-pt="act"]').click()})},['.lpik .avl','.lpik [data-go="fols:in"]','.lpik [data-go="fols:out"]','#pset']);
 // Jonah: "als ik ergens op druk ga ik ernaar": getallen, namen, foto's en labels moeten in iets aantikbaars zitten
 const TAPPABLE='button,a,[data-go],[data-f],[data-u],[data-fl],[data-rt],[data-rec],[data-pt],[onclick],summary,label';
 const deadCheck=async(lbl,sels)=>{const r=await pg.evaluate((S,T)=>{const out=[];S.forEach(q=>document.querySelectorAll(q).forEach(e=>{const r=e.getBoundingClientRect();if(!r.width||e.closest('[hidden]'))return;if(!e.closest(T))out.push(q+': '+(e.textContent||'').trim().slice(0,24))}));return out},sels,TAPPABLE);
   if(r.length){bad+=r.length;console.log('✗ niets gebeurt bij tikken op',lbl,r)}else console.log('✓ alles aantikbaar op',lbl)};
 await pg.evaluate(()=>{const p={id:'u1',name:'Test',created_at:'2026-01-01'},q={id:'u2',name:'Adam',created_at:'2026-12-20'};__profTest({id:'u1',identities:[]},p,{uid:'u1',profiles:[p,q],follows:[{follower:'u1',followee:'u2'}],runs:[],myRuns:[{id:9,title:'Korte opname',distance_m:154,duration_s:50,elev_gain_m:3,started_at:'2026-12-20T10:00:00Z',ran_on:'2026-12-20',track:[[51.1,4.3],[51.101,4.301]]}]});document.querySelector('[data-pt="act"]').click()});await w(500);
 // Jonah 22/12: offline bewaarde route moet openen
 {const ok=await pg.evaluate(async()=>{location.hash='ontdek';await new Promise(r=>setTimeout(r,600));const id=(document.querySelector('.rc[data-id]')||document.querySelector('[data-cid]'))?.dataset.id||document.querySelector('[data-cid]')?.dataset.cid;if(!id)return 'geen route gevonden';localStorage.setItem('trail.offline',JSON.stringify([id]));location.hash='kaart';await new Promise(r=>setTimeout(r,300));location.hash='bewaard';await new Promise(r=>setTimeout(r,600));const b=document.querySelector('#offlist [data-offo]');if(!b)return 'geen offline kaartje';b.click();await new Promise(r=>setTimeout(r,400));const r=location.hash==='#route-'+id;localStorage.setItem('trail.offline','[]');location.hash='';return r?'':'offline route opent niet'});if(ok){bad++;console.log('✗',ok)}else console.log('✓ offline route opent')}
 // Jonah 22/12: korte opname (run zonder route) moet openen
 {const ok=await pg.evaluate(async()=>{const b=document.querySelector('.ljt[data-cr]');if(!b)return 'geen kaartje voor de run';b.click();await new Promise(r=>setTimeout(r,300));const sh=[...document.querySelectorAll('.sheet.on')].find(x=>x.querySelector('[data-del]'));if(!sh)return 'run opent niet';if(sh.id)sh.classList.remove('on');else sh.remove();return ''});if(ok){bad++;console.log('✗',ok)}else console.log('✓ korte opname opent')}
 await deadCheck('profiel',['.lpik small span','.lpik .avl','.lpt h2','.lpr .lpm','.lpgr b','.lpc.vol b','.lppn span']);
 await pg.evaluate(()=>document.querySelector('[data-pt="feed"]')?.click());await w(300);await pg.evaluate(()=>document.querySelector('[data-go=lpzoek]').click());await w(500);
 await deadCheck('lopers',['#lpzl .rn .av','#lpzl .rn .tx b','#lpzl .rn .tx small']);
 await pg.evaluate(()=>{document.getElementById('lpzoek').remove();document.querySelector('[data-pt="act"]').click();document.querySelector('.lpik [data-go="fols:out"]')?.click()});await w(400);
 if(!await pg.evaluate(()=>!!document.querySelector('#flsheet [data-u]'))){bad++;console.log('✗ volgend-lijst opent niet')}else{await pg.evaluate(()=>document.querySelector('#flsheet [data-u]').click());await w(300);
   if(!await pg.evaluate(()=>!!document.querySelector('#rnsheet'))){bad++;console.log('✗ lopersprofiel opent niet')}else console.log('✓ volgend-lijst en lopersprofiel openen');
   // v127: klasse .rpin botste met de wedstrijdmarker en de pagina viel uit elkaar; hier ook: Melden of blokkeren ligt boven de pagina
   const rp=await pg.evaluate(()=>{const s=document.querySelector('#rnsheet');if(!s)return null;const r=s.querySelector('.rptop').getBoundingClientRect(),m=s.querySelector('[data-go^="mod:"]');if(m)m.click();const h=document.querySelector('#modsheet h2'),b=h&&h.getBoundingClientRect(),ok=!m||(!!h&&!!document.elementFromPoint(b.x+5,b.y+5)?.closest('#modsheet'));document.querySelector('#modsheet')?.remove();return{breed:r.width>innerWidth*.8&&r.top<90,ok}});
   if(rp&&!(rp.breed&&rp.ok)){bad++;console.log('✗ lopersprofiel: opmaak kapot of melden onbereikbaar',JSON.stringify(rp))}else console.log('✓ lopersprofiel: opmaak en melden/blokkeren')}
 await pg.evaluate(()=>document.querySelectorAll('#rnsheet,#flsheet').forEach(x=>x.remove()));
 // Uitlijning (Jonah): tekst in knoppen mag niet afgeknipt zijn en onderdelen mogen niet over elkaar liggen
 const clip=async lbl=>{const r=await pg.evaluate(()=>{const out=[];const vis=e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth&&!e.closest('[hidden]')};
   document.querySelectorAll('.view.on button, .cempty button, .sheet.on button').forEach(b=>{if(!vis(b)||b.closest('.leaflet-container,.maplibregl-map'))return;if(b.scrollWidth>b.clientWidth+2)out.push('afgeknipt: '+(b.id||b.textContent.trim().slice(0,20)))});
   document.querySelectorAll('.cempty').forEach(c=>{const k=[...c.children].filter(vis).map(e=>e.getBoundingClientRect());for(let i=0;i<k.length;i++)for(let j=i+1;j<k.length;j++){const a=k[i],b=k[j];if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)out.push('overlap in lege-kaart-pil')}});return out});
   if(r.length){bad+=r.length;console.log('✗ uitlijning',lbl,r)}else console.log('✓ uitlijning',lbl)};
 await pg.evaluate(()=>location.hash='kaart');await w(800);await pg.evaluate(()=>window.__t78&&__t78.view(56.0,3.0,13));await w(1500);
 if(!await pg.evaluate(()=>!!document.querySelector('.cempty'))){bad++;console.log('✗ lege-kaart-pil ontbreekt')}await clip('lege kaart');
 for(const s of ['ontdek','plannen'])await (async()=>{await pg.evaluate(h=>location.hash=h,s);await w(900);await clip(s)})();
 // Heen-en-terug (Jonah): geen doodlopende stukjes in lussen, ook niet aan de start
 const sp=await pg.evaluate(()=>{const mk=segs=>{const L=[];for(const[a,b,n]of segs)for(let i=0;i<n;i++)L.push([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,0]);L.push(segs[segs.length-1][1].concat(0));return L};
   const A=[50,4],B=[50,4.014],C=[50.009,4.014],D=[50.009,4],Bx=[49.9973,4.014],S=[49.997,4];
   const mid=__deSpur(mk([[A,B,40],[B,Bx,12],[Bx,B,12],[B,C,40],[C,D,40],[D,A,40]]));
   const st=__deSpur(mk([[S,A,12],[A,B,40],[B,C,40],[C,D,40],[D,A,40],[A,S,12]]));
   const ok=__deSpur(mk([[A,B,40],[B,C,40],[C,D,40],[D,A,40]]));
   return{mid:mid.cut,st:st.cut,stOpen:Math.round(Math.hypot((st.pts[0][0]-S[0])*111.2,(st.pts[0][1]-S[1])*71.5)*1000),ok:ok.cut}});
 if(sp.mid<.5||sp.st<.5||sp.stOpen<250||sp.ok>0){bad++;console.log('✗ heen-en-terug niet weg',sp)}else console.log('✓ heen-en-terug: midden en start opgeruimd');
 // een kaart sluiten terwijl ze nog zoomt gaf een kwart seconde later een fout, die in de planner het foutscherm opende
 await pg.evaluate(async()=>{location.hash='plannen';await new Promise(r=>setTimeout(r,900));for(let i=0;i<4;i++){const d=document.createElement('div');d.style.cssText='position:fixed;left:0;top:0;width:300px;height:300px';document.body.appendChild(d);const m=L.map(d).setView([50,5],10);await new Promise(r=>setTimeout(r,60));m.setView([50,5],12);await new Promise(r=>setTimeout(r,40+i*40));__sluit(m);d.remove();await new Promise(r=>setTimeout(r,400))}});console.log(errs.length?'✗ kaartfout':'✓ kaart sluiten tijdens het zoomen');
 if(errs.length){console.log('JS-fouten:',errs);bad+=errs.length}
 await b.close();console.log(bad?`${bad} problemen`:'Alle knoppen bereikbaar');process.exit(bad?1:0)})();
