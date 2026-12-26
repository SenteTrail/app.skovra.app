// Sente kaarttest (Jonah 2026-12-20: "max 6 routes in beeld, overal, op elk zoomniveau" en "niks mag over niks komen").
// Bezoekt veel plekken in Europa op veel zoomniveaus, met de lichte kaart (Leaflet) en de 3D-kaart (MapLibre).
// Faalt als er meer dan 6 sporen (+ de gekozen route) tegelijk getoond worden, als bellen elkaar of de knoppen overlappen,
// als een tik op de grootste bel tot een kluwen sporen leidt, of als een tik op een route niet de hele route mooi in beeld brengt.
// Gebruik: node src/tests/maptest.js http://localhost:8777/test.html
const p=require(process.env.PP||'puppeteer-core');
const BASE=process.argv[2]||'http://localhost:8777/test.html';
const w=ms=>new Promise(r=>setTimeout(r,ms));
const ZOOMS=[5,7,9,11,12,13,15];const MAXT=7;
const MINSTYLE=JSON.stringify({version:8,sources:{},layers:[{id:'bg',type:'background',paint:{'background-color':'#0f1b15'}}]});
(async()=>{const b=await p.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});let bad=[];
 for(const mode of ['licht','3D']){const pg=await b.newPage();
  await pg.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await pg.evaluateOnNewDocument(()=>{try{localStorage.setItem('trail.gps.asked','true')}catch{}});
  await pg.setRequestInterception(true);
  pg.on('request',r=>{const u=r.url();if(/openfreemap\.org\/styles\//.test(u))return r.respond({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:MINSTYLE});if(!/^http:\/\/localhost/.test(u))return r.abort();r.continue()});
  pg.on('pageerror',e=>console.log('JS',String(e.message).slice(0,200)));await pg.goto(BASE+(mode==='3D'?(BASE.includes('?')?'&':'?')+'remote':''),{waitUntil:'domcontentloaded'});await w(mode==='3D'?6000:3500);
  const ml=await pg.evaluate(()=>!!(window.__ml&&__ml().ml));if(mode==='3D'&&!ml){console.log('  (3D-kaart niet beschikbaar in deze browser, overgeslagen)');await pg.close();continue}
  const places=(await pg.evaluate(()=>__t78.places())).slice(0,18);let n=0,maxSeen=0;
  for(const [la,lo] of places)for(const z of ZOOMS){await pg.evaluate((a,b2,z)=>__t78.view(a,b2,z),la,lo,z);await w(mode==='3D'?1600:650);n++;
   const chk=()=>pg.evaluate(()=>{const t=__t78.trk();const U=[...document.querySelectorAll('#fab button,#plnbig,#car .cc,#car .cempty,.topbar .sbar,#kinst,#fuit')].map(e=>e.getBoundingClientRect()).filter(x=>x.width);
     const live=[...document.querySelectorAll('#map .clu')].filter(e=>!e.classList.contains('mkout')&&!e.closest('.mkout')).map(e=>e.getBoundingClientRect()).filter(x=>x.width&&x.bottom>0&&x.top<innerHeight&&x.right>0&&x.left<innerWidth);
     // bellen zijn rond: vergelijk middelpunten (rechthoeken van schuin naast elkaar liggende cirkels raken elkaar wel, de cirkels niet)
     const C=r=>({x:r.left+r.width/2,y:r.top+r.height/2,r:r.width/2}),cc=(a,c)=>{a=C(a);c=C(c);return Math.hypot(a.x-c.x,a.y-c.y)<a.r+c.r-2},
       cr=(a,u)=>{a=C(a);const nx=Math.max(u.left,Math.min(a.x,u.right)),ny=Math.max(u.top,Math.min(a.y,u.bottom));return Math.hypot(a.x-nx,a.y-ny)<a.r-2};let bo=0,uo=0;
     for(let i=0;i<live.length;i++){for(let j=i+1;j<live.length;j++)if(cc(live[i],live[j]))bo++;{const h=U.find(u=>cr(live[i],u));if(h){uo++;window.__uo=[live[i].left,live[i].top,h.left,h.top,h.width,h.height].map(Math.round)}}}
     const sbr=document.querySelector('.topbar .sbar')?.getBoundingClientRect(),eb=live.filter(r=>r.left<-1||r.right>innerWidth+1||(sbr&&sbr.width&&r.top<sbr.top-1)).length;const lc=__t78.lc();return{eb,t:t.n,d:t.drawn,bo,uo,nb:live.length,same:lc.length>=2&&new Set(lc).size<lc.length,lc}});
   let r=await chk();for(let k=0;k<2&&(r.bo||r.uo||r.eb||r.same);k++){await w(1500);r=await chk()}// alleen een blijvende fout telt (niet midden in een animatie of terwijl routes nog laden)
   maxSeen=Math.max(maxSeen,r.t);
   if(r.t>MAXT)bad.push(`${mode} ${la.toFixed(2)},${lo.toFixed(2)} z${z}: ${r.t} sporen tegelijk`);
   if(r.same)bad.push(`${mode} ${la.toFixed(2)},${lo.toFixed(2)} z${z}: ${r.lc.length} routes met dezelfde kleur (${r.lc.join(' ')})`);
   if(r.eb)bad.push(`${mode} ${la.toFixed(2)},${lo.toFixed(2)} z${z}: ${r.eb} bel(len) half buiten beeld of onder de statusbalk`);
   if(r.bo)bad.push(`${mode} ${la.toFixed(2)},${lo.toFixed(2)} z${z}: ${r.bo}x bellen over elkaar`);
   if(r.uo)bad.push(`${mode} ${la.toFixed(2)},${lo.toFixed(2)} z${z}: bel onder een knop `+await pg.evaluate(()=>JSON.stringify(window.__uo)))}
  // tik op de grootste bel (zoals Jonah in de Veluwe): nooit een kluwen
  for(const [la,lo] of places.slice(0,8)){await pg.evaluate((a,b2)=>__t78.view(a,b2,8),la,lo);await w(900);const nb=await pg.evaluate(()=>__t78.big());if(!nb)continue;await w(1600);
   const t=await pg.evaluate(()=>__t78.trk().n);if(t>MAXT)bad.push(`${mode} tik op bel (${nb}) bij ${la.toFixed(2)},${lo.toFixed(2)}: ${t} sporen`)}
  // tik op een route: hele route mooi in beeld
  const ids=await pg.evaluate(()=>[...document.querySelectorAll('[data-cid]')].slice(0,1).map(e=>e.dataset.cid));
  for(const [la,lo] of places.slice(0,6)){await pg.evaluate((a,b2)=>__t78.view(a,b2,9),la,lo);await w(900);
   const id=await pg.evaluate(()=>document.querySelector('[data-cid]')?.dataset.cid);if(!id)continue;await pg.evaluate(id=>__t78.sel(id),id);await w(1500);
   const f=await pg.evaluate(id=>__t78.fill(id),id);if(!f.inv||f.fr<.45)bad.push(`${mode} tik op route ${id}: niet mooi in beeld (vult ${Math.round(f.fr*100)}%)`)
   await pg.evaluate(()=>{selId=null})}
  console.log(`  ${mode}${ml?' (MapLibre)':''}: ${n} standen bekeken, max ${maxSeen} sporen tegelijk`);await pg.close()}
 await b.close();if(bad.length){console.log('✗ kaarttest faalt:\n   '+[...new Set(bad)].slice(0,15).join('\n   '));process.exit(1)}console.log('Kaart ok: max 6 sporen, elk een eigen kleur, geen bellen over elkaar, tik op route toont hele route')})();
