// Sente vertaaltest (Jonah 2026-12-20: app in NL, FR, EN, DE). Opent elk scherm in het Frans, Engels en Duits en faalt
// als er nog Nederlandse tekst zichtbaar is (knoppen, titels, placeholders, meldingen). Namen van routes, plaatsen en
// wedstrijden blijven zoals ze zijn. Ontbrekende vertaling toevoegen in src/i18n.js (sleutel = Nederlandse tekst, getallen = #).
// Gebruik: node src/tests/i18ntest.js http://localhost:8777/test.html
const p=require(process.env.PP||'puppeteer-core');
const BASE=process.argv[2]||'http://localhost:8777/test.html';
const w=ms=>new Promise(r=>setTimeout(r,ms));
const NLW=new Set(("het een van je jouw niet op met voor naar nog geen is zijn wordt lukte tik kies bewaar bewaard lus lussen paden pad kaart zoek "+
 "laden opnieuw meer minder alle wissen toon terug sluit sluiten deel delen jij hier waar hoe wat welke deze dit dat ook al zo om uit aan bij "+
 "maak plannen opname opnemen instellingen profiel lopers ontdek wedstrijden hoogtemeters afstand ondergrond onverhard verhard "+
 "gelopen gecheckt suggesties uitrusting veiligheid water bevoorrading weer drukte kies toevoegen verwijderen afmelden "+
 "locatie mijn eerst probeer lukt staat zet").split(" "));
const STATES=[
 ['kaart',pg=>pg.evaluate(()=>location.hash='kaart')],
 ['lagenmenu',pg=>pg.evaluate(()=>{location.hash='kaart';setTimeout(()=>document.getElementById('lbtn')?.click(),300)})],
 ['ontdek',pg=>pg.evaluate(()=>location.hash='ontdek')],
 ['bewaard',pg=>pg.evaluate(()=>location.hash='bewaard')],
 ['profiel',pg=>pg.evaluate(()=>location.hash='lopers')],['jij',pg=>pg.evaluate(()=>location.hash='jij')],
 ['planner',async pg=>{await pg.evaluate(()=>location.hash='plannen');await w(500);await pg.evaluate(()=>document.getElementById('pm-disc')?.click())}],
 ['tekenen',async pg=>{await pg.evaluate(()=>location.hash='plannen');await w(500);await pg.evaluate(()=>document.getElementById('pm-draw')?.click())}],
 ['loopprofiel',pg=>pg.evaluate(()=>{__pace.paceSet({man:null,mp:null});__pace.paceSheet();document.querySelector('#tsheet details').open=true})],
 ['tempovraag',pg=>pg.evaluate(()=>__pace.paceOnb())],
 ['opnemen',pg=>pg.evaluate(()=>location.hash='opnemen')],
 ['routepagina',pg=>pg.evaluate(()=>location.hash='route-'+(document.querySelector('[data-cid]')?.dataset.cid||''))],
 ['filters',pg=>pg.evaluate(()=>{location.hash='ontdek';setTimeout(()=>document.getElementById('lfbtn').click(),300)})],
];
const fs=require('fs'),path=require('path'),W0=path.join(__dirname,'../..'),DATA=[...['sug.json',...fs.readdirSync(path.join(W0,'sug')).map(f=>'sug/'+f)].filter(f=>f.endsWith('.json')).reduce((m,f)=>{const loop=(o,k)=>{if(typeof o==='string'){if((k==='warn'||k==='why')&&/ /.test(o)&&!/conditional|^Steile afdalingen/.test(o))m.set(o.replace(/\d+([.,:]\d+)*/g,'#'),o)}else if(Array.isArray(o))o.forEach(x=>loop(x,k));else if(o&&typeof o==='object')for(const q in o)loop(o[q],q)};loop(JSON.parse(fs.readFileSync(path.join(W0,f),'utf8')));return m},new Map()).values()];
(async()=>{const b=await p.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});const miss={};
 const NL=new Set();for(const lang of ['nl','fr','en','de']){const pg=await b.newPage();await pg.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await pg.evaluateOnNewDocument(l=>{try{localStorage.setItem('trail.gps.asked','true');localStorage.setItem('trail.lang',JSON.stringify(l))}catch{}},lang);
  await pg.setRequestInterception(true);pg.on('request',r=>/^http:\/\/localhost/.test(r.url())?r.continue():r.abort());
  await pg.goto(BASE);await w(3500);
  const names=new Set(await pg.evaluate(()=>window.__t78&&__t78.names?__t78.names():[]));
  for(const [name,go] of STATES){await pg.evaluate(()=>{document.querySelectorAll('.sheet.on').forEach(x=>x.id?x.classList.remove('on'):x.remove())});await go(pg);await w(1400);
   const t=await pg.evaluate(()=>{const out=[];const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=='hidden'&&r.bottom>0&&r.top<innerHeight};
    const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=tw.nextNode()){const x=n.nodeValue.replace(/\s+/g,' ').trim();if(!x)continue;const e=n.parentElement;if(!e||e.closest('script,style,svg,.maplibregl-ctrl-attrib,.leaflet-control-attribution,.leaflet-marker-pane,[translate=no]')||!vis(e))continue;out.push(x)}
    document.querySelectorAll('[placeholder],[aria-label]').forEach(e=>{if(!vis(e))return;['placeholder','aria-label'].forEach(a=>{const v=e.getAttribute(a);if(v)out.push(v.trim())})});return out});
   if(lang==='nl'){t.forEach(x=>NL.add(x));continue}
   for(const x of t){if(!NL.has(x)||names.has(x)||[...names].some(n=>n&&x.includes(n)&&x.length<n.length+20))continue;const ws=x.toLowerCase().split(/[^a-zà-ÿ]+/).filter(Boolean);
    if(ws.filter(v=>NLW.has(v)).length>=(ws.length<=2?1:2)){(miss[x]=miss[x]||new Set()).add(lang+':'+name)}}}
  // waarschuwingen en afsluitingen die in de routebestanden zelf staan: die komen op geen vast scherm voorbij
  if(lang!=='nl')for(const x of await pg.evaluate(L=>L.filter(x=>tr(x)===x),DATA))(miss[x]=miss[x]||new Set()).add(lang+':routebestand');
  await pg.close()}
 await b.close();const k=Object.keys(miss);
 if(k.length){console.log('✗ vertaling ontbreekt ('+k.length+'):');k.slice(0,40).forEach(x=>console.log('   "'+x+'"  ['+[...miss[x]].slice(0,3).join(', ')+']'));process.exit(1)}
 console.log('Vertalingen ok: FR, EN en DE op '+STATES.length+' schermen')})();
