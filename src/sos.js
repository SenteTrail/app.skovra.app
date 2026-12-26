// ---------- SOS-knop en valdetectie (Jonah 2026-12-23) ----------
// Regel: nooit iets beloven wat niet zeker werkt. Een sms vertrekt pas als de loper zelf op verzenden tikt (iPhone laat niets anders toe).
// Automatisch verwittigen kan enkel via onze server (Edge Function "safety", actie "sos"), en de app zegt dat alleen als de server
// bevestigt dat hij mails of sms'en kan sturen (actie "caps") én er noodcontacten in het account staan.
// Bellen naar een noodnummer doet altijd de loper zelf.

// ---- waar ben ik: het nieuwste punt van opname, navigatie of kaart ----
let sosGps=null;
function sosPos(){const c=[];if(sosGps)c.push(sosGps);
  if(rec&&rec.ruw)c.push(rec.ruw);if(rec&&rec.fix)c.push({la:rec.fix[0],lo:rec.fix[1],alt:rec.fix[2],acc:null,t:rec.fix[3]});
  if(nav&&!nav.demo&&nav.pt&&nav.at)c.push({la:nav.pt[0],lo:nav.pt[1],alt:null,acc:nav.acc||null,t:nav.at});
  if(gpsPos&&gpsPos.t)c.push({la:gpsPos[0],lo:gpsPos[1],alt:null,acc:gpsPos[2],t:gpsPos.t});
  /* het nieuwste punt, maar een slecht punt (±500 m) wint niet van een goed punt van even geleden */const w=p=>p.t-(p.acc??30)*1000;return c.sort((a,b)=>w(b)-w(a))[0]||null}
const sosLL=p=>p.la.toFixed(5)+", "+p.lo.toFixed(5);
const sosAge=p=>{const s=Math.max(0,(Date.now()-p.t)/1000);return s<20?"nu":s<90?`${Math.round(s)} seconden geleden`:s<5400?`${Math.round(s/60)} minuten geleden`:`${Math.round(s/3600)} uur geleden`};
// tekst voor sms of deelmenu, in de taal van de app
function sosText(){const p=sosPos(),T=x=>window.tr?tr(x):x,o=[T("Ik heb hulp nodig.")];
  if(p){o.push(`${T("Mijn plek:")} https://maps.google.com/?q=${p.la.toFixed(5)},${p.lo.toFixed(5)}`);const d=new Date(p.t);o.push(`(${sosLL(p)}${p.acc?`, ±${Math.round(p.acc)} m`:""}, ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")})`)}
  if(safe)o.push(`${T("Volg mij hier:")} ${location.origin+location.pathname}#volg-${safe.tok}`);return o.join(" ")}
// Een nummer zoals de telefoon het moet draaien. "+32 (0)470" en "+32 0470": die nul hoort er met landcode niet bij.
// TEL0: landen waar een nummer ook met landcode met 0 kan beginnen (Italië, San Marino, Ivoorkust, Benin...), daar blijft ze staan.
// Zo komen ook nummers juist aan die al fout bewaard zijn. Zelfde regels in src/supabase/safety-function.ts; sostest-server.mjs vergelijkt ze.
const TEL0=/^\+(39|378|379|22[5679]|24[12]|250|267|676|992)/;
function telNet(p){const s=String(p||"").split(/[;,]/)[0];let x=s.replace(/[^\d+]/g,"").replace(/^00/,"+").replace(/(\d)\+.*/,"$1");
  /* een Italiaanse gsm begint met 3: enkel daar is de nul tussen haakjes te veel */if(/^[^(]*\(\s*0\s*\)/.test(s))x=x.replace(/^\+390(3\d{9})$/,"+39$1");
  if(x[0]!=="+"||TEL0.test(x))return x;
  return x.replace(/^\+3606/,"+36").replace(/^\+(1|7|2[07]|3[0-469]|4[013-9]|5[1-8]|6[0-6]|8[1246]|9[0-58]|2[1-689]\d|3[578]\d|42\d|5[09]\d|6[7-9]\d|8[0578]\d|9[679]\d)0/,"+$1")}
const telOk=p=>/^\+[1-9]\d{7,14}$/.test(telNet(p));
function smsUrl(ph,msg){const n=ph.map(telNet).filter(Boolean),b=encodeURIComponent(msg);
  if(/iPhone|iPad|Macintosh/.test(navigator.userAgent))return n.length>1?`sms:/open?addresses=${n.join(",")}&body=${b}`:`sms:${n[0]||""}&body=${b}`;return`sms:${n.join(",")}?body=${b}`}

// ---- hoorbaar noodsignaal: het alpiene signaal, zes keer per minuut en dan een minuut pauze ----
let sirT=null,sirN=0;
function sirTone(ms=1600){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();if(actx.state!=="running")actx.resume();const o=actx.createOscillator(),g=actx.createGain(),t=actx.currentTime,e=t+ms/1000;o.type="square";
  for(let x=t,k=0;x<e;x+=.2,k++)o.frequency.setValueAtTime(k%2?2300:3100,x);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.9,t+.03);g.gain.setValueAtTime(.9,e-.05);g.gain.exponentialRampToValueAtTime(.0001,e);o.connect(g).connect(actx.destination);o.start(t);o.stop(e)}catch{}try{navigator.vibrate?.([400,150,400])}catch{}}
const sosOpen=()=>!!sosQ&&!sosQ.off;
const sirOn=()=>sirT!==null;
function sirStep(){if(!sirOn()||Date.now()-sirT<9800)return;sirT=Date.now();if(sirN++%12<6){sirTone();fallBell("Noodsignaal","Open de app om het signaal te stoppen.")}}
setInterval(()=>sirStep(),1000);
function siren(on){if(on===sirOn())return;if(on){sirN=0;sirT=0;sirStep()}else{sirT=null;fallHush()}
  const b=$("sosir");if(b)b.setAttribute("aria-pressed",on),b.querySelector("span").textContent=on?"Stop het noodsignaal":"Luid noodsignaal"}

// ---- automatisch verwittigen via de server ----
// sosQ blijft bewaard op het toestel en wordt opnieuw geprobeerd tot het lukt (bereik komt en gaat), hoogstens 12 uur lang
const SOSMAX=12*36e5;/* wie zonder bereik ligt, kan uren later pas gevonden worden door het netwerk */
let sosCap=store.get("sos.caps",null),sosQ=store.get("sos.q",null),sosBusy=0;if(sosQ&&Date.now()-sosQ.at>(sosQ.done?72e5:SOSMAX)){sosQ=null;store.set("sos.q",null)}
async function sosCall(body,auth){await sbInit();let tok=SB_KEY;if(auth){const {data}=await sb.auth.getSession();tok=data.session&&data.session.access_token;if(!tok)throw Error("login")}
  const c=new AbortController(),t=setTimeout(()=>c.abort(),2e4);try{const r=await fetch(SB_URL+"/functions/v1/safety",{method:"POST",signal:c.signal,headers:{"Content-Type":"application/json",apikey:SB_KEY,Authorization:"Bearer "+tok},body:JSON.stringify(body)});return{st:r.status,...await r.json().catch(()=>({}))}}finally{clearTimeout(t)}}
async function sosCaps(){if(!SB_ON||!navigator.onLine||!sbUser||sbProv)return;if(sosCap&&Date.now()-sosCap.t<(sosCap.email||sosCap.sms?36e5:3e4))return; /* "kan niets" niet onthouden: anders ontbreekt de knop tot een uur nadat het wel kan */try{const j=await sosCall({action:"caps"});if(j.ok||j.st===400){sosCap={email:!!(j.ok&&j.email),sms:!!(j.ok&&j.sms),t:Date.now()};store.set("sos.caps",sosCap)}}catch{}}
setTimeout(()=>{sosCaps();if(sbUser)ecLoad()},9000);
// welke contacten bereikt de server echt? Sms enkel met landcode, mail enkel met een adres
const sosReach=L=>!recOwn()||!sosCap?[]:L.filter(c=>!String(c.id).startsWith("l")&&(sosCap.sms&&telOk(c.phone)||sosCap.email&&c.email)).slice(0,5);
function sosStart(kind){if(sosQ&&!sosQ.off)return;const p=sosPos();sosQ={id:crypto.randomUUID?crypto.randomUUID():rndTok().slice(0,32).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,"$1-$2-$3-$4-$5"),kind,at:Date.now(),p,done:0};store.set("sos.q",sosQ);sosTry()}
async function sosTry(){const q=sosQ;if(!q||q.done||sosBusy)return;if(Date.now()-q.at>SOSMAX){sosQ=null;store.set("sos.q",null);return}
  sosBusy=1;q.try=Date.now();sosDraw();try{const p=sosPos()||q.p,j=await sosCall(q.off?{action:"sos_ok",id:q.id,lang:window.LANG||"nl"}:{action:"sos",id:q.id,kind:q.kind,at:q.at,lat:p&&p.la,lon:p&&p.lo,acc:p&&p.acc,seen:p&&p.t,lang:window.LANG||"nl",trip:safe&&safe.tok},true);
    if(sosQ!==q){if(sosQ)setTimeout(sosTry,50)}else if(j.ok&&(q.off||j.email+j.sms>0)){q.done=1;q.blind=!q.off&&!p;q.email=j.email;q.sms=j.sms;q.err=null;if(!q.off&&j.token)UIT.set(UIT.get().filter(x=>x.id!=="veilig"+j.token));/* de SOS hangt aan deze tocht: ze is niet meer "veilig" tot je dat opnieuw zegt */if(!q.off&&j.token&&!safe){safe={tok:j.token,eb:Date.now()+12*36e5,last:0,sos:1};store.set("safe.cur",safe)}if(q.off){sosQ=null;if(safe&&safe.sos)safeEnd(false);toast("Je contacten weten dat je oké bent.")}store.set("sos.q",sosQ)}
    else{q.err=j.st===429?"max":"srv";store.set("sos.q",q)}}catch{if(sosQ===q)q.err="net"}
  sosBusy=0;sosDraw()}
// vertrok het bericht zonder plek, dan volgt er één keer een tweede zodra de gps er is
setInterval(()=>{if(sosQ&&sosQ.done&&sosQ.blind&&sosPos())sosQ.done=0;if(sosQ&&!sosQ.done&&sosQ.err!=="max")sosTry()},2e4);addEventListener("online",()=>setTimeout(sosTry,1500));
// vals alarm of weer in orde: wie al een bericht kreeg, krijgt er een tweede; anders vertrekt er niets meer
// app heropend terwijl een SOS nog openstaat: tonen, met de knop "Ik ben oké". Anders vertrekt er een noodbericht zonder dat je het weet
setTimeout(()=>{if(sosQ&&!sosQ.off)sosSheet()},2000);
function sosOk(){siren(false);const q=sosQ;if(q&&!q.off){if(!q.done&&!sosBusy&&!q.err){sosQ=null}else sosQ={...q,off:1,done:0,err:null,at:Date.now()};store.set("sos.q",sosQ);if(sosQ)sosTry();/* je eigen tocht loopt nog: vragen of je ook terug bent */if(safe&&!safe.sos&&!runLive())setTimeout(safeAsk,1500)}}

// ---- het SOS-scherm ----
let sosEl=null,sosEC=[],sosNo=0;
// 112 werkt in heel Europa; in de VS en Canada is het 911. Zonder plek: 112, daar zijn onze routes
const sosNr=p=>p&&p.lo>-170&&p.lo<-52&&p.la>24.5&&p.la<75&&!(p.la>59&&p.lo>-73)?"911":"112";
function sosDraw(){const e=sosEl;if(!e||!e.isConnected)return;const p=sosPos(),q=s=>e.querySelector(s);
  const nr=sosNr(p),a=q("#sosnr");/* zonder plek staat er niets om voor te lezen */const lees=p?"Lees je plek hieronder voor.":"Zeg duidelijk waar je bent.",dn=nr+(p?1:0);if(a.dataset.n!==dn){a.dataset.n=dn;a.href="tel:"+nr;a.innerHTML=`<b>Bel ${nr}</b><span>${(nr==="112"?"Europees noodnummer. ":"Noodnummer. ")+lees}</span>`}
  /* zonder plek zegt de sms enkel "Ik heb hulp nodig": dan belooft de knop ook geen plek */{const b=q("#sossms>span"),t=(p||!sosNo?"Sms mijn plek":"Sms om hulp")+(q("#sossms .sosw")?" naar":"");if(b&&b.dataset.t!==t){b.dataset.t=t;b.textContent=t}}
  q("#sospl").innerHTML=p?`<b translate="no">${sosLL(p)}</b><small><span>${sosAge(p)}</span>${p.acc?` · <span translate="no">±${Math.round(p.acc)} m</span>`:""}${p.alt!=null?` · <span>${Math.round(p.alt)} m hoog</span>`:""} · <span>tik om te kopiëren</span></small>`:sosNo?`<b>Locatie uit</b><small>Tik om ze aan te zetten. Zeg anders zelf waar je bent.</small>`:`<b>Je plek zoeken…</b><small>Ga als het kan naar een plek met vrij zicht op de lucht.</small>`;
  const R1=sosReach(sosEC),box=q("#sosau"),Q=sosQ,nm=R1.map(c=>esc(c.name)).join(", ");let h="";
  if(Q&&Q.off)h=`<p class="sosm">${sosBusy?"We laten je contacten weten dat je oké bent…":"Nog niet doorgegeven dat je oké bent. We blijven proberen zolang de app open is."}</p>`;
  else if(Q)h=(Q.done?`<p class="sosm ok"><b>Je noodcontacten zijn verwittigd.</b> <span>${[Q.sms?`${Q.sms} sms verstuurd`:"",Q.email?`${Q.email} e-mail verstuurd`:""].filter(Boolean).join("</span> · <span>")}</span></p>`
      :Q.err==="max"?`<p class="sosm bad"><b>Automatisch verwittigen lukt nu niet.</b> <span>Bel of stuur zelf een sms.</span></p>`
      :Q.err?`<p class="sosm bad"><b>Nog niemand verwittigd.</b> <span>${Q.err==="net"?"Geen verbinding.":"De server antwoordt niet goed."}</span> <span>We blijven proberen zolang de app open is. Bel of sms intussen zelf.</span></p>`:`<p class="sosm">Bericht versturen…</p>`)
      +`<button type="button" class="btn s" id="sosoff">Ik ben oké</button>`;
  else if(R1.length)h=`<button type="button" class="btn s" id="sosgo">Verwittig nu automatisch</button><small class="sosh"><span translate="no">${nm}</span> <span>krijgt je plek via onze server. Dat werkt enkel met internet.</span></small>`;
  if(box._h!==h){box._h=h;box.innerHTML=h;const g=q("#sosgo"),o=q("#sosoff");if(g)g.onclick=()=>sosStart("knop");if(o)o.onclick=()=>{sosOk();sosDraw()}}}
async function sosSheet(note){if(sosEl&&sosEl.isConnected){if(!note&&sosEl.classList.contains("on"))return;const o=sosEl;sosEl=null;o.remove()}const sh=sosEl=document.createElement("div");sh.className="sheet on";sh.id="sossh";
  const r=nav?nav.r:rec&&rec.route?R.find(x=>x.id===rec.route):/^#route-/.test(location.hash)?R.find(x=>x.id===location.hash.slice(7)):null,ex=r?sosFor(r).filter(x=>x[0]!=="112"):[];
  sh.innerHTML=`<div class="rsum"><div class="row"><h2 style="margin:0">SOS</h2><button type="button" class="pill" id="sosx">Sluiten</button></div>
    ${note?`<p class="sosm bad">${note}</p>`:""}
    <a class="sosc" id="sosnr"></a>
    ${ex.length?`<div class="sosn">${ex.map(([n,t])=>`<a class="sosb" href="tel:${n}"><b>${n}</b><span>${esc(t)}</span></a>`).join("")}</div>`:""}
    <button type="button" class="sosp" id="sospl"></button>
    <button type="button" class="btn p" id="sossms"></button><small class="sosh">Jij tikt zelf op verzenden. Een sms lukt vaak ook met heel zwak bereik.</small>
    <div id="sosau"></div>
    <div class="sos2"><button type="button" class="btn s" id="sosir" aria-pressed="${sirOn()}"><span>${sirOn()?"Stop het noodsignaal":"Luid noodsignaal"}</span></button><button type="button" class="btn s" id="sossh2">Deel mijn plek</button></div>
    <button type="button" class="pill" id="sosec" style="width:100%">Noodcontacten instellen</button></div>`;
  document.body.appendChild(sh);const q=s=>sh.querySelector(s),ok=p=>{sosNo=0;sosGps={la:p.coords.latitude,lo:p.coords.longitude,alt:p.coords.altitude,acc:p.coords.accuracy,t:p.timestamp||Date.now()};if(safe)safePing([sosGps.la,sosGps.lo]);sosDraw()};
  let w=null;try{w=navigator.geolocation.watchPosition(ok,e=>{if(e&&e.code===1){sosNo=1;sosDraw()}},{enableHighAccuracy:true,maximumAge:0,timeout:30000})}catch{}
  const iv=setInterval(sosDraw,5000),end=()=>{siren(false);clearInterval(iv);try{if(w!=null)navigator.geolocation.clearWatch(w)}catch{}sh.remove();if(sosEl===sh)sosEl=null};
  // de Android-terugknop en vegen sluiten langs dezelfde weg, zodat het signaal en de gps altijd stoppen
  q("#sosx").onclick=end;sh.onclick=e=>{if(e.target===sh)end()};new MutationObserver((m,o)=>{if(!sh.isConnected){o.disconnect();clearInterval(iv);try{if(w!=null)navigator.geolocation.clearWatch(w)}catch{}if(!fall&&(!sosEl||sosEl===sh))siren(false)}}).observe(document.body,{childList:true});
  q("#sospl").onclick=async()=>{const p=sosPos();if(!p){if(sosNo)locHelp(1);return}try{await navigator.clipboard.writeText(sosLL(p));toast("Gekopieerd")}catch{toast(sosLL(p))}};
  q("#sossh2").onclick=async()=>{try{if(navigator.share)await navigator.share({text:sosText()});else{await navigator.clipboard.writeText(sosText());toast("Gekopieerd")}}catch{}};
  q("#sosir").onclick=()=>siren(!sirOn());q("#sosec").onclick=()=>{end();ecSheet()};
  const lab=()=>{const ph=sosEC.filter(c=>c.phone),b=q("#sossms");b.innerHTML=ph.length?`<span>Sms mijn plek naar</span> <span translate="no" class="sosw">${ph.map(c=>esc(c.name)).join(", ")}</span>`:"<span>Sms mijn plek</span>";b.onclick=()=>{location.href=smsUrl(ph.map(c=>c.phone),sosText())};q("#sosec").style.display=sosEC.length?"none":""};
  sosEC=ecKnown();lab();sosDraw();sosCaps().then(sosDraw);sosEC=await ecLoad();if(sh.isConnected){lab();sosDraw()}}

// ---- valdetectie ----
// Herkent: de loper beweegt, dan een klap die duidelijk harder is dan zijn eigen passen, daarna blijft de telefoon stil liggen in een andere
// houding dan tijdens het lopen. Alle drie zijn nodig: stoppen aan een kruispunt, springen of een zware afdaling geven geen alarm.
// Werkt op pakketten versnellingen in g, met tijd in ms. De store-app levert ze ook met het scherm uit (plugin SenteMotion).
const FALL={hit:3,rel:1.25,cap:8,turn:45,still:.08,move:.18,run:.3,need:10,wait:3,max:45,sec:30};
function fallDet(){let B=[],c=null,H=null;const nrm=v=>Math.hypot(v[0],v[1],v[2]),ang=(a,b)=>Math.acos(Math.max(-1,Math.min(1,(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/((nrm(a)*nrm(b))||1))))*180/Math.PI;
  const mean=L=>{const s=[0,0,0];L.forEach(b=>{for(let k=0;k<3;k++)s[k]+=b.v[k]});return s.map(x=>x/(L.length||1))};
  // een seconde is af
  const shut=()=>{const n=c.n;if(n<8){c=null;return null}const b={s:c.s,pk:c.pk,sd:Math.sqrt(Math.max(0,c.q/n-(c.m/n)**2)),v:c.v.map(x=>x/n)};c=null;B.push(b);if(B.length>40)B.shift();
    if(H){const d=b.s-H.s;if(b.sd>=FALL.run&&d>FALL.wait)H.go++;if(H.go>=8||d>FALL.max){H=null;return null}
      if(d>FALL.wait){if(b.sd<FALL.still&&b.pk<1.5)H.st.push(b);else H.st=[];if(H.st.length>=FALL.need){const a=ang(H.g,mean(H.st)),g=H.pk;H=null;if(a>=FALL.turn)return{g,a}}}}
    const P=B.slice(-21,-1),act=P.filter(x=>x.sd>FALL.move),l10=P.slice(-10).filter(x=>x.sd>FALL.move);
    if(l10.length>=6){const s=act.map(x=>x.pk).sort((x,y)=>x-y),ref=s[s.length>>1];if(b.pk>=Math.min(FALL.cap,Math.max(FALL.hit,ref*FALL.rel))&&(!H||b.pk>H.pk))H={s:b.s,pk:b.pk,g:mean(l10.slice(0,-1)),st:[],go:0}}
    return null};
  return{push(t,x,y,z){const s=Math.floor(t/1000);let r=null;if(c&&s!==c.s){const p=c.s;r=shut();if(s-p>3||s<p){B=[];H=null}}
      if(!c)c={s,n:0,m:0,q:0,pk:0,v:[0,0,0]};const g=Math.hypot(x,y,z);c.n++;c.m+=g;c.q+=g*g;if(g>c.pk)c.pk=g;c.v[0]+=x;c.v[1]+=y;c.v[2]+=z;return r},
    touch(){H=null},lively(){const L=B.slice(-10);return L.length>=10&&L.filter(b=>b.sd>=FALL.run).length>=8},reset(){B=[];c=H=null}}}

const FD={on:store.get("fall.on",false),d:fallDet(),src:null,at:0,off:null,busy:0};
const fallNat=()=>!!(NATIVE&&CP.SenteMotion&&(!window.Capacitor.isPluginAvailable||window.Capacitor.isPluginAvailable("SenteMotion")));
const fallCan=()=>fallNat()||"DeviceMotionEvent"in window&&(navigator.maxTouchPoints>0||/Android|iPhone|iPad/.test(navigator.userAgent));
const fallRun=()=>!!(rec&&rec.state==="run"||nav&&nav.mode==="run"&&!nav.demo&&!nav.finished);
function fallPush(t,x,y,z){FD.at=Date.now();const r=FD.d.push(t,x,y,z);if(r&&!fall&&FD.on&&fallRun())fallAsk(false)}
async function fallSync(){const want=FD.on&&(fallRun()||!!fall&&!fall.test);if(FD.busy||want===!!FD.src)return;FD.busy=1;try{
  if(!want){const f=FD.off;FD.off=FD.src=null;f&&f();return}
  FD.d.reset();FD.at=Date.now();
  if(fallNat()){const h=await CP.SenteMotion.addListener("motion",e=>{const a=e.d||[],n=a.length/3,dt=1000/(e.hz||50);for(let i=0;i<n;i++)fallPush(e.t-(n-1-i)*dt,a[i*3]/1000,a[i*3+1]/1000,a[i*3+2]/1000);fallTick();sirStep();if(sosQ&&!sosQ.done&&sosQ.err!=="max"&&Date.now()-(sosQ.try||0)>2e4)sosTry()});
    try{await CP.SenteMotion.start({hz:50})}catch(e){h.remove();throw e}FD.off=()=>{CP.SenteMotion.stop().catch(()=>{});h.remove()};FD.src="nat"}
  else{const f=e=>{const a=e.accelerationIncludingGravity;if(a&&a.x!=null)fallPush(Date.now(),a.x/9.81,a.y/9.81,a.z/9.81)};addEventListener("devicemotion",f);FD.off=()=>removeEventListener("devicemotion",f);FD.src="web"}
  }catch{FD.src=null;FD.off=null}finally{FD.busy=0}}
setInterval(()=>{fallSync();fallTick();
  // eerlijk blijven: komt er niets binnen van de sensor, dan zegt het schild dat ook
  if(FD.src&&!FD.warn&&!document.hidden&&Date.now()-FD.at>15e3){FD.warn=1;toast("Valdetectie werkt nu niet: je telefoon geeft geen beweging door.")}else if(FD.src&&Date.now()-FD.at<3000)FD.warn=0},1000);
document.addEventListener("pointerdown",()=>FD.d.touch(),{capture:true,passive:true});
// Safari op iPhone vergeet de toestemming voor beweging bij elke start van de app en geeft ze alleen na een tik
document.addEventListener("click",e=>{if(!FD.on||FD.ask||fallNat()||typeof window.DeviceMotionEvent?.requestPermission!=="function"||!e.target.closest?.('#v-rec,#v-nav,#nav,#pnav,[href^="#nav-"]'))return;FD.ask=1;DeviceMotionEvent.requestPermission().catch(()=>{})},{capture:true});
addEventListener("pagehide",()=>{if(FD.off){const f=FD.off;FD.off=FD.src=null;f()}});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)FD.at=Date.now()});

let fall=null;
const fallLeft=()=>fall?Math.max(0,Math.ceil((fall.end-Date.now())/1000)):0;
function fallRing(first){if(!fall)return;const t="Ben je gevallen?",b="Open de app en tik op Ik ben oké. Anders gaat het alarm verder.";sirTone(700);if(!fall.test)fallBell(t,b,first)}
// alarm van de telefoon zelf: enkel nodig als de app niet in beeld is (scherm uit, in je zak)
function fallBell(title,body,first){if(fallNat()&&(first||document.hidden))CP.SenteMotion.alarm({title:window.tr?tr(title):title,body:window.tr?tr(body):body}).catch(()=>{})}
function fallHush(){if(fallNat())CP.SenteMotion.alarmOff().catch(()=>{})}
function fallAsk(test){if(fall)return;const sh=document.createElement("div");sh.className="sheet on falls";sh.id="fallsh";fall={end:Date.now()+FALL.sec*1000,test,sh,ring:Date.now()};FD.d.reset();
  sh.innerHTML=`<div class="rsum"><h2 style="margin:0">Ben je gevallen?</h2><div class="falln" id="falln" role="timer" translate="no">${FALL.sec}</div><p class="sample" style="margin:0;text-align:center">${test?"Dit is een test. Er wordt niemand verwittigd.":"Reageer je niet, dan gaat het noodalarm af."}</p>
    <button type="button" class="btn p" id="fallok">Ik ben oké</button><button type="button" class="btn s" id="fallsos">Ik heb hulp nodig</button></div>`;
  document.body.appendChild(sh);sh.querySelector("#fallok").onclick=()=>fallEnd();sh.querySelector("#fallsos").onclick=()=>{const t=fall&&fall.test;fallEnd();if(t)toast("Test gelukt. Bij een echte val opent nu het SOS-scherm.");else{sosSheet();const R1=sosReach(ecKnown());if(R1.length)sosStart("val")}};
  fallRing(true)}
function fallEnd(){if(!fall)return;fall.sh.remove();fall=null;siren(false);fallHush();FD.d.reset();const o=rec&&rec.state==="run"?rec:nav&&nav.rc;if(o&&o.lastFix)o.anc={ll:o.lastFix.ll,t:Date.now()}}
function fallTick(){const f=fall;if(!f)return;const n=fallLeft(),e=f.sh.querySelector("#falln");if(e&&e.textContent!==String(n))e.textContent=n;
  if(!f.test&&FD.d.lively()){fallEnd();toast("Je loopt weer, dus het alarm is gestopt.");return}
  if(n>0){if(Date.now()-f.ring>(n>15?4500:2500)){f.ring=Date.now();fallRing()}return}
  if(f.test){fallEnd();toast("Test gelukt. Bij een echte val gaat nu het noodalarm af.");return}
  f.sh.remove();fall=null;const auto=sosReach(ecKnown()).length>0;if(auto)sosStart("val");
  sosSheet(auto?"<b>Val herkend, geen reactie.</b> <span>We verwittigen je noodcontacten.</span>":"<b>Val herkend, geen reactie.</b> <span>Er is niemand automatisch verwittigd.</span>");siren(true)}
// uitleg en aan/uit, met een test zodat je weet hoe het klinkt
async function fallSheet(){const sh=document.createElement("div");sh.className="sheet on";document.body.appendChild(sh);sh.onclick=e=>{if(e.target===sh)sh.remove()};
  const draw=L=>{const R1=sosReach(L),how=[sosCap&&sosCap.sms&&"sms",sosCap&&sosCap.email&&"e-mail"].filter(Boolean),can=fallCan();
    sh.innerHTML=`<div class="rsum"><div class="row"><h2 style="margin:0">Valdetectie</h2><button type="button" class="pill" id="flx">Sluiten</button></div>
    <p class="sample" style="margin:0">Val je hard en blijft je telefoon daarna stil liggen, dan vraagt de app of je oké bent. Je hebt 30 seconden om te antwoorden.</p>
    ${can?`<label class="tgl"><span>Valdetectie aan</span><input type="checkbox" id="flt" ${FD.on?"checked":""}></label>`:`<p class="sosm bad">Dit toestel heeft geen bewegingssensor die we kunnen gebruiken. Open de app op je telefoon.</p>`}
    <dl class="info flinf"><div><dt>Geen antwoord</dt><dd>${R1.length?`<span translate="no">${R1.map(c=>esc(c.name)).join(", ")}</span> <span>krijgt je plek per ${how.join(" of ")}, zodra je telefoon internet heeft. Er klinkt ook een luid noodsignaal.</span>`:`<span>Er klinkt een luid noodsignaal en je plek staat klaar. Er wordt niemand automatisch verwittigd.</span>`}</dd></div>
    <div><dt>Wanneer</dt><dd>${fallNat()?"Tijdens opnemen en navigeren, ook met je scherm uit.":"Tijdens opnemen en navigeren, zolang je scherm aan is en de app open staat."}</dd></div>
    <div><dt>Geluid</dt><dd>Zet het geluid van je telefoon aan.</dd></div></dl>
    <p class="sosm">Proefversie. Niet elke val wordt herkend en soms is het vals alarm. Laat altijd iemand weten waar je loopt.</p>
    ${can?`<button type="button" class="btn s" id="fltest" style="margin:0">Test het alarm</button>`:""}<button type="button" class="btn s" id="flec" style="margin:0">Noodcontacten instellen</button></div>`;
    const q=s=>sh.querySelector(s);q("#flx").onclick=()=>sh.remove();q("#flec").onclick=()=>{sh.remove();ecSheet()};if(q("#fltest"))q("#fltest").onclick=()=>fallAsk(true);
    if(q("#flt"))q("#flt").onchange=async e=>{const on=e.target.checked;
      if(on&&!fallNat()&&typeof DeviceMotionEvent.requestPermission==="function"){let p="denied";try{p=await DeviceMotionEvent.requestPermission()}catch{}if(p!=="granted"){e.target.checked=false;toast("Zonder toegang tot beweging werkt valdetectie niet. Sluit de app, open ze opnieuw en kies Sta toe.");return}}
      FD.on=on;store.set("fall.on",on);fallSync();toast(on?"Valdetectie staat aan":"Valdetectie staat uit")}};
  draw(ecKnown());await sosCaps();const L=await ecLoad();if(sh.isConnected)draw(L)}
if(location.hostname==="localhost")window.__sos={telNet,telOk,lcVol,fallDet,FALL,FD,sosText,smsUrl,sosStart,sosOk,sosReach,fallAsk,fallTick,fallSync,get fall(){return fall},get q(){return sosQ},caps:c=>{sosCap={t:Date.now(),...c}},ready:()=>sbInit().then(()=>1),user:u=>{sbUser=u;sbProv=0},prov:()=>sbProv,pos:p=>{sosGps=p},ec:L=>{ecCache=L},call:f=>{sosCall=f},siren:sirOn};
document.querySelectorAll("[data-sos]").forEach(b=>b.onclick=()=>sosSheet());

// ---- gsm-nummer met landcode: kies je land uit een lijst, de code komt er vanzelf voor ----
// Europa eerst, dan de rest. Een code die meer landen delen (+44, +39, +1, +7) hoort bij het eerste in de lijst.
const LC_EU="BE32 NL31 LU352 FR33 DE49 GB44 IE353 ES34 PT351 IT39 CH41 AT43 DK45 NO47 SE46 FI358 IS354 PL48 CZ420 SK421 HU36 SI386 HR385 BA387 RS381 ME382 MK389 XK383 AL355 GR30 BG359 RO40 MD373 UA380 BY375 RU7 EE372 LV371 LT370 MT356 CY357 TR90 AD376 MC377 SM378 LI423 VA39 GI350 FO298 GG44 JE44 IM44",
  LC_W="US1 CA1 MX52 BR55 AR54 CL56 CO57 PE51 EC593 BO591 PY595 UY598 VE58 GY592 SR597 GF594 PA507 CR506 NI505 HN504 SV503 GT502 BZ501 CU53 HT509 DO1 JM1 TT1 BS1 BB1 PR1 GP590 MQ596 CW599 AW297 GL299 PM508 MA212 DZ213 TN216 LY218 EG20 SD249 SS211 ET251 ER291 DJ253 SO252 KE254 UG256 TZ255 RW250 BI257 CD243 CG242 GA241 GQ240 CM237 CF236 TD235 NE227 NG234 BJ229 TG228 GH233 CI225 BF226 ML223 SN221 GM220 GW245 GN224 SL232 LR231 MR222 CV238 ST239 AO244 ZM260 ZW263 MW265 MZ258 BW267 NA264 ZA27 LS266 SZ268 MG261 MU230 SC248 KM269 RE262 YT262 GE995 AM374 AZ994 KZ7 UZ998 TM993 TJ992 KG996 AF93 PK92 IN91 LK94 MV960 NP977 BT975 BD880 MM95 TH66 LA856 KH855 VN84 MY60 SG65 ID62 BN673 TL670 PH63 CN86 HK852 MO853 TW886 JP81 KR82 KP850 MN976 IL972 PS970 JO962 LB961 SY963 IQ964 IR98 KW965 BH973 QA974 AE971 OM968 SA966 YE967 AU61 NZ64 FJ679 PG675 SB677 VU678 NC687 PF689 WS685 TO676",
  LCL=(LC_EU+" "+LC_W).split(" ").map(x=>[x.slice(0,2),x.slice(2)]),LCC=Object.fromEntries(LCL),
  LCZ={"Europe/Brussels":"BE","Europe/Amsterdam":"NL","Europe/Luxembourg":"LU","Europe/Paris":"FR","Europe/Monaco":"MC","Europe/Berlin":"DE","Europe/Busingen":"DE","Europe/Vienna":"AT","Europe/Vaduz":"LI","Europe/Zurich":"CH","Europe/Rome":"IT","Europe/San_Marino":"SM","Europe/Vatican":"VA","Europe/Madrid":"ES","Africa/Ceuta":"ES","Atlantic/Canary":"ES","Europe/Andorra":"AD","Europe/Gibraltar":"GI","Europe/Lisbon":"PT","Atlantic/Madeira":"PT","Atlantic/Azores":"PT","Europe/London":"GB","Europe/Belfast":"GB","Europe/Jersey":"JE","Europe/Guernsey":"GG","Europe/Isle_of_Man":"IM","Europe/Dublin":"IE","Atlantic/Reykjavik":"IS","Atlantic/Faroe":"FO","Europe/Oslo":"NO","Europe/Stockholm":"SE","Europe/Copenhagen":"DK","Europe/Helsinki":"FI","Europe/Mariehamn":"FI","Europe/Tallinn":"EE","Europe/Riga":"LV","Europe/Vilnius":"LT","Europe/Warsaw":"PL","Europe/Prague":"CZ","Europe/Bratislava":"SK","Europe/Budapest":"HU","Europe/Ljubljana":"SI","Europe/Zagreb":"HR","Europe/Sarajevo":"BA","Europe/Belgrade":"RS","Europe/Podgorica":"ME","Europe/Skopje":"MK","Europe/Tirane":"AL","Europe/Athens":"GR","Europe/Sofia":"BG","Europe/Bucharest":"RO","Europe/Chisinau":"MD","Europe/Kiev":"UA","Europe/Kyiv":"UA","Europe/Minsk":"BY","Europe/Moscow":"RU","Europe/Istanbul":"TR","Asia/Nicosia":"CY","Europe/Malta":"MT"},
  /* hoeveel cijfers na de landcode: enkel waar dat vastligt, en enkel om te waarschuwen */LCN={BE:[8,9],NL:[9,9],FR:[9,9],CH:[9,9],ES:[9,9],PT:[9,9],DK:[8,8],NO:[8,8],PL:[9,9],CZ:[9,9],US:[10,10],CA:[10,10]};
const lcVlag=c=>String.fromCodePoint(...[...c].map(x=>127397+x.charCodeAt(0)));
const lcNaam=c=>{try{return new Intl.DisplayNames([window.LANG||"nl"],{type:"region"}).of(c)}catch{return c}};
// het land achter een nummer dat al met + of 00 begint; "nu" wint als de code bij meer landen hoort
function lcLand(n,nu){const x=String(n||"").replace(/[^\d+]/g,"").replace(/^00/,"+");if(x[0]!=="+")return null;if(nu&&x.startsWith("+"+LCC[nu]))return nu;
  for(let k=4;k>1;k--){const f=LCL.find(t=>t[1]===x.slice(1,k));if(f)return f[0]}return null}
// zelf raden, zonder je plek te vragen: het land van je andere contacten, dan waar je toestel nu staat (tijdzone), dan de taal van je toestel
function lcRaad(L){for(const c of L||[]){const l=lcLand(c.phone);if(l)return l}
  let z=null;try{z=LCZ[Intl.DateTimeFormat().resolvedOptions().timeZone]}catch{}const r=(/-([A-Z]{2})\b/.exec(navigator.language||"")||[])[1];return z||(LCC[r]?r:"BE")}
// het volledige nummer. Wie zelf + of 00 typt, houdt precies dat; anders valt de nul van het binnenland weg (in Italië hoort die er net bij)
function lcVol(n,land){n=String(n||"").trim();if(!/\d/.test(n))return"";if(/^(\+|00)/.test(n))return TEL0.test(telNet(n))?n:n.replace(/^((?:\+|00)[^(]*)\(0\)\s*/,"$1");
  n=n.replace(/^\(0\)\s*/,"");if(land==="HU")n=n.replace(/^06[\s/-]*/,"");else if(land==="RU"||land==="KZ")n=n.replace(/^8[\s-]*(?=(?:[\s()-]*\d){10}\s*$)/,"");else if(!TEL0.test("+"+LCC[land]))n=n.replace(/^\(?0/,m=>m[0]==="("?"(":"").trim();
  return`+${LCC[land]} ${n}`}
// klopt de lengte? null = in orde
function lcFout(v){const l=lcLand(v),d=v.replace(/\D/g,"").replace(/^00/,"");if(d.length<8)return"kort";if(d.length>15)return"lang";if(!l||!LCN[l])return null;const k=d.length-LCC[l].length;return k<LCN[l][0]?"kort":k>LCN[l][1]?"lang":null}
const lcKeuze=land=>{const o=t=>t.split(" ").map(x=>x.slice(0,2)).map(c=>[c,lcNaam(c)]).sort((a,b)=>a[1].localeCompare(b[1],window.LANG||"nl")).map(([c,n])=>`<option value="${c}"${c===land?" selected":""}>${lcVlag(c)} ${esc(n)} +${LCC[c]}</option>`).join(""),T=x=>window.tr?tr(x):x;
  return`<span class="tlk"><span class="inp" id="ecv" translate="no" aria-hidden="true"></span><select id="ecl" aria-label="Land" translate="no"><optgroup label="${T("Europa")}">${o(LC_EU)}</optgroup><optgroup label="${T("Rest van de wereld")}">${o(LC_W)}</optgroup></select></span>`};
// het veld levend maken: vlag en code volgen je keuze of wat je typt, en eronder staat het nummer zoals het bewaard wordt
function lcVeld(){const s=$("ecl"),i=$("ecp"),v=$("ecv"),h=$("ech");let was=s.value;
  const toon=()=>{const l=lcLand(i.value,s.value);if(l)s.value=was=l;v.textContent=`${lcVlag(s.value)} +${LCC[s.value]}`;const n=lcVol(i.value,s.value),f=n&&lcFout(n);
    h.innerHTML=n?`<span>${f==="kort"?"Dit nummer lijkt te kort:":f==="lang"?"Dit nummer lijkt te lang:":"Volledig nummer:"}</span> <b translate="no">${esc(n)}</b>`:"";h.classList.toggle("ecw",!!f)};
  s.onchange=()=>{/* een ander land bij een nummer dat al een code had: enkel de code wisselt */if(lcLand(i.value,was)===was){const re=new RegExp("^\\s*(?:\\+|00)\\s*"+[...LCC[was]].join("\\s*")+"\\s*");i.value=i.value.replace(re,`+${LCC[s.value]} `)}was=s.value;toon()};
  i.oninput=toon;toon()}
