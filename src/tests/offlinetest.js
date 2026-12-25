// Offline kaarten: een route bewaren, bereik weg (of één streepje zonder internet), de app opnieuw openen, navigeren en weer wissen.
// Draait de gewone build op het echte adres met de echte service worker, alles lokaal. De tegels zijn één vast bestand uit data/paden.json.gz.
// Gebruik: python3 src/build.py && node src/tests/offlinetest.js   (nodig: playwright, openssl)
const {chromium}=require('playwright'),https=require('https'),http=require('http'),net=require('net'),fs=require('fs'),os=require('os'),path=require('path'),{execFileSync:x}=require('child_process');
const ROOT=path.join(__dirname,'../..'),M=require('../merk.json'),APP=M.merken[M.adres].app,T=fs.mkdtempSync(path.join(os.tmpdir(),'off-'));
x('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',T+'/k','-out',T+'/c','-days','2','-subj','/CN=localhost'],{stdio:'ignore'});
const PAD=JSON.parse(require('zlib').gunzipSync(fs.readFileSync(path.join(__dirname,'data/paden.json.gz')))),TEGEL=Buffer.from(Object.values(PAD)[0],'base64');
const TY={html:'text/html',js:'text/javascript',json:'application/json',css:'text/css',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'},H={'access-control-allow-origin':'*','cache-control':'no-store'};
let net_='aan',bad=0,stuk=null,nieuwV='',hang=[];const ok=(c,t,d)=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+t+(c||d===undefined?'':' '+JSON.stringify(d)))},w=ms=>new Promise(r=>setTimeout(r,ms));
const STIJL=JSON.stringify({version:8,sources:{openmaptiles:{type:'vector',url:'https://tiles.openfreemap.org/planet'}},glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',layers:[{id:'background',type:'background',paint:{'background-color':'#111'}},{id:'highway_minor',type:'line',source:'openmaptiles','source-layer':'transportation',paint:{'line-color':'#fff'}}]});
const srv=https.createServer({key:fs.readFileSync(T+'/k'),cert:fs.readFileSync(T+'/c')},(q,r)=>{if(net_==='weg')return q.socket.destroy();if(net_==='zwak'){hang.push(q.socket);return}/* verbinding, maar er komt nooit iets */
  const h=q.headers.host.split(':')[0],u=decodeURIComponent(q.url.split('?')[0]),stuur=(b,t)=>r.writeHead(200,{...H,'content-type':t}).end(b);
  if(h==='tiles.openfreemap.org')return u.startsWith('/styles/')?stuur(STIJL,TY.json):/^\/planet\/?$/.test(u)?stuur(JSON.stringify({tilejson:'3.0.0',tiles:['https://tiles.openfreemap.org/planet/v1/{z}/{x}/{y}.pbf'],minzoom:0,maxzoom:14}),TY.json):/\/planet\//.test(u)?stuur(TEGEL,'application/x-protobuf'):r.writeHead(404,H).end();
  if(h==='fonts.googleapis.com')return stuur('','text/css');let p=(u.endsWith('/')?u+'index.html':u).slice(1);if(h==='cdnjs.cloudflare.com')p='lf/'+path.basename(p).replace('.min','');else if(h!==APP)return r.writeHead(503,H).end();
  if(stuk&&stuk.test(p))return r.writeHead(503,H).end();if(p==='sw.js'&&nieuwV)return stuur(fs.readFileSync(path.join(ROOT,p),'utf8').replace(/const V="[^"]+/,'$&'+nieuwV),TY.js);
  if(p.includes('..'))return r.writeHead(400).end();try{stuur(fs.readFileSync(path.join(ROOT,p)),TY[p.split('.').pop()]||'application/octet-stream')}catch{r.writeHead(404).end()}});
const dec=(p,o=[],v=[0,0,0])=>{let i=0;while(i<p.length){for(let k=0;k<3;k++){let b,s=0,r=0;do{b=p.charCodeAt(i++)-63;r|=(b&31)<<s;s+=5}while(b>=32);v[k]+=r&1?~(r>>1):r>>1}o.push([v[0]/1e5,v[1]/1e5,v[2]])}return o};
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const px=http.createServer((q,r)=>r.writeHead(503).end()).on('connect',(q,s)=>{const u=net.connect(srv.address().port,'127.0.0.1',()=>{s.write('HTTP/1.1 200 OK\r\n\r\n');u.pipe(s);s.pipe(u)});u.on('error',()=>s.destroy());s.on('error',()=>u.destroy())});await new Promise(r=>px.listen(0,'127.0.0.1',r));
  // een route waarvan de start ook in het vak van een andere streek ligt: die streek bekijken mag de kopie niet weggooien
  const IX=JSON.parse(fs.readFileSync(ROOT+'/sug/index.json')),J=k=>JSON.parse(fs.readFileSync(`${ROOT}/sug/${k}.json`)),A=J('stubai-innsbruck').find(m=>{const s=dec(m.p)[0];return IX.some(q=>q.id!=='stubai-innsbruck'&&q.b[1]<=s[0]&&s[0]<=q.b[3]&&q.b[0]<=s[1]&&s[1]<=q.b[2])}),SA=dec(A.p)[0];
  const B=J('sierra-nevada')[0],SPOOR=dec(B.p).map(q=>[q[0],q[1],q[2]]),U={id:'test1',user_id:'x1',name:'Publieke testroute',place:'Sierra',country:'Spanje',track:SPOOR,distance_km:B.d,elev_m:B.e,offroad:.9,created_at:'2026-12-01T10:00:00Z'};
  const c=await chromium.launchPersistentContext(T+'/p',{viewport:{width:390,height:844},locale:'nl-BE',proxy:{server:'http://127.0.0.1:'+px.address().port},args:['--ignore-certificate-errors','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],permissions:['geolocation'],geolocation:{latitude:SA[0],longitude:SA[1],accuracy:6}});
  await c.addInitScript(s=>{if(location.protocol==='https:'&&!localStorage.getItem('trail.gezet')){for(const k in s)localStorage.setItem('trail.'+k,JSON.stringify(s[k]));localStorage.setItem('trail.gezet','1')}},{lang:'nl','ses.n':3,'gps.asked':true,'ibar.until':9e15,'me.lvl':2,'naam.uitleg':1,comm:[U]});
  const p=c.pages()[0]||await c.newPage(),fout=[];p.on('pageerror',e=>fout.push(e.message));
  const open=async h=>{const t=Date.now();await p.goto('data:text/html,');await p.goto(`https://${APP}/${h}`,{waitUntil:'commit',timeout:40000}).catch(()=>{});await p.waitForFunction(()=>document.getElementById('splash')?.classList.contains('gone'),null,{timeout:40000}).catch(()=>{});return Date.now()-t};
  const tot=(f,a,ms=15000)=>p.waitForFunction(f,a,{timeout:ms}).then(()=>true,()=>false),L=k=>p.evaluate(k=>JSON.parse(localStorage.getItem('trail.'+k)),k),detail=n=>tot(n=>document.getElementById('v-detail').innerText.includes(n)&&!!document.getElementById('offl2'),n);
  const tegels=()=>p.evaluate(async()=>(await caches.keys()).includes('sente-base')?(await(await caches.open('sente-base')).keys()).filter(q=>/\/_\/14\//.test(q.url)).length:0);
  const bewaar=async()=>{await p.evaluate(()=>document.getElementById('offl2').click());return tot(()=>/Offline/.test(document.getElementById('offl2').textContent)&&!document.getElementById('offl2').disabled,null,90000)};
  await open('#kaart');await tot(()=>!!navigator.serviceWorker.controller);await w(1500);const nA=A.n.split(' – ')[0];
  await p.evaluate(i=>{location.hash='route-'+i},A.id);ok(await detail(nA)&&await bewaar(),'route in de bergen offline bewaard');const nTA=await tegels();ok(nTA>8,'kaarttegels staan op het toestel',nTA);
  await p.evaluate(()=>{location.hash='route-utest1'});ok(await detail('Publieke testroute')&&await bewaar(),'publieke route van een andere loper offline bewaard');const nAB=await tegels();
  // de streken eromheen laden, zoals wie de kaart bekijkt
  await open('#kaart');await w(4000);await open('#route-'+A.id);await w(3000);ok((await L('offline.m.'+A.id))?.p===A.p,'streek ernaast bekeken: de offline route blijft staan',await L('offline.m.'+A.id));
  // de publieke route zit niet meer in de lijst met de nieuwste routes
  await p.evaluate(()=>localStorage.setItem('trail.comm','[]'));
  for(const[m,naam]of[['weg','geen bereik'],['zwak','één streepje zonder internet']]){net_=m;await c.setOffline(m==='weg');const ms=await open('#route-'+A.id);ok(ms<15000&&await detail(nA),`${naam}: app en bewaarde route openen`,ms);
    await p.evaluate(()=>{location.hash='route-utest1'});ok(await detail('Publieke testroute'),`${naam}: publieke route opent`);
    await p.evaluate(i=>{location.hash='nav-'+i},A.id);await w(700);await p.evaluate(()=>document.querySelector('.sheet.on [data-ok]')?.click());ok(await tot(()=>/km te gaan/.test(document.getElementById('v-nav').innerText.replace(/\n/g,' '))&&!!document.querySelector('#v-nav canvas'),null,20000),`${naam}: navigeren met kaart`);
    await p.evaluate(()=>{location.hash='kaart'});await w(500)}
  // bijwerken bij zwak bereik: een deel van de nieuwe versie komt niet binnen
  const V=()=>p.evaluate(async()=>(await caches.keys()).filter(k=>/^sente-v/.test(k)).join()),bij=()=>p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update().catch(()=>{});await new Promise(o=>setTimeout(o,3500))}).catch(()=>{});
  net_='aan';hang.forEach(x=>x.destroy());await c.setOffline(false);await open('#kaart');const v0=await V();stuk=/^index\.html$/;nieuwV='b';await bij();ok(await V()===v0,'update zonder de app zelf: de vorige versie blijft staan',[v0,await V()]);
  stuk=/leaflet|^sb\.js$|osm\.json/;nieuwV='c';await bij();await w(1500);const vc=await V();ok(vc.endsWith('c'),'update waarvan een deel niet binnenkomt: de rest komt van de vorige versie',vc);stuk=null;
  net_='weg';await c.setOffline(true);await open('#route-'+A.id);ok(await detail(nA),'en zonder bereik gaat de app daarna gewoon open');
  net_='aan';await c.setOffline(false);await open('#bewaard');const wis=async i=>{ok(await tot(i=>!!document.querySelector(`[data-offrm="${i}"]`),i),'staat in de lijst om te wissen');await p.evaluate(i=>document.querySelector(`[data-offrm="${i}"]`).click(),i);await w(2500)};
  await wis('utest1');const na=await tegels();ok(na<nAB&&na>=nTA,'wissen maakt plaats, en de andere route houdt haar kaart',[nTA,nAB,na]);await wis(A.id);ok(await tegels()===0,'alles gewist: geen kaarttegels meer op het toestel',await tegels());
  ok(!fout.length,'geen fouten in de app',fout.slice(0,3));await c.close();srv.close();px.close();fs.rmSync(T,{recursive:true,force:true});console.log(bad?`✗ offlinetest: ${bad} fouten`:'Offlinetest ok');process.exit(bad?1:0)})();
