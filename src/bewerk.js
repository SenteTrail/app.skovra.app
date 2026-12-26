// ---------- bewerkscherm na het stoppen (Jonah 26/12: "Bij Strava kom je meteen in een bewerkmodus, foto's toevoegen, naam bewerken. Dat moet ook") ----------
// De run is al bewaard en zijn pagina staat er al onder: dit scherm wegvegen, sluiten of de app afsluiten kost niets.
// Naam, foto's, soort en wie de run ziet gelden meteen. Strava en de publieke route wachten op Bewaar.
const BWI={foto:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.4"/></svg>',strava:'<svg class="bwst" viewBox="0 0 24 24" aria-hidden="true"><path fill="#FC5200" d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169"/></svg>'};
// bewPad: de run waarbij dit scherm al vroeg hoe het pad erbij lag; dan komt "Alles oké op deze route?" achteraf niet meer
let bewPad=null;
function bewerkNa(id,ask){recSheet(id);const x=recs.get(id);if(!x||x.draft||!hasTrk(x))return;$("bew")?.remove();
  const sh=document.createElement("div");sh.className="sheet on";sh.id="bew";sh.dataset.id=id;document.body.appendChild(sh);let naam=0,keuze=null,pad=null,M=ask||null;const src=ask?"nav":"opname";
  /* net na het inhouden van Stop ligt je vinger nog op het scherm: het loslaten mag hier niets aantikken */
  if(window.__tch){sh.style.pointerEvents="none";const vrij=()=>setTimeout(()=>{sh.style.pointerEvents=""},350);addEventListener("touchend",vrij,{once:true,capture:true});setTimeout(()=>{if(!window.__tch)sh.style.pointerEvents=""},4000)}
  const up=runUp(x);sh.innerHTML=`<form class="rsum"><div class="row bwk"><span><h2>Mooi gelopen</h2><small class="sample">Je run is al bewaard. Vul aan wat je wil.</small></span><button type="button" class="rsb" data-x aria-label="Sluiten"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
    <div class="bwc" translate="no"><span>${nf(x.dist/1000,2)}<small>km</small></span>${up!=null?`<span>${nf(up,0)}<small>hm</small></span>`:""}<span>${fmtT(runMov(x))}</span></div>
    <div id="bwt"></div>
    <label>Naam<textarea class="inp" id="bwn" maxlength="80" rows="1" enterkeyhint="done"></textarea></label>
    <div id="bwf"></div>
    <div class="bws" role="group" aria-label="Soort">${Object.entries(SPN).map(([k,n])=>`<button type="button" class="chip" data-bsp="${k}">${n}</button>`).join("")}</div>
    <div id="bwd"></div><div id="bwp"></div><div class="bwr" id="bwr"></div><div class="bwz"><button class="btn p">Bewaar</button></div></form>`;
  const q=s=>sh.querySelector(s),nu=()=>recs.get(id)||x,n=q("#bwn"),pas=()=>{n.style.height="auto";n.style.height=n.scrollHeight+2+"px"};
  const naamToon=()=>{const v=nu().name||"Trailrun",t=Object.values(SPN).includes(v)&&window.tr?tr(v):v;if(!naam&&document.activeElement!==n&&n.value!==t){n.value=t;pas()}};
  const foto=()=>{const P=nu().photos||[];q("#bwf").innerHTML=`<div class="bwfs phs">${P.map((p,i)=>`<button type="button" class="ph1" data-bph="${i}" style="background-image:url('${p.th||(p.v?"":p.u)}')" aria-label="${p.v?"Video":"Foto"} ${i+1}">${p.v?"<i>▶</i>":""}</button>`).join("")}<label class="bwfa${P.length?" k":""}">${BWI.foto}<span>${P.length?"Meer":"Foto's toevoegen"}</span><input type="file" accept="image/*,video/*" multiple hidden></label></div>`};
  const soort=()=>sh.querySelectorAll("[data-bsp]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.bsp===(nu().sp||"")));
  /* de grote vraag komt één keer. Wie geen ja zei, ziet daarna bij elke run een schakelaar die uit staat, met een reden die wisselt (Jonah 26/12). Bewaren kan altijd zonder te kiezen */
  const groot=pubWil()==null&&!store.get("pub.gezien",0),nr=store.get("pub.n",0);let altijd=null,lijn="",telde=0;
  const reden=()=>{const S=RS&&$("rsheet").dataset.id===id?RS:{},L=[S.nw>=1?`<span>${nf(S.nw,1)} km nieuw voor jou.</span> <span>Laat anderen het ook ontdekken.</span>`:"",S.onv>=60?`<span>${S.onv}% onverhard.</span> <span>Zulke routes zoeken andere lopers.</span>`:"","Help iemand aan een mooie trail. Je naam staat er niet bij.","Begin en einde blijven verborgen. Weghalen kan altijd."].filter(Boolean);return L[nr%L.length]};
  const rij=()=>{const y=nu(),zien=sbUser&&sbProf&&LPZ[sbProf.runs_zien],kan=pubKan(y),ja=pubWil()===1,vraag=kan&&groot&&keuze==null,st=sbUser&&store.get("strava.linked",null)&&!y.strava,V=tagVrienden(),tg=(y.tg||[]).map(u=>V.find(p=>p.id===u)).filter(Boolean);
    if(kan&&!telde){telde=1;if(groot)store.set("pub.gezien",1);else if(!ja)store.set("pub.n",nr+1)}
    const h=vraag?`<div class="bwv">${lijn}<b>Laat anderen jouw trails ontdekken</b><p>Zet je trails op de kaart en lopers vinden er paden die ze nog niet kenden. Begin, einde en tijdstip blijven verborgen, je naam staat er niet bij en je haalt ze er altijd weer af.</p><button type="button" data-bpub="1" class="ja">Ja, zet mijn trails op de kaart</button><button type="button" data-bpub="0">Nee, liever niet</button><small>Je antwoord geldt ook voor je volgende runs. Per run aanpassen kan altijd.</small></div>`:"";if(sh._p!==h){sh._p=h;q("#bwp").innerHTML=h;lpKijk(q("#bwp"))}
    const aan=keuze??(ja?1:0),r=(kan&&!vraag?`<label class="tgl"><span>Zet op de kaart<small>${ja||aan?"Voor iedereen, zonder begin en einde":groot?"Aanzetten kan altijd nog.":reden()}</small></span><input type="checkbox" id="bwk" ${aan?"checked":""}></label>${aan&&!ja&&!groot?`<div class="bwa"><span>Voortaan altijd?</span><button type="button" class="chip" data-balt="1" aria-pressed="${altijd===1}">Ja, altijd</button><button type="button" class="chip" data-balt="0" aria-pressed="${altijd===0}">Enkel deze run</button></div>`:""}`:"")+
      (V.length&&tagOk?`<button type="button" data-btag><span>Met wie liep je?</span><em ${tg.length===1?'translate="no"':""}>${tg.length===1?esc(tg[0].name):tg.length?`${tg.length} lopers`:"Kies"}</em></button>`:"")+
      (zien?`<button type="button" data-bz><span>Wie ziet je run</span><em>${LPZ[y.zn||sbProf.runs_zien][1]}</em></button>`:"")+
      (st?`<label class="tgl">${BWI.strava}<span>Zet op Strava${/* de eerste keer, en als je horloge al eens eerst was: anders weigert Strava misschien die van je horloge, met je hartslag */store.get("strava.mee",null)==null||store.get("strava.dub",0)?"<small>Neemt je horloge al op? Zet dit uit.</small>":""}</span><input type="checkbox" id="bws" ${sh._st??store.get("strava.mee",1)?"checked":""}></label>`:"");if(sh._r!==r){sh._r=r;q("#bwr").innerHTML=r}};
  /* wat enkel een trailapp weet: komt binnen zodra de runpagina eronder het uitgerekend heeft */
  const trail=()=>{const S=RS;if(!S||$("rsheet").dataset.id!==id)return;const h=trailZin(S).slice(0,2).join("");if(sh._t!==h){sh._t=h;q("#bwt").innerHTML=h}};
  /* één tik waar de volgende loper iets aan heeft. Enkel als je een route liep die anderen ook zien */
  const padToon=()=>{q("#bwd").innerHTML=M?`<b>Hoe lag het pad erbij?</b><div class="bws" role="group">${[["goed","Goed"],["modder","Modderig"],["mis","Iets mis"]].map(([k,t])=>`<button type="button" class="chip" data-bpad="${k}" aria-pressed="${pad===k}">${t}</button>`).join("")}</div>`:""};
  setTimeout(()=>{if(!sh.isConnected||!recOwn())return;if(!M)M=runMatch(x.pts);if(!M||!omPubliek(M.r)){M=null;return}bewPad=id;padToon()},ask?0:400);
  naamToon();foto();soort();rij();requestAnimationFrame(pas);
  /* de echte naam van je run komt een paar seconden later binnen; wat jij typte blijft staan */
  const iv=setInterval(()=>{if(!sh.isConnected){clearInterval(iv);return}naamToon();trail();rij()},500);
  const naamZet=()=>{const v=n.value.replace(/\s+/g," ").trim();if(!naam||!v||v===nu().name)return;if($("rsheet").dataset.id!==id)return;$("rname").value=v;$("rname").onchange()};
  const dicht=()=>{naamZet();clearInterval(iv);sh.remove()};
  n.oninput=()=>{naam=1;if(/\n/.test(n.value))n.value=n.value.replace(/\s*\n\s*/g," ");pas()};n.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();n.blur()}};n.onchange=naamZet;
  sh.onchange=async e=>{const t=e.target;if(t.type==="file"){const f=[...t.files];t.value="";if(f.length){await addPhotos(id,f);if(sh.isConnected)foto()}}else if(t.id==="bwk"){keuze=t.checked?1:0;if(!keuze)altijd=null;sh._r="";rij()}else if(t.id==="bws")sh._st=t.checked?1:0};
  sh.onclick=e=>{const g=s=>e.target.closest(s);let b;if(e.target===sh||g("[data-x]"))return dicht();
    if(b=g("[data-bsp]")){$("rsoort").querySelector(`[data-sp="${b.dataset.bsp}"]`).click();setTimeout(()=>{if(sh.isConnected){soort();naamToon();rij()}},30)}
    else if(b=g("[data-bph]")){photoView(nu(),+b.dataset.bph);const mo=new MutationObserver(()=>{if(!document.querySelector(".phv")){mo.disconnect();if(sh.isConnected)foto()}});mo.observe(document.body,{childList:true})}
    else if(b=g("[data-bpad]")){if(b.dataset.bpad==="mis")checkAsk(M,src,()=>{M=null;if(sh.isConnected)padToon()});else{pad=pad===b.dataset.bpad?null:b.dataset.bpad;padToon()}}
    else if(b=g("[data-bpub]")){keuze=+b.dataset.bpub;rij()}
    else if(b=g("[data-balt]")){altijd=+b.dataset.balt;rij()}
    else if(g("[data-btag]"))tagKies(id,()=>{if(sh.isConnected)rij()});
    else if(g("[data-bz]"))zienRun(id,()=>{if(sh.isConnected)rij()})};
  sh.querySelector("form").onsubmit=e=>{e.preventDefault();const st=q("#bws"),kan=pubKan(nu());dicht();if(M&&pad)chkStuur(M,src,[pad],null);
    if(kan&&groot&&keuze!=null)store.set("pub.wil",keuze);else if(kan&&keuze===1&&altijd===1)store.set("pub.wil",1);
    if(kan&&(keuze??pubWil()))pubZet(id);tagUit();
    /* staat aan zodra Strava gekoppeld is (Jonah 26/12); zet je hem uit, dan blijft dat zo tot je hem weer aanzet */if(st){store.set("strava.mee",st.checked?1:0);if(st.checked)stravaUpload(id,1)}};
  tagKlaar().then(()=>{if(sh.isConnected)rij()});
  pubKlaar().then(async k=>{if(!k||!sh.isConnected)return;/* je eigen lijn op de kaart, zoals anderen ze zouden zien */if(groot&&pubKan(nu())){await maxWait(hzNet(x.pts),5000).catch(()=>{});const P=homeEnds(x.pts);if(P.length>9)lijn=lpKaart("k"+id,P,"").replace("<button type=\"button\"","<div").replace(/data-go="" aria-label="[^"]*"/,"").replace("</button>","</div>")}if(sh.isConnected)rij()})}

// ---- wie ziet deze ene run (de keuze voor al je runs staat in Instellingen) ----
function zienRun(id,na){const x=recs.get(id);if(!x||!sbProf)return;const nu=x.zn||sbProf.runs_zien,sh=lpBlad("Wie ziet deze run",Object.entries(LPZ).map(([k,[i,t,s]])=>lpK(i,t,k==="followers"?"":s,`data-z="${k}" aria-pressed="${k===nu}"`,k===nu?"vink":"")).join("")+`<p class="sample" style="margin:0">Enkel voor deze run. Je start en einde blijven altijd verborgen.</p>`);
  sh.querySelectorAll("[data-z]").forEach(b=>b.onclick=()=>{const y=recs.get(id);sh.remove();if(y){y.zn=b.dataset.z;recs.put(y);if(y.cloud)zienUit(y)}na&&na()})}
const zienUit=x=>sbUser&&x.zn?UIT.now([{id:"zien"+x.t0,t:"runs",o:"update",d:{visibility:x.zn},m:{started_at:new Date(x.t0).toISOString(),user_id:sbUser.id}}]):0;
// de run stond nog niet in je account toen je hem aanpaste: wat intussen veranderde gaat er meteen achteraan
function cloudNa(id,naam){const y=recs.get(id);if(!y||!sbUser)return;if(y.name!==naam)naamUit(new Date(y.t0).toISOString(),y.name);if(y.zn)zienUit(y);tagUit()}

// ---- met wie liep je? Enkel wie elkaar volgt; de ander zegt eerst ja (server: supabase-run-tags.sql, vraag en "met ..." in lopers.js) ----
// x.tg = gekozen lopers, x.tgw = nog door te sturen: dat kan pas als de run in je account staat
let tagOk=false;async function tagKlaar(){if(tagOk||!sbUser||!navigator.onLine)return tagOk;try{await sbInit();const{error}=await maxWait(sb.from("run_tags").select("run_id").limit(1),6000);if(!error)tagOk=true}catch{}return tagOk}
const tagVrienden=()=>{if(!sbUser)return[];const F=sbData.follows||[],me=sbUser.id,ik=new Set(F.filter(f=>f.follower===me).map(f=>f.followee));return F.filter(f=>f.followee===me&&ik.has(f.follower)).map(f=>(sbData.profiles||[]).find(p=>p.id===f.follower)).filter(p=>p&&p.name).sort((a,b)=>a.name.localeCompare(b.name))};
function tagKies(id,na){const x=recs.get(id);if(!x)return;const S=new Set(x.tg||[]),sh=lpBlad("Met wie liep je?",`<p class="sample" style="margin:0">Ze krijgen een vraag. Pas als ze ja zeggen, staat hun naam bij je run.</p>${tagVrienden().map(p=>lpK("lop",`<span translate="no">${esc(p.name)}</span>`,"",`data-tg="${p.id}" aria-pressed="${S.has(p.id)}"`,S.has(p.id)?"vink":"")).join("")}<button type="button" class="btn p" data-ok>Klaar</button>`);
  sh.addEventListener("click",e=>{const b=e.target.closest("[data-tg]");if(b){const u=b.dataset.tg,aan=!S.has(u);if(aan&&S.size>9){toast("Hoogstens 10 lopers per run");return}aan?S.add(u):S.delete(u);b.setAttribute("aria-pressed",aan);b.querySelector(":scope>.lpi:last-child:not(:first-child)")?.remove();if(aan)b.insertAdjacentHTML("beforeend",lpI("vink"))}
    else if(e.target.closest("[data-ok]")){const y=recs.get(id);sh.remove();if(y){y.tg=[...S];y.tgw=1;recs.put(y)}na&&na()}})}
let tagB=0;async function tagUit(){if(tagB||!sbUser||!navigator.onLine||!recs.all().some(x=>x.tgw&&x.cloud)||!await tagKlaar())return;tagB=1;
  try{for(const id of recs.all().filter(x=>x.tgw&&x.cloud&&recs.vanMij(x)&&$("bew")?.dataset.id!==x.id).map(x=>x.id)){const x=recs.get(id);if(!x)continue;const{data:r,error}=await sb.from("runs").select("id").eq("user_id",sbUser.id).eq("started_at",new Date(x.t0).toISOString()).limit(1).maybeSingle();if(error||!r)continue;let mis=0;
    for(const u of x.tg||[]){const q=await sb.rpc("run_tag",{r:r.id,u}).then(a=>a,()=>({error:{}}));/* zonder code: geen verbinding, dan later opnieuw */if(q.error&&!q.error.code)mis=1}
    const y=recs.get(id);if(y&&!mis&&String(y.tg)===String(x.tg)){delete y.tgw;recs.put(y)}}}catch{}finally{tagB=0}}
addEventListener("online",()=>setTimeout(tagUit,7000));setTimeout(tagUit,22e3);
// naar Strava zodra er weer bereik is: x.stw
let stwB=0;async function stravaNa(){if(stwB||!sbUser||!navigator.onLine||recLive()||nav)return;stwB=1;try{for(const x of recs.all().filter(x=>x.stw&&recs.vanMij(x))){if(x.strava){delete x.stw;recs.put(x)}else await stravaUpload(x.id,1)}}catch{}finally{stwB=0}}
addEventListener("online",()=>setTimeout(stravaNa,8000));setTimeout(stravaNa,25e3);

// ---- gelopen trails als publieke route (Jonah, kaart 26/12: "Eén keer vragen") ----
// pub.wil: null = nog niet gevraagd, 1 = ja, 0 = nee. x.pubw = wacht op controle, x.pub = nummer van de route op de kaart.
// Enkel eigen opnames vanaf nu, nooit runs van Strava of oude runs. Pas aan als de server niet meer zegt wie een route liep en wanneer (supabase-publiek-anoniem.sql).
const pubWil=()=>store.get("pub.wil",null);let pubOk=null;
async function pubKlaar(){if(pubOk!=null||!sbUser||!navigator.onLine)return!!pubOk;try{await sbInit();const{data,error}=await maxWait(sb.rpc("route_anoniem"),6000);if(!error)pubOk=data===true;else if(error.code==="PGRST202")pubOk=false}catch{}return!!pubOk}
const pubKan=x=>!!(pubOk&&sbUser&&x&&!x.pub&&!x.draft&&hasTrk(x)&&x.dist>=3000&&recs.vanMij(x));
function pubZet(id){const x=recs.get(id);if(!x)return;x.pubw=1;recs.put(x);pubNa(1)}
let pubBez=0;async function pubNa(zeg){if(pubBez||!sbUser||!navigator.onLine||!recs.all().some(x=>x.pubw)||!await pubKlaar())return;pubBez=1;
  try{await sbInit();for(const id of recs.all().filter(x=>x.pubw&&recs.vanMij(x)).map(x=>x.id)){const x=recs.get(id);if(!x)continue;let r;try{r=await routeKeur(x.pts,x.nau||NMAUTO.test(nmKaal(x.name))?"":x.name)}catch{r={ok:0,retry:1}}
    let y=recs.get(id);if(!y||!y.pubw)continue;/* intussen gewist of toch niet */if(r.retry)continue;
    if(!r.ok){delete y.pubw;recs.put(y);if(zeg&&!r.dub)toast("Je route komt niet op de kaart: "+r.why);continue}
    const{data,error}=await sb.from("community_routes").insert({user_id:sbUser.id,...r.row,source:"sente"}).select("id").single();if(error){if(error.code){delete y.pubw;recs.put(y)}continue}
    y=recs.get(id);if(!y||!y.pubw){await sb.from("community_routes").delete().eq("id",data.id);continue}
    delete y.pubw;y.pub=data.id;recs.put(y);pubKnop(id);if(zeg)toast("Je route staat op de kaart. Bedankt!");await commLoad()}}catch{}finally{pubBez=0}}
addEventListener("online",()=>setTimeout(pubNa,6000));setTimeout(()=>pubNa(),20e3);
// later toch niet: weg van de kaart, je run zelf blijft
async function pubWeg(id){const x=recs.get(id);if(!x)return;if(x.pubw){delete x.pubw;recs.put(x);pubKnop(id);toast("Route is niet meer publiek");return}
  try{await sbInit();const{data,error}=await sb.from("community_routes").delete().eq("id",x.pub).select("id");if(error)throw error;if(!(data||[]).length){const{data:nog,error:e2}=await sb.from("community_routes").select("id").eq("id",x.pub);if(e2||(nog||[]).length)throw 0}
    const y=recs.get(id);commSet(COMM.filter(c=>c.id!==x.pub));if(y){delete y.pub;recs.put(y)}build();renderCountries();renderList();if(map)drawRoutes();pubKnop(id);toast("Route is niet meer publiek")}catch{toast("Lukte niet, probeer opnieuw")}}
function pubKnop(id){const b=$("rpub"),x=recs.get(id);if(b&&$("rsheet").dataset.id===id)b.textContent=x&&(x.pub||x.pubw)?"Haal je route van de kaart":"Deel als publieke trailroute"}
function pubBlad(){const nu=pubWil(),sh=lpBlad("Je trails op de kaart",[[1,"wereld","Ja, deel ze","Zonder begin, einde en tijdstip"],[0,"slot","Nee, liever niet","Niemand krijgt je route te zien"]].map(([v,i,t,s])=>lpK(i,t,s,`data-w="${v}" aria-pressed="${v===nu}"`,v===nu?"vink":"")).join("")+`<p class="sample" style="margin:0">Geldt voor je volgende runs. Een route die al op de kaart staat, haal je weg bij de run zelf.</p>`);
  sh.querySelectorAll("[data-w]").forEach(b=>b.onclick=()=>{store.set("pub.wil",+b.dataset.w);sh.remove();toast("Bewaard");inEl&&inEl.isConnected&&inEl._teken()})}
if(location.hostname==="localhost")window.__bew={vang(f){UIT.now=async L=>{f(L);return true}},na:bewerkNa,pubNa,pubWeg,set ok(v){pubOk=v},get ok(){return pubOk},vriend(){sbData={...sbData,profiles:[{id:"v1",name:"Loper A"},{id:"v2",name:"Loper B"}],follows:[{follower:sbUser.id,followee:"v1"},{follower:"v1",followee:sbUser.id},{follower:sbUser.id,followee:"v2"}]}},get RS(){return RS},sess(){sbUser={id:"00000000-0000-0000-0000-000000000001"};sbProf={runs_zien:"followers",name:"Test"}}};
