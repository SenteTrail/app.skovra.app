// Planner op echte paden (OpenStreetMap via OpenFreeMap, rond het centrum van Willebroek; gegevens in data/paden.json.gz).
// Bewaakt: lussen gaan eerst over trail, zitten dicht bij de gevraagde afstand, lopen niet heen en terug, en elk punt ligt op een
// pad dat in de kaart staat. En in de app: een punt bijzetten is meteen klaar, ook als de routeserver traag is.
// Gebruik: node src/tests/padtest.js [http://localhost:8777/test.html]   (zonder adres enkel het rekenwerk)
const fs=require('fs'),path=require('path'),Z=require('zlib');const T=JSON.parse(Z.gunzipSync(fs.readFileSync(path.join(__dirname,'data/paden.json.gz'))));
const buf=k=>new Uint8Array(Buffer.from(T[k],'base64'));let bad=0;const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(x!=null?' · '+x:''));if(!c)bad++};
const P=require('../pad.js')(),ST=[51.060,4.360],hv=(a,b)=>Math.hypot((a[0]-b[0])*110.57,(a[1]-b[1])*111.32*Math.cos(a[0]*Math.PI/180));
const uit=process.argv[2];
(async()=>{
  for(const [D,min] of[[15,.62],[21,.58]]){let K=[];const n=Math.round(D*1.9);while(K.length<n){const w=P.grow(K,ST,D,Math.min(12,n-K.length));w.forEach(k=>{if(T[k])P.addTile(...k.split('_').map(Number),buf(k))});K.push(...w)}
    const us=[],af=[],te=[];let los=0,ver=0;for(let s=1;s<=5;s++){const r=await P.loops(K,ST,D,{seed:s,ms:9000}),b=r.L[0];us.push(b.u);af.push(Math.abs(b.d-D)/D);te.push(b.rt);ver+=r.L.length>=3?0:1;
      // elk stuk van de lus moet op een weg uit de kaart liggen
      const g=P.net(K);for(let i=1;i<b.pts.length;i++){const m=[(b.pts[i][0]+b.pts[i-1][0])/2,(b.pts[i][1]+b.pts[i-1][1])/2];if(!P.snap(g,m,3))los++}
      if(hv(b.pts[0],b.pts[b.pts.length-1])>.02)los++}
    const gm=a=>a.reduce((x,y)=>x+y,0)/a.length;
    ok(gm(us)>=min,`${D} km: gemiddeld minstens ${Math.round(min*100)}% onverhard (vóór deze planner 50 tot 65%)`,Math.round(gm(us)*100)+'%');ok(Math.max(...af)<=.05,`${D} km: hooguit 5% naast de gevraagde afstand`,(Math.max(...af)*100).toFixed(1)+'%');
    ok(Math.max(...te)<=.12,`${D} km: geen heen-en-terug`,(Math.max(...te)*100).toFixed(0)+'%');ok(!los,`${D} km: elk stuk ligt op een pad uit de kaart en de lus sluit`,los);ok(!ver,`${D} km: telkens minstens 3 verschillende lussen`)}
  const K=Object.keys(T),t0=Date.now();P.net(K);let mx=0;for(const b of[[51.0625,4.3640],[51.0550,4.3520],[51.0700,4.3600]]){const t=Date.now(),r=P.route(K,ST,b);mx=Math.max(mx,Date.now()-t);ok(r&&r.len>=hv(ST,b)*950&&r.len<hv(ST,b)*3000,'route tussen twee punten bestaat en is geen omweg',r&&Math.round(r.len)+' m')}ok(mx<400,'een stuk berekenen gaat snel',mx+' ms');
  if(uit){const {default:pp}=await import('puppeteer-core').catch(()=>({default:require('puppeteer-core')}));const br=await pp.launch({executablePath:process.env.CHROME||'/opt/pw-browsers/chromium',args:['--no-sandbox']});const pg=await br.newPage();await pg.setViewport({width:393,height:852,isMobile:true,hasTouch:true});
    let server=0;await pg.setRequestInterception(true);const H={'access-control-allow-origin':'*'};pg.on('request',r=>{const u=r.url();if(/^(http:\/\/localhost|data:|blob:)/.test(u))return r.continue();
      if(/openfreemap\.org\/styles/.test(u))return r.respond({headers:H,contentType:'application/json',body:JSON.stringify({version:8,sources:{o:{type:'vector',tiles:['https://tiles.openfreemap.org/planet/t/{z}/{x}/{y}.pbf'],maxzoom:14}},layers:[{id:'b',type:'background',paint:{'background-color':'#eee'}}]})});
      const m=u.match(/planet\/t\/14\/(\d+)\/(\d+)\.pbf/);if(m)return T[m[1]+'_'+m[2]]?r.respond({headers:H,contentType:'application/x-protobuf',body:Buffer.from(T[m[1]+'_'+m[2]],'base64')}):r.respond({status:404,headers:H,body:''});
      if(/brouter/.test(u)){server++;return}// de routeserver antwoordt nooit: tekenen en lussen moeten zonder kunnen
      r.abort()});
    await pg.evaluateOnNewDocument(()=>{for(const[k,v]of Object.entries({lang:'nl','plan.km':15,'plan.mode':'draw','ses.n':1,'ibar.until':9e15,'me.lvl':2,'plan.draft':null}))localStorage.setItem('trail.'+k,JSON.stringify(v))});
    const fout=[];pg.on('pageerror',e=>fout.push(e.message));await pg.goto(uit+'?remote#plannen',{waitUntil:'domcontentloaded'});await new Promise(r=>setTimeout(r,3500));
    await pg.evaluate(()=>{__pmap().setView([51.060,4.360],15,{animate:false})});await new Promise(r=>setTimeout(r,2500));
    const tap=(la,lo)=>pg.evaluate(async(la,lo)=>{const t=performance.now();__pmap().fire('click',{latlng:L.latLng(la,lo)});const voor=document.getElementById('pdist').textContent;while(__plan().legs.some(l=>l.pend)&&performance.now()-t<9000)await new Promise(r=>setTimeout(r,5));const l=__plan().legs[__plan().legs.length-1];return{ms:Math.round(performance.now()-t),voor,na:document.getElementById('pdist').textContent,loc:!!(l&&l.loc),off:!!(l&&l.off)}},la,lo);
    await tap(51.060,4.360);const a=await tap(51.0618,4.3632),b=await tap(51.0650,4.3560);
    ok(a.loc&&b.loc&&a.ms<1000&&b.ms<1000,'tekenen: een punt bijzetten is klaar onder 1 seconde, ook als de routeserver niet antwoordt',a.ms+' en '+b.ms+' ms');ok(/≈/.test(a.voor)&&!/≈/.test(a.na),'zolang er gerekend wordt staat er "ongeveer" bij de afstand',a.voor+' → '+a.na);
    const lus=await pg.evaluate(async()=>{document.getElementById('pm-disc').click();const t=performance.now();__pmap().fire('click',{latlng:L.latLng(51.060,4.360)});while(!document.querySelector('.dopt b')&&performance.now()-t<20000)await new Promise(r=>setTimeout(r,20));const ms=Math.round(performance.now()-t);await new Promise(r=>setTimeout(r,900));
      const q=__plan().legs[0].pts,m=__pmap(),n=document.querySelector('#v-plan .nbot').getBoundingClientRect(),v=document.getElementById('v-plan').getBoundingClientRect(),mode=document.querySelector('#v-plan .pmode').getBoundingClientRect(),X=q.map(p=>m.latLngToContainerPoint([p[0],p[1]])),x0=Math.min(...X.map(p=>p.x)),x1=Math.max(...X.map(p=>p.x)),y0=Math.min(...X.map(p=>p.y)),y1=Math.max(...X.map(p=>p.y));
      return{ms,k:[...document.querySelectorAll('[data-o]')].map(b=>b.innerText.replace(/\n/g,' ')),vrij:y0>=mode.bottom-v.top&&y1<=n.top-v.top&&x0>=0&&x1<=v.width,vul:Math.max((x1-x0)/v.width,(y1-y0)/(n.top-mode.bottom))}});
    ok(lus.k.length===3&&lus.ms<15000,'lussen komen er zonder routeserver',lus.ms+' ms');ok(/Meest trail/.test(lus.k[0]||''),'de lus met de meeste trail staat vooraan',lus.k.join(' | '));
    const pc=lus.k.map(x=>+(x.match(/(\d+)% onverhard/)||[])[1]);ok(pc[0]===Math.max(...pc),'"Meest trail" klopt met de percentages',pc.join(', '));ok(lus.vrij&&lus.vul>.7,'de lus vult het vrije stuk kaart en zit niet onder het paneel',Math.round(lus.vul*100)+'%');
    ok(!fout.length,'geen fouten in de app',fout[0]);await br.close()}
  console.log(bad?`${bad} fout(en)`:'alles goed');process.exit(bad?1:0)})();
