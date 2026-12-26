// Sente SOS-test: SOS-scherm, automatisch verwittigen (nagebootste server) en valdetectie op nagebootste bewegingen.
// Belt en verstuurt nooit iets echt: tel:- en sms:-links worden enkel gelezen, niet aangetikt, en al het verkeer naar buiten is geblokkeerd.
// De nagebootste bewegingen zijn geen echte valpartijen: ze bewaken de regels, ze bewijzen niet hoe goed een echte val herkend wordt.
// Gebruik: python3 src/build.py --test && (python3 -m http.server 8777 &) && node src/tests/sostest.js [url]
const BASE=process.argv[2]||'http://localhost:8777/test.html';let L;try{L=require(process.env.PP||'puppeteer-core')}catch{L=require('playwright')}const PW=!!L.chromium;
const w=ms=>new Promise(r=>setTimeout(r,ms));let bad=0;const ok=(c,t,x='')=>{if(!c)bad++;console.log((c?'✓ ':'✗ ')+t+(c?'':' '+JSON.stringify(x)))};
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const INIT=([st,nat])=>{for(const k in st)if(localStorage.getItem('trail.'+k)==null)localStorage.setItem('trail.'+k,JSON.stringify(st[k]));
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{watchPosition:()=>1,clearWatch(){},getCurrentPosition(){}}});
  if(nat){window.__m={on:0,alarm:0,off:0,f:null};const P=new Proxy({SenteMotion:{addListener:async(n,f)=>{__m.f=f;return{remove(){__m.f=null}}},start:async()=>{__m.on++},stop:async()=>{__m.on--},alarm:async()=>{__m.alarm++},alarmOff:async()=>{__m.off++}},
    BackgroundGeolocation:{addWatcher:()=>'w',removeWatcher:async()=>{},openSettings:async()=>{}}},{get:(t,k)=>t[k]||new Proxy({},{get:(_,m)=>m==='then'?undefined:async()=>({})})});window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',isPluginAvailable:()=>true,Plugins:P}}};
// nagebootste bewegingen in g, 50 per seconde
const SIM=()=>{let s=1;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,gs=()=>(rnd()+rnd()+rnd()+rnd()-2)*1.2;
  window.__sim=(seed,parts)=>{s=seed*7919+13;const D=__sos.fallDet();let t=1e12,hit=null,n=0,dir=[.15,.95,.25];const emit=(x,y,z)=>{const r=D.push(t,x,y,z);if(r&&hit===null)hit=t;t+=20};
    for(const[k,sec,a=1]of parts){const N=sec*50,f=2.6+rnd()*.4,ph=rnd(),stp=()=>a*(1.9+rnd()*1.1);let pk=stp(),lp=-1;
      if(k==='draai')dir=a===1?[.93,.1,-.3]:[.1,-.2,.95];
      for(let i=0;i<N;i++){const u=i/50*f+ph,c=Math.floor(u),p=u-c;if(c!==lp){lp=c;pk=stp()}
        if(k==='loop'){const m=p<.35?1+pk*Math.sin(p/.35*Math.PI):.25+rnd()*.2,l=.25*Math.sin(u*Math.PI);emit(dir[0]*m+l+gs()*.12,dir[1]*m+gs()*.15,dir[2]*m+gs()*.15)}
        else if(k==='stap'){const m=1+a*.35*Math.sin(u*2*Math.PI);emit(dir[0]*m+gs()*.06,dir[1]*m+gs()*.06,dir[2]*m+gs()*.06)}
        else if(k==='klap'){const m=i<2?.3:i<5?a:1+gs()*.8;emit(dir[0]*m+gs()*.3,dir[1]*m+gs()*.3,dir[2]*m+gs()*.3)}
        else if(k==='rol')emit(gs()*.9,gs()*.9+.3,gs()*.9);
        else if(k==='draai'){emit(dir[0]+gs()*.02,dir[1]+gs()*.02,dir[2]+gs()*.02)}
        else/* stil */emit(dir[0]+gs()*(a===1?.012:.05),dir[1]+gs()*.012,dir[2]+gs()*.012)}n++}
    return hit!==null}};
(async()=>{const args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'],b=PW?await L.chromium.launch({args}):await L.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args});
 const open=async(hash,st={},nat=0)=>{const c=PW?await b.newContext({viewport:{width:390,height:844},userAgent:UA,locale:'nl-BE'}):await (b.createBrowserContext||b.createIncognitoBrowserContext).call(b),p=await c.newPage();if(!PW){await p.setViewport({width:390,height:844});await p.setUserAgent(UA)}
  p.on('pageerror',e=>{if(!/_leaflet_pos/.test(e.message)){bad++;console.log('✗ fout in de app:',e.message.slice(0,200))}});
  if(PW)await p.route('**/*',r=>/^http:\/\/localhost/.test(r.request().url())?r.continue():r.abort());else{await p.setRequestInterception(true);p.on('request',r=>/^http:\/\/localhost/.test(r.url())?r.continue():r.abort())}
  const s=[{'gps.asked':true,lang:'nl','ses.n':1,'ibar.until':9e15,'pace.ask':{no:3,t:9e15},...st},nat];await(PW?p.addInitScript(INIT,s):p.evaluateOnNewDocument(INIT,s));await p.goto(BASE+hash,{waitUntil:'domcontentloaded'});
  const t=Date.now();while(Date.now()-t<15000&&!await p.evaluate(()=>!!(window.__sos&&window.__run&&__run.R().length>60)).catch(()=>0))await w(100);await p.evaluate(SIM);return{p,close:()=>c.close()}};
 const until=async(p,f,a,ms=8000)=>{const t=Date.now();while(Date.now()-t<ms){if(await p.evaluate(f,a).catch(()=>0))return true;await w(60)}return false};
 // 1. herkenning
 {const{p,close}=await open('#kaart');const run=(parts,n=60)=>p.evaluate(([q,n])=>{let k=0;for(let i=1;i<=n;i++)if(__sim(i,q))k++;return k/n},[parts,n]);
  let r=await run([['loop',60],['klap',1,7],['rol',2],['draai',25]]);ok(r>=.95,`harde val en daarna stil: ${Math.round(r*100)}% herkend`,r);
  r=await run([['loop',60],['klap',1,5.5],['draai',25,2]]);ok(r>=.9,`gewone val en daarna stil: ${Math.round(r*100)}% herkend`,r);
  r=await run([['stap',60,1.4],['klap',1,5],['draai',25]]);ok(r>=.9,`val tijdens stevig stappen: ${Math.round(r*100)}% herkend`,r);
  const N=[['een uur gewoon lopen',[['loop',3600]],3],['een kwartier zware afdaling',[['loop',300],['loop',900,1.9]],6],['stoppen aan een kruispunt',[['loop',90],['stil',40],['loop',60],['stil',90],['loop',30]]],['stoppen en gsm uit de zak op een bank leggen',[['loop',90],['stil',3],['draai',60]]],
   ['sprong en verder lopen',[['loop',60],['klap',1,8],['loop',60]]],['struikelen, opstaan en verder lopen',[['loop',60],['klap',1,7],['rol',2],['draai',7],['loop',60]]],['sprong en dan rechtop uitrusten',[['loop',60],['klap',1,7],['stil',60]]],['gsm valt op de grond terwijl je stilstaat',[['stil',60],['klap',1,9],['draai',60]]]];
  for(const[t,q,n]of N){r=await run(q,n||60);ok(r===0,'geen alarm: '+t,r)}await close()}
 // 2. SOS-scherm zonder account
 {const{p,close}=await open('#opnemen',{'ec.local':[{id:'l1',name:'Contact <b>',phone:'+32 470 00 00 00'},{id:'l2',name:'Tom',phone:'+32 470 00 00 01'}]});await until(p,()=>window.__run.rec);
  ok(await p.evaluate(()=>{const b=document.querySelector('#v-rec .sosf').getBoundingClientRect(),q=document.getElementById('rbot').getBoundingClientRect();return b.bottom<=q.top&&b.width>=44&&b.height>=44}),'SOS-knop staat boven het opnamepaneel');
  await p.evaluate(()=>{__sos.pos({la:50.18345,lo:5.57512,acc:8,alt:240,t:Date.now()});document.querySelector('#v-rec .sosf').click()});await until(p,()=>document.getElementById('sossh'));await w(300);
  const x=await p.evaluate(()=>({t:document.getElementById('sossh').innerText,tel:document.querySelector('#sossh .sosc').getAttribute('href'),sms:__sos.smsUrl(['+32 470 00 00 00','+32 470 00 00 01'],__sos.sosText()),b:document.querySelector('#sossh b b'),go:!!document.getElementById('sosgo')}));
  ok(x.tel==='tel:112'&&/50\.18345, 5\.57512/.test(x.t)&&/±8 m/.test(x.t)&&/240 m hoog/.test(x.t),'SOS toont 112 en je plek, ook zonder internet',x);
  ok(/^sms:\/open\?addresses=\+32470000000,\+32470000001&body=/.test(x.sms)&&/50\.18345%2C5\.57512/.test(x.sms),'sms naar al je noodcontacten staat klaar met je plek',x.sms);
  ok(/Contact <b>, Tom/.test(x.t)&&!x.go,'zonder server geen knop die automatisch verwittigen belooft',x.t);
  await p.evaluate(()=>document.getElementById('sosir').click());ok(await p.evaluate(()=>__sos.siren()),'noodsignaal klinkt');await p.evaluate(()=>document.getElementById('sosx').click());await w(100);ok(!await p.evaluate(()=>__sos.siren()||document.getElementById('sossh')),'sluiten stopt het signaal');await close()}
 // 3. automatisch verwittigen
 const LOG=async()=>{await __sos.ready().catch(()=>{});await new Promise(r=>setTimeout(r,300));const L=[{id:1,name:'A',phone:'+32470000000',email:'a@example.com'},{id:2,name:'B',phone:'0470',email:null}];__sos.user({id:'u1'});localStorage.setItem('trail.ec.cache',JSON.stringify({u:'u1',L}));__sos.ec(L);__sos.caps({sms:true,email:true});__sos.pos({la:50.18345,lo:5.57512,acc:8,alt:240,t:Date.now()});window.__c=[];window.__r={ok:true,email:1,sms:1,token:'x'.repeat(36)};__sos.call(async b=>{__c.push(b);if(__r==='net')throw Error('net');return{st:200,...__r}})};
 {const{p,close}=await open('#opnemen');await p.evaluate(LOG);await p.evaluate(()=>{__r='net';document.querySelector('#v-rec .sosf').click()});await until(p,()=>document.getElementById('sosgo'));
  ok(await p.evaluate(()=>/\bA\b/.test(document.getElementById('sosau').innerText)&&!/\bB\b/.test(document.getElementById('sosau').innerText)),'noemt enkel wie de server echt kan bereiken');
  await p.evaluate(()=>document.getElementById('sosgo').click());ok(await until(p,()=>/Nog niemand verwittigd/.test(document.getElementById('sosau').innerText)),'geen bereik: de app zegt dat nog niemand verwittigd is');
  await p.evaluate(()=>{__r={ok:true,email:1,sms:1,token:'x'.repeat(36)};dispatchEvent(new Event('online'))});ok(await until(p,()=>/zijn verwittigd/.test(document.getElementById('sosau').innerText)),'weer bereik: het bericht vertrekt vanzelf');
  const c=await p.evaluate(()=>__c);ok(c.length===2&&c[0].id===c[1].id&&c[1].lat===50.18345&&c[1].kind==='knop','opnieuw proberen gebruikt dezelfde melding',c);
  await p.evaluate(()=>document.getElementById('sosoff').click());ok(await until(p,()=>!__sos.q&&__c.at(-1).action==='sos_ok'),'"Ik ben oké" laat je contacten gerust');await close()}
 // 4. val tijdens een opname, store-app met het scherm uit
 const FALLP=()=>{const send=(f,n)=>{for(let k=0;k<n;k++){const d=[];for(let i=0;i<50;i++)d.push(...f(i).map(v=>Math.round(v*1000)));window.__tt=(window.__tt||Date.now()-9e4)+1000;__m.f({t:__tt,hz:50,d})}};
   window.__run50=n=>send(i=>{const m=i%18<6?1+2*Math.sin(i%18/6*Math.PI):.4;return[.1*m,.95*m,.2*m]},n);window.__val=()=>{send(i=>i<3?[1,6,2]:[.3,.4,.5],1);send(()=>[.95,.1,-.2],16)}};
 for(const auto of[1,0]){const{p,close}=await open('#opnemen',{'fall.on':true},1);await until(p,()=>window.__run.rec);if(auto)await p.evaluate(LOG);else await p.evaluate(()=>__sos.pos({la:50.18345,lo:5.57512,acc:8,t:Date.now()}));
  await p.evaluate(()=>{__run.rec.fix=[50.18345,5.57512,240,Date.now()]});ok(await p.evaluate(()=>__m.on)===0,'sensor staat uit voor je start');await p.evaluate(()=>document.getElementById('rgo').click());ok(await until(p,()=>__m.on===1&&!!__m.f),'sensor start met de opname');
  await p.evaluate(FALLP);await p.evaluate(()=>Object.defineProperty(document,'hidden',{value:true,configurable:true}));await p.evaluate(()=>{__run50(25);__val()});ok(await p.evaluate(()=>!!document.getElementById('fallsh')&&__m.alarm>0),'val: vraag in beeld en alarm van de telefoon');
  if(auto){await p.evaluate(()=>{document.getElementById('fallok').click()});ok(await p.evaluate(()=>!__sos.fall&&!__c.length&&__m.off>0),'"Ik ben oké" stopt het alarm en verstuurt niets');await p.evaluate(()=>{__run50(25);__val();__run50(12);__sos.fallTick()});ok(await p.evaluate(()=>!__sos.fall&&!__c.length),'weer aan het lopen: het alarm stopt vanzelf');await p.evaluate(()=>{__run50(25);__val()})}
  await p.evaluate(()=>{__sos.fall.end=Date.now()-1;__m.f({t:__tt+=1000,hz:50,d:[0,1000,0]})});await until(p,()=>document.getElementById('sossh'));await w(300);const x=await p.evaluate(()=>[document.getElementById('sossh').innerText,__sos.siren(),window.__c&&__c.map(c=>c.action+c.kind)]);
  if(auto)ok(/zijn verwittigd/.test(x[0])&&x[1]&&x[2].join()==='sosval','geen antwoord: contacten verwittigd en noodsignaal klinkt',x);else ok(/Er is niemand automatisch verwittigd/.test(x[0])&&x[1],'geen antwoord zonder server: signaal klinkt en de app zegt eerlijk dat niemand verwittigd is',x);
  await p.evaluate(()=>{document.getElementById('sosx').click();document.getElementById('rpause').click()});ok(await until(p,()=>__m.on===0),'pauze zet de sensor uit');await close()}
 // 5. test van het alarm verstuurt niets
 {const{p,close}=await open('#kaart');await p.evaluate(LOG);await p.evaluate(()=>{__sos.fallAsk(true);__sos.fall.end=Date.now()-1;__sos.fallTick()});ok(await p.evaluate(()=>!__sos.fall&&!__c.length&&!document.getElementById('sossh')),'"Test het alarm" verwittigt niemand');await close()}
 // 6. enkel e-mail kan (nog geen sms): wie geen e-mailadres heeft, staat gemarkeerd en is met één tik aan te vullen
 {const{p,close}=await open('#kaart');await p.evaluate(LOG);await p.evaluate(()=>{__sos.caps({sms:false,email:true});localStorage.setItem('trail.ec.local',JSON.stringify([{id:'l5',name:'C',phone:'+32471000000',email:null}]));ecSheet()});await until(p,()=>document.querySelectorAll('[data-ece]').length>=2);
  const t=await p.evaluate(()=>[...document.querySelectorAll('[data-ece]')].map(e=>[e.querySelector('b').innerText,!!e.querySelector('.ecw')]));ok(t.every(([n,m])=>m===(n!=='A'))&&t.some(([n])=>n==='A'),'enkel e-mail: contact zonder e-mailadres staat gemarkeerd',t);
  const has=await p.evaluate(()=>{const e=document.querySelector('[data-ece="l5"]');if(e)e.click();return!!e});ok(has&&await until(p,()=>document.getElementById('ecn').value==='C'&&document.getElementById('ecp').value==='+32471000000'),'tik op een contact: gegevens staan klaar om aan te vullen');
  await p.evaluate(()=>__sos.user(null));await p.evaluate(()=>{document.getElementById('ece').value='c@example.com';document.querySelector('.sheet.on form').requestSubmit()});
  ok(await until(p,()=>{const L=JSON.parse(localStorage.getItem('trail.ec.local')||'[]');return L.length===1&&L[0].email==='c@example.com'&&L[0].phone==='+32471000000'}),'bewaren vervangt het contact, geen dubbel',await p.evaluate(()=>localStorage.getItem('trail.ec.local')));await close()}
 // 6b. landcode kiezen (Jonah, 26/12: veel mensen kennen hun landcode niet): vlag en code staan klaar, de nul valt weg waar dat moet, en een bestaand nummer verandert nooit vanzelf
 {const{p,close}=await open('#kaart',{'ec.local':[]});await p.emulateTimezone('Europe/Brussels');await p.evaluate(()=>{__sos.user(null);ecSheet()});await until(p,()=>document.getElementById('ecl'));
  const st=()=>p.evaluate(()=>[document.getElementById('ecl').value,document.getElementById('ecv').textContent,document.querySelector('#ech b')?.textContent||'',document.getElementById('ech').classList.contains('ecw')]),
   typ=t=>p.evaluate(t=>{const e=document.getElementById('ecp');e.value=t;e.dispatchEvent(new Event('input',{bubbles:true}))},t),kies=c=>p.evaluate(c=>{const e=document.getElementById('ecl');e.value=c;e.dispatchEvent(new Event('change',{bubbles:true}))},c);
  ok((await st())[1]==='🇧🇪 +32','landcode van waar je toestel staat',await st());ok(await p.evaluate(()=>{const o=[...document.querySelectorAll('#ecl option')];return o.length>190&&o.every(x=>/^\S+ .{3,} \+\d{1,3}$/.test(x.textContent))&&new Set(o.map(x=>x.value)).size===o.length}),'elk land een keer in de lijst, met naam en code');
  for(const[c,t,v,f]of[['BE','0470 12 34 56','+32 470 12 34 56',false],['NL','06 12345678','+31 6 12345678',false],['IT','0461 123456','+39 0461 123456',false],['ES','612345678','+34 612345678',false],['HU','06 30 1234567','+36 30 1234567',false],['BE','(0)470123456','+32 470123456',false],['BE','32470123456','+32 32470123456',true],['BE','0470 12','+32 470 12',true],['BE','+31 6 12345678','+31 6 12345678',false],['BE','0033612345678','0033612345678',false],['BE','+32 (0)470 12 34 56','+32 470 12 34 56',false]]){await typ('');await kies(c);await typ(t);const x=await st();ok(x[2]===v&&x[3]===f,`${c} ${t} wordt ${v}${f?' met waarschuwing':''}`,x)}
  await typ('');await kies('BE');await typ('+31 6 12345678');ok((await st())[0]==='NL','zelf een code typen: de vlag volgt',await st());await kies('DE');ok((await st())[2]==='+49 6 12345678','ander land kiezen wisselt enkel de code',await st());
  await typ('');await kies('NL');await typ('0612345678');await p.evaluate(()=>{document.getElementById('ecn').value='D';document.querySelector('.sheet.on form').requestSubmit()});ok(await until(p,()=>JSON.parse(localStorage.getItem('trail.ec.local')||'[]')[0]?.phone==='+31 612345678'),'bewaard met landcode',await p.evaluate(()=>localStorage.getItem('trail.ec.local')));
  ok(await until(p,()=>document.getElementById('ecl')?.value==='NL'&&!document.getElementById('ecp').value),'volgend contact: zelfde land staat klaar',await st());
  /* een oud nummer met vreemde schrijfwijze: naam aanpassen laat het nummer letterlijk staan */
  await p.evaluate(()=>{document.querySelector('.sheet.on').remove();localStorage.setItem('trail.ec.local',JSON.stringify([{id:'l9',name:'E',phone:'0032-(0)471/00.00.00',email:null}]));ecSheet()});await until(p,()=>document.querySelector('[data-ece="l9"]'));await p.evaluate(()=>document.querySelector('[data-ece="l9"]').click());await until(p,()=>document.getElementById('ecn').value==='E');
  await p.evaluate(()=>{document.getElementById('ecn').value='F';document.querySelector('.sheet.on form').requestSubmit()});ok(await until(p,()=>{const c=JSON.parse(localStorage.getItem('trail.ec.local'))[0];return c.name==='F'&&c.phone==='0032-(0)471/00.00.00'}),'bestaand nummer blijft letterlijk staan',await p.evaluate(()=>localStorage.getItem('trail.ec.local')));await close()}
 // 7. de server kan pas sinds kort mailen: een oud "kan niets" houdt de knop niet tegen
 {const{p,close}=await open('?remote#opnemen');await p.evaluate(LOG);await p.evaluate(()=>{__sos.caps({sms:false,email:false,t:Date.now()-6e4});__sos.call(async b=>({st:200,ok:true,email:true,sms:false}));document.querySelector('#v-rec .sosf').click()});
  ok(await until(p,()=>!!document.getElementById('sosgo')),'net aangezette e-mail: de knop verschijnt meteen');await close()}
 // 6c. nummers die al fout bewaard zijn, staan juist in de sms-link van je telefoon; waar de nul hoort, blijft ze
 {const{p,close}=await open('#kaart');const x=await p.evaluate(()=>[__sos.smsUrl(['+32 (0)470 00 00 00','0033 06 00 00 00 00','+39 06 0000 0000'],'x'),__sos.lcVol('0470 00 00 00','BE'),__sos.lcVol('01 00 00 00 00','CI'),__sos.lcVol('06 0000 0000','IT')]);
  ok(/\+32470000000,\+33600000000,\+390600000000/.test(x[0]),'sms-link: nul weg waar ze niet hoort',x[0]);ok(x[1]==='+32 470 00 00 00'&&x[2]==='+225 01 00 00 00 00'&&x[3]==='+39 06 0000 0000','nieuw nummer: nul blijft in Italië en Ivoorkust',x.slice(1));await close()}
 await b.close();if(bad){console.log(bad+' fout(en)');process.exit(1)}console.log('SOS en valdetectie ok')})();
