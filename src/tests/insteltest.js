// Instellingen (Jonah, 25/12: "heel overzichtelijk ... met toch veel opties"): elke tegel met een echte tik, in vier talen en op klein en groot scherm.
// Bewaakt: twaalf tegels passen zonder scrollen, elke tegel doet iets, een schakelaar wordt bewaard, ‹ gaat terug, de stand klopt na een ander blad, en wegvegen sluit.
// Gebruik: node src/tests/insteltest.js [http://localhost:8777/test.html]   ALLES = alle schermmaten tegelijk, ongeveer 30 s
const pp=require(process.env.PP||'puppeteer-core'),url=(process.argv[2]||'http://localhost:8777/test.html').replace(/[?#].*/,'')+'?remote#kaart';
const w=ms=>new Promise(r=>setTimeout(r,ms));let bad=0;
async function ronde(b,taal,W,H){const nm=`${taal} ${W}x${H}`,ok=(c,m,x)=>{if(!c){bad++;console.log(`✗ ${nm}: ${m}${x!=null?' · '+x:''}`)}};
  const c=await b.createBrowserContext(),pg=await c.newPage(),fout=[];pg.on('pageerror',e=>fout.push(e.message));await pg.setViewport({width:W,height:H,isMobile:true,hasTouch:true});
  await pg.setRequestInterception(true);pg.on('request',r=>/^(http:\/\/localhost|data:|blob:)/.test(r.url())?r.continue():r.abort());
  await pg.evaluateOnNewDocument(t=>{if(localStorage['trail.klaar'])return;const S={klaar:1,lang:t,'gps.asked':true,'me.lvl':2,'ses.n':1,'ibar.until':9e15,'plan.mijd':{w:0,g:0},'nav.voice':true,'nav.koers':false,'watch.brand':'garmin'};for(const k in S)localStorage['trail.'+k]=JSON.stringify(S[k])},taal);
  await pg.goto(url,{waitUntil:'domcontentloaded'});
  const wacht=async(f,...a)=>{const t=Date.now();while(Date.now()-t<9000){if(await pg.evaluate(f,...a).catch(()=>0))return true;await w(60)}return false};
  const L=k=>pg.evaluate(k=>JSON.parse(localStorage['trail.'+k]??'null'),k),tik=async s=>{const p=await pg.evaluate(s=>{const e=[...document.querySelectorAll(s)].pop();if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);return[x,y,!!t&&(e.contains(t)||t.contains(e))]},s);if(!p||!p[2]){ok(false,'niet te tikken: '+s);return}await pg.touchscreen.tap(p[0],p[1]);await w(120)};
  const open=async a=>{await pg.evaluate(a=>{const b=document.createElement('button');b.dataset.go='settings'+(a?':'+a:'');document.body.appendChild(b);b.click();b.remove()},a);await w(300)};
  const blad=()=>pg.evaluate(()=>document.querySelectorAll('.sheet.on').length),aan=k=>pg.evaluate(k=>document.querySelector(`#ssheet [data-in=${k}]`)?.classList.contains('aan'),k);
  ok(await wacht(()=>document.readyState==='complete'&&!!window.__store),'app gestart');await wacht(()=>{const s=document.getElementById('splash');return!s||s.classList.contains('gone')});await w(300);await open();
  const m=await pg.evaluate(()=>{const p=document.querySelector('#ssheet>.rsum');return{n:p.querySelectorAll('.tg').length,over:p.scrollHeight-p.clientHeight,knip:[...p.querySelectorAll('.tg b,.tg small,.tg')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)}});
  ok(m.n===12,'twaalf tegels',m.n);if(H>=640)ok(m.over<=1,'past zonder scrollen',m.over+' px te hoog');ok(!m.knip.length,'geen afgeknipte tekst',m.knip.join(', '));
  for(const[k,s,f]of[['riv','plan.mijd',v=>v.w===1&&v.g===0],['gev','plan.mijd',v=>v.w===1&&v.g===1],['stem','nav.voice',v=>v===false],['koers','nav.koers',v=>v===true]]){const a=await aan(k);await tik(`#ssheet [data-in=${k}]`);ok(f(await L(s)),k+' wordt bewaard',JSON.stringify(await L(s)));ok(await aan(k)!==a,k+' toont de nieuwe stand')}
  await tik('#ssheet [data-in=riv]');await tik('#ssheet [data-in=gev]');ok((await L('plan.mijd')).w===0,'weer uit');
  // het blad hertekent terwijl je vinger op een tegel ligt: de tik telt nog, en het blad blijft open
  {const q=await pg.evaluate(()=>{const r=document.querySelector('#ssheet [data-in=priv]');r.scrollIntoView({block:'nearest'});const b=r.getBoundingClientRect();return[b.left+b.width/2,b.top+b.height/2]}),v=await pg.touchscreen.touchStart(...q);
   await pg.evaluate(()=>{localStorage['trail.watch.brand']='"coros"';const d=document.createElement('i');document.body.appendChild(d);d.remove()});await w(120);await v.end();
   ok(await wacht(()=>!!document.querySelector('#ssheet [data-go=privacy]')),'tikken terwijl het blad hertekent');await w(500);if(await blad())await tik('#ssheet [data-in=terug]');else await open();await wacht(()=>document.querySelectorAll('#ssheet .tg').length===12);
   ok(await wacht(()=>/Coros/i.test(document.querySelector('#ssheet [data-in=klok]').textContent)),'de nieuwe stand staat er daarna op')}
  // een melding die verdwijnt mag de tegels niet laten verspringen, en met je vinger op het scherm verschuift er niets
  {const top=()=>pg.evaluate(()=>Math.round(document.querySelector('#ssheet>.rsum').getBoundingClientRect().top)),t0=await top(),v=await pg.touchscreen.touchStart(40,t0+34);await pg.evaluate(()=>toast('Even een melding'));await w(200);ok(await top()===t0,'melding verschuift het blad niet onder je vinger',[t0,await top()]);
   await v.end();await wacht(()=>!document.getElementById('toast').classList.contains('on'));if(!await blad())await open();
   await pg.evaluate(()=>toast('Nog een melding'));await w(600);const t1=await top();await wacht(()=>!document.getElementById('toast').classList.contains('on'));await w(500);ok(await top()===t1,'blad verspringt niet als de melding weggaat',[t1,await top()])}
  // de vier onderdelen van het blad zelf: open, iets erin, en ‹ terug
  for(const[k,s]of[['klok','[data-hb]'],['kop','[data-in=login]'],['priv','[data-go=privacy]'],['meer','#shelp']]){await tik(`#ssheet [data-in=${k}]`);ok(await wacht(s=>!!document.querySelector('#ssheet '+s),s),k+' opent');if(k==='klok'){await tik('#ssheet [data-hb=suunto]');ok(await L('watch.brand')==='suunto','horloge gekozen')}await tik('#ssheet [data-in=terug]');ok(await wacht(()=>document.querySelectorAll('#ssheet .tg').length===12),k+': terug naar de tegels')}
  ok(await pg.evaluate(()=>/Suunto/.test(document.querySelector('#ssheet [data-in=klok]').textContent)),'tegel toont het gekozen horloge');
  // bladen erboven: open, sluit, en Instellingen staat er nog
  for(const k of['tempo','val','nood','taal']){await tik(`#ssheet [data-in=${k}]`);ok(await wacht(()=>document.querySelectorAll('.sheet.on').length===2),k+' opent een blad');
    if(k==='nood')await pg.evaluate(()=>{document.getElementById('ecn').value='Lien';document.getElementById('ecp').value='+32470000000';document.getElementById('ecn').closest('form').requestSubmit()}),await w(300);
    await pg.evaluate(()=>closeSheet?.([...document.querySelectorAll('.sheet.on')].pop())).catch(()=>pg.evaluate(()=>{const s=[...document.querySelectorAll('.sheet.on')].pop();s.dispatchEvent(new MouseEvent('click',{bubbles:true}))}));ok(await wacht(()=>document.querySelectorAll('.sheet.on').length===1&&!!document.getElementById('ssheet')),k+' dicht: terug bij Instellingen')}
  ok(await wacht(()=>/Lien/.test(document.querySelector('#ssheet [data-in=nood]').textContent)),'tegel toont het nieuwe noodcontact');
  // wegvegen, en de sprong vanuit de planner
  await pg.evaluate(()=>{document.querySelector('#ssheet>.rsum').scrollTop=0});
  const t=await pg.touchscreen.touchStart(W/2,await pg.evaluate(()=>document.querySelector('#ssheet h2').getBoundingClientRect().top+4));const y0=await pg.evaluate(()=>document.querySelector('#ssheet h2').getBoundingClientRect().top);for(let i=1;i<=8;i++){await t.move(W/2,Math.min(H-3,y0+i*22));await w(15)}await t.end();ok(await wacht(()=>!document.querySelector('.sheet.on')),'wegvegen sluit',await blad());
  await open('mijd');ok(await pg.evaluate(()=>document.querySelectorAll('#ssheet .tg.wijs').length===2),'vanuit de planner: beide vermijd-tegels aangeduid');await tik('#ssheet [data-x]');ok(await blad()===0,'Sluiten sluit');
  await open('priv');ok(await pg.evaluate(()=>!!document.querySelector('#ssheet [data-go=privacy]')),'rechtstreeks naar een onderdeel');
  await pg.reload({waitUntil:'domcontentloaded'});ok(await wacht(()=>!!window.__store),'herstart');await wacht(()=>{const s=document.getElementById('splash');return!s||s.classList.contains('gone')});await open();ok(!await aan('stem')&&await aan('koers'),'keuzes blijven na herstarten');
  // de klassieke kaart blijft te kiezen (vaste regel: een update haalt niets weg): omzetten herlaadt, de keuze blijft, en terug kan
  for(const v of['2','0']){await open('meer');const er=await wacht(()=>!!document.getElementById('sklas'));ok(er,'keuze Klassieke kaart staat er');if(!er)break;await pg.evaluate(()=>{window.__oud=1});await tik('#sklas');
    ok(await wacht(v=>!window.__oud&&!!window.__store&&localStorage['ml.off']===v,v),'klassieke kaart '+(v==='2'?'aan':'uit'),await pg.evaluate(()=>localStorage['ml.off']));await wacht(()=>{const s=document.getElementById('splash');return!s||s.classList.contains('gone')});await w(400);
    if(v==='2'){await wacht(()=>!!map);await pg.evaluate(()=>document.getElementById('lyr').click());ok(await pg.evaluate(()=>!document.getElementById('mlcl').hidden),'op de klassieke kaart staat de weg terug bij de lagen');await pg.evaluate(()=>{document.getElementById('lsheet').hidden=true})}}
  ok(!fout.length,'geen fouten',fout[0]);await c.close();console.log('klaar '+nm)}
(async()=>{const b=await pp.launch({executablePath:process.env.CHROME||'/opt/pw-browsers/chromium',args:['--no-sandbox']});const R=[['nl',393,852],['fr',375,667],['de',375,667],['en',430,932],['de',320,568]];
  await Promise.all([0,1,2].map(async()=>{let r;while(r=R.shift())await ronde(b,...r).catch(e=>{bad++;console.log('✗ '+r+': '+e.message)})}));await b.close();console.log(bad?bad+' fout':'instellingen ok');process.exit(bad?1:0)})();
