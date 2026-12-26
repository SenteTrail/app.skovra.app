// Terugvinden (nachtronde 25/12, op weg van een loper): je nieuwste eigen route staat bovenaan bij Bewaard, je kan ze een naam geven,
// een route uit een bestand krijgt vanzelf haar plaats, en een plaatsnaam in Ontdek geeft de routes in de buurt in plaats van "geen routes".
const p=require(process.env.PP||'puppeteer-core');
const BASE=process.argv[2]||'http://localhost:8765/test.html';
let mis=0;const ok=(g,t,x)=>{console.log((g?'✓ ':'✗ ')+t+(g?'':' · '+JSON.stringify(x)));if(!g)mis++},w=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await p.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
 const pg=await b.newPage();await pg.setViewport({width:375,height:667,isMobile:true,hasTouch:true});const fout=[];pg.on('pageerror',e=>fout.push(e.message));
 await pg.evaluateOnNewDocument(()=>{if(!localStorage.getItem('trail.mine')){const lus=(la,lo)=>Array.from({length:60},(_,i)=>[la+.008*Math.sin(i/59*6.283),lo+.012*Math.cos(i/59*6.283),100+i%30]);
   const m=(id,n,la,lo,w)=>({id,n,w,c:'Eigen routes',d:5.4,e:60,date:'2026-12-01',fx2:1,trk:lus(la,lo)});
   const S={lang:'nl','ses.n':1,'ibar.until':9e15,'me.lvl':2,'pace.ask':{no:3,t:9e15},mine:[m('p1766000000000','Oude lus',50.2,5.6,'Ergens, België'),m('g1766100000000','Uit bestand',50.3,5.7,'Plaats nog in te vullen'),m('p1766200000000','Nieuwste lus',50.4,5.5,'Ergens, België')],favs:['p1766000000000']};for(const k in S)localStorage.setItem('trail.'+k,JSON.stringify(S[k]))}
   const F=window.fetch;window.fetch=(u,o)=>{u=String(u&&u.url||u);const J=x=>Promise.resolve(new Response(JSON.stringify(x),{headers:{'content-type':'application/json'}}));
     if(/photon.*reverse/.test(u))return J({features:[{properties:{city:'Houffalize',countrycode:'BE'}}]});if(/photon/.test(u))return J(/durbuy/i.test(u)?{features:[{properties:{name:'Durbuy'},geometry:{coordinates:[5.456,50.353]}}]}:{features:[]});return F(u,o)}});
 await pg.goto(BASE+'#bewaard',{waitUntil:'domcontentloaded'});await pg.waitForFunction(()=>document.querySelectorAll('#favlist .rc').length>2,{timeout:30000});
 const L=()=>pg.evaluate(()=>[...document.querySelectorAll('#favlist .rc')].map(e=>e.querySelector('h3').textContent+'|'+e.querySelector('.where').textContent+'|'+!!e.querySelector('.favb')+'|'+/door jou · \d/.test(e.textContent)));
 let l=await L();ok(l[0].startsWith('Nieuwste lus')&&l[2].startsWith('Oude lus'),'Bewaard: je eigen routes staan bovenaan, de nieuwste eerst, ook als er een hartje op stond',l);
 ok(l.slice(0,3).every(x=>x.endsWith('false|true')),'eigen routes: geen hartje nodig, wel de dag waarop je ze maakte',l);
 await pg.evaluate(()=>{location.hash='route-p1766200000000'});await pg.waitForSelector('#rnaam',{timeout:15000});await w(600);await pg.evaluate(()=>document.getElementById('rnaam').click());await pg.keyboard.type('Zondagse bosronde');await pg.keyboard.press('Enter');await w(500);
 const n=await pg.evaluate(()=>[document.querySelector('#rnaam')?.textContent.trim(),JSON.parse(localStorage['trail.mine']).find(x=>x.id==='p1766200000000').n,getComputedStyle(document.getElementById('fv')).display]);ok(n[0]==='Zondagse bosronde'&&n[1]===n[0]&&n[2]==='none','tik op de naam van je eigen route: je kan ze aanpassen en ze blijft bewaard',n);
 await pg.evaluate(()=>{location.hash='bewaard'});const g=await pg.waitForFunction(()=>JSON.parse(localStorage['trail.mine']).find(x=>x.id==='g1766100000000').w==='Houffalize, België',{timeout:20000}).then(()=>1,()=>0);ok(g,'een route uit een bestand krijgt vanzelf haar plaats',await L());
 await pg.evaluate(()=>{location.hash='ontdek'});await w(900);await pg.focus('#lq');await pg.keyboard.type('durbuy',{delay:30});const r=await pg.waitForFunction(()=>/Routes rond Durbuy/.test(document.getElementById('list').textContent.replace(/\s+/g,' ')),{timeout:20000}).then(()=>1,()=>0);
 const q=await pg.evaluate(()=>({t:document.getElementById('list').textContent.slice(0,120),n:document.querySelectorAll('#list .rc').length,k:!!document.querySelector('#list [data-lqp]')}));ok(r&&q.n&&q.k,'plaatsnaam in Ontdek: de routes in de buurt en een knop om er zelf een te plannen',q);
 await pg.evaluate(()=>{const e=document.getElementById('lq');e.value='zzqxw';e.dispatchEvent(new Event('input'))});await w(1500);ok(await pg.evaluate(()=>/Geen routes gevonden/.test(document.getElementById('list').textContent)),'onzin intikken: gewoon "geen routes gevonden"');
 ok(!fout.length,'geen fouten in de app',fout);await b.close();console.log(mis?`✗ terugtest: ${mis} fout(en)`:'Terugtest ok');process.exit(mis?1:0);
})().catch(e=>{console.log('✗ terugtest',e.message);process.exit(1)});
