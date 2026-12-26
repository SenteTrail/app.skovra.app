// Kaartmenu: elke knop doet wat er staat (Jonah 26/12: "Parking staat uit en toch blijft het op de kaart, test alle filters ineens").
// Op de lichte kaart (Leaflet) en de vloeiende (MapLibre): elke soort punt uit en aan, na zoomen, na een andere kaartstijl en na een herstart.
// Gebruik: node src/tests/filtertest.js http://localhost:8777/test.html
const p=require(process.env.PP||'puppeteer-core');
const BASE=process.argv[2]||'http://localhost:8777/test.html',w=ms=>new Promise(r=>setTimeout(r,ms));
const VEC=JSON.stringify({version:8,glyphs:'https://tiles.openfreemap.org/f/{fontstack}/{range}.pbf',sources:{o:{type:'vector',tiles:['https://tiles.openfreemap.org/planet/x/{z}/{x}/{y}.pbf'],maxzoom:14}},layers:[{id:'bg',type:'background',paint:{'background-color':'#0f1b15'}},{id:'eigen-p',type:'symbol',source:'o','source-layer':'poi',layout:{'text-field':'P'}}]});
const SOORT={park:'Parking',wc:'Toilet',view:'Uitzichtpunt|Waterval',bus:'Bushalte',trein:'Treinstation',sleep:'Camping'};
(async()=>{const b=await p.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});let bad=0;
 const ok=(c,t,x)=>{console.log((c?'✓ ':'✗ ')+t+(c||x===undefined?'':'  '+JSON.stringify(x)));if(!c)bad++};
 const start=async vol=>{const pg=await b.newPage();await pg.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await pg.evaluateOnNewDocument(()=>{try{if(!localStorage.getItem('ft')){localStorage.clear();localStorage.setItem('ft','1')}localStorage.setItem('trail.gps.asked','true')}catch{}});await pg.setRequestInterception(true);
  pg.on('request',r=>{const u=r.url(),h={'access-control-allow-origin':'*'};if(/openfreemap\.org\/styles\//.test(u))return r.respond({status:200,contentType:'application/json',headers:h,body:VEC});if(!/^http:\/\/localhost/.test(u))return r.abort();r.continue()});
  pg.on('pageerror',e=>ok(false,'geen fout in de app',String(e.message).slice(0,200)));
  await pg.goto(BASE+(vol?(BASE.includes('?')?'&':'?')+'remote':''),{waitUntil:'domcontentloaded'});await w(vol?6000:3000);return pg};
 const naar=async(pg,z,la=50.43,lo=6.03)=>{await pg.evaluate((a,b,z)=>__t78.view(a,b,z),la,lo,z);await w(900)};
 const open=pg=>pg.evaluate(()=>{const l=document.getElementById('lsheet');if(l.hidden)document.getElementById('lyr').click()});
 const tik=async(pg,k)=>{await pg.evaluate(k=>document.querySelector('[data-pc="'+k+'"]').click(),k);await w(450)};
 const tel=pg=>pg.evaluate(()=>{const o={};document.querySelectorAll('#map .tpoi2').forEach(i=>o[i.alt]=(o[i.alt]||0)+1);return o});
 const som=(o,re)=>Object.entries(o).filter(([k])=>new RegExp('^('+re+')$').test(k)).reduce((s,[,n])=>s+n,0),alles=o=>Object.values(o).reduce((a,b)=>a+b,0);
 try{ // lichte kaart
  let pg=await start(false);await naar(pg,15);await open(pg);const t0=await tel(pg),ks=await pg.evaluate(()=>[...document.querySelectorAll('[data-pc]')].map(e=>e.dataset.pc));
  ok(som(t0,'Parking')>0,'licht: er staan parkings op de kaart',t0);ok(ks.length===6&&ks.every(k=>SOORT[k]),'licht: enkel knoppen voor punten die deze kaart heeft',ks);
  for(const k of ks){await tik(pg,k);const t=await tel(pg);ok(!som(t,SOORT[k]),'licht: '+k+' uit = weg',t);
   ok(!som(await(await naar(pg,16),tel(pg)),SOORT[k]),'licht: '+k+' blijft weg na inzoomen');await naar(pg,15);await tik(pg,k);await w(300);const u=await tel(pg);ok(JSON.stringify(u)===JSON.stringify(t0)||alles(u)===alles(t0),'licht: '+k+' weer aan = terug',[t0,u])}
  await tik(pg,'park');for(const s of['topo','sat','donker']){await pg.evaluate(s=>document.querySelector('[data-base="'+s+'"]').click(),s);await w(700);ok(!som(await tel(pg),'Parking'),'licht: parking blijft weg op '+s)}
  await pg.reload({waitUntil:'domcontentloaded'});await w(3000);await naar(pg,15);await open(pg);let t=await tel(pg);ok(!som(t,'Parking')&&alles(t)>0,'licht: parking blijft weg na een herstart',t);
  for(const k of ks)if(k!=='park')await tik(pg,k);ok(!alles(await tel(pg)),'licht: alles uit = geen enkel punt',await tel(pg));
  const race=()=>pg.evaluate(()=>[document.getElementById('lrace').getAttribute('aria-pressed'),JSON.parse(localStorage.getItem('trail.races.on'))]);const r0=await race();await pg.evaluate(()=>document.getElementById('lrace').click());const r1=await race();ok(r0[0]!==r1[0]&&String(r1[1])===r1[0],'wedstrijden: knop en keuze gelijk',[r0,r1]);
  await naar(pg,9,50.43,6.03);await w(300);const rn=()=>pg.evaluate(()=>document.querySelectorAll('#map .rpin').length);const n1=await rn();await pg.evaluate(()=>document.getElementById('lrace').click());await w(400);const n2=await rn();ok(n1===0&&n2>0,'wedstrijden uit = vlaggen weg, aan = terug',[n1,n2]);
  const pz=()=>pg.evaluate(()=>document.getElementById('chippaths').getAttribute('aria-pressed')+' '+localStorage.getItem('trail.paths.on2'));const q0=await pz();await pg.evaluate(()=>document.getElementById('chippaths').click());const q1=await pz();ok(q0.split(' ')[0]!==q1.split(' ')[0]&&q1.split(' ')[0]===q1.split(' ')[1],'paden in kleur: knop en keuze gelijk',[q0,q1]);await pg.close();
  // vloeiende kaart
  {const pp=await b.newPage();await pp.goto(BASE,{waitUntil:'domcontentloaded'});await pp.evaluate(()=>{localStorage.clear();});await pp.close()}
  pg=await start(true);if(!await pg.evaluate(()=>!!(window.__ml&&__ml().ml))){console.log('  (vloeiende kaart niet beschikbaar, overgeslagen)')}
  else{await naar(pg,15);await open(pg);await w(800);const F=()=>pg.evaluate(()=>__ml().punten),f0=await F(),kv=await pg.evaluate(()=>[...document.querySelectorAll('[data-pc]')].map(e=>e.dataset.pc));ok(f0&&f0.op&&kv.length===13,'vloeiend: 13 soorten punten',[kv,f0]);
   ok(f0.eigen==='none','vloeiend: iconen van de basiskaart zelf zijn weg',f0.eigen);
   for(const k of kv){await tik(pg,k);const f=await F(),n=f0.op[2][1].length,m=f.op[2][1].length;ok(m<n&&(k!=='view'||!JSON.stringify(f.tl).includes('fall')),'vloeiend: '+k+' uit = weg uit de kaart',f);await tik(pg,k)}
   await tik(pg,'park');await pg.evaluate(()=>document.querySelector('[data-base="topo"]').click());await w(2500);let f=await F();ok(f.op&&!JSON.stringify(f.op).includes('parking'),'vloeiend: parking blijft weg op topo',f);
   await pg.reload({waitUntil:'domcontentloaded'});await w(6000);f=await F();ok(f.op&&!JSON.stringify(f.op).includes('parking'),'vloeiend: parking blijft weg na een herstart',f);
   const z=['pk','pc','pl','pt'],v=()=>pg.evaluate(()=>__ml().paden);await open(pg);const v0=await v();await pg.evaluate(()=>document.getElementById('chippaths').click());const v1=await v();ok(v0!==v1,'vloeiend: paden in kleur gaan aan en uit',[v0,v1])}
 }catch(e){bad++;console.log('✗ test liep vast:',String(e.stack).slice(0,500))}
 await b.close();console.log(bad?bad+' problemen':'Elke knop van het kaartmenu doet wat er staat');process.exit(bad?1:0)})();
