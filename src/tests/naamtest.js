// Naamtest: wie de app al had, verliest niets als de naam en het adres veranderen.
// Draait een oude versie (git-commit OUD, standaard b9a155a = v154, nog als Sente) op app.sentetrail.com, bewaart daar gegevens,
// zet dan de huidige build op dezelfde plek en kijkt of alles er nog staat, ook zonder bereik. Daarna: het nieuwe adres,
// het oudste adres (github.io) en doorverwijzingen van de website. Alles lokaal, met een eigen certificaat; niets gaat naar buiten.
// Gebruik: node src/tests/naamtest.js   (nodig: playwright, openssl; eerst python3 src/build.py en node site/tools/build.js)
const {chromium}=require('playwright'),https=require('https'),fs=require('fs'),os=require('os'),path=require('path'),{execFileSync:x}=require('child_process');
const ROOT=path.join(__dirname,'../..'),M=require('../merk.json'),NAAM=M.merken[M.naam].naam,A=M.merken[M.adres],OUD=process.env.OUD||'b9a155a';
const T=fs.mkdtempSync(path.join(os.tmpdir(),'naam-'));x('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',T+'/k','-out',T+'/c','-days','2','-subj','/CN=localhost'],{stdio:'ignore'});
const old=f=>{try{return x('git',['show',OUD+':'+f],{cwd:ROOT,maxBuffer:1e8,stdio:['ignore','pipe','ignore']})}catch{return null}};
const TY={html:'text/html',js:'text/javascript',json:'application/json',css:'text/css',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',webmanifest:'application/manifest+json'};
let nieuw=false,dood=false,bad=0;const ok=(c,t,d)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+t+(c||d===undefined?'':' '+JSON.stringify(d)))},w=ms=>new Promise(r=>setTimeout(r,ms));
const srv=https.createServer({key:fs.readFileSync(T+'/k'),cert:fs.readFileSync(T+'/c')},(q,r)=>{
  if(dood)return q.socket.destroy();const h=q.headers.host.split(':')[0];let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';p=p.slice(1);
  if(h==='cdnjs.cloudflare.com')p='lf/'+path.basename(p).replace('.min','');else if(h.endsWith('github.io'))p=p.replace(/^sente\//,'');else if(h==='sentetrail.com'||h===A.site)p='site/'+p;else if(h!=='app.sentetrail.com'&&h!==A.app)return r.writeHead(503).end();
  if(p.includes('..'))return r.writeHead(400).end();
  let b=null;if(!nieuw&&/^(index\.html|sw\.js|manifest)/.test(p))b=old(p);else try{b=fs.readFileSync(path.join(ROOT,p))}catch{}
  if(!b)return r.writeHead(404).end();r.writeHead(200,{'content-type':TY[p.split('.').pop()]||'application/octet-stream','cache-control':'no-store','access-control-allow-origin':'*'}).end(b)});
(async()=>{await new Promise(r=>srv.listen(8443,'127.0.0.1',r));
  // elke verbinding van de browser, naar welk adres ook, komt op de server hierboven uit
  const px=require('http').createServer((q,r)=>r.writeHead(503).end()).on('connect',(q,s)=>{const u=require('net').connect(8443,'127.0.0.1',()=>{s.write('HTTP/1.1 200 OK\r\n\r\n');u.pipe(s);s.pipe(u)});u.on('error',()=>s.destroy());s.on('error',()=>u.destroy())});await new Promise(r=>px.listen(8442,'127.0.0.1',r));
  const c=await chromium.launchPersistentContext(T+'/p',{viewport:{width:390,height:844},locale:'nl-BE',proxy:{server:'http://127.0.0.1:8442'},args:['--ignore-certificate-errors']});
  const pg=await c.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
  const open=async u=>{await pg.goto(u,{waitUntil:'domcontentloaded'});await pg.waitForFunction(()=>!document.getElementById('splash')||document.getElementById('splash').classList.contains('gone'),null,{timeout:30000}).catch(()=>{});await w(1200)};
  const O='https://app.sentetrail.com/',P=[[50.18,5.57,300],[50.181,5.571,310],[50.182,5.573,320]];
  // 1. de oude app, met gegevens zoals bij een echte loper
  await open(O);ok(await pg.title()==='Sente','oude versie draait als Sente');
  await pg.evaluate(async P=>{const s=(k,v)=>localStorage.setItem('trail.'+k,JSON.stringify(v));
    s('sente.recs',[{id:'rtest',name:'Mijn oude opname',t0:1.7e12,dist:20000,dur:7200,up:500,pts:P,strava:null}]);s('mine',[{id:'p1',n:'Mijn oude lus',w:'La Roche',c:'België',d:12,e:300,l:1,mine:true,trk:P}]);s('favs',['p1']);s('ses.n',5);s('gps.asked',true);s('lang','nl');s('sente.base','x');
    localStorage.setItem('sb-usewnqqhvswypxiotiih-auth-token',JSON.stringify({access_token:'a.b.c',refresh_token:'r',expires_at:Math.floor(Date.now()/1000)+86400*30,expires_in:86400*30,token_type:'bearer',user:{id:'11111111-1111-4111-8111-111111111111',email:'loper@voorbeeld.test'}}));
    await new Promise((ok,no)=>{const q=indexedDB.open('sente');q.onsuccess=()=>{const d=q.result,n=[...d.objectStoreNames];const t=d.transaction(n,'readwrite');const st=t.objectStore(n[0]);try{st.keyPath?st.put({[st.keyPath]:'atest',id:'atest',name:'Horlogerun',t0:1.7e12}):st.put({id:'atest'},'atest')}catch(e){no(e)}t.oncomplete=()=>{d.close();ok()}};q.onerror=no});
    await(await caches.open('sente-base')).put('https://tiles.openfreemap.org/planet/_/1/1/1.pbf',new Response('offline kaart'));await(await caches.open('sente-tiles')).put(location.origin+'/p/b-10.json?t',new Response('x'))},P);
  await pg.reload();await w(1500);const sw=()=>pg.evaluate(()=>navigator.serviceWorker.ready.then(()=>caches.keys()));ok((await sw()).includes('sente-v154'),'oude offline versie staat klaar',await sw());
  const lees=()=>pg.evaluate(async()=>({t:document.title,h:location.hostname,recs:JSON.parse(localStorage['trail.sente.recs']||'[]').map(r=>r.name).join(),mine:JSON.parse(localStorage['trail.mine']||'[]').length,favs:localStorage['trail.favs'],
    login:JSON.parse(localStorage['sb-usewnqqhvswypxiotiih-auth-token']||'{}').user?.id?.slice(0,4),idb:await new Promise(r=>{const q=indexedDB.open('sente');q.onsuccess=()=>{const d=q.result,s=d.objectStoreNames[0],g=d.transaction(s).objectStore(s).count();g.onsuccess=()=>{d.close();r(g.result)}}}),
    kaart:await(await(await caches.open('sente-base')).match('https://tiles.openfreemap.org/planet/_/1/1/1.pbf'))?.text(),wm:document.querySelector('#splash svg.wm')?.getAttribute('aria-label')}));
  const voor=await lees();
  // 2. de update komt binnen op hetzelfde adres
  nieuw=true;await open(O);await w(2500);await open(O);const na=await lees();
  ok(na.t===NAAM&&na.wm===NAAM,'na de update heet de app '+NAAM,na);ok(na.h==='app.sentetrail.com','op het oude adres word je niet weggestuurd',na.h);
  for(const[k,t]of[['recs','opnames'],['mine','eigen routes'],['favs','bewaarde routes'],['login','login'],['idb','runs uit bestanden'],['kaart','offline kaart']])ok(na[k]&&na[k]===voor[k],'bewaard gebleven: '+t,[voor[k],na[k]]);
  ok(await pg.evaluate(()=>localStorage['trail.naam.uitleg'])==='1','uitleg over de nieuwe naam is getoond, één keer');
  await pg.evaluate(()=>location.hash='bewaard');await w(1200);ok(/Mijn oude lus/.test(await pg.evaluate(()=>document.body.innerText)),'eigen route staat zichtbaar in Bewaard');
  dood=true;await open(O).catch(()=>{});const off=await lees().catch(e=>({e:e.message}));ok(off.t===NAAM&&off.recs===voor.recs,'start ook zonder bereik',off);dood=false;
  // 3. gedeelde links: oud en nieuw adres
  const id=JSON.parse(fs.readFileSync(ROOT+'/sug.json'))[3];
  for(const b of new Set([O,`https://${A.app}/`])){await open('about:blank');await open(b+'#route-'+id.id);await w(1500);ok(await pg.evaluate(()=>document.querySelector('.view.on')?.id)==='v-detail'&&new URL(pg.url()).origin+'/'===b,'gedeelde routelink opent op '+b,pg.url())}
  // 4. nieuw adres is een volwaardige app (offline, kaart), geen testversie
  if(A.app!=='app.sentetrail.com'){await open(`https://${A.app}/`);ok((await sw()).some(k=>/^sente-v\d/.test(k)),'nieuw adres werkt ook offline')}
  if(A.app!=='app.sentetrail.com'){await pg.goto(`https://${A.app}/?van=app.sentetrail.com&state=s-abc&code=x1&scope=read,activity:write`);await pg.waitForURL(/app\.sentetrail\.com/,{timeout:8000}).catch(()=>{});await w(800);ok(new URL(pg.url()).hostname==='app.sentetrail.com','Strava koppelen vanaf het oude adres komt daar terug',pg.url());
    await pg.goto(`https://${A.app}/?van=kwaad.test&state=s-abc&code=x1&scope=read`);await w(1500);ok(new URL(pg.url()).hostname===A.app,'terugkeer naar een vreemd adres kan niet',pg.url())}
  // 5. het allereerste adres neemt gegevens mee naar het huidige
  await open('https://sentetrail.github.io/sente/?blijf');await pg.evaluate(()=>{localStorage.clear();localStorage.setItem('trail.sente.recs',JSON.stringify([{id:'rg',name:'Opname van github',t0:1.7e12,dist:1000,dur:600,up:5,pts:[[50,5,1],[50.01,5,1]],strava:null}]))});
  await open('https://sentetrail.github.io/sente/');await w(4000);const g=await lees();ok(g.h===A.app&&/github/.test(g.recs),'github.io brengt je met je gegevens naar '+A.app,g);
  // 6. website
  await pg.goto('https://sentetrail.com/en/routes/index.html?x=1#a');await w(1500);ok(pg.url()===`https://${A.site}/en/routes/index.html?x=1#a`,'oude websitelink komt uit op dezelfde pagina',pg.url());
  await pg.goto('https://sentetrail.com/embed/v1.js');ok(pg.url()==='https://sentetrail.com/embed/v1.js','partnerblok blijft bereikbaar op het oude adres');
  ok(!errs.length,'geen scriptfouten',[...new Set(errs)].slice(0,4));
  await c.close();srv.closeAllConnections?.();srv.close();fs.rmSync(T,{recursive:true,force:true});console.log(bad?`✗ ${bad} fout(en)`:'Naamtest ok');process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
