// ---------- App Store en Google Play: regels waar de store-app aan moet voldoen (2026-12-22) ----------
// Apple 3.1.1: niets ontgrendelen met codes en geen prijzen zonder Apple-betaling. Google Play kent dezelfde regel.
// Apple 4.8: naast Google-login ook Sign in with Apple. Apple 1.2: inhoud van anderen kunnen melden en lopers kunnen blokkeren.
if(NATIVE){
  document.head.insertAdjacentHTML("beforeend","<style>[data-go=premium],[data-go=code]{display:none!important}</style>");
  GO.premium=GO.code=()=>{};
  // <a download> doet niets in de ingebouwde browser: bestanden (GPX, deelbeeld, gegevens) gaan via het deelvenster van het toestel.
  const aClick=HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click=function(){
    if(!this.download||!this.href.startsWith("blob:"))return aClick.call(this);
    const name=this.download;
    fetch(this.href).then(r=>r.blob()).then(b=>{const f=new File([b],name,{type:b.type||"application/octet-stream"});
      if(!navigator.canShare?.({files:[f]}))throw 0;return navigator.share({files:[f]})})
      .catch(e=>{if(e?.name!=="AbortError")toast("Bewaren lukte niet. Probeer opnieuw.")})}}

// ---------- inloggen met Apple (iPhone-app): systeemvenster, Supabase controleert het token ----------
function appleBtn(){return`<button type="button" data-apple style="background:#000;color:#fff;border-color:#000"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M16.4 12.7c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.8-3-.8c-1.5 0-2.9.9-3.7 2.2-1.6 2.7-.4 6.8 1.1 9 .8 1.1 1.7 2.3 2.8 2.3 1.1 0 1.6-.7 2.9-.7 1.4 0 1.8.7 3 .7 1.2 0 2-1.1 2.8-2.2.9-1.3 1.2-2.5 1.3-2.6-.1 0-2.3-.9-2.3-3.500zM14.200 5.900c.6-.8 1-1.800.9-2.900-.9 0-2 .6-2.700 1.400-.6.7-1.100 1.800-1 2.800 1.100.1 2.100-.5 2.800-1.300z"/></svg>Doorgaan met Apple</button>`}
async function appleGo(){const raw=rndTok(),h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw)),nonce=[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,"0")).join("");
  let r;try{r=await CP.SenteApple.authorize({nonce})}catch(e){if(e?.code!=="CANCELED")toast("Inloggen met Apple lukte niet");return}
  await sbInit();const {error}=await sb.auth.signInWithIdToken({provider:"apple",token:r.token,nonce:raw});
  if(error){console.error("sente apple",error);toast("Inloggen met Apple lukte niet");return}
  if(r.name)await sb.auth.updateUser({data:{name:r.name}})} // Apple geeft de naam enkel de eerste keer
document.addEventListener("click",e=>{if(e.target.closest?.("[data-apple]")){e.preventDefault();appleGo()}});

// ---------- lopers blokkeren en inhoud melden ----------
var BLK=new Set(store.get("blk",[])||[]);
async function blkLoad(){if(!sb||!sbUser)return;const {data,error}=await sb.from("blocks").select("blocked").eq("blocker",sbUser.id);if(error||!data)return;BLK=new Set(data.map(x=>x.blocked));store.set("blk",[...BLK]);
  /* geblokkeerd via een route: de server zegt enkel welke route het was, nooit wie */const r=await sb.rpc("mijn_route_blokkades").then(x=>x,()=>({}));RBLK=Array.isArray(r.data)?r.data:[]}
let RBLK=[];
function blkFilter(d){if(!BLK.size)return d;const ok=id=>!BLK.has(id);return{...d,profiles:d.profiles.filter(x=>ok(x.id)),runs:d.runs.filter(x=>ok(x.user_id)),follows:d.follows.filter(x=>ok(x.follower)&&ok(x.followee))}}
async function blkRedraw(){await sbRefresh();build();renderCountries();renderList();if(map)drawRoutes();if(opLop())renderRunners()}
const MODR=["Spam of nep","Beledigend of haatdragend","Naakt of schokkend","Gevaarlijke of foute route","Iets anders"];
// uid = loper, ref = route-id of "" , what = wat er gemeld wordt
function modSheet(uid,ref){if(!sbUser){toast("Log eerst in om iets te melden");location.hash="jij";return}
  const sh=document.createElement("div");sh.className="sheet on";sh.id="modsheet";sh.style.zIndex=1310;document.body.appendChild(sh);
  sh.innerHTML=`<div class="rsum" style="display:grid;gap:10px;max-height:88vh;overflow:auto"><div class="row"><h2 style="margin:0">Melden of blokkeren</h2><button class="pill" data-x>Sluiten</button></div>
   <p class="sample" style="margin:0">Wat is er mis? We bekijken je melding binnen 24 uur. De loper ziet niet wie het meldde.</p>
   ${MODR.map((t,i)=>`<button class="btn s" data-mr="${i}" style="margin:0">${t}</button>`).join("")}
   <button class="btn" data-bl style="margin:6px 0 0;background:#e5484d;color:#fff">Blokkeer deze loper</button>
   <p class="sample" style="margin:0;font-size:12px">Je ziet het profiel en de runs van deze loper niet meer, en jullie volgen elkaar niet meer.</p></div>`;if(/^u\d+$/.test(ref))sh.querySelector("p:last-child").textContent="Je ziet geen enkele route van deze loper meer.";
  sh.onclick=async e=>{if(e.target===sh||e.target.closest("[data-x]")){sh.remove();return}
    const m=e.target.closest("[data-mr]"),b=e.target.closest("[data-bl]");if(!m&&!b)return;(m||b).disabled=true;await sbInit();
    if(m){const {error}=await sb.from("reports").insert({user_id:sbUser.id,route_id:ref||null,body:`[INHOUD] ${MODR[+m.dataset.mr]} · loper ${uid}`});
      if(error){m.disabled=false;toast("Melden lukte niet. Probeer opnieuw.");return}sh.remove();toast("Bedankt. We bekijken je melding binnen 24 uur.");return}
    const {error}=await sb.rpc("block_user",{u:uid});if(error){b.disabled=false;toast("Blokkeren lukte niet. Probeer opnieuw.");return}
    BLK.add(uid);store.set("blk",[...BLK]);if(/^u\d+$/.test(ref)){/* de server haalt al zijn routes uit de lijst */commSet(COMM.filter(x=>x.user_id!==uid));await blkLoad().catch(()=>{});await commLoad()}sh.remove();$("rnsheet")?.remove();document.querySelectorAll(".sheet.on").forEach(x=>x.id?x.classList.remove("on"):x.remove());if(/^#route-u/.test(location.hash))location.hash="";await blkRedraw();toast("Loper geblokkeerd. Ongedaan maken kan in Instellingen.")}}
async function blkSheet(){const sh=document.createElement("div");sh.className="sheet on";sh.id="blksheet";document.body.appendChild(sh);
  if(sbUser)await blkLoad().catch(()=>{});const {data}=BLK.size?await sb.from("profiles").select("id,name").in("id",[...BLK]):{data:[]};
  const draw=()=>{sh.innerHTML=`<div class="rsum" style="display:grid;gap:10px;max-height:88vh;overflow:auto"><div class="row"><h2 style="margin:0">Geblokkeerde lopers</h2><button class="pill" data-x>Sluiten</button></div>
   ${BLK.size||RBLK.length?RBLK.map(x=>`<div class="rn"><span class="tx"><b>Loper van een route</b><small translate="no">${esc(x.route)}</small></span><button class="pill" data-rb="${esc(x.id)}">Deblokkeer</button></div>`).join("")+[...BLK].map(id=>`<div class="rn"><span class="tx"><b>${esc((data||[]).find(x=>x.id===id)?.name||"Loper")}</b></span><button class="pill" data-ub="${esc(id)}">Deblokkeer</button></div>`).join(""):`<p class="sample" style="margin:0">Je hebt niemand geblokkeerd.</p>`}</div>`};
  draw();sh.onclick=async e=>{if(e.target===sh||e.target.closest("[data-x]")){sh.remove();return}const rb=e.target.closest("[data-rb]");if(rb){rb.disabled=true;const{error}=await sb.rpc("route_deblokkeer",{b:rb.dataset.rb});if(error){rb.disabled=false;toast("Deblokkeren lukte niet. Probeer opnieuw.");return}RBLK=RBLK.filter(x=>x.id!==rb.dataset.rb);draw();commLoad();return}
    const u=e.target.closest("[data-ub]");if(!u)return;u.disabled=true;
    const {error}=await sb.from("blocks").delete().eq("blocker",sbUser.id).eq("blocked",u.dataset.ub);if(error){u.disabled=false;toast("Deblokkeren lukte niet. Probeer opnieuw.");return}
    BLK.delete(u.dataset.ub);store.set("blk",[...BLK]);draw();blkRedraw()}}
Object.assign(GO,{mod:a=>{const [uid,ref]=a.split(":");modSheet(uid,ref||"")},blocks:()=>blkSheet()});
if(location.hostname==="localhost")window.__store={GO,modSheet,blkSheet,runnerSheet,login:async()=>{const u=sbUser;sbUser=null;await sbRender($("runv"));sbUser=u},setSb:x=>{sb=x},vers:()=>sbRefresh().then(()=>renderRunners()),state:()=>[[...BLK],sbData.profiles.length,sbData.runs.length,sbData.follows.length]};
