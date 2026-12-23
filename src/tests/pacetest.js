// Sente tempotest: looptijd op eigen niveau (loopprofiel, runs, stilstaan, Strava-API telt niet mee, herinnering).
// Gebruik: node src/tests/pacetest.js http://localhost:8777/test.html   (SHOT=map maakt schermafbeeldingen)
const p=require(process.env.PP||'puppeteer-core');
const BASE=process.argv[2]||'http://localhost:8777/test.html';
const w=ms=>new Promise(r=>setTimeout(r,ms));let bad=0;
const ok=(c,t,x='')=>{if(!c)bad++;console.log(c?'✓':'✗',t,c?'':x)},near=(a,b,t)=>Math.abs(a-b)<=t;
(async()=>{const b=await p.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
 const pg=await b.newPage();await pg.setViewport({width:+process.env.W||390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:process.env.SHOT?2:1});
 const errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await pg.evaluateOnNewDocument(()=>{try{localStorage.setItem('trail.gps.asked','true');localStorage.setItem('trail.lang','"nl"')}catch{}});
 await pg.setRequestInterception(true);pg.on('request',r=>/^http:\/\/localhost/.test(r.url())?r.continue():r.abort());
 await pg.goto(BASE);await w(2500);const shot=n=>process.env.SHOT?pg.screenshot({path:process.env.SHOT+'/'+n+'.png'}):0;
 const ev=(f,...a)=>pg.evaluate(f,...a);
 const reset=()=>ev(()=>{__pace.store.set("pace.flat",[]);__pace.store.set("health.on",0);document.querySelectorAll('.sheet.on').forEach(x=>x.id&&x.id!=='tsheet'&&x.id!=='tpob'?x.classList.remove('on'):x.remove());for(const [k,v] of [['pace',{}],['pace.runs',[]],['pace.ask',{}],['sente.recs',[]]])__pace.store.set(k,v);__pace.dirty()});
 await reset();
 // zonder gegevens: zinnige tijd, gemarkeerd als schatting, met één vraag die je kan wegvegen
 const id=await ev(()=>document.querySelector('[data-cid]').dataset.cid);
 await ev(i=>location.hash='route-'+i,id);await w(900);await shot('route-zonder');
 ok(await ev(()=>__pace.pace().src===''&&/schatting|geschat/.test(document.querySelector('.big [data-tl]').textContent)&&__pace.tmin(10,250)>60&&__pace.tmin(10,250)<120),'zonder gegevens: voorlopige tijd, gemarkeerd als schatting');
 ok(await ev(()=>!!document.querySelector('#tpn')),'route toont één vraag');
 await ev(()=>document.querySelector('.tpnx').click());await w(100);
 ok(await ev(()=>!document.querySelector('#tpn')&&__pace.paceNudge()===''),'vraag wegvegen werkt en blijft weg');
 // loopprofiel invullen via het scherm
 await reset();await ev(()=>document.querySelector('.big [data-go=pace]').click());await w(300);await shot('profiel-leeg');
 const t0=await ev(()=>document.querySelector('.big [data-tm]').textContent);
 const fill=async(f,v)=>ev((f,v)=>{const e=document.querySelector(`[data-f="${f}"]`);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))},f,v);
 await fill('trk',20);await fill('tru',500);await fill('trh',2);await fill('trm',20);await fill('rdm',45);await ev(()=>document.querySelector('[data-v="1"]').click());await w(400);
 const st=await ev(()=>({o:__pace.store.get('pace',{}),P:__pace.pace(),t:document.querySelector('.big [data-tm]').textContent,l:document.querySelector('.big [data-tl]').textContent,v:document.querySelector('#tpl').textContent}));await shot('profiel-ingevuld');
 ok(st.o.tr.m===140&&st.o.rd.m===45&&st.o.vol===1&&st.P.src==='prof','loopprofiel bewaard',JSON.stringify(st));
 ok(st.t!==t0&&/jouw tempo/.test(st.l),'route rekent meteen met jouw tempo',t0+' → '+st.t);
 ok(await ev(()=>Math.abs(__pace.tmin(20,500)-140)<20),'ingevulde trail komt ongeveer terug als tijd');
 ok(await ev(()=>document.querySelector('[data-f="vo"]').disabled),'VO2max kan pas na toestemming');
 await ev(()=>{document.querySelector('#tsheet details').open=true;document.querySelector('#tpc').click()});await fill('vo',50);
 const v1=await ev(()=>__pace.store.get('pace',{}).vo);await ev(()=>document.querySelector('#tpc').click());const v2=await ev(()=>__pace.store.get('pace',{}).vo);
 ok(v1===50&&v2===undefined,'toestemming uitzetten wist VO2max',v1+','+v2);
 ok(await ev(()=>Math.abs(__pace.vo10(50)*10-41.8)<1),'VO2max 50 geeft ongeveer 42 min op 10 km');
 await fill('trm',59);await fill('trh',0);await fill('trk',50);ok(await ev(()=>__pace.store.get('pace',{}).tr.km===20),'onmogelijke tijd wordt geweigerd');
 // zelf instellen en terug
 await ev(()=>document.querySelector('[data-m="1"]').click());await ev(()=>document.querySelector('[data-s="5"]').click());await w(200);await shot('zelf');
 ok(await ev(()=>__pace.pace().src==='man'),'zelf instellen');await ev(()=>document.querySelector('[data-m="0"]').click());ok(await ev(()=>__pace.pace().src==='prof'),'terug naar automatisch');
 // echte runs: 5 opnames van 6 min per km-effort, met een lange pauze die niet meetelt; Strava-API telt nooit mee
 await reset();
 const r=await ev(()=>{const mk=(i,pMin,rest)=>{const pts=[];let t=Date.now()-i*864e5*3;const t0=t,n=1000;for(let k=0;k<=n;k++){pts.push([50+k*10/n/111.195,5,100+(k%200<100?k%100:100-k%100)*.4,t]);t+=pMin*60000*12/n;if(k===500)t+=rest*60000}
    return{id:'t'+i,name:'t',t0,dist:10000,dur:(t-t0)/1000,up:200,pts}};
   const one=mk(1,6,30),mv=__pace.movSec(one.pts)/60;for(let i=1;i<6;i++)__pace.recs.put(mk(i,6,30));return{mv,P:__pace.pace(),m:__pace.tmin(10,200)}});
 ok(near(r.mv,72,1.5),'30 minuten stilstaan telt niet mee',r.mv);ok(r.P.src==='runs'&&r.P.n===5&&near(r.m,72,3),'5 runs bepalen de tijd',JSON.stringify(r));
 const s=await ev(()=>{const u={id:'u1',identities:[]},pr={id:'u1',name:'T',created_at:'2026-01-01'};__stravaTest({user:u,prof:pr,data:{profiles:[pr],follows:[],runs:[],myRuns:[{id:9,distance_m:10000,duration_s:2400,elev_gain_m:0,started_at:'2026-12-01T10:00:00Z',strava_api:true,strava_id:5}]}});__pace.dirty();return __pace.pace().n});
 ok(s===5,'runs uit de Strava-API tellen niet mee',s);
 // GPX-bestand
 const g=await ev(()=>{const f=(type,t0)=>{let x='';for(let k=0;k<=300;k++)x+=`<trkpt lat="${50+k*.0003}" lon="5"><ele>100</ele><time>${new Date(t0+k*12000).toISOString()}</time></trkpt>`;return __pace.parseGpxFull(`<gpx xmlns="http://www.topografix.com/GPX/1/1"><trk><type>${type}</type><trkseg>${x}</trkseg></trk></gpx>`)};
   const a=f('running',Date.parse('2026-11-01'));return[__pace.paceAdd(a),__pace.paceAdd(a),__pace.paceAdd(f('cycling',Date.parse('2026-11-02'))),__pace.pace().n]});
 ok(g.join()==='1,2,0,6','GPX telt één keer mee, fiets niet',g);
 // Apple Health / Health Connect (nagebootst): koppelen, dubbels, zonder hoogtemeters, ontkoppelen wist alles
 await reset();const hl=await ev(async()=>{const T=Date.now()-864e5,out=[];let up=true;window.__health={isAvailable:async()=>({available:true,name:'Apple Health'}),request:async()=>({granted:true}),runs:async()=>({runs:[1,2,3,4].map(i=>({t:T-i*864e5,km:10,dur:3600,...(up?{up:200}:{})}))})};
   const tap=async()=>{document.querySelector('#tsheet')?.remove();__pace.paceSheet();const b=document.querySelector('[data-health]'),t=b.textContent;b.click();await new Promise(r=>setTimeout(r,150));return t};
   await tap();out.push(__pace.pace().n,__pace.pace().src);const t2=await tap();out.push(/ontkoppel/.test(t2),__pace.pace().n);up=false;await tap();const P=__pace.pace();out.push(P.n,P.src,P.p>5&&P.p<7);await tap();out.push(__pace.pace().src);delete window.__health;document.querySelector('#tsheet').remove();return out});
 ok(hl.join()==='4,runs,true,0,0,prof,true,','Apple Health / Health Connect: koppelen, zonder hoogtemeters en ontkoppelen',hl);
 // planner toont jouw tijd
 await ev(()=>{location.hash='plannen'});await w(900);ok(await ev(()=>!!document.querySelector('#ptime').closest('[data-go=pace]')),'tijd in planner is aantikbaar');
 await reset();await ev(()=>__pace.paceOnb());await w(200);await shot('eerste-vraag');await ev(()=>document.querySelector('#tpob [data-m="75"]').click());ok(await ev(()=>Math.abs(__pace.tmin(10,250)-75)<1),'antwoord bij de eerste start');
 ok(!errs.length,'geen scriptfouten',errs);await b.close();console.log(bad?`✗ ${bad} fout`:'✓ tempotest ok');process.exit(bad?1:0)})();
