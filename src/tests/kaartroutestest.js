// Routes op het hoofdscherm (Jonah 2026-12-25): "Ik wil ze wel zien lopen. Maar misschien maximum 3", "minder kriskras door elkaar",
// "afhankelijk van hoe je uitgezoomd bent en wat je filters zijn".
// Gebruik: node src/tests/kaartroutestest.js (test.html op poort 8777)
const {chromium}=require(process.env.PW||'playwright');const BASE=process.env.BASE||'http://localhost:8777/test.html';
let fout=0;const ok=(c,t,x)=>{if(!c){fout++;console.log('✗',t,x===undefined?'':JSON.stringify(x).slice(0,300))}},w=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 for(const remote of [0,1]){const pg=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const T=remote?'vloeiende kaart':'lichte kaart';
  pg.on('pageerror',e=>ok(false,T+': JS-fout',e.message));
  await pg.route(u=>!/^http:\/\/localhost/.test(u.href),r=>/openfreemap\.org\/styles\//.test(r.request().url())?r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({version:8,sources:{},layers:[{id:'bg',type:'background',paint:{'background-color':'#0f1b15'}}]})}):r.abort());
  await pg.route(/test\.html/,async r=>{const x=await r.fetch();let t=await x.text();const i=t.lastIndexOf('window.__t78=');t=t.slice(0,i)+'window.__kr={vers:()=>{carKey="";renderCarousel()},ids:()=>[...trackIds()],fel:felId,stuk:krStukken,over:krOver,r:id=>R.find(r=>r.id===id),kaart:()=>{const c=map.getCenter();return{z:map.getZoom(),la:c.lat,lo:c.lng}}};'+t.slice(i);r.fulfill({response:x,body:t})});
  await pg.addInitScript(()=>{localStorage.setItem('trail.gps.asked','true');localStorage.setItem('trail.lang','"nl"')});
  await pg.goto(BASE+(remote?'?remote':''),{waitUntil:'domcontentloaded'});await w(remote?6000:3500);
  const zet=async(a,o,z)=>{await pg.evaluate(([a,o,z])=>__t78.view(a,o,z),[a,o,z]);await w(remote?1600:900)},
   st=()=>pg.evaluate(()=>{const ids=__kr.ids(),f=__kr.fel(),c=[...document.querySelectorAll('#car [data-cid]')],m=document.getElementById('car').getBoundingClientRect(),mid=c.map(e=>{const r=e.getBoundingClientRect();return[Math.abs(r.left+r.width/2-m.left-m.width/2),e.dataset.cid]}).sort((x,y)=>x[0]-y[0])[0];return{ids,f,sel:c.filter(e=>e.classList.contains('sel')).map(e=>e.dataset.cid),kaart:c.map(e=>e.dataset.cid),mid:mid&&mid[1],zicht:!!document.getElementById('car').offsetHeight,d:ids.map(i=>__kr.r(i).d)}});
  await zet(50.435,6.035,8);let s=await st();ok(s.ids.length===0&&!s.zicht,T+': ver uitgezoomd enkel bollen',s);
  await zet(50.435,6.035,12.4);s=await st();ok(s.ids.length>=2&&s.ids.length<=3,T+': dichtbij 2 of 3 routes',s.ids);ok(s.f===s.kaart[0]&&s.sel[0]===s.f&&s.sel.length===1,T+': felle route is het eerste kaartje',s);
  ok(s.ids.every(i=>s.kaart.slice(0,3).includes(i)),T+': getoonde routes staan vooraan bij de kaartjes',s);
  // vegen: het tweede kaartje wordt de felle route, de rij blijft staan
  const voor=s.kaart;await pg.evaluate(()=>{const c=document.getElementById('car'),e=c.querySelectorAll('.cc')[1],vinger=n=>{const v=new Event(n,{bubbles:true});v.touches=n==='touchstart'?[1]:[];c.dispatchEvent(v)};vinger('touchstart');setTimeout(()=>vinger('touchend'),200);c.scrollTo({left:e.offsetLeft+e.offsetWidth/2-c.clientWidth/2});/* precies nu komen er routes bij: de rij mag niet terugspringen */setTimeout(()=>{__kr.vers()},60)});await w(2200);s=await st();
  ok(s.f===voor[1]&&s.sel[0]===voor[1],T+': vegen wisselt de felle route',[s.f,voor]);/* achteraan mogen er routes bijkomen die intussen laadden */ok(s.kaart.slice(0,6).join()===voor.slice(0,6).join(),T+': de kaartjes blijven in dezelfde volgorde',[voor.slice(0,6),s.kaart.slice(0,6),voor.length,s.kaart.length,voor.findIndex((x,i)=>x!==s.kaart[i])]);ok(s.mid===voor[1],T+': het geveegde kaartje blijft in het midden',s.mid);ok(s.ids.length<=3&&s.ids.includes(voor[1]),T+': na vegen hooguit 3',s.ids);
  // filter bepaalt meteen wat je ziet
  await zet(50.435,6.035,12.4);await pg.evaluate(()=>{const e=document.getElementById('fd');e.value='0-15';for(const n of ['input','change'])e.dispatchEvent(new Event(n,{bubbles:true}))});await w(1500);
  s=await st();const x=s.d.filter((d,i)=>s.ids[i]!==s.f||s.ids[i]!==voor[1]);ok(s.ids.length&&x.every(d=>d<15),T+': met filter tot 15 km enkel korte routes',s.d);
  // Jonah, 26/12: "Toon alle routes" was niet omkeerbaar en gaf een wirwar. Dezelfde knop zet de filters terug, en ook zonder filters blijven het er hooguit 3
  {const K=()=>pg.evaluate(()=>{const b=document.getElementById('fuit');return[!b.hidden&&b.offsetHeight>0,b.dataset.go,document.getElementById('fd').value]}),tik=()=>pg.evaluate(()=>document.getElementById('fuit').click());
   ok((await K()).join()==='true,filtweg,0-15',T+': knop Filters uit staat op de kaart',await K());await tik();await w(1500);s=await st();ok((await K()).join()==='true,filtterug,'&&s.ids.length&&s.ids.length<=3,T+': filters uit: hooguit 3 routes, en een knop terug',[await K(),s.ids]);
   await tik();await w(1500);s=await st();ok((await K()).join()==='true,filtweg,0-15'&&s.d.some(d=>d<15),T+': filters terug aan met één tik',[await K(),s.d])}
  await pg.evaluate(()=>{const e=document.getElementById('fd');e.value='';e.dispatchEvent(new Event('change',{bubbles:true}))});
  // veel plekken: nooit meer dan 3, en ze lopen niet over elkaar
  const pl=(await pg.evaluate(()=>__t78.places())).filter((_,i)=>i%4===0).slice(0,20);let n=0,naast=0;
  for(const p of pl){await zet(p[0],p[1],12.5);const o=await pg.evaluate(()=>{const ids=__kr.ids(),r=ids.map(__kr.r),S=__kr.stuk(ids);return{n:ids.length,ov:r.slice(1).map((x,i)=>__kr.over(x,r.slice(0,i+1)).deel),los:ids.filter(i=>!S.some(x=>x.r.id===i)),naast:S.filter(x=>x.o).length,gat:S.some(x=>x.c.some(q=>!isFinite(q[0])||!isFinite(q[1])))}});
   ok(o.n<=3,T+': hooguit 3 routes',[p,o.n]);ok(o.ov.every(v=>v<=.6),T+': routes lopen niet grotendeels over elkaar',[p,o.ov]);ok(!o.los.length&&!o.gat,T+': elke route is getekend',[p,o]);n+=o.n;naast+=o.naast}
  // het openingsbeeld (zoom 9 tot 11): ook daar zie je routes lopen, hooguit 3, geen bel op een lijn en hooguit 3 wedstrijdvlaggen
  let gezien=0;for(const q of [[50.18,5.57,9.6],[50.43,6.03,9.5],[50.18,5.57,10.5],[46.5,8,9.5]]){await zet(...q);await w(2500);const l=await pg.evaluate(()=>{const v=[...document.querySelectorAll('#map .rpin')].filter(e=>e.getBoundingClientRect().width&&getComputedStyle(e).visibility!=='hidden').length;const ids=__kr.ids(),P=ids.flatMap(i=>{const r=__kr.r(i);return r.trk.map(p=>__t78.scr?__t78.scr(p):null)}).filter(Boolean),m=document.getElementById('map').getBoundingClientRect();
   const op=[...document.querySelectorAll('#map .clu')].filter(e=>e.getBoundingClientRect().width).filter(e=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2-m.left,y=r.top+r.height/2-m.top;return P.some(p=>Math.hypot(p.x-x,p.y-y)<10)}).length;return{n:ids.length,v,op}});gezien+=l.n;ok(l.n<=3&&l.v<=3&&l.op<=1,T+': openingsbeeld rustig',[q,l])}
  ok(gezien>=6,T+': ook iets verder uitgezoomd zie je routes lopen',gezien);
  // nooit een lege kaart zonder uitleg: een route, een bel of "Geen routes hier" (in Saksen lag er enkel een route achter de zoekbalk)
  for(const q of [[51.05,14.2,12.5],[46.36,14,12],[43,-.5,12]]){await zet(...q);await w(2500);const l=await pg.evaluate(()=>({n:__kr.ids().length,leeg:!!document.querySelector('#car .cempty'),kaart:document.querySelectorAll('#car .cc').length}));ok(l.n?l.kaart>0&&!l.leeg:l.leeg&&!l.kaart,T+': leeg stuk kaart zegt dat er geen routes zijn',[q,l])}
  ok(n>10&&naast>0,T+': routes gezien, ook stukken naast elkaar',[n,naast]);await pg.close()}
 await b.close();if(fout)process.exit(1);console.log('Routes op de kaart ok: hooguit 3, één fel, naast elkaar op gedeelde paden, vegen en filters')})();
