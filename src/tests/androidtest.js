// Sente Android-test (Jonah 2026-12-20: "kunnen we Android niet beter testen"). Draait bij elke release; faalt = geen release.
// Emuleert Android-toestellen (Samsung/Pixel, Android-user-agent, hoge pixeldichtheid, trage CPU, weinig geheugen) in Chrome,
// zowel met de lichte kaart (Leaflet) als met de 3D-kaart (MapLibre/WebGL, zoals live). Faalt bij: tab-crash, JS-fout,
// leeg scherm, te veel geheugen, of een scherm dat niet opent. Zoomt ook herhaald in en uit (daar crashte het op Android).
// Gebruik: node src/tests/androidtest.js http://localhost:8777/test.html
const p=require(process.env.PP||'puppeteer-core');
const BASE=process.argv[2]||'http://localhost:8777/test.html';
const w=ms=>new Promise(r=>setTimeout(r,ms));
const UA=m=>`Mozilla/5.0 (Linux; Android 14; ${m}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36`;
const DEV=[
 {n:'Samsung Galaxy A15 (2 GB, traag)',m:'SM-A155F',w:360,h:800,d:2.25,mem:2,cpu:6},
 {n:'Samsung Galaxy S23',m:'SM-S911B',w:360,h:780,d:3,mem:8,cpu:3},
 {n:'Google Pixel 7',m:'Pixel 7',w:412,h:915,d:2.625,mem:8,cpu:3},
];
const MINSTYLE=JSON.stringify({version:8,sources:{},layers:[{id:'bg',type:'background',paint:{'background-color':'#0f1b15'}}],glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf'});
const SCREENS=[
 ['kaart',pg=>pg.evaluate(()=>location.hash='kaart')],
 ['zoom in/uit x6',async pg=>{await pg.evaluate(()=>location.hash='kaart');for(let i=0;i<6;i++){await pg.evaluate(z=>window.__t78&&__t78.view(46.5,7.5,z),i%2?13:6);await w(700)}}],
 ['ontdek',pg=>pg.evaluate(()=>location.hash='ontdek')],
 ['routepagina',async pg=>{await pg.evaluate(()=>location.hash='route-'+(document.querySelector('[data-cid]')?.dataset.cid||''));await w(1500)}],
 ['planner',async pg=>{await pg.evaluate(()=>location.hash='plannen');await w(500);await pg.evaluate(()=>document.getElementById('pm-disc')?.click())}],
 ['opnemen',pg=>pg.evaluate(()=>location.hash='opnemen')],
 ['bewaard',pg=>pg.evaluate(()=>location.hash='bewaard')],
 ['profiel',pg=>pg.evaluate(()=>location.hash='lopers')],
 ['terug naar kaart',pg=>pg.evaluate(()=>location.hash='kaart')],
];
(async()=>{const b=await p.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});let bad=0;
 for(const D of DEV)for(const mode of ['licht','3D']){
  const pg=await b.newPage(),errs=[];let crashed=false;
  pg.on('error',e=>{crashed=true;errs.push('TAB CRASH: '+e.message)});
  pg.on('pageerror',e=>errs.push('JS-fout: '+String(e.message||e).split('\n')[0].slice(0,160)));
  await pg.setUserAgent(UA(D.m));
  await pg.setViewport({width:D.w,height:D.h,deviceScaleFactor:D.d,isMobile:true,hasTouch:true});
  const cdp=await pg.target().createCDPSession();await cdp.send('Emulation.setCPUThrottlingRate',{rate:D.cpu});
  await pg.evaluateOnNewDocument(mem=>{Object.defineProperty(navigator,'deviceMemory',{get:()=>mem});try{localStorage.setItem('trail.gps.asked','true')}catch{}},D.mem);
  await pg.setRequestInterception(true);
  pg.on('request',r=>{const u=r.url();
    if(/tiles\.openfreemap\.org\/styles\//.test(u))return r.respond({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:MINSTYLE});
    if(!/^http:\/\/localhost/.test(u))return r.abort();r.continue()});
  const url=BASE+(mode==='3D'?(BASE.includes('?')?'&':'?')+'remote':'');
  try{await pg.goto(url,{waitUntil:'domcontentloaded',timeout:60000})}catch(e){errs.push('laden: '+e.message)}
  await w(mode==='3D'?7000:4500);
  const ml=await pg.evaluate(()=>!!(window.__ml&&__ml().ml)).catch(()=>false);
  if(mode==='3D'&&!ml){const why=await pg.evaluate(()=>{try{const c=document.createElement('canvas');return c.getContext('webgl2')||c.getContext('webgl')?'webgl ok':'geen webgl'}catch(e){return String(e)}}).catch(()=>'?');
    if(why!=='webgl ok'){console.log(`  (3D overgeslagen op ${D.n}: ${why})`);await pg.close();continue}errs.push('3D-kaart startte niet')}
  for(const [name,go] of SCREENS){if(crashed)break;
    try{await go(pg);await w(1200);
      const st=await pg.evaluate(()=>{const v=document.querySelector('.view.on');return{v:!!v,h:v?v.getBoundingClientRect().height:0,txt:document.body.innerText.length}});
      if(!st.v||st.h<100||st.txt<50)errs.push(`${name}: leeg scherm`)}
    catch(e){errs.push(`${name}: ${String(e.message).slice(0,120)}`);if(/Target closed|crash/i.test(e.message))crashed=true}}
  let heap=0;if(!crashed){const m=await pg.metrics().catch(()=>null);heap=m?Math.round(m.JSHeapUsedSize/1e6):0;if(heap>(D.mem<=2?260:350))errs.push(`te veel geheugen: ${heap} MB`)}
  const real=errs.filter(e=>!/Failed to fetch|NetworkError|net::|Load failed|AbortError|aborted/i.test(e));
  if(real.length){bad++;console.log(`✗ Android ${D.n} (${mode}${mode==='3D'&&ml?' MapLibre':''}):\n   `+[...new Set(real)].slice(0,8).join('\n   '))}
  else console.log(`  ok: ${D.n} (${mode}${ml?' MapLibre':''}) ${heap} MB`);
  await pg.close().catch(()=>{})}
 await b.close();if(bad){console.log('✗ Android-test faalt');process.exit(1)}console.log('Android ok op '+DEV.length+' toestellen, lichte en 3D-kaart')})();
