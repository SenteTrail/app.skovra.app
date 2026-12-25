// Routenamen en de drie bijzonderste dingen (Jonah, 25/12: "De naam die de routes krijgen is ook niet goed", "Idd de 3 beste voor die route").
// Bewaakt: namen komen van plekken op de route, nooit vlak bij start of einde; wat de loper zelf typte blijft; Strava, GPX en horloge krijgen dezelfde naam;
// en in de app met een nagemaakt stukje kaart: planner, opname, zonder bereik, en de tekst onder een run in vier talen.
// Gebruik: node src/tests/routenaamtest.js [http://localhost:8777/test.html]
let bad=0;const ok=(c,m,x)=>{console.log((c?'✓ ':'✗ ')+m+(x!=null?' · '+x:''));if(!c)bad++};
const N=require('../naam.js')(),la0=50.4,lo0=6,P=(x,y)=>[la0+y/111320,lo0+x/(111320*Math.cos(la0*Math.PI/180))];
const lus=[[0,0],[1500,0],[3000,0],[3000,1500],[3000,3000],[1500,3000],[0,3000],[0,1500],[0,0]].map(q=>P(...q)),pt=(l,c,n,x,y,o={})=>({l,c,n,ty:1,g:[[P(x,y)]],...o}),ln=(n,c,L)=>({l:'waterway',c,n,ty:2,g:[L.map(q=>P(...q))]});
const paar=(F,o)=>{const k=N.kies(N.paren(lus,F,o));return k?k.p.join(' + '):null},D=[pt('place','town','Testdorp',100,100)];
{const F=[...D,pt('mountain_peak','peak','Kale Kop',3010,3000,{z:500}),ln('La Warche','river',[[3000,-200],[3050,1500],[3050,2000]])];
 ok(paar(F)==='Kale Kop + Warche','top en rivier op de route',paar(F));
 const z=q=>N.hv(q,lus[0])<600;ok(!/Kapel/.test(paar([...F,pt('poi','place_of_worship','Kapel Thuis',100,0),pt('poi','castle','Kasteel Thuis',200,0,{s:'castle'})],{dicht:z})),'niets vlak bij start en einde');
 ok(paar([...D,pt('mountain_peak','peak','Verre Top',4000,1500)])===null,'wat niet op de route ligt telt niet');
 ok(paar([...D,pt('poi','attraction','Parking P3',3000,3000,{s:'viewpoint'}),pt('poi','attraction','Belvédère',1500,3000,{s:'viewpoint'}),pt('place','hamlet','Bosstraat',3000,1500)])===null,'geen parkings, soortnamen of straten als naam');
 const R=N.paren(lus,[...F,pt('mountain_peak','saddle','Col du Test',1500,3000)]),b=new Set(),a=N.kies(R,b);b.add(a.k);const c=N.kies(R,b);ok(a.k!==c.k&&!c.dub,'twee lussen op dezelfde plek krijgen een andere naam',a.p+' / '+c.p);
 ok(N.plaats(lus[0],[pt('place','hamlet','Gehucht',10,10),...D])==='Testdorp','plaats is een dorp of stad, geen gehucht')}
// alle routes in de app hebben een naam zonder afstand erin
{const fs=require('fs'),path=require('path'),RT=path.join(__dirname,'../..'),J=f=>JSON.parse(fs.readFileSync(path.join(RT,f),'utf8'));let n=0,z=0,r=0;const fout=[];
 for(const f of['sug.json',...fs.readdirSync(path.join(RT,'sug')).filter(f=>f!=='index.json').map(f=>'sug/'+f)])for(const q of J(f)){n++;if(q.ro)r++;if(!q.nn&&!q.ro){z++;continue}if(/\d km|undefined|null| bossen$| bergen$/.test(q.n)||q.n.length>62)fout.push(q.id+' '+q.n)}
 ok(!fout.length&&z<n*.02,`${n} suggesties hebben een echte naam`,`${z} nog zonder, ${r} "Rond <plaats>"${fout.length?', fout: '+fout.slice(0,4):''}`)}
const BASE=process.argv[2];if(!BASE){console.log(bad?`✗ ${bad} fout`:'✓ routenamen goed (rekenwerk)');process.exit(bad?1:0)}
// ---- in de app ----
const vi=n=>{const o=[];while(n>127){o.push(n&127|128);n=Math.floor(n/128)}o.push(n);return o},veld=(f,b)=>[...vi(f<<3|2),...vi(b.length),...b],str=(f,s)=>veld(f,[...Buffer.from(s)]),zz=n=>n<0?-n*2-1:n*2;
function laag(naam,F){const K=[],V=[],ix=(L,v)=>{let i=L.indexOf(v);if(i<0)i=L.push(v)-1;return i};
 const fs=F.map(([p,L])=>{const tg=Object.entries(p).flatMap(([k,v])=>[ix(K,k),ix(V,v)]),g=[];let x=0,y=0;L.forEach((q,i)=>{if(i<2)g.push(i?(L.length-1)<<3|2:1<<3|1);g.push(zz(q[0]-x),zz(q[1]-y));[x,y]=q});return veld(2,[...veld(2,tg.flatMap(vi)),...vi(3<<3),...vi(L.length>1?2:1),...veld(4,g.flatMap(vi))])});
 return veld(3,[...str(1,naam),...fs.flat(),...K.flatMap(k=>str(3,k)),...V.flatMap(v=>veld(4,typeof v==='number'?[...vi(6<<3),...vi(zz(v))]:str(1,v))),...vi(5<<3),...vi(4096),...vi(15<<3),...vi(2)])}
const X=8465,Y=5535,E=4096,NZ=2**14,ll=(x,y)=>[+(Math.atan(Math.sinh(Math.PI*(1-2*(Y+y/E)/NZ)))*180/Math.PI).toFixed(6),+((X+x/E)/NZ*360-180).toFixed(6)];
const TEGEL=Buffer.from([...laag('transportation',[[{class:'path',subclass:'path',surface:'unpaved'},[[300,300],[3800,300],[3800,3800],[300,3800],[300,300]]]]),...laag('waterway',[[{class:'river',name:'La Warche'},[[4156,1700],[3600,1700],[3600,3000],[4156,3000]]]]),...laag('mountain_peak',[[{class:'peak',name:'Kale Kop',ele:541},[[3800,3790]]]]),...laag('poi',[[{class:'castle',subclass:'castle',name:'Kasteel Thuis'},[[330,310]]]])]),
 DORP=Buffer.from(laag('place',[[{class:'town',name:'Testdorp'},[[((X+.1)/8%1*E)|0,((Y+.1)/8%1*E)|0]]]]));
const spoor=[[300,300],[3800,300],[3800,3800],[300,3800],[300,300]].flatMap((q,i,A)=>i?Array.from({length:60},(_,k)=>ll(A[i-1][0]+(q[0]-A[i-1][0])*(k+1)/60,A[i-1][1]+(q[1]-A[i-1][1])*(k+1)/60)):[ll(...q)]);
let L;try{L=require(process.env.PP||'puppeteer-core')}catch{L=require('playwright')}const PW=!!L.chromium;
(async()=>{const args=['--no-sandbox'],b=PW?await L.chromium.launch({args}):await L.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args});
 const cors={'access-control-allow-origin':'*'},pagina=async lang=>{const c=PW?await b.newContext({viewport:{width:390,height:844}}):await b.createBrowserContext(),pg=await c.newPage();if(!PW)await pg.setViewport({width:390,height:844});let net=true;
  const doe=(u,klaar,weg,door)=>{if(!/^https/.test(u))return door();if(!net)return weg();const m=/planet\/[^/]*\/?(\d+)\/(\d+)\/(\d+)\.pbf/.exec(u);if(m)return klaar(m[1]==='14'&&+m[2]===X&&+m[3]===Y?TEGEL:m[1]==='11'?DORP:Buffer.alloc(0),'application/x-protobuf');
   if(/openfreemap\.org\/styles/.test(u))return klaar(JSON.stringify({version:8,sources:{o:{type:'vector',tiles:['https://tiles.openfreemap.org/planet/x/{z}/{x}/{y}.pbf'],maxzoom:14}},layers:[]}),'application/json');return weg()};
  if(PW)await c.route('**/*',r=>doe(r.request().url(),(body,contentType)=>r.fulfill({body,contentType,headers:cors}),()=>r.abort(),()=>r.continue()));else{await pg.setRequestInterception(true);pg.on('request',r=>doe(r.url(),(body,contentType)=>r.respond({status:200,body,contentType,headers:cors}),()=>r.abort(),()=>r.continue()))}
  const fout=[];pg.on('pageerror',e=>fout.push(e.message));await (PW?pg.addInitScript(l=>{localStorage.setItem('trail.lang',JSON.stringify(l))},lang):pg.evaluateOnNewDocument(l=>{localStorage.setItem('trail.lang',JSON.stringify(l))},lang));
  await pg.goto(BASE+'?remote#lopers',{waitUntil:'domcontentloaded'});for(let i=0;i<60&&!await pg.evaluate(()=>!!window.__nm).catch(()=>0);i++)await new Promise(r=>setTimeout(r,250));return{pg,fout,c,zet:v=>{net=v}}};
 const T0=Date.UTC(2026,5,3,9),pts=spoor.map((q,i)=>[q[0],q[1],300+Math.round(120*Math.sin(i/240*Math.PI)),T0+i*15000]),rec=(id,o={})=>({id,route:null,name:'Trailrun',t0:T0,dist:6100,dur:3600,up:220,pts,strava:null,upd:1,...o});
 const taal=async lg=>{const{pg,fout,c,zet}=await pagina(lg),W={nl:['Kale Kop en Warche','🌊 2x door de Warche','geklommen','Opgenomen met'],fr:['Kale Kop et Warche','🌊 2x à gué : Warche','montée','Enregistré avec'],en:['Kale Kop and Warche','🌊 2x through the Warche','climbed','Recorded with'],de:['Kale Kop und Warche','🌊 2x durchs Wasser: Warche','Höhenmeter','Aufgezeichnet mit']}[lg];
  const r=await pg.evaluate(async([x,z])=>{const n=__nm;n.recs.put(x);n.recs.put(z);await n.nmRun(x.id);await n.nmRun(z.id);const y=n.recs.get(x.id);return{n:y.name,t:n.stravaTitel(y),d:await n.stravaTekst(y,5000),hl:n.recs.get(x.id).hl,z:n.recs.get(z.id).name,zt:n.stravaTitel(n.recs.get(z.id))}},[rec('r1'),rec('r2',{name:'Mijn eigen naam',t0:T0+9e6})]);
  ok(r.n===W[0]&&r.t.startsWith(W[0]+' · Testdorp '),lg+': vrije opname krijgt een echte naam, met plaats en type op Strava',r.t);ok(r.z==='Mijn eigen naam'&&r.zt==='Mijn eigen naam',lg+': zelf getypte naam blijft');
  const R=r.d.split('\n');ok(R[0]==='🏔 Kale Kop (541 m)'&&R[1]===W[1]&&R[2].includes(W[2])&&R[3]===''&&R[4].startsWith(W[3])&&R.length===5,lg+': drie dingen, het bijzonderste eerst, dan een lege regel',JSON.stringify(r.d));ok(!/Kasteel/.test(JSON.stringify(r)),lg+': niets uit de thuiszone');
  if(lg==='nl'){const q=await pg.evaluate(async t=>{const n=__nm;n.mine=[{id:'p1',n:'Lus bij Malmedy',w:'Malmedy, België',d:6.1,e:200,trk:t},{id:'p2',n:'Zondagse ronde',w:'Malmedy',d:6.1,e:200,trk:t}];await n.mineFix();const A=n.mine,g=__run.gpx(n.R.find(r=>r.id==='p1')),f=new TextDecoder('latin1').decode(__run.fit(n.R.find(r=>r.id==='p1')));
     return{a:A[0].n,b:A[1].n,g:/<name>([^<]*)/.exec(g)[1],f:/Kale Kop en Warche/.test(f),k:[n.nmKort('Lac de Nisramont en Mont de Mousny',23),n.nmKort('Warche en Chôdes',23)]}},spoor.map(q=>[...q,300]));
    ok(q.a==='Kale Kop en Warche'&&q.b==='Zondagse ronde','oude "Lus bij …" krijgt een echte naam, een eigen naam niet',q.a+' / '+q.b);ok(q.g===q.a&&q.f,'zelfde naam in GPX en op het horloge');ok(q.k[0]==='Lac de Nisramont'&&q.k[1]==='Warche en Chôdes','te lang voor een horloge: de eerste plek voluit',q.k.join(' / '));
    zet(false);const o=await pg.evaluate(async x=>{const n=__nm;x.pts=x.pts.map(p=>[p[0]+.2,p[1],p[2],p[3]]);n.recs.put(x);await n.nmRun(x.id).catch(()=>{});const y=n.recs.get(x.id);return{n:y.name,d:await n.stravaTekst(y,3000),hl:y.hl||null}},rec('r3',{t0:T0+2e7}));
    ok(o.n==='Trailrun'&&/Opgenomen met/.test(o.d)&&!/🏔|🌊/.test(o.d)&&!o.hl,'zonder kaart: niets verzonnen, en later opnieuw geprobeerd',JSON.stringify(o))}
  ok(!fout.length,lg+': geen fouten in de pagina',fout.slice(0,2).join(' | ')||null);await c.close()};
 await Promise.all(['nl','fr','en','de'].map(taal));await b.close();console.log(bad?`✗ ${bad} fout`:'✓ routenamen en Strava-tekst goed');process.exit(bad?1:0)})().catch(e=>{console.log('✗ '+e.message);process.exit(1)});
