// Sente lay-outtest (Jonah: "tekst loopt over, controleer overal"): elk scherm en venster op 360/375/390/430 px,
// met iets bredere tekst zoals op iPhone. Faalt als tekst in een knop afgeknipt is, of als bedieningselementen over elkaar liggen.
// Gebruik: node src/tests/layouttest.js http://localhost:8777/test.html
const p=require(process.env.PP||'puppeteer-core');
const BASE=process.argv[2]||'http://localhost:8777/test.html';
const WIDTHS=(process.env.WW||'320,360,375,390,430').split(',').map(Number);
const w=ms=>new Promise(r=>setTimeout(r,ms));
const STATES=[
 ['kaart',async pg=>{await pg.evaluate(()=>location.hash='kaart')}],
 ['lagenmenu',async pg=>{await pg.evaluate(()=>{location.hash='kaart';setTimeout(()=>document.getElementById('lbtn')?.click()||document.querySelector('[aria-label*="agen"]')?.click(),300)})}],
 ['lege kaart',async pg=>{await pg.evaluate(()=>{location.hash='kaart';setTimeout(()=>window.__t78&&__t78.view(56.0,3.0,13),300)})}],
 ['ontdek',async pg=>{await pg.evaluate(()=>location.hash='ontdek')}],
 ['bewaard',async pg=>{await pg.evaluate(()=>location.hash='bewaard')}],
 ['profiel',async pg=>{await pg.evaluate(()=>{location.hash='jij'});await w(600);await pg.evaluate(()=>{const p={id:'u1',name:'Jonah De Laet',region:'Antwerpen',bio:'Trail en ultra',created_at:'2026-01-01'};__profTest({id:'u1',identities:[]},p,{uid:'u1',profiles:[p],follows:[],runs:[],myRuns:[]});document.querySelector('[data-pt="act"]').click()})}],
 ['instellingen',async pg=>{await pg.evaluate(()=>{location.hash='jij'});await w(600);await pg.evaluate(()=>{const p={id:'u1',name:'Jonah',created_at:'2026-01-01'};__profTest({id:'u1',identities:[]},p,{uid:'u1',profiles:[p],follows:[],runs:[],myRuns:[]});document.getElementById('pset').click()})}],
 ['planner auto',async pg=>{await pg.evaluate(()=>location.hash='plannen');await w(500);await pg.evaluate(()=>document.getElementById('pm-disc').click())}],
 ['planner tekenen',async pg=>{await pg.evaluate(()=>location.hash='plannen');await w(500);await pg.evaluate(()=>document.getElementById('pm-draw').click())}],
 ['opnemen',async pg=>{await pg.evaluate(()=>location.hash='opnemen')}],
 ['routepagina',async pg=>{await pg.evaluate(()=>location.hash='route-'+(document.querySelector('[data-cid]')?.dataset.cid||''))}],
 ['delen',async pg=>{await pg.evaluate(()=>{location.hash='kaart';window.__shr&&__shr(0)})}],
];
(async()=>{const b=await p.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});let bad=0;
 for(const W of WIDTHS){const pg=await b.newPage();await pg.setViewport({width:W,height:W<=320?568:W<400?780:900,isMobile:true,hasTouch:true});
  await pg.setRequestInterception(true);pg.on('request',r=>{if(/supabase|openstreetmap|openfreemap|photon|open-meteo|overpass|arcgis|cartocdn|brouter/.test(r.url()))return r.abort();r.continue()});
  await pg.evaluateOnNewDocument(()=>{try{localStorage.setItem('trail.gps.asked','true')}catch{}
    addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='body *{letter-spacing:.025em}';document.head.appendChild(s)})});
  await pg.goto(BASE,{waitUntil:'domcontentloaded'});await w(3500);
  for(const [name,go] of STATES){await pg.evaluate(()=>{document.querySelectorAll('.sheet.on').forEach(x=>x.id?x.classList.remove('on'):x.remove());const l=document.getElementById('lsheet');if(l){l.hidden=true;document.body.classList.remove('lyopen')}});await go(pg);await w(1100);
   const res=await pg.evaluate(()=>{const out=[],vis=e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height||r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth)return null;if(e.closest('[hidden],.leaflet-container,.maplibregl-map,details:not([open])'))return null;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||+cs.opacity===0)return null;return r};
     const root=document.querySelector('.sheet.on')||document.querySelector('.view.on');if(!root)return out;
     const sel='button,a.btn,.chip,.pill,.pmode,.plegend,.pathst,.cempty,.ptools,#pback,.lvl,h1,h2';
     const els=[...root.querySelectorAll(sel)].concat(root.matches('.view')?[...document.querySelectorAll('#v-plan.on~* .x')]:[]).filter(e=>vis(e));
     const name=e=>(e.id?'#'+e.id:'')+(e.textContent||'').trim().replace(/\s+/g,' ').slice(0,22)||e.className;
     // afgeknipte tekst in knoppen
     els.forEach(e=>{if(e.matches('button,a.btn,.chip,.pill')&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflowX!=='auto')out.push('afgeknipt: '+name(e))});
     // overlap tussen elementen (niet in elkaar, niet in dezelfde horizontale scrolrij)
     const scr=e=>{let x=e.parentElement;while(x&&x!==document.body){const o=getComputedStyle(x).overflowX;if((o==='auto'||o==='scroll')&&x.scrollWidth>x.clientWidth)return x;x=x.parentElement}return null};
     for(let i=0;i<els.length;i++)for(let j=i+1;j<els.length;j++){const a=els[i],c=els[j];if(a.contains(c)||c.contains(a))continue;if(!!a.closest('.sticky')!==!!c.closest('.sticky'))continue;const s1=scr(a),s2=scr(c);if(s1&&s1===s2)continue;
       const A=vis(a),B=vis(c),ix=Math.min(A.right,B.right)-Math.max(A.left,B.left),iy=Math.min(A.bottom,B.bottom)-Math.max(A.top,B.top);if(ix>3&&iy>3){
         // alleen echt zichtbaar overlappen telt: het bovenste element in het overlapgebied moet bij een van beide horen
         const t=document.elementFromPoint(Math.max(A.left,B.left)+ix/2,Math.max(A.top,B.top)+iy/2);if(t&&(a.contains(t)||c.contains(t)))out.push('overlap: '+name(a)+' ↔ '+name(c))}}
     return [...new Set(out)]});
   if(res.length){bad+=res.length;console.log('✗',W+'px',name,res)}}
  await pg.close()}
 await b.close();console.log(bad?`${bad} lay-outproblemen`:'Lay-out ok op '+WIDTHS.join(', ')+' px');process.exit(bad?1:0)})();
