// ---------- vegen en doortikken (Jonah 23/12: "heel veel met swipen, elk gegeven aanklikbaar") ----------
// Eén regel voor de hele app: links of rechts = het vorige of volgende van hetzelfde, omhoog = meer, omlaag = minder of sluiten.
// Elke veeg heeft ook een zichtbare knop. Kaarten, schuifbalken, grafieken en rijen die zelf opzij schuiven houden hun eigen beweging,
// en de rand van het scherm blijft vrij voor de terugveeg van de telefoon.
const SW={busy:0,on:0},swLess=()=>matchMedia("(prefers-reduced-motion:reduce)").matches;
function swBlocked(t,root){for(let e=t;e&&e.nodeType===1;e=e.parentElement){
  if(e.matches("input,textarea,select,.prof,[data-nosw]")||e.matches(".leaflet-container,.maplibregl-map")&&!(e.id==="rsmap"&&!e.closest(".xl,.toon")))return true;
  if(e===root)return false;if(e.classList.contains("sheet"))return true;
  if(e.scrollWidth>e.clientWidth+2&&/auto|scroll/.test(getComputedStyle(e).overflowX))return true}
  return false}
// o: ok() mag het nu, els() wat meebeweegt, has(d) is er een buur (d=1 volgende, -1 vorige), go(d) erheen, y(d) omhoog (-1) of omlaag (1)
function swOn(root,o){let S=null;
  root.addEventListener("touchstart",e=>{S=null;const t=e.touches[0];if(e.touches.length>1||SW.busy||innerWidth>=1000||t.clientX<24||t.clientX>innerWidth-24||swBlocked(e.target,root)||o.ok&&!o.ok(e))return;
    S={x:t.clientX,y:t.clientY,t:Date.now(),dx:0,dy:0,ax:"",tg:e.target,els:[],nx:o.nx&&o.nx(e)}},{passive:true});
  root.addEventListener("touchmove",e=>{if(!S)return;if(e.touches.length>1){stop();return}const t=e.touches[0],dx=S.dx=t.clientX-S.x,dy=S.dy=t.clientY-S.y;
    if(!S.ax){if(Math.max(Math.abs(dx),Math.abs(dy))<10)return;
      if(o.go&&!S.nx&&Math.abs(dx)>1.4*Math.abs(dy)&&e.cancelable){S.ax="x";S.els=o.els().filter(Boolean);SW.on=1}
      else if(o.y&&Math.abs(dy)>1.4*Math.abs(dx)&&!swScrolls(S.tg,root)){S.ax="y";S.t=Date.now();o.sleep&&o.sleep(0,0)}else{S=null;return}}
    if(e.cancelable)e.preventDefault();
    if(S.ax==="y"&&o.sleep){S.v=(dy-(S.vy??dy))/Math.max(1,Date.now()-(S.vt||0));S.vy=dy;S.vt=Date.now();o.sleep(dy,1)}
    if(S.ax==="x"){const f=o.has(dx<0?1:-1)?1:.22;S.els.forEach(x=>{x.style.transition="none";x.style.transform=`translateX(${(dx*f).toFixed(1)}px)`})}},{passive:false});
  const stop=()=>{if(!S)return;const s=S;S=null;SW.on=0;if(s.ax==="y"&&o.sleep)o.los(0);s.els.forEach(x=>{x.style.transition="transform .18s";x.style.transform="";setTimeout(()=>{if(!x.style.transform)x.style.transition=""},200)})};
  root.addEventListener("touchcancel",stop);
  root.addEventListener("touchend",()=>{if(!S)return;const s=S,v=Date.now()-s.t<350;
    if(s.ax==="y"&&o.sleep){S=null;o.los(Date.now()-(s.vt||0)<90?s.v||0:0,s.dy);return}
    if(s.ax==="y"){S=null;if(Math.abs(s.dy)>(v?32:60))o.y(s.dy>0?1:-1,s.tg);return}
    const d=s.dx<0?1:-1;if(s.ax!=="x"||Math.abs(s.dx)<(v?36:innerWidth*.28)||!o.has(d)){stop();return}
    S=null;SW.on=0;swGo(o,d,s.els,s.dx)})}
function swScrolls(t,root){for(let e=t;e&&e!==root.parentElement;e=e.parentElement)if(e.scrollHeight>e.clientHeight+2&&/auto|scroll/.test(getComputedStyle(e).overflowY))return true;return false}
// oude inhoud schuift weg, de nieuwe schuift binnen; ook gebruikt door de knoppen ‹ en ›
async function swGo(o,d,els,dx=0){if(SW.busy||!o.has(d))return;SW.busy=1;const W=innerWidth,less=swLess();let out=[];els=(els||o.els()).filter(Boolean);
  try{if(!less){out=els.map(x=>x.animate([{transform:`translateX(${dx}px)`,opacity:1},{transform:`translateX(${-d*W*.7}px)`,opacity:0}],{duration:130,easing:"ease-in",fill:"forwards"}));await new Promise(r=>setTimeout(r,130))}
    els.forEach(x=>{x.style.transform=x.style.transition=""});await o.go(d);out.forEach(a=>a.cancel());
    if(!less)o.els().filter(Boolean).forEach(x=>x.animate([{transform:`translateX(${d*W*.35}px)`,opacity:.1},{transform:"none",opacity:1}],{duration:190,easing:"ease-out"}))}
  catch(e){console.warn("veeg",e);out.forEach(a=>a.cancel())}SW.busy=0}
// naar een ander scherm: klaar zodra de app het toont (onze luisteraar komt na die van route())
const swHash=(h,rep)=>new Promise(ok=>{let n=0;const f=()=>{if(n++)return;removeEventListener("hashchange",f);ok()};setTimeout(()=>{addEventListener("hashchange",f);rep?location.replace("#"+h):location.hash=h},0);setTimeout(f,400)});
// eenmalige tip. Met el: geen melding over de tekst, de teller "1 / 10" zelf schuift even heen en weer
const swHint=(k,t,el)=>{if(store.get("swh."+k,0)||!("ontouchstart" in window))return;store.set("swh."+k,1);setTimeout(()=>{const e=el&&el();if(!e){toast(t);return}
  try{if(matchMedia("(prefers-reduced-motion:reduce)").matches)return;e.animate([{transform:"none"},{transform:"translateX(-9px)"},{transform:"translateX(9px)"},{transform:"translateX(-6px)"},{transform:"translateX(6px)"},{transform:"none"}],{duration:900,easing:"ease-in-out"})}catch{}},900)};

// --- hoofdschermen: naar rechts vegen gaat terug naar de kaart; bij Jij veeg je eerst door Runs, Cijfers en Bos ---
{const V=["list","fav","run"],T=["runs","cijf","bos"];
 V.forEach(v=>{const s=$("v-"+v),buur=d=>v==="run"&&location.hash==="#jij"&&sbUser&&$("ptab")?T[T.indexOf(LP.sub)+d]:null;
   swOn(s,{els:()=>{const on=document.querySelector(".view.on");return on&&on.id!=="v-map"?[SW.sub?$("ptab"):on.querySelector(".wrap")]:[]},
     has:d=>{SW.sub=buur(d);return!!SW.sub||d<0},
     go:d=>{if(SW.sub){lpTab(SW.sub);return}return swHash(v==="fav"&&favJij?"jij":"kaart")}})})}

// --- routepagina: vegen naar de vorige of volgende route van de lijst waar je vandaan komt ---
let RCX=null;
document.addEventListener("click",e=>{const c=e.target.closest&&e.target.closest(".rc[data-id],.cc[data-cid]");if(!c||e.target.closest("[data-fav]"))return;
  const b=c.closest("#list,#favlist,#car,.sugrow"),q=x=>x.dataset.id||x.dataset.cid;if(!b){RCX=null;return}
  RCX={w:b.id||"sug",ids:b.id==="list"?lAll.map(r=>r.id):[...b.querySelectorAll(".rc[data-id],.cc[data-cid]")].map(q)}},true);
const rcAt=()=>RCX?RCX.ids.indexOf(location.hash.replace(/^#route-/,"")):-1;
function rcPager(r){const i=RCX?RCX.ids.indexOf(r.id):-1;if(i<0||RCX.ids.length<2)return"<span></span>";const n=RCX.ids.length;
  return`<span class="rcp"><button data-go="rcgo:-1" aria-label="Vorige route" ${i?"":"disabled"}>${SWV[0]}</button><b translate="no">${i+1}<i> / ${n}</i></b><button data-go="rcgo:1" aria-label="Volgende route" ${i<n-1?"":"disabled"}>${SWV[1]}</button></span>`}
const RCO={els:()=>[...document.querySelectorAll("#v-detail>.dhero,#v-detail>.dhead")],has:d=>{const i=rcAt();return i>=0&&!!RCX.ids[i+d]},go:d=>swHash("route-"+RCX.ids[rcAt()+d],1)};
swOn($("v-detail"),RCO);
addEventListener("hashchange",()=>{const h=location.hash;if(/^#route-/.test(h)){if(rcAt()>=0&&RCX.ids.length>1){if(RCX.w==="car")selId=h.slice(7);swHint("route","Veeg naar links of rechts voor een andere route",()=>document.querySelector("#v-detail .rcp"))}else RCX=null}
  else if(h==="#kaart"&&RCX&&RCX.w==="car"&&selId){const id=selId;RCX=null;setTimeout(()=>{if(map&&location.hash==="#kaart"&&R.some(r=>r.id===id))select(id,false)},60)}});
// kaartje op de kaart omhoog vegen = de route openen
swOn($("car"),{ok:e=>!!e.target.closest(".cc[data-cid]"),y:(d,t)=>{const c=t.closest(".cc[data-cid]");if(d<0&&c){RCX={w:"car",ids:[...$("car").querySelectorAll("[data-cid]")].map(x=>x.dataset.cid)};location.hash="route-"+c.dataset.cid}}});
// hart op een routekaartje: bewaren zonder de route te openen. In Bewaard blijft het kaartje staan tot je weggaat, zo kan je het meteen terugzetten.
const HEART=on=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="${on?"#E8743B":"none"}" stroke="${on?"#E8743B":"currentColor"}" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg>`;
const favBtn=r=>{if(r.mine)return"";/* eigen route: staat al bij Bewaard */const on=favs.includes(r.id);return`<span class="favb${on?" on":""}" role="button" tabindex="0" aria-label="Bewaar route" aria-pressed="${on}" data-go="fav:${esc(r.id)}" data-fav="${esc(r.id)}">${HEART(on)}</span>`};
let favLate=0;addEventListener("hashchange",()=>{if(favLate){favLate=0;renderList()}});

// --- stuk van de route aanwijzen in het hoogteprofiel en op de kaart ---
const curR=()=>R.find(x=>"#route-"+x.id===location.hash);
function hiShow(){const r=curR(),svg=$("psvg");if(!r||!svg)return;const p=r.trk.map(x=>x[2]||0),i=p.indexOf(Math.max(...p)),f=r.km[i]/(r.km[r.km.length-1]||1)*600;
  $("pcur").setAttribute("x1",f);$("pcur").setAttribute("x2",f);$("ptip").innerHTML=`<span>Hoogste punt</span> · ${nf(r.km[i])} km · ${Math.round(p[i])} m`;
  if(dmark){dmark.setLatLng([r.trk[i][0],r.trk[i][1]]);dmark.setStyle({opacity:1,fillOpacity:1})}$("prof").scrollIntoView({behavior:"smooth",block:"center"})}
let klHl=[];function klimShow(i,b){const r=curR(),c=r&&(i<0?climbs(r,-1)[-i-1]:climbs(r)[i]),was=b.getAttribute("aria-pressed")==="true",svg=$("psvg");
  klHl.forEach(x=>x.remove());klHl=[];document.querySelectorAll(".climb").forEach(x=>x.setAttribute("aria-pressed",x===b&&!was));
  const all=()=>dmap&&dmap.fitBounds(L.latLngBounds(r.trk.map(q=>[q[0],q[1]])),{paddingTopLeft:[24,66],paddingBottomRight:[24,82]});if(!c)return;if(was){all();return}
  const t=r.km[r.km.length-1]||1,e=document.createElementNS("http://www.w3.org/2000/svg","rect"),A={x:c.a/t*600,width:(c.b-c.a)/t*600,y:0,height:148,fill:"#ffd23f",opacity:.28};for(const k in A)e.setAttribute(k,A[k]);
  if(svg){svg.insertBefore(e,svg.querySelector("polygon"));klHl.push(e)}
  if(dmap){const P=r.trk.filter((q,j)=>r.km[j]>=c.a&&r.km[j]<=c.b).map(q=>[q[0],q[1]]);if(P.length>1){klHl.push(L.polyline(P,{color:"#ffd23f",weight:8}).addTo(dmap));dmap.fitBounds(L.latLngBounds(P),{paddingTopLeft:[40,80],paddingBottomRight:[40,96],maxZoom:15});$("v-detail").querySelector(".dhero").scrollIntoView({behavior:"smooth"})}}}

// --- planner: op het paneel vegen = vorige of volgende lus ---
{const n=()=>disc.opts.length,O={ok:()=>plan&&plan.mode==="disc"&&n()>1,els:()=>[document.querySelector("#v-plan .phas")],has:()=>n()>1,go:d=>pickOpt(((disc.cur||0)+d+n())%n())};
 swOn(document.querySelector("#v-plan .nbot"),O)}

// --- opnemen en navigeren: schermen naast elkaar, zoals op een sporthorloge ---
// Vegen, of op de naam van het scherm tikken. Omlaag = klein paneel en meer kaart. Pauze en stop staan op elk scherm op dezelfde plek.
const poiKm=q=>nf(q,q<10?1:0);
function pager(box,names,first,o){const wrap=document.createElement("div"),tabs=document.createElement("div");wrap.className="rpgs";tabs.className="rpgt";tabs.setAttribute("role","tablist");
  first[0].before(wrap);const pg=names.map((n,i)=>{const p=document.createElement("div");p.className="rpp"+(i?" x":" on");wrap.appendChild(p);const b=document.createElement("button");b.type="button";b.setAttribute("role","tab");b.textContent=n;b.onclick=()=>P.to(i);tabs.appendChild(b);return p});
  first.forEach(e=>pg[0].appendChild(e));wrap.before(tabs);
  const gr=document.createElement("button");gr.type="button";gr.className="pgrab rpgr";gr.setAttribute("aria-label","Paneel kleiner of groter");gr.innerHTML="<i></i>";gr.onclick=()=>klap(!box.classList.contains("mini"));box.prepend(gr);
  // het paneel volgt je vinger en klapt daarna door of terug (Jonah, 25/12: "gaat niet vlot"). f = 0 groot, 1 klein
  let G=null,an=0;const zet=f=>{G.f=f=Math.max(0,Math.min(1,f));wrap.style.height=G.w1+(G.w2-G.w1)*f+"px";tabs.style.cssText=`height:${G.t*(1-f)}px;opacity:${1-f};margin-bottom:${-G.gap*f}px;overflow:hidden`},
    pak=()=>{cancelAnimationFrame(an);if(G)return;const was=box.classList.contains("mini");box._veeg=1;box.classList.add("mini");const h2=box.offsetHeight,w2=wrap.offsetHeight;box.classList.remove("mini");const h1=box.offsetHeight,w1=wrap.offsetHeight,t=tabs.offsetHeight;G={w1,w2,t,gap:Math.max(0,h1-h2-(w1-w2)-t),H:Math.max(1,h1-h2),was};G.f0=was?1:0;zet(G.f0)},
    klaar=on=>{wrap.style.height=tabs.style.cssText="";G=null;box._veeg=0;P.mini(on)},
    glij=on=>{const a=G.f,b=on?1:0,t0=performance.now(),d=swLess()?0:Math.max(90,220*Math.abs(b-a));const st=()=>{const k=d?Math.min(1,(performance.now()-t0)/d):1;zet(a+(b-a)*(1-(1-k)**3));if(k<1)an=requestAnimationFrame(st);else klaar(on)};st()},
    klap=on=>{if(on===box.classList.contains("mini")&&!G)return;if(document.hidden||swLess()){if(G)klaar(on);else P.mini(on);return}pak();glij(on)};
  const P={i:0,pg,set(i){P.i=i;pg.forEach((p,k)=>p.classList.toggle("on",k===i));[...tabs.children].forEach((b,k)=>b.setAttribute("aria-selected",k===i));o.draw(i,pg[i])},
    to(i){if(i===P.i)return;if(box.classList.contains("mini"))P.mini(false);const d=i>P.i?1:-1;return swGo({els:()=>[pg[P.i]],has:()=>true,go:()=>P.set(i)},d)},
    mini(on){if(!on&&OMW.uit&&box.closest("#v-nav"))omWeg();/* paneel open: de uitleg bij de kaart gaat dicht */box.classList.toggle("mini",on);/* de knoppen op de kaart meteen mee verplaatsen: anders rekent een melding nog met hun oude plek */if(box.offsetHeight)box.closest(".view").style.setProperty(box.id==="rbot"?"--rp":"--np",box.offsetHeight+"px");if(on&&P.i)P.set(0)},tick(){if(P.i)o.draw(P.i,pg[P.i])},tabs(on){if(tabs.hidden===!on)return;tabs.hidden=!on;if(!on&&P.i)P.set(0)}};
  swOn(box,{ok:()=>!tabs.hidden,nx:e=>e.target.closest(".rbtns,.nact"),els:()=>[pg[P.i]],has:d=>!!pg[P.i+d]&&!box.classList.contains("mini"),go:d=>P.set(P.i+d),y:d=>klap(d>0),sleep:(dy,m)=>{if(!m){pak();G.f0=G.f;return}if(G)zet(G.f0+dy/G.H)},los:(v,dy=0)=>{if(G)glij(Math.abs(v)>.35?v>0:G.f>(dy>0?.35:.65))}});P.set(0);return P}
// tussentijden per kilometer uit de punten zelf; een pauze telt niet mee (o.gi = punten waar je na een pauze verderging)
function kmSplits(o){const P=o.pts;let c=o._sp;if(!c||P.length<c.i)c=o._sp={L:[],a:0,i:1,d:0,k:0,u:0,z:null};const gp=i=>(o.gi||[]).includes(i)||P[i][3]-P[i-1][3]>12e4;
  for(;c.i<P.length;c.i++){const p=P[c.i];if(gp(c.i)){c.z=p[2];continue}c.d+=hav(P[c.i-1],p);if(p[2]!=null){if(c.z==null)c.z=p[2];else if(p[2]-c.z>3){c.u+=p[2]-c.z;c.z=p[2]}else if(c.z-p[2]>3)c.z=p[2]}
    if(c.d>=c.k+1){const km=c.d-c.k;c.L.push({p:movSec(P.slice(c.a,c.i+1))/km,up:c.u});c.k=Math.floor(c.d);c.a=c.i;c.u=0;c.k===c.L.length||(c.L.length=c.k)}}
  const rest=c.d-c.k;return{L:c.L,now:rest>.1?{km:rest,p:movSec(P.slice(c.a))/rest,up:c.u}:null}}
function kmHtml(o){if(!o||o.pts.length<2)return`<p class="rpe">Je kilometers verschijnen hier zodra je loopt.</p>`;const s=kmSplits(o),A=s.L.filter(x=>x&&x.p>0),v=[...A,...(s.now&&s.now.p?[s.now]:[])].map(x=>x.p),f=Math.min(...v),sl=Math.max(...v);
  const row=(k,x,n)=>`<div class="rpk${n?" n":""}"><span class="rpc"><span translate="no">${k}</span></span><b>${pc(x.p)}</b><u><i style="width:${Math.round(100-70*(x.p-f)/Math.max(sl-f,90))}%"></i></u><small translate="no">+${Math.round(x.up)} m</small></div>`;
  const h=(s.now&&s.now.p?row(`${s.L.length+1}</span><span class="rpn">Nu`,s.now,1):"")+s.L.map((x,i)=>x&&x.p>0?row(i+1,x):"").reverse().join("");
  return h?`<div class="rpk h"><span>km</span><span>tempo</span><span></span><span>klim</span></div>`+h:`<p class="rpe">Je kilometers verschijnen hier zodra je loopt.</p>`}
const altPath=(K,Z,T)=>{const lo=Math.min(...Z),hi=Math.max(...Z),st=Math.max(1,Math.floor(Z.length/240));let d="M0 60";for(let i=0;i<Z.length;i+=st)d+=` L${(K[i]/T*600).toFixed(1)} ${(56-(Z[i]-lo)/Math.max(hi-lo,20)*46).toFixed(1)}`;return d+" L600 60Z"};
const RP=pager($("rbot"),["Nu","Kilometers","Hoogte"],[...$("rbot").querySelectorAll(".rmain,.rsub")],{draw(i,el){if(!i||!rec)return;let h;
  if(i===1)h=kmHtml(rec);else{const Q=rec.pts.filter(p=>p[2]!=null);if(Q.length<5)h=`<p class="rpe">Je hoogte verschijnt hier zodra je loopt.</p>`;else{let k=0;const K=Q.map((p,j)=>j?(k+=hav(Q[j-1],p)):0),Z=Q.map(p=>p[2]);
    h=`<div class="rsub"><div><b>${Math.round(Z[Z.length-1])}</b><small>hoogte nu</small></div><div><b>${Math.round(Math.max(...Z))}</b><small>hoogste punt</small></div><div><b>${Math.round(rec.up)}</b><small>hm</small></div></div><svg class="rpa" viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden="true"><path d="${altPath(K,Z,k||1)}" fill="rgba(232,116,59,.35)"/></svg>`}}
  if(el._h!==h){const y=el.scrollTop;el.innerHTML=el._h=h;el.scrollTop=y}}});
const nvGo=(la,lo,z=16)=>{if(!nav||!nmap)return;nav.tik=Date.now();navCtr(false);navNaar([la,lo],Math.max(nmap.getZoom(),z),{animate:true})};
const nvAll=P=>{if(!nav||!nmap)return;nav.tik=Date.now();navCtr(false);nmap.fitBounds(L.latLngBounds(P||nav.ll),{...navPad(26),maxZoom:17})};
const kmAway=k=>k<1?Math.round(k*100)*10+" m":nf(k)+" km";
const NP=pager(document.querySelector("#v-nav .nbot"),["Overzicht","Hoogte","Wat komt er","Kilometers"],[...document.querySelectorAll("#v-nav .nbot .nstats")],{draw(i,el){const n=nav;if(!i||!n)return;const km=n.finished?n.D:n.k||0,ah=[...n.cls.map((c,j)=>[c,j]),...(n.dal||[]).map((c,j)=>[c,-j-1])].filter(([c])=>c.b>km).sort((x,y)=>x[0].a-y[0].a);let h="";
  const kl=([c,j])=>`<button type="button" class="rpr" data-go="nvk:${j}"><i>${j<0?"↘":"↗"}</i><b>${j<0?`Afdaling ${-j}`:`Klim ${j+1}`}</b><span><span translate="no">${j<0?"−":"+"}${Math.round(c.up)}\u00a0m · ${kmAway(c.b-c.a).replace(" ","\u00a0")}<s> · ${Math.round(c.st)>=Math.round(c.g)+4?`max\u00a0${c.st>=ST_MAX?">":""}${Math.round(c.st)}`:nf(c.g,0)}%</s></span></span><em>${c.a<=km?"Nu":"over "+kmAway(c.a-km)}</em></button>`;
  if(i===1){if(n._apk!==n.r){n._apk=n.r;n._ap=altPath(n.km,n.p.map(z=>z||0),n.D)}const x=(km/n.D*600).toFixed(1);
    h=`<svg class="rpa" viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden="true">${n.cls.map(c=>`<rect x="${(c.a/n.D*600).toFixed(1)}" width="${((c.b-c.a)/n.D*600).toFixed(1)}" y="0" height="60" fill="#E8743B" opacity=".14"/>`).join("")}<path d="${n._ap}" fill="rgba(244,239,230,.28)"/><rect width="${x}" height="60" fill="rgba(232,116,59,.25)"/><line x1="${x}" x2="${x}" y1="0" y2="60" stroke="#E8743B" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`+(ah.length?ah.map(kl).join(""):`<p class="rpe">Geen grote klim of afdaling meer</p>`)}
  else if(i===2){const P=(n.poi||[]).filter(q=>q.km>km+.05).slice(0,12).map(q=>[q.km,`<button type="button" class="rpr" data-go="nvp:${q.lat},${q.lon}"><i>${POIK[q.k][2]}</i><b>${q.name?`<span translate="no">${esc(q.name)}</span>`:POIK[q.k][0]}</b><span></span><em>over ${kmAway(q.km-km)}</em></button>`]);
    h=[...P,...ah.map(x=>[Math.max(km,x[0].a),kl(x)]),[n.D+1,`<button type="button" class="rpr" data-go="nvp:${n.ll[n.ll.length-1]}"><i>🏁</i><b>Finish</b><span></span><em>over ${kmAway(Math.max(0,n.r.d-Math.min(km,n.r.d)))}</em></button>`]].sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join("")}
  else h=kmHtml(n.rc);
  if(el._h!==h){const y=el.scrollTop;el.innerHTML=el._h=h;el.scrollTop=y}}});
setInterval(()=>{if(rec&&/^#opnemen/.test(location.hash)){RP.tabs(rec.state!=="idle");if(rec.state==="run")RP.tick()}if(nav)NP.tick()},1000);
NP.pg[0].appendChild($("nkn"));let npN=null;addEventListener("hashchange",()=>{if(/^#nav-/.test(location.hash)){if(npN!==location.hash){npN=location.hash;if(NP.i)NP.set(0);/* begint klein: drie cijfers, Stop en SOS, en veel kaart. Omhoog vegen toont de rest */NP.mini(true)}}else npN=null;if(/^#opnemen/.test(location.hash))RP.tabs(!!rec&&rec.state!=="idle")});
// elk getal is een snelkoppeling naar het scherm dat erbij hoort; nooit naar iets dat je opname kan stoppen
[["rtime","rp:1"],["rpace","rp:1"],["rup","rp:2"],["rdist","rall"],["rgps","racc"],["rroute","rall"],["ndone","np:3"],["nleft","nvall"],["nup","np:1"],["ntime","np:3"],["npace","np:3"],["nacc","np:2"],["nban","nvban"],["nprog","nvall"]].forEach(([id,go])=>{const e=$(id);(e.tagName==="B"||e.tagName==="I"?e.parentElement:e).dataset.go=go});

// --- run: vorige of volgende run ---
const RNO={ok:()=>$("rsheet").dataset.blad!=="beheer",els:()=>["rsheld","rskern","racts","rstats"].map($),has:d=>{const i=rnAt();return i>=0&&!!RNO.L[i+d]},go:async d=>{const id=RNO.L[rnAt()+d];await Promise.resolve(recs.get(id)?recSheet(id):runSheet(id));$("rform").scrollTop=0},L:[]};
const rnAt=()=>RNO.L.indexOf($("rsheet").dataset.id);
swOn($("rform"),RNO);
const SWV=["m15 5-7 7 7 7","m9 5 7 7-7 7"].map(d=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`);
function runPager(){const el=$("rspg");if(!el)return;let A=[];try{A=recLive()?[]:myActs().map(a=>a.id)}catch{}RNO.L=A;const i=rnAt(),n=A.length;el.hidden=i<0||n<2;if(el.hidden)return;
  el.innerHTML=`<button type="button" data-go="rngo:-1" aria-label="Nieuwere run" ${i?"":"disabled"}>${SWV[0]}</button><b><span>Run</span> <span translate="no">${i+1} / ${n}</span></b><button type="button" data-go="rngo:1" aria-label="Oudere run" ${i<n-1?"":"disabled"}>${SWV[1]}</button>`}

// --- periode: week, 30 dagen of jaar, met alle runs erin ---
function perSheet(k,off=0){const day=864e5,o0=x=>{const d=new Date(x);d.setHours(0,0,0,0);return d};let k0=k,sel=-1;
  const sh=document.createElement("div");sh.className="sheet on";sh.id="persheet";sh.innerHTML=`<div class="rsum"><div class="row"><h2 style="margin:0">Jouw kilometers</h2><button type="button" class="pill" data-x>Sluiten</button></div><div class="seg2" style="margin:0">${[["w","Week"],["m","30 dagen"],["y","Jaar"]].map(x=>`<button type="button" data-pk="${x[0]}">${x[1]}</button>`).join("")}</div><div id="perb"></div></div>`;
  $("persheet")?.remove();document.body.insertBefore(sh,$("rsheet"));
  const dl=(d,o)=>d.toLocaleDateString(window.DLC||"nl-BE",o),add=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x},all=myActs(),first=all.length?all[all.length-1].t:Date.now();
  const span=()=>{const t=o0(Date.now());let a,b,B=[];if(k0==="w"){a=add(t,-((t.getDay()+6)%7)+7*off);b=add(a,7);for(let i=0;i<7;i++)B.push([add(a,i),add(a,i+1),dl(add(a,i),{weekday:"short"}).replace(".","")])}
    else if(k0==="m"){b=off?new Date(Date.now()+30*off*day):new Date(Date.now()+1);a=new Date(+b-30*day-(off?0:1));for(let i=0;i<30;i++)B.push([new Date(+a+i*day),new Date(i===29?+b:+a+(i+1)*day),i%7===3?dl(new Date(+a+i*day),{day:"numeric",month:"numeric"}):""])}
    else{const y=t.getFullYear()+off;a=new Date(y,0,1);b=new Date(y+1,0,1);for(let i=0;i<12;i++)B.push([new Date(y,i,1),new Date(y,i+1,1),dl(new Date(y,i,1),{month:"narrow"})])}
    const e=add(b,k0==="m"?0:-1);return{a,b,B,t:k0==="y"?String(a.getFullYear()):`${dl(a,{day:"numeric",month:"short"})} – ${dl(e,{day:"numeric",month:"short",year:"numeric"})}`}};
  const O={els:()=>[$("perb")],has:d=>d>0?off<0:+span().a>first,go:d=>{off+=d;sel=-1;draw()}};
  const draw=()=>{const s=span(),IN=(a,b)=>all.filter(x=>x.t>=+a&&x.t<+b),A=IN(s.a,s.b),V=s.B.map(b=>IN(b[0],b[1]).reduce((n,x)=>n+x.km,0)),mx=Math.max(...V,1),S=sel>=0?IN(s.B[sel][0],s.B[sel][1]):A,sum=f=>S.reduce((n,x)=>n+(+x[f]||0),0);
    sh.querySelectorAll("[data-pk]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.pk===k0));
    $("perb").innerHTML=`<div class="perh"><button type="button" class="pnav" data-pd="-1" aria-label="Vorige periode" ${O.has(-1)?"":"disabled"}>‹</button><b translate="no">${s.t}</b><button type="button" class="pnav" data-pd="1" aria-label="Volgende periode" ${off<0?"":"disabled"}>›</button></div>
     <div class="big" style="margin:0"><div><b>${nf(sum("km"),1)}</b><small>km</small></div><div><b>${nf(Math.round(sum("up")),0)}</b><small>hm</small></div><div><b>${hmin(sum("dur")/60)}</b><small>tijd</small></div><div><b>${S.length}</b><small>${S.length===1?"run":"runs"}</small></div></div>
     <div class="perc" translate="no">${V.map((v,i)=>`<button type="button" data-pb="${i}" aria-pressed="${sel===i}" aria-label="${dl(s.B[i][0],k0==="y"?{month:"long"}:{day:"numeric",month:"long"})}: ${nf(v,1)} km" ${v?"":"disabled"}><i style="height:${v?Math.max(4,Math.round(v/mx*100)):0}%"></i><small>${s.B[i][2]}</small></button>`).join("")}</div>
     <div class="perl">${S.length?S.map(actCard).join(""):`<p class="sample" style="margin:8px 0;text-align:center">Geen runs in deze periode.</p>`}</div>`};
  draw();swOn(sh.querySelector(".rsum"),O);
  sh.onclick=e=>{const g=q=>e.target.closest(q);if(e.target===sh||g("[data-x]")){sh.remove();return}let b;if(b=g("[data-pk]")){k0=b.dataset.pk;off=0;sel=-1;draw()}else if(b=g("[data-pd]"))swGo(O,+b.dataset.pd);
    else if(b=g("[data-pb]")){sel=sel===+b.dataset.pb?-1:+b.dataset.pb;draw()}else if(b=g("[data-rec]"))recSheet(b.dataset.rec);else if(b=g("[data-cr]"))runSheet(b.dataset.cr)}}
addEventListener("hashchange",()=>$("persheet")?.remove());
// badge: behaald = de run waarmee je hem haalde
function badgeGo(i){const A=myActs().slice().reverse(),f=[()=>true,a=>a.km>=10,a=>a.up>=1000,a=>a.km>=42.2][i];if(f){const a=A.find(f);if(a)recs.get(a.id)?recSheet(a.id):runSheet(a.id);return}
  if(i===4)perSheet("y");else if(i===5)location.hash="bewaard";else if(i===6)perSheet("w")}
Object.assign(GO,{rcgo:d=>swGo(RCO,+d),rngo:d=>swGo(RNO,+d),fav:(id,b)=>{const on=!favs.includes(id);setFav(id,on);favLate=1;document.querySelectorAll(`[data-fav="${CSS.escape(id)}"]`).forEach(x=>{x.innerHTML=HEART(on);x.classList.toggle("on",on);x.setAttribute("aria-pressed",on)})},
  hi:()=>hiShow(),klim:(i,b)=>klimShow(+i,b),per:k=>perSheet(k),badge:i=>badgeGo(+i),rp:i=>{if(rec&&rec.state!=="idle")RP.to(+i)},np:i=>NP.to(+i),
  rall:()=>{if(!rec||!rmap)return;const r=rec.route&&R.find(x=>x.id===rec.route),P=[...rec.pts.map(p=>[p[0],p[1]]),...(r?r.trk.map(p=>[p[0],p[1]]):[])];if(P.length<2)return;rec.follow=false;$("rctr").hidden=false;rmap.fitBounds(L.latLngBounds(P),{padding:[40,40],maxZoom:17})},
  racc:()=>toast("Nauwkeurigheid van je gps. Onder 10 m is goed. In een diep dal of dicht bos ligt ze hoger."),
  nvall:()=>nvAll(),nvp:a=>{const[la,lo]=a.split(",").map(Number);nvGo(la,lo)},nvk:i=>{const c=nav&&(+i<0?nav.dal[-i-1]:nav.cls[+i]);if(c)nvAll(nav.ll.filter((q,j)=>nav.km[j]>=c.a&&nav.km[j]<=c.b))},
  nvban:()=>{const n=nav;if(!n)return;if(n.mode!=="run"){if(n.pt)nvAll([n.pt,n.ll[0]]);return}if(n.off>=2&&n.pt){nvAll([n.pt,n.ll[navProj(n.ll,n.km,n.pt,0,n.D).i]]);return}const t=n.turns.find(x=>x.km>n.k+.003);if(t&&t.km-n.k<=.3){nvGo(...n.ll[Math.max(0,n.km.findIndex(k=>k>=t.km-1e-6))],17);return}NP.to(1)}});
