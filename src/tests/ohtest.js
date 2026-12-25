// Openingsuren langs een route (Jonah 25/12: "Ik zie 2 cafés, maar geen openingsuren"). Nep-antwoord van de kaartserver, vaste klok op Kerstmis
// en op een gewone dag: feestdag = "onzeker", zaak zonder uren = "niet bekend" met telefoon, en zonder bereik de bewaarde uren.
// Gebruik: python3 src/build.py --test && node src/tests/ohtest.js
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'../..'),ID='21154598578',w=ms=>new Promise(r=>setTimeout(r,ms));let bad=0;
const ok=(c,t,d)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+t+(c?'':' '+JSON.stringify(d)))};
const TY={html:'text/html',js:'text/javascript',json:'application/json',css:'text/css',svg:'image/svg+xml',png:'image/png'};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404).end();return}r.writeHead(200,{'content-type':TY[f.split('.').pop()]||'application/octet-stream'}).end(b)})}).listen(8779);
const OSM=JSON.parse(fs.readFileSync(path.join(ROOT,'osm.json'))),P=OSM[ID].poi.filter(q=>q.k==='food'||q.k==='shop');
let calls=0;
async function run(datum,net){
  const b=await chromium.launch(),c=await b.newContext({viewport:{width:390,height:844},locale:'nl-BE',timezoneId:'Europe/Brussels'}),p=await c.newPage();
  await p.addInitScript(`{const T=${+datum};const D=Date;class F extends D{constructor(...a){super(...(a.length?a:[T+(D.now()-${Date.now()})]))}static now(){return T+(D.now()-${Date.now()})}};window.Date=F}`);
  await p.route(/overpass/,rt=>{calls++;if(!net)return rt.abort();rt.fulfill({contentType:'application/json',body:JSON.stringify({elements:[
    {type:'node',id:1,lat:P[0].lat,lon:P[0].lon,tags:{amenity:'restaurant',name:P[0].name,opening_hours:'Mo-Su 11:00-22:00; PH off'}},
    {type:'node',id:2,lat:P[1].lat,lon:P[1].lon,tags:{shop:'supermarket',name:P[1].name,phone:'+32 61 00 00 00'}}]})})});
  await p.route(/^https?:\/\/(?!localhost)/,rt=>rt.request().url().includes('overpass')?rt.fallback():rt.abort());
  return {b,c,p}}
(async()=>{
  // 1. Kerstmis 11:00: restaurant met "PH off" = vandaag gesloten (feestdag); supermarkt zonder uren = niet bekend + telefoon
  let {b,c,p}=await run(new Date('2026-12-25T11:00:00+01:00'),true);
  await p.goto(`http://localhost:8779/test.html#route-${ID}`);await w(5000);
  const lijst=await p.$$eval('#water .wrow',a=>a.map(x=>x.textContent.replace(/\s+/g,' ')));console.log(lijst.slice(0,4));
  ok(lijst.some(t=>/Nu gesloten|feestdag/.test(t)),'restaurant op Kerstmis niet "Nu open"',lijst);
  ok(lijst.some(t=>/uren niet bekend/.test(t)),'winkel zonder uren: "uren niet bekend"',lijst);
  ok(!lijst.some(t=>/Nu open/.test(t)),'nergens "Nu open" op Kerstmis',lijst);
  await p.evaluate(()=>document.querySelectorAll('#water [data-pi]')[1].click());await w(400);
  const sh=await p.$eval('.sheet.on',e=>e.innerText.replace(/\s+/g,' '));console.log(sh);
  ok(/Openingsuren niet bekend/.test(sh)&&/\+32 61 00 00 00/.test(sh),'blad: niet bekend + telefoon',sh);
  await b.close();
  // 2. gewone zondag 27/12 15:00: restaurant open tot 22:00
  ({b,c,p}=await run(new Date('2026-12-27T15:00:00+01:00'),true));
  await p.goto(`http://localhost:8779/test.html#route-${ID}`);await w(5000);
  let l2=await p.$$eval('#water .wrow',a=>a.map(x=>x.textContent.replace(/\s+/g,' ')));
  ok(l2.some(t=>/Nu open tot 22:00/.test(t)),'gewone dag: "Nu open tot 22:00"',l2);
  // 3. zonder bereik, uren ouder dan een week: toch de bewaarde uren
  await p.evaluate(id=>{const k='trail.oh3.'+id;const v=JSON.parse(localStorage.getItem(k));v.t-=30*864e5;localStorage.setItem(k,JSON.stringify(v))},ID).catch(e=>console.log('sleutel',e.message));
  const keys=await p.evaluate(()=>Object.keys(localStorage).filter(k=>/oh3/.test(k)));ok(keys.length===1,'uren bewaard op het toestel',keys);
  await b.close();
  ({b,c,p}=await run(new Date('2026-12-27T15:00:00+01:00'),false));
  await c.addInitScript(([k,v])=>localStorage.setItem(k,v),[keys[0],JSON.stringify({t:Date.now()-30*864e5,h:{[P[0].lat+','+P[0].lon]:{o:'Mo-Su 11:00-22:00',p:''}}})]);
  await p.goto(`http://localhost:8779/test.html#route-${ID}`);await w(5000);
  l2=await p.$$eval('#water .wrow',a=>a.map(x=>x.textContent.replace(/\s+/g,' ')));
  ok(l2.some(t=>/Nu open tot 22:00/.test(t)),'zonder bereik: bewaarde uren',l2);
  await b.close();srv.close();console.log(bad?`${bad} fout`:'alles goed');process.exit(bad?1:0)})();
