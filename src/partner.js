// ---------- partners: pagina achter een routelabel, label "Partner" en het voorbeeld voor de oprichter ----------
// Voorbeeld (Jonah 22/12): tonen hoe een partner in Sente zou staan voor die akkoord geeft. Staat alleen op dit toestel, werkt alleen
// voor de oprichter en heet overal "Voorbeeld". Naam en routes komen uit de link (#voorbeeld-…) of uit het formulier bij Codes en clubs:
// zet nooit de naam van een kandidaat-partner in deze repo, die is openbaar.
let PV=store.get("pv",null);
const pvOn=()=>PV&&sbProf&&sbProf.founder?PV:null;
const labOf=id=>{const p=pvOn();return p&&p.r.includes(id)?{k:"partner",n:p.n,pv:1}:LABS[id]};
const PVTAG=`<span class="pvt">Voorbeeld</span>`;
const partnerChip=pv=>`<span data-go="toast:${pv?"Voorbeeld: zo ziet het label eruit bij het team van een partner.":"Deze loper hoort bij een partner van Sente."}" class="ptc">🤝 Partner${pv?" · Voorbeeld":""}</span>`;
const labName=L=>L.k==="maker"?"@"+L.n.replace(/^@/,""):L.n;
// alles hertekenen waar een label kan staan
function labRedraw(){try{renderList()}catch{}const h=location.hash;if(h.startsWith("#route-"))try{renderDetail(h.slice(7))}catch{}if(h==="#lopers")try{renderRunners()}catch{}}
// routesNeed keert meteen terug als een streek al aan het laden is: daarom wachten tot de routes er echt zijn
async function labNeed(ids){try{await routesNeed(ids)}catch{}const t0=Date.now();while(ids.some(i=>!R.some(r=>r.id===i))&&Date.now()-t0<8000)await new Promise(r=>setTimeout(r,250))}
async function labSheet(id){const L0=labOf(id);if(!L0)return;const pv=!!L0.pv,ids=pv?PV.r:Object.keys(LABS).filter(k=>LABS[k].k===L0.k&&LABS[k].n===L0.n);
  document.getElementById("lbsheet")?.remove();const sh=document.createElement("div");sh.className="sheet on rpage";sh.id="lbsheet";document.body.appendChild(sh);const nm=labName(L0);
  const draw=ld=>{const rs=ids.map(i=>R.find(r=>r.id===i)).filter(Boolean).sort((a,b)=>a.d-b.d);
    sh.innerHTML=`<div class="rpgin"><div class="rptop"><button class="ibtn" data-x aria-label="Terug">‹</button><span>${L0.k==="partner"?"Partner":L0.k==="club"?"Loopclub":"Routemaker"}</span><span></span></div>
   <div class="pf"><div class="hdr">${avHtml({id:"lab"},nm.replace("@",""),"avl")}<div><h2 translate="no">${esc(nm)}</h2>${pv?`<div class="meta">${PVTAG}</div>`:""}</div></div>
   ${L0.k==="partner"?`<div class="chips2"><span data-go="toast:Partners zetten hun naam bij routes in Sente. Ze zien geen gegevens van lopers." class="ptc">🤝 Partner van Sente</span></div>`:""}</div>
   <h2 class="hd">Routes</h2>${rs.map(r=>`<button class="rcard" data-rt="${esc(r.id)}">${trkSvg(r.trk)}<span style="flex:1;min-width:0"><b>${esc(dispN(r))}</b><small>${nf(r.d,1)} km · ${nf(Math.round(r.e),0)} hm</small><small><span>${LV[r.l]}</span> · <span>${esc(r.w)}</span></small></span><span aria-hidden="true">›</span></button>`).join("")}
   ${ld?`<p class="sample">Routes laden…</p>`:rs.length<ids.length?`<p class="sample">Niet alle routes konden laden. Open deze pagina opnieuw met verbinding.</p>`:""}
   ${pv?`<div class="pvb"><b>Dit is een voorbeeld</b><p class="sample" style="margin:0">Alleen jij ziet dit, op dit toestel. Er is nog geen samenwerking.</p><button class="btn s" data-pw>Welkomstscherm voor klanten</button><button class="btn s" data-pp>Label op een profiel</button><button class="btn s" data-ps>Voorbeeld stoppen</button></div>`:""}</div>`;
    sh.querySelector("[data-x]").onclick=()=>pageOut(sh);sh.querySelectorAll("[data-rt]").forEach(b=>b.onclick=()=>{sh.remove();location.hash="route-"+b.dataset.rt});
    if(pv){sh.querySelector("[data-pw]").onclick=()=>welcomeSheet({kind:"partner",name:PV.n,months:12},1);
      sh.querySelector("[data-pp]").onclick=()=>{sh.remove();profTab="act";if(location.hash==="#lopers")renderRunners();else location.hash="lopers"};
      sh.querySelector("[data-ps]").onclick=()=>{PV=null;store.set("pv",null);sh.remove();labRedraw();toast("Voorbeeld gestopt")}}};
  let sx=null,sy=0;sh.addEventListener("touchstart",e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});sh.addEventListener("touchend",e=>{if(sx==null)return;const dx=e.changedTouches[0].clientX-sx,dy=Math.abs(e.changedTouches[0].clientY-sy);if(dx>80&&dy<60)pageOut(sh);sx=null},{passive:true});
  draw(1);await labNeed(ids);if(sh.isConnected)draw(0)}
// vijf routes van kort naar lang rond een plek: enkel suggesties zonder alpien terrein, afsluiting of slechte meldingen
function pvPick(c){const ok=R.filter(r=>r.sug&&r.trk&&r.trk.length&&alpG(r)<3&&!r.shut&&!((CHK[r.id]?.bad||0)>0)).map(r=>({r,q:hav(c,r.trk[0])})).filter(x=>x.q<60),out=[];
  for(const[a,b]of[[5,9],[9,12],[12,16],[16,21],[21,32]]){const x=ok.filter(x=>x.r.d>=a&&x.r.d<b&&!out.includes(x.r.id)).sort((p,q)=>(q.r.meta?.score||0)-q.q*.3-(p.r.meta?.score||0)+p.q*.3)[0];if(x)out.push(x.r.id)}return out}
function pvStart(o){PV={n:String(o.n).slice(0,60),r:o.r.slice(0,10)};store.set("pv",PV);labRedraw();document.querySelectorAll(".sheet.on").forEach(s=>s.id?s.classList.remove("on"):s.remove());labNeed(PV.r).then(labRedraw);labSheet(PV.r[0])}
const pvRead=h=>{const m=String(h).match(/#voorbeeld-([\w-]{8,1200})$/);if(!m)return null;try{const o=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0))));
  return typeof o.n==="string"&&o.n.trim().length>1&&Array.isArray(o.r)&&o.r.length&&o.r.every(x=>/^[\w-]{1,40}$/.test(x))?o:null}catch{return null}};
async function pvForm(v){const o=pvRead(v.trim());if(o){pvStart(o);return}
  const n=v.trim();if(n.length<2||/^https?:|#voorbeeld/.test(n)){toast("Vul een naam in of plak de hele voorbeeldlink.");return}
  const c=store.get("map.last",null)||[50.85,4.35];try{await Promise.all(sugNear(c[0],c[1],60).map(x=>routesNeedArea(x.id)))}catch{}
  const r=pvPick(c);if(r.length<3){toast("Te weinig routes rond deze plek. Schuif de kaart eerst naar de streek van de partner.");return}pvStart({n,r})}
const routesNeedArea=k=>sugAdd(k,"sug/"+k+".json");
// links openen: bij het starten en als Sente al openstaat
let pvT=0;function pvUrl(){const o=pvRead(location.hash);if(!o)return false;history.replaceState(null,"",location.pathname+location.search);if(NATIVE||!SB_ON)return true;
  const t0=Date.now();clearInterval(pvT);sbInit().catch(()=>{});pvT=setInterval(()=>{if(sbProf&&!sbProf.tmp){clearInterval(pvT);if(sbProf.founder)pvStart(o);return}
    if(Date.now()-t0>15000){clearInterval(pvT);toast("Log eerst in en open de link opnieuw.")}},300);return true}
if(PV){const t=setInterval(()=>{if(sbProf){clearInterval(t);if(!sbProf.founder&&!sbProf.tmp){PV=null;store.set("pv",null)}else labNeed(PV.r).then(labRedraw)}},500);setTimeout(()=>clearInterval(t),30000)}
if(location.hostname==="localhost")window.__pv={state:()=>[PV,!!pvOn(),sbProf&&sbProf.founder,R.length],read:pvRead};
