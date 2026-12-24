// iPhone-app: geen wedstrijdparcoursen zonder toestemming, ook niet via link, wedstrijdfiche of offline kopie. Web: alles blijft.
const pp=require(process.env.PP||"puppeteer-core"),d=require("../../wedstrijden.json"),U=process.argv[2]||"http://localhost:8765/test.html",wacht=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await pp.launch({executablePath:process.env.CHROME||"/usr/bin/google-chrome",args:["--no-sandbox"]});let fout=0;const ok=(n,v)=>{console.log(v?"✓":"✗",n);if(!v)fout=1};
  for(const ios of[true,false]){const n=ios?"iPhone":"web",c=await b.createBrowserContext(),p=await c.newPage(),err=[];p.on("pageerror",e=>err.push(e.message));let geladen=0;await p.setViewport({width:393,height:852});p.on("request",r=>{if(/wedstrijden\.json/.test(r.url()))geladen=1});
    await p.evaluateOnNewDocument((ios,m)=>{localStorage.setItem("trail.lang",'"nl"');if(ios)window.Capacitor={getPlatform:()=>"ios",isNativePlatform:()=>false,Plugins:{}};localStorage.setItem("trail.offline",JSON.stringify([m.id]));localStorage.setItem("trail.offline.m."+m.id,JSON.stringify(m))},ios,d[1]);
    await p.goto(U+"#ontdek",{waitUntil:"domcontentloaded"});await wacht(3500);
    ok(n+": offline kopie "+(ios?"verborgen":"zichtbaar"),await p.evaluate(()=>__t78.races().n>0)===!ios);
    await p.evaluate(()=>raceSheet(__t78.races().i));await wacht(2500);
    ok(n+": wedstrijdfiche opent",await p.evaluate(()=>!!document.querySelector("#rccl")));
    ok(n+": parcoursen in fiche "+(ios?"weg":"aanwezig"),await p.evaluate(()=>!!document.querySelector('.sheet a[href^="#route-w"]'))===!ios);
    await p.evaluate(()=>document.querySelector("#rccl").click());
    await p.evaluate(id=>{location.hash="route-"+id},d[0].id);await wacht(2500);const t=await p.evaluate(()=>document.querySelector("#v-detail").innerText);
    ok(n+": gedeelde link "+(ios?"geeft uitleg":"opent route"),ios?/niet in de iPhone-app/.test(t):t.includes("Stubai")&&!/vinden we niet/.test(t));
    ok(n+": bestand "+(ios?"niet ":"")+"geladen",!!geladen===!ios);ok(n+": geen fouten "+err.join("|").slice(0,200),!err.length);await c.close()}
  await b.close();process.exit(fout)})();
