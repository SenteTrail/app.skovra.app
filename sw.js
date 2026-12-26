const V="sente-v218";
const SHELL=["./","index.html","manifest.webmanifest","icon-192.png","sb.js","osm.json","sug-ids.json","apple-touch-icon.png","https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js","https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css","https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"];
// Bijwerken bij zwak bereik: lukt een bestand niet, dan gaat het vorige mee. De app zelf moet vers binnen zijn, anders blijft de vorige versie gewoon staan:
// een half opgehaalde versie wiste anders de goede, en dan ging de app zonder bereik niet meer open.
const VERS=["./","index.html"],haal=(c,u)=>c.add(new Request(u,VERS.includes(u)?{cache:"no-store"}:{})).catch(async e=>{if(VERS.includes(u))throw e;const h=await caches.match(u);if(h)await c.put(u,h);else if(/sb\.js$|leaflet\.min/.test(u))throw e});
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(SHELL.map(u=>haal(c,u)))).then(()=>self.skipWaiting(),async e=>{await caches.delete(V);throw e}))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!=="sente-tiles"&&k!=="sente-base"&&k!=="sente-vt"&&k!=="sente-ml1"&&k!=="sente-lopers").map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// zwak bereik in het bos: niet blijven wachten als we al iets hebben
const late=(net,hit,ms)=>hit?Promise.race([net.then(r=>r.ok?r:hit),new Promise(r=>setTimeout(r,ms,hit))]).catch(()=>hit):net;
let vtN=0;async function vtTrim(c){try{const k=await c.keys();if(k.length>6000)for(const r of k.slice(0,k.length-5000))await c.delete(r)}catch{}}
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);if(e.request.method!=="GET")return;
  if(/overpass/.test(u.host))return;
  if(/tile\.openstreetmap\.org|tile\.opentopomap\.org|arcgisonline\.com/.test(u.host)){e.respondWith(caches.open("sente-base").then(c=>c.match(e.request.url)).then(h=>h||fetch(e.request)));return}
  // kaartprogramma: verandert zelden en moet er ook na een app-update zonder bereik nog staan
  if(/\/ml\/[^/]+\.(js|css)$/.test(u.pathname)){e.respondWith(caches.open("sente-ml1").then(async c=>{const hit=await c.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}));return}
  // welke kaartversie nu geldt: eerst het net (oude versies verdwijnen daar), anders wat we hebben
  if(/openfreemap\.org$/.test(u.host)&&/^\/planet\/?$/.test(u.pathname)){e.respondWith(caches.open("sente-vt").then(async c=>{const hit=await c.match(e.request);return late(fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r}),hit,2500)}));return}
  // Kaarttegels (OpenFreeMap vector, lettertypes, iconen, hoogtedata): cache-first, zodat in- en uitzoomen op plekken die je al zag meteen scherp is
  if(/tiles\.openfreemap\.org|tiles\.mapterhorn\.com|elevation-tiles-prod/.test(u.host+u.pathname)){
    if(u.pathname.startsWith("/styles/")){e.respondWith(caches.open("sente-vt").then(async c=>{const hit=await c.match(e.request);const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r}).catch(()=>hit);return hit||net}));return}
    e.respondWith(caches.open("sente-vt").then(async c=>{const hit=await c.match(e.request);if(hit)return hit;
      // bewaard voor offline (zonder kaartversie in de sleutel): enkel gebruiken als het net te traag of weg is, zo blijft de kaart online actueel
      const sv=await caches.open("sente-base").then(b=>b.match(u.href.replace(/(openfreemap\.org\/planet\/)[^/]+\//,"$1_/")));
      return late(fetch(e.request).then(r=>{if(r.ok){c.put(e.request,r.clone());if(++vtN%250===0)vtTrim(c)}return r}),sv,2500)}));return}
  const tiles=(u.pathname.includes("/p/")||u.pathname.includes("/l/"))&&u.pathname.endsWith(".json");
  const stat=tiles||/cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/.test(u.host)||/\.(png|webmanifest)$|osm\.json$|sb\.js$|\/ml\/.+\.(js|css)$/.test(u.pathname);
  if(stat){e.respondWith(caches.open(tiles?"sente-tiles":V).then(async c=>{const hit=await c.match(e.request);if(hit)return hit;const res=await(/fonts\.googleapis/.test(u.host)?Promise.race([fetch(e.request),new Promise(r=>setTimeout(r,3000,Response.error()))]):fetch(e.request));/* letters mogen het openen bij zwak bereik nooit ophouden */if(res.ok||res.type==="opaque")c.put(e.request,res.clone());return res}));return}
  if(e.request.mode==="navigate"||u.pathname.endsWith("/")||u.pathname.endsWith(".html")){
    e.respondWith(caches.match(e.request).then(h=>h||caches.match("index.html")).then(hit=>late(fetch(e.request,{cache:"no-store"}).then(res=>{const cp=res.clone();if(res.ok)caches.open(V).then(c=>c.put(e.request,cp));return res}),hit,1500)));} // zwak bereik: na 1,5 s de bewaarde app tonen (was 4 s zwart scherm bij elke start); de nieuwe versie komt via de update-check
});
