// Sente veegtest: veegt met echte aanrakingen door de app (iPhone-formaat) en tikt op gegevens die ergens naartoe moeten gaan.
// Gebruik: python3 src/build.py --test && (python3 -m http.server 8777 &) && node src/tests/swipetest.js [url]
// Werkt met puppeteer-core (zoals de andere tests) of met playwright. OUT=/tmp/x bewaart beelden, LG=de een andere taal, WW=320 een andere breedte.
const BASE=process.argv[2]||'http://localhost:8777/test.html',OUT=process.env.OUT,W=+process.env.WW||393,H=W<360?568:852;
let L;try{L=require(process.env.PP||'puppeteer-core')}catch{L=require('playwright')}const PW=!!L.chromium;
const w=ms=>new Promise(r=>setTimeout(r,ms));let bad=0;const ok=(c,t,x='')=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+t+(c?'':'  '+JSON.stringify(x)))};
const T0=Date.now(),rn=(i,dagen,km)=>{const n=Math.round(km*60),pts=[...Array(n)].map((_,k)=>[50.18+k*1.5e-4,5.57+Math.sin(k/20)*.002,250+Math.round(80*Math.sin(k/60)),T0-dagen*864e5+k*7000]);
  return{id:'r'+i,name:'Run '+i,t0:T0-dagen*864e5,dist:km*1000,dur:n*7,up:Math.round(km*40),pts,strava:null}};
(async()=>{const args=['--no-sandbox'],b=PW?await L.chromium.launch({args}):await L.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args});
 let p,cdp;if(PW){const c=await b.newContext({viewport:{width:W,height:H},isMobile:true,hasTouch:true});p=await c.newPage();cdp=await c.newCDPSession(p);await p.route(/^https?:\/\/(?!localhost)/,r=>r.abort())}
 else{p=await b.newPage();await p.setViewport({width:W,height:H,isMobile:true,hasTouch:true});cdp=await p.createCDPSession();await p.setRequestInterception(true);p.on('request',r=>/^https?:\/\/(?!localhost)/.test(r.url())?r.abort():r.continue())}
 p.on('pageerror',e=>{if(!/_leaflet_pos/.test(e.message)){bad++;console.log('✗ fout in de app:',e.message.slice(0,200))}});
 const init=([recs,lg])=>{const cb=[];window.__geo=(la,lo,t,alt)=>cb.forEach(f=>f({coords:{latitude:la,longitude:lo,accuracy:6,altitude:alt??null,heading:null,speed:2.5},timestamp:t||Date.now()}));
   Object.defineProperty(navigator,'geolocation',{configurable:true,value:{watchPosition:a=>{cb.push(a);return cb.length},clearWatch(i){cb[i-1]=()=>{}},getCurrentPosition(){}}});
   const S={lang:lg,'gps.asked':true,'ses.n':1,'ibar.until':9e15,'me.lvl':2,'pace.ask':{no:3,t:9e15},'sente.recs':recs};for(const k in S)if(localStorage.getItem('trail.'+k)==null)localStorage.setItem('trail.'+k,JSON.stringify(S[k]))};
 const arg=[[rn(1,0,3.2),rn(2,1,11),rn(3,9,6.4),rn(4,45,8.1),rn(5,400,5)],process.env.LG||'nl'];await (PW?p.addInitScript(init,arg):p.evaluateOnNewDocument(init,arg));
 const ev=(f,a)=>p.evaluate(f,a),until=async(f,a,ms=12000)=>{const t=Date.now();while(Date.now()-t<ms){if(await ev(f,a).catch(()=>0))return true;await w(80)}return false};
 const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
 // vegen vanaf het midden van een element
 const sw=async(sel,dx,dy=0,o={})=>{const r=await ev(([s,fy])=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return[r.left,r.top,r.width,r.height*fy]},[sel,o.fy??.5]);if(!r)throw Error('niet gevonden: '+sel);
   const x=Math.min(W-34,Math.max(34,o.x??(dx<0?W-50:dx>0?50:r[0]+r[2]/2))),y=Math.min(H-90,Math.max(70,r[1]+r[3]));await touch('touchStart',x,y);for(let i=1;i<=8;i++){await touch('touchMove',x+dx*i/8,y+dy*i/8);await w(12)}await touch('touchEnd');await w(o.wait||650)};
 const tap=async(sel,wait=500)=>{const r=await ev(s=>{const e=document.querySelector(s);if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},sel);if(!r)throw Error('niet gevonden: '+sel);await w(150);const q=await ev(s=>{const r=document.querySelector(s).getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},sel);await touch('touchStart',q[0],q[1]);await touch('touchEnd');await w(wait)};
 const hash=()=>ev(()=>location.hash),shot=async n=>{if(OUT){require('fs').mkdirSync(OUT,{recursive:true});await p.screenshot({path:`${OUT}/${n}.jpg`,type:'jpeg',quality:85})}},
  heel=async t=>ok(await ev(()=>[...document.querySelectorAll('.view.on .wrap,.view.on .dhero,#ptab,.rpp,#rstats,#perb,.phas')].every(e=>!e.style.transform&&!e.getAnimations().some(a=>a.playState==='running'))),t+': niets blijft half verschoven');
 try{
 await p.goto(BASE+'#ontdek',{waitUntil:'domcontentloaded'});await until(()=>document.querySelectorAll('#list .rc').length>20&&document.getElementById('splash')?.classList.contains('gone'),0,25000);await w(1500);
 // hoofdschermen
 const LIST='#v-list .sub';await sw(LIST,-220);ok(await hash()==='#bewaard','Ontdek naar links = Bewaard',await hash());
 await sw('#v-fav .sub',-220);ok(await hash()==='#lopers','Bewaard naar links = Profiel',await hash());await sw('#v-run .ph',220);ok(await hash()==='#bewaard','terugvegen werkt',await hash());
 await sw('#v-fav .sub',40,0,{wait:900});ok(['#bewaard','#ontdek'].includes(await hash()),'korte veeg');await ev(()=>{location.hash='ontdek'});await w(500);
 await sw(LIST,0,-160);ok(await hash()==='#ontdek','scrollen verandert niet van scherm',await hash());await ev(()=>scrollTo(0,0));await w(200);
 if(await ev(()=>!!document.querySelector('.sugrow .cc'))){await sw('.sugrow',-200);ok(await hash()==='#ontdek','een rij die zelf schuift blijft gewoon schuiven',await hash())}await heel('hoofdschermen');
 // hart op een kaartje
 await ev(()=>scrollTo(0,0));const id=await ev(()=>document.querySelector('#list [data-fav]').dataset.fav);await tap('#list [data-fav]');
 ok(await hash()==='#ontdek'&&await ev(i=>JSON.parse(localStorage.getItem('trail.favs')||'[]').includes(i),id),'hart op een kaartje bewaart zonder de route te openen');await shot('ontdek');
 // routepagina
 const ids=await ev(()=>[...document.querySelectorAll('#list .rc')].slice(0,4).map(e=>e.dataset.id));await tap(`#list .rc[data-id="${ids[0]}"] h3`,1200);ok(await hash()==='#route-'+ids[0],'kaartje opent de route');
 const hl=await ev(()=>history.length);await sw('#v-detail h1',-230);ok(await hash()==='#route-'+ids[1],'route naar links = volgende route',await hash());await shot('route');
 await sw('#v-detail h1',230);ok(await hash()==='#route-'+ids[0],'route naar rechts = vorige route');await sw('#v-detail h1',230);ok(await hash()==='#route-'+ids[0],'voor de eerste route is er niets');
 await tap('.rcp button:last-child',900);ok(await hash()==='#route-'+ids[1],'knop › doet hetzelfde');ok(await ev(()=>history.length)===hl,'vegen vult de terugknop niet op');
 await ev(()=>document.getElementById('prof').scrollIntoView({block:'center'}));await sw('#prof',-150);ok(await hash()==='#route-'+ids[1],'schuiven over het hoogteprofiel wisselt niet van route');await ev(()=>scrollTo(0,0));await sw('#dmap',-150);ok(await hash()==='#route-'+ids[1],'slepen op de kaart wisselt niet van route');
 await tap('.dhead [data-go="hi"]',900);ok(/\d m/.test(await ev(()=>document.getElementById('ptip').textContent)),'hoogste punt wordt aangewezen');
 for(let i=0;i<4&&!await ev(()=>!!document.querySelector('.climb'));i++)await tap('.rcp button:last-child',900);
 if(await ev(()=>!!document.querySelector('.climb'))){await tap('.climb',900);ok(await ev(()=>document.querySelector('.climb').getAttribute('aria-pressed')==='true'),'klim licht op in profiel en op de kaart');await shot('klim')}await heel('routepagina');
 await tap('#bk',900);ok(await hash()==='#ontdek','terug = de lijst',await hash());
 // kaartje op de kaart omhoog
 await ev(()=>{location.hash='kaart'});await w(1500);if(await until(()=>!!document.querySelector('#car .cc'),0,6000)){await sw('#car',0,-120,{x:120,wait:1200});ok(/^#route-/.test(await hash()),'kaartje omhoog vegen opent de route',await hash())}
 // opnemen
 await ev(()=>{location.hash='opnemen'});await w(1200);ok(await ev(()=>document.querySelector('#rbot .rpgt').hidden),'voor de start geen extra schermen');await ev(()=>document.getElementById('rgo').click());
 await ev(t=>{for(let i=0;i<420;i++)__geo(50.18+i*9e-5,5.57,t+i*4000,240+60*Math.sin(i/50))},T0);await w(1300);await shot('opnemen-1');
 const hoogte=await ev(()=>document.getElementById('rbot').offsetHeight);await sw('#rbot .rpgs',-200);await shot('opnemen-2');
 const km=await ev(()=>[...document.querySelectorAll('#rbot .rpp.on .rpk:not(.h)')].map(e=>e.innerText.replace(/\s+/g,' ')));ok(km.length>=4,'tweede scherm: tijd per kilometer',km);
 await sw('#rbot .rpgs',-200);await shot('opnemen-3');ok(await ev(()=>!!document.querySelector('#rbot .rpp.on .rpa path')),'derde scherm: hoogte');ok(await ev(()=>document.getElementById('rbot').offsetHeight)===hoogte,'paneel blijft even hoog');
 await sw('#rbot .rpgs',200);await sw('#rbot .rpgs',200);await tap('#rpace');ok(await ev(()=>document.querySelector('#rbot .rpgt [aria-selected=true]')===document.querySelectorAll('#rbot .rpgt button')[1]),'tik op tempo = kilometers');
 await tap('#rbot .rpgt button');await sw('#rbot .rpgs',0,130);ok(await ev(()=>document.getElementById('rbot').classList.contains('mini')),'paneel omlaag vegen = meer kaart');await shot('opnemen-klein');ok(await ev(()=>{const r=document.getElementById('rpause').getBoundingClientRect();return r.height>40&&r.bottom<=innerHeight}),'pauzeknop blijft bereikbaar');
 await sw('#rbot .rmain',0,-130);ok(!await ev(()=>document.getElementById('rbot').classList.contains('mini')),'omhoog vegen = groot paneel');ok(await ev(()=>__run.rec.state)==='run','de opname loopt gewoon door');
 // pauze telt niet mee in de tussentijden
 {const f=await ev(()=>{const r=__run.rec;return[r.dist,r.pts.length]});await ev(()=>document.getElementById('rpause').click());await w(200);await ev(()=>document.getElementById('rres').click());await ev(t=>{for(let i=0;i<60;i++)__geo(50.25+i*9e-5,5.57,t+9e6+i*4000,240)},T0);await w(1300);await tap('#rbot .rpgt button:nth-child(2)',1300);
  const s=await ev(()=>[__run.rec.dist,document.querySelector('#rbot .rpk.n span').textContent]);ok(parseInt(s[1])===Math.floor(s[0])+1,'kilometers kloppen met de afstand, ook na een pauze',[f,s])}
 await ev(()=>{const r=__run.rec;r.state='idle';location.hash='kaart'});await w(500);
 // navigeren
 await ev(()=>{const r=__run.R().filter(r=>r.trk&&r.d>12&&r.e>500)[0];localStorage.setItem('osm3.'+r.id,JSON.stringify({s:{},poi:[{k:'water',lat:r.trk[60][0],lon:r.trk[60][1],km:r.km[60],name:'Fontaine du Moulin'}]}));location.hash='nav-'+r.id});await w(1500);
 await ev(()=>{const n=__run.nav;for(let i=0;i<3;i++)__geo(n.ll[i][0],n.ll[i][1],Date.now()+i*20000)});await w(1200);await shot('nav-1');
 for(const[i,q]of[[2,'.rpa'],[3,'.rpr'],[4,'.rpe,.rpk']]){await sw('#v-nav .rpgs',-200);ok(await ev(([i,q])=>document.querySelectorAll('#v-nav .rpp')[i-1].classList.contains('on')&&!!document.querySelector('#v-nav .rpp.on '+q),[i,q]),'navigeren scherm '+i);await shot('nav-'+i)}
 await tap('#v-nav .rpgt button',700);await tap('#nacc',700);await tap('#v-nav .rpp.on .rpr',900);ok(await ev(()=>__run.nav.follow===false&&!document.getElementById('nrec').hidden),'tik op het waterpunt toont het op de kaart, met Centreer om terug te gaan');await ev(()=>document.getElementById('nrec').click());
 // het paneel volgt je vinger, zonder de kaart te hertekenen, en klapt vlot door
 {const r=await ev(()=>{const e=document.querySelector('#v-nav .nbar').getBoundingClientRect(),m=SENTE_MAPS.find(m=>m.getContainer().id==='nmap');window.__rz=0;m.on('resize',()=>window.__rz++);return[innerWidth/2,e.top+e.height/2]});const top=()=>ev(()=>document.querySelector('#v-nav .nbot').getBoundingClientRect().top),y0=await top(),V=[];
  await touch('touchStart',r[0],r[1]);await touch('touchMove',r[0],r[1]+12);for(const d of[30,50,70]){await touch('touchMove',r[0],r[1]+d);await w(30);V.push(Math.round(await top()-y0-d))}await touch('touchMove',r[0],r[1]+25);await w(150);await touch('touchEnd');await w(350);const terug=Math.round(await top()-y0);
  ok(V.every(v=>Math.abs(v)<=13)&&Math.abs(terug)<=1&&!await ev(()=>window.__rz),'paneel volgt je vinger en schuift terug als je niet doorveegt; de kaart hertekent niet',[V,terug,await ev(()=>window.__rz)])}
 await sw('#v-nav .nbar',0,130);ok(await ev(()=>document.querySelector('#v-nav .nbot').classList.contains('mini')),'navigeren: paneel klein');await shot('nav-klein');await heel('navigeren');
 // runs en periodes
 await ev(()=>{location.hash='lopers'});await w(700);await ev(()=>{const p={id:'u1',name:'Test',created_at:'2026-01-01'};__profTest({id:'u1',identities:[]},p,{profiles:[p],follows:[],runs:[],myRuns:[]})});await w(600);
 await sw('#v-run .stg',-220);ok(await ev(()=>document.querySelector('[data-pt="feed"]').getAttribute('aria-pressed')==='true'),'Jij naar links = Lopers');await sw('#ptab',220,0,{fy:.2});ok(await ev(()=>document.querySelector('[data-pt="act"]').getAttribute('aria-pressed')==='true')&&await hash()==='#lopers','en terug');
 await tap('.stg [data-go="per:m"]',600);ok(await ev(()=>!!document.querySelector('#persheet.on')),'km in 30 dagen opent de periode');
 ok(await ev(()=>{const a=document.querySelector('.stg [data-go="per:m"] b').textContent,b=document.querySelector('#perb .big b').textContent;return a===b}),'zelfde getal als op je profiel',await ev(()=>[document.querySelector('.stg [data-go="per:m"] b').textContent,document.querySelector('#perb .big b').textContent]));await shot('periode-30');
 const t1=await ev(()=>document.querySelector('.perh b').textContent);await sw('#perb .big',220);ok(await ev(()=>document.querySelector('.perh b').textContent)!==t1,'naar rechts = vorige periode');await sw('#perb .big',-220);await tap('#persheet [data-pk="y"]');await shot('periode-jaar');await tap('#persheet .perc button:not(:disabled)');ok(await ev(()=>document.querySelectorAll('#persheet .rcard').length)>0,'tik op een balk toont die runs');
 await tap('#persheet [data-pk="y"]');await tap('#persheet .rcard',900);/* de navigatie van daarnet is nog niet afgesloten: de app vraagt het één keer */ok(await ev(()=>document.querySelectorAll('#recvr').length)===1,'onderbroken run aantikken: één vraag');await tap('#recvr [data-a=keep]',900);const r1=await ev(()=>document.getElementById('rsheet').dataset.id);await shot('run');ok(await ev(()=>document.getElementById('rsheet').classList.contains('on')&&!document.getElementById('rspg').hidden),'run opent boven de periode');
 await sw('#rsheld .rshn',-230);const r2=await ev(()=>document.getElementById('rsheet').dataset.id);ok(r1!==r2,'run naar links = vorige run',[r1,r2]);await tap('#rspg button',800);ok(await ev(()=>document.getElementById('rsheet').dataset.id)===r1,'knop ‹ = terug');await heel('run');
 await tap('#rclose');ok(await ev(()=>!!document.querySelector('#persheet.on')),'run sluiten = terug in de periode');
 }catch(e){bad++;console.log('✗ test liep vast:',e.stack.slice(0,600));await shot('fout')}
 await b.close();console.log(bad?bad+' problemen':'Vegen en doortikken werken');process.exit(bad?1:0)})();
