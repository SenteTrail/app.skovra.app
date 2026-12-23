// Sente start-test (Jonah 21/12: "starten van mijn locatie is effectief daar starten").
// Een lus vanaf je locatie moet op je locatie beginnen en eindigen, ook als het eerste stuk heen en terug is.
const p=require(process.env.PP||'puppeteer-core');
const BASE=process.argv[2]||'http://localhost:8765/test.html';
(async()=>{const b=await p.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
 const pg=await b.newPage();await pg.goto(BASE,{waitUntil:'domcontentloaded'});
 await pg.waitForFunction(()=>window.__t80&&window.__t80.loopFix,{timeout:30000});
 const r=await pg.evaluate(()=>{const st=[51.08,4.37],P=[],dl=.0009;let la=st[0],lo=st[1];
  const add=(a,b,n)=>{for(let i=0;i<n;i++){la+=a;lo+=b;P.push([la,lo,10])}};P.push([la,lo,10]);
  add(dl/2,0,8);add(0,dl,20);add(dl,0,20);add(0,-dl,20);add(-dl,0,20);add(-dl/2,0,8); // 400 m aanloop, lus, 400 m terug
  const st2=[st[0]-.0035,st[1]]; // ook: start 390 m naast het pad
  const out=[st,st2].map(s=>{const f=__t80.loopFix(P.map(q=>q.slice()),s),Q=f.pts,h=(a,b)=>Math.hypot((a[0]-b[0])*111.2,(a[1]-b[1])*70);return{a:Math.round(h(Q[0],s)*1000),z:Math.round(h(Q[Q.length-1],s)*1000)}});
  return out});
 const bad=r.filter(x=>x.a>10||x.z>10);
 await b.close();
 if(bad.length){console.log('✗ lus start of eindigt niet op de gekozen start:',JSON.stringify(r));process.exit(1)}
 console.log('Start ok: lus begint en eindigt op je locatie',JSON.stringify(r));
})().catch(e=>{console.log('✗ starttest',e.message);process.exit(1)});
