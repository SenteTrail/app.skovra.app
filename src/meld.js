// ---------- Probleem melden, overal (Jonah 25/12: "die knop overal, met automatisch een screenshot van dat moment", tijdelijk tot de app echt live is) ----------
// Een smal oranje lipje op de rechterrand van elk scherm. Tikken legt het scherm vast en opent het meldblad met het beeld erbij.
// Enkel voor testers: de iPhone-app uit TestFlight, en elders het account van de oprichter. In de App Store-versie verschijnt het nooit (meldtest.js bewaakt dat).
// Het beeld komt van het toestel zelf (native/plugins/sente-beeld): de kaart tekent met WebGL, een nagebouwd beeld kan een lege kaart tonen die er niet was.
const MELD_OUD=83;/* laatste TestFlight-build zonder dat onderdeel: tot en met deze bestaat er geen App Store-versie */
const TST={bron:null,toon:0,maak:()=>CP.SenteBeeld?CP.SenteBeeld.maak().then(x=>"data:image/jpeg;base64,"+x.jpeg):Promise.reject(new Error("geen"))};
if(IOSAPP)(CP.SenteBeeld?CP.SenteBeeld.bron().then(x=>x.bron):CP.App?CP.App.getInfo().then(x=>+x.build<=MELD_OUD?"testflight":"appstore"):Promise.resolve("appstore")).then(b=>{TST.bron=b;lipKijk()},()=>{});
// De keurders van Apple krijgen ook een TestFlight-bon: daarom pas nadat iemand op dit toestel aangemeld was, en niet met het keurdersaccount.
function meldTester(){if(!TESTFASE)return false;if(!IOSAPP)return!!(sbUser&&sbProf&&sbProf.founder);if(TST.bron!=="testflight"&&TST.bron!=="test")return false;
  if(sbUser){const j=!/^(demo|review|apple|keur|hallo)|\+(apple|review|demo)/i.test(sbUser.email||"");if(store.get("tester",null)!==j)store.set("tester",j)}return!!store.get("tester",false)}

// --- het lipje: 12 px breed, in de lege rand naast de inhoud. Ligt er toch iets, dan schuift het naar de dichtstbijzijnde vrije plek ---
const LIP={w:12,h:56,y:null,el:null,sc:0},LIPKN="button,a,input,select,textarea,label,summary,[role=button],[data-go],[data-c],.rc,.cc,.rcard",LIPTIK=LIPKN+",.leaflet-marker-icon";
const lipVast=()=>!!TST.bezig||!!document.querySelector("#meldsheet,#sossh.on,.sheet.falls,#svol,#splash:not(.gone)")||document.documentElement.classList.contains("ligt");
// ruim: ook geen knop die er net tegenaan ligt
function lipVrij(y,ruim){const x=innerWidth-LIP.w-(ruim?3:-LIP.w/2),l=innerWidth-LIP.w;for(let d=-3;d<=LIP.h+3;d+=6){const e=document.elementsFromPoint(x,y+d).find(e=>e!==LIP.el&&!LIP.el.contains(e));if(!e)continue;
    /* onderweg schuift de kaart vanzelf: het lipje blijft dan staan in plaats van voor elk kaartpunt opzij te springen */const k=e.closest(runLive()?LIPKN:LIPTIK);if(k)return false;if(ruim)continue;
    for(const n of e.childNodes)if(n.nodeType===3&&n.nodeValue.trim()){const r=document.createRange();r.selectNodeContents(n);for(const q of r.getClientRects())if(q.right>l&&q.top<y+LIP.h&&q.bottom>y)return false}}
  return true}
function lipZet(){const el=LIP.el,H=innerHeight,lo=Math.min(90,H*.15),hi=H-LIP.h-90,wens=Math.max(lo,Math.min(hi,store.get("lip",.36)*H));
  if(LIP.y!=null&&LIP.wens===wens&&LIP.H===H&&lipVrij(LIP.y)&&(!LIP.ruim||lipVrij(LIP.y,1)))return;LIP.wens=wens;LIP.H=H;let y=null;for(const ruim of[1,0])for(let d=0;d<H&&y==null;d+=8)for(const s of d?[1,-1]:[1]){const k=wens+s*d;if(k>=lo&&k<=hi&&lipVrij(k)&&(!ruim||lipVrij(k,1))){y=k;LIP.ruim=ruim;break}}
  el.classList.toggle("vol",y==null);/* nergens een lege rand: doorschijnend blijven staan waar het stond */if(y==null)y=LIP.y??wens;LIP.y=y;el.style.top=y+"px"}
function lipKijk(){const on=meldTester()&&!lipVast();if(!on){if(LIP.el)LIP.el.hidden=true;return}
  if(!LIP.el){const el=LIP.el=document.createElement("button");el.type="button";el.id="lip";el.setAttribute("aria-label","Probleem melden");el.innerHTML='<span translate="no">!</span>';document.body.appendChild(el);let S=null;
    el.addEventListener("pointerdown",e=>{S={y:e.clientY,t:LIP.y,m:0};try{el.setPointerCapture(e.pointerId)}catch{}});
    el.addEventListener("pointermove",e=>{if(!S)return;const d=e.clientY-S.y;if(!S.m&&Math.abs(d)<8)return;S.m=1;LIP.y=Math.max(60,Math.min(innerHeight-LIP.h-60,S.t+d));el.style.top=LIP.y+"px"});
    const los=()=>{if(S&&S.m){store.set("lip",LIP.y/innerHeight);LIP.sl=Date.now();LIP.y=null;lipZet()}S=null};el.addEventListener("pointerup",los);el.addEventListener("pointercancel",los);
    el.onclick=e=>{e.stopPropagation();if(Date.now()-(LIP.sl||0)>400)meldNu()}}
  LIP.el.hidden=false;if(Date.now()-LIP.sc>250)lipZet();
  if(!store.get("lip.tip",0)&&!runLive()&&!document.querySelector(".sheet.on")){store.set("lip.tip",1);toast("Iets mis? Tik op het oranje lipje rechts. Je kan het ook verslepen.")}}
// Een lipje van 12 px is klein voor een duim: een tik er vlak naast telt ook, tenzij daar zelf iets te tikken valt.
document.addEventListener("click",e=>{const el=LIP.el;if(!el||el.hidden||e.target===el||!e.isTrusted||e.clientX<innerWidth-34||e.clientY<LIP.y-6||e.clientY>LIP.y+LIP.h+6||!e.target.closest||e.target.closest(LIPTIK))return;e.preventDefault();e.stopPropagation();if(Date.now()-(LIP.sl||0)>400)meldNu()},true);
document.addEventListener("scroll",()=>{LIP.sc=Date.now()},{capture:true,passive:true});
addEventListener("hashchange",()=>setTimeout(()=>{if(!LIP.el||LIP.el.hidden||Date.now()-LIP.sc>250)LIP.wens=null;lipKijk()},350));setInterval(()=>{if(!document.hidden)lipKijk()},700);

// --- het blad ---
// waar de tester was, zonder plek of naam: scherm, open blad, en of er een opname of navigatie loopt
const meldWaar=()=>{const h=/^#route-/.test(location.hash)?location.hash.slice(0,40):location.hash.split("-")[0]||"#kaart",b=[...document.querySelectorAll(".sheet.on")].map(s=>s.id||"blad").join("+");return[h+(b?"+"+b:""),rec&&rec.state!=="idle"?"opname "+rec.state:"",nav?"navigatie "+nav.mode:""].filter(Boolean).join(", ")};
async function meldNu(){if(TST.bezig||$("meldsheet"))return;TST.bezig=1;const t=Date.now(),plek=meldWaar();let img=null;
  try{if(LIP.el)LIP.el.hidden=true;$("toast").classList.remove("on");await Promise.race([new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),new Promise(r=>setTimeout(r,200))]);img=await maxWait(TST.maak(),4000)}catch{}
  TST.bezig=0;LOGB.put(img?"beeld gemaakt":"geen beeld");meldSheet({img,t,plek})}
function meldSheet(o={}){const t=o.t||Date.now(),plek=o.plek||meldWaar(),mag=meldTester();let img=o.img||null;const sh=document.createElement("div");sh.className="sheet on";sh.id="meldsheet";/* vanaf het lipje: boven alles wat open staat */if(o.t)sh.style.zIndex=4100;document.body.appendChild(sh);
  sh.innerHTML=`<form class="rsum"><div class="row"><h2 style="margin:0">Probleem melden</h2><button type="button" class="pill" data-x>Sluiten</button></div>
   <div id="mlb"></div>
   <textarea class="inp" id="idt" rows="3" maxlength="1200" placeholder="Wat ging er mis?" aria-label="Wat ging er mis?" style="min-height:84px"></textarea>
   <p class="sample" style="margin:0">We sturen je appversie, het soort toestel en de laatste stappen in de app mee. Jonah leest alles zelf.</p>
   <button class="btn p" style="margin:0">Verstuur</button></form>`;
  const teken=()=>{$("mlb").innerHTML=!mag?"":img?`<button type="button" class="mlimg" data-g aria-label="Beeld groter of kleiner"><img alt="Schermafbeelding" src="${img}"></button><div class="mlk"><p class="sample">${sbUser?"Op het beeld kan je plaats staan. Alleen Jonah kan het zien, en na 30 dagen wordt het gewist.":"Log in om het beeld mee te sturen. Zonder account vertrekt alleen je tekst."}</p><button type="button" class="pill" data-w>Beeld weglaten</button></div>`
     :`<label class="btn s fpick"><span>Foto of schermafbeelding toevoegen</span><input type="file" id="mlf" accept="image/*" aria-label="Foto of schermafbeelding toevoegen"></label>`;
    const f=$("mlf");if(f)f.onchange=async()=>{if(!f.files[0])return;try{img=await meldKlein(f.files[0])}catch{toast("Dit beeld openen lukte niet. Kies een ander.");return}teken()}};teken();
  sh.onclick=e=>{if(e.target===sh||e.target.closest("[data-x]"))sh.remove();else if(e.target.closest("[data-g]"))e.target.closest("[data-g]").classList.toggle("xl");else if(e.target.closest("[data-w]")){img=null;teken()}};
  sh.querySelector("form").onsubmit=async e=>{e.preventDefault();const v=$("idt").value.trim();if(v.length<3&&!img){toast("Schrijf eerst wat er misging");return}
    /* de databank neemt hoogstens 2000 tekens aan */const uur=new Date(t).toTimeString().slice(0,5),st=`\n(${meldInfo()}, ${uur}, ${plek})\n[${LOGB.txt()}]`.slice(0,760),b=sh.querySelector(".btn.p");b.disabled=true;
    const x={id:"m"+t.toString(36)+Math.random().toString(36).slice(2,10),u:sbUser?sbUser.id:null,at:t,uur,lang:window.LANG||"nl",img:sbUser?img:null,t:`[Probleem] ${v||"(enkel beeld)"}`.slice(0,1990-st.length)+st};
    try{await MELD.zet(x)}catch{/* geen opslag op dit toestel: dan meteen versturen, en het blad laten staan als dat niet lukt */const r=await MELD.een(x).catch(()=>"net");if(r!=="weg"&&r!=="tekst"){b.disabled=false;toast("Versturen lukte niet. Probeer straks opnieuw.");return}LOGB.klaar?.();sh.remove();toast("Bedankt! Je melding is verstuurd.");return}
    /* staat nu vast op de telefoon: het logboek mag zijn vastgehouden regels loslaten */LOGB.klaar?.();sh.remove();const r=await Promise.race([MELD.stuur().then(()=>MELD.uit[x.id]),new Promise(k=>setTimeout(()=>k("net"),12e3))]);
    toast(r==="weg"?"Bedankt! Je melding is verstuurd.":r==="tekst"?"Bedankt! Je tekst is verstuurd. Het beeld wacht op je telefoon en volgt vanzelf.":r==="veel"?"Je stuurde vandaag al veel berichten. Deze vertrekt morgen vanzelf.":"Je melding is bewaard en vertrekt vanzelf zodra er bereik is.")}}
// gekozen foto: verkleinen, en zonder de plek die in het bestand zit
async function meldKlein(f){let c=await shrink(f,1700);for(const q of[.8,.6,.45,.3,.2]){const u=c.toDataURL("image/jpeg",q);if(u.length<48e4)return u}c=await shrink(f,1000);return c.toDataURL("image/jpeg",.4)}

// --- wachtrij: een melding blijft op de telefoon tot de server ze heeft. In een eigen databank, zodat beelden nooit plaats van je runs in localStorage innemen ---
const MELD={uit:{},db(){return new Promise((ok,no)=>{const q=indexedDB.open("sente.meld",1);q.onupgradeneeded=()=>q.result.createObjectStore("m",{keyPath:"id"});q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})},
  async doe(mode,f){const d=await MELD.db();try{return await new Promise((ok,no)=>{const t=d.transaction("m",mode),r=f(t.objectStore("m"));t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>no(t.error)})}finally{d.close()}},
  zet:x=>MELD.doe("readwrite",s=>s.put(x)),wis:id=>MELD.doe("readwrite",s=>s.delete(id)),alle:()=>MELD.doe("readonly",s=>s.getAll()),
  /* weg = server heeft alles; tekst = tekst is binnen, beeld wacht; veel = daglimiet; net = later opnieuw */
  async een(x){await sbInit();if(x.u&&(!sbUser||sbUser.id!==x.u))return"net";const b=x.img?x.img.split(",")[1]:null;
    if(!x.txt||b){const{error:e}=await sb.rpc("meld_probleem",{k:x.id,t:x.txt?`[Probleem] Beeld bij de melding van ${x.uur}`:x.t,l:x.lang,b});if(!e)return"weg";if(/te veel/.test(e.message||""))return"veel";if(e.code!=="PGRST202")return"net"}
    /* de server kent beelden nog niet: de tekst alvast langs de oude weg */
    if(!x.txt){const{error:e}=await sb.from("ideas").insert({text:x.t,lang:x.lang,user_id:sbUser?sbUser.id:null});if(e)return/te veel/.test(e.message||"")?"veel":"net";x.txt=1;if(b)try{await MELD.zet(x)}catch{}}
    return b?"tekst":"weg"},
  stuur(){return MELD.busy=MELD.busy||(async()=>{await 0;try{for(const x of(await MELD.alle()).sort((a,b)=>a.at-b.at)){if(Date.now()-x.at>30*864e5){await MELD.wis(x.id);continue}let r="net";try{r=await maxWait(MELD.een(x),6e4)}catch{}MELD.uit[x.id]=r;if(r==="weg")await MELD.wis(x.id)}}catch{}finally{MELD.busy=null}})()}};
addEventListener("online",()=>setTimeout(()=>MELD.stuur(),2500));setTimeout(()=>MELD.stuur(),2e4);setInterval(()=>{if(navigator.onLine&&!document.hidden)MELD.stuur()},3e5);

// --- voor de oprichter: de laatste meldingen lezen, met beeld (vanuit Meldingen, tik op een idee of probleem) ---
async function meldLees(){const sh=document.createElement("div");sh.className="sheet on";sh.id="mlsheet";document.body.appendChild(sh);sh.innerHTML=`<div class="rsum"><div class="row"><h2 style="margin:0">Problemen en ideeën</h2><button type="button" class="pill" data-x>Sluiten</button></div><div id="mll"><p class="sample" style="margin:0">Laden…</p></div></div>`;
  sh.onclick=async e=>{if(e.target===sh||e.target.closest("[data-x]")){sh.remove();return}const g=e.target.closest(".mlimg");if(g){g.classList.toggle("xl");return}const b=e.target.closest("[data-mb]");if(!b)return;b.disabled=true;const{data}=await sb.from("meld_beelden").select("jpeg").eq("idea_id",+b.dataset.mb).maybeSingle().then(x=>x,()=>({}));
    if(data&&/^[\w+/=]+$/.test(data.jpeg))b.outerHTML=`<button type="button" class="mlimg" aria-label="Beeld groter of kleiner"><img alt="Schermafbeelding" src="data:image/jpeg;base64,${data.jpeg}"></button>`;else{b.disabled=false;toast("Beeld laden lukte niet. Probeer opnieuw.")}};
  const zit=x=>Array.isArray(x&&x.data)?x.data:null,[L,B]=await Promise.all([sb.from("ideas").select("id,text,created_at").order("id",{ascending:false}).limit(40).then(zit,()=>null),sb.from("meld_beelden").select("idea_id").order("idea_id",{ascending:false}).limit(60).then(zit,()=>null)]);if(!sh.isConnected)return;
  const m=new Set((B||[]).map(x=>x.idea_id));$("mll").innerHTML=!L?`<p class="sample" style="margin:0">Laden lukte niet. Probeer straks opnieuw.</p>`:L.length?L.map(x=>`<div class="mlr"><time>${ago(x.created_at)}</time><p translate="no">${esc(x.text)}</p>${m.has(x.id)?`<button type="button" class="pill" data-mb="${+x.id}">Toon beeld</button>`:""}</div>`).join(""):`<p class="sample" style="margin:0">Nog geen problemen of ideeën.</p>`}
if(location.hostname==="localhost")window.__meld={TST,LIP,MELD,kijk:lipKijk,vrij:lipVrij,lees:meldLees};
