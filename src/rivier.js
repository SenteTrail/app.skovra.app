// ---- Door het water, en wat je wil vermijden (Jonah, 25/12: "ik ben 2 keer door een rivier moeten gaan", "er moet wel duidelijk op voorhand gemeld worden dat dat erin zit") ----
// We tonen enkel wat de kaart zegt: een pad kruist een rivier en er staat geen brug. Nooit dat een oversteek veilig is, en altijd dat niet elke oversteek op de kaart staat.
// r.wat = [{k: km op de route, ll, n: naam van de rivier, br: 1 als er vlak naast wel een brug staat, 2 = stapstenen, f: 1 = doorwaadplaats, 2 = doorwaadplaats waarvan zeker is dat het een klein beekje is, dr: 1 = staat een deel van het jaar droog, x en k2 = zoveel keer, tot km k2}], undefined = nog niet nagekeken, null = lukte niet.
const WATK="wat3",watNat=(W,f)=>(W||[]).filter(w=>!w.br&&(f==null||!!w.f==!!f)),watId=r=>r.trk.length+"_"+r.d+"_"+r.trk[r.trk.length>>1][0].toFixed(5);
// slingert je pad door de bedding (vier keer of meer dezelfde rivier, telkens binnen 120 m)? Dan is dat één plek, van km k tot k2, en waarschuwen we één keer
function watBundel(W){const O=[];let L=[];const uit=()=>{if(L.length>3)O.push({...L[0],k2:L[L.length-1].k,x:L.length});else O.push(...L);L=[]};
  for(const w of W){const o=L[L.length-1];if(o&&!(w.k-o.k<=.12&&w.n===o.n&&w.br===o.br&&(w.f||0)===(o.f||0)))uit();L.push(w)}uit();return O}
const watN=(W,f)=>watNat(W,f).reduce((a,w)=>a+(w.x||1),0);
try{localStorage.removeItem("trail.wat");localStorage.removeItem("trail.wat2")}catch{}// de oude lijsten kenden de doorwaadplaatsen nog niet, of niet welke een beekje zijn
// km langs de punten zelf; de km van een route kunnen daar een fractie van afwijken
async function watCalc(T,km){if(!REMOTE||T.length<2)return null;const D=km[km.length-1],R=[],G=[];let gOk=1;
  for(let a=0;a<D;a+=8){const i0=Math.max(0,km.findIndex(k=>k>=a-.1)-1),ix=km.findIndex(k=>k>=Math.min(D,a+8.1)),i1=ix<0?km.length-1:ix,P=T.slice(i0,i1+1).map(p=>[p[0],p[1]]),S=new Set();if(P.length<2)continue;
    P.forEach((p,i)=>{const o=P[i-1]||p,c=Math.ceil(hav(o,p)/.3)||1;for(let z=1;z<=c;z++)padBox([[o[0]+(p[0]-o[0])*z/c,o[1]+(p[1]-o[1])*z/c]],.03).forEach(k=>S.add(k))});const K=[...S];
    if(!await padLoad(K,8000))return null;const w=await padAsk("water",[K,P,km.slice(i0,i1+1)]);if(!w)return null;w.forEach(x=>{if(x.k>=a&&x.k<a+8)R.push(x)});
    if(K.some(k=>!gvB.has(vbKey(k))))gOk=0;else(await padAsk("gevaar",[K,P,km.slice(i0,i1+1)])||[]).forEach(([x,y])=>{const o=G[G.length-1];if(o&&x-o[1]<.12)o[1]=Math.max(o[1],y);else G.push([x,y])})}
  const O=watBundel(R);O.gv=gOk?G:null;return O}
// Een suggestie is vooraf nagekeken (tools/routes-gen/eu/water_scan.py, veld wat, ook als er niets gevonden is). Al de rest rekent het toestel zelf uit de kaart, en onthoudt het.
function watRoute(r){if(r.wat)return Promise.resolve(r.wat);if(r._wq)return r._wq;const D=r.km[r.km.length-1];
  if(r.sugid&&r.meta&&r.meta.wat){const f=D/(navCum(r.trk).pop()||1);r.wat=watBundel(r.meta.wat.map(w=>({k:w[0]*f,ll:[w[1],w[2]],n:w[3]||"",br:w[4],f:w[5],dr:w[6]})));r.gv=(r.meta.gv||[]).map(g=>[g[0]*f,g[1]*f]);return Promise.resolve(r.wat)}
  const S=store.get(WATK,{})||{},id=watId(r),h=S[r.id];if(h&&h.h===id){r.wat=h.w;r.gv=h.g;return Promise.resolve(r.wat)}
  return r._wq=watCalc(r.trk,r.km).catch(()=>null).then(W=>{r._wq=null;r.wat=W;r.gv=W?W.gv:null;if(W&&W.gv){const q=store.get(WATK,{})||{};delete q[r.id];q[r.id]={h:id,w:W,g:W.gv};const K=Object.keys(q);if(K.length>150)delete q[K[0]];store.set(WATK,q)}return W})}
const watKeer=n=>n===1?"Je moet op deze route 1 keer door een rivier.":`Je moet op deze route ${n} keer door een rivier.`;
const watDoor=n=>n===1?"Op deze route ligt 1 doorwaadplaats.":`Op deze route liggen ${n} doorwaadplaatsen.`;
// Een klein beekje vraagt geen bevestiging, maar staat wel bij elke startknop: wie voor alles moet bevestigen, leest op den duur niets meer
const watBk=W=>(W||[]).filter(w=>w.f===2&&!w.br).reduce((a,w)=>a+(w.x||1),0),watF=W=>watN(W,1)-watBk(W),beekZin=n=>n===1?"Je gaat door 1 beekje zonder brug.":`Je gaat door ${n} beekjes zonder brug.`;
function beekBij(e,r,wacht){if(!e)return;const zet=()=>{const n=watBk(r.wat);e.innerHTML=n?`<span>💧 <span>${beekZin(n)}</span></span>`:"";e.hidden=!n};zet();if(wacht&&!r.wat)watRoute(r).then(zet)}
const WATX="Op de kaart staat daar geen brug. Hoe diep het water is en hoe hard het stroomt, weten we niet. Staat het hoog, keer dan om of zoek een brug.",DOORX="Het pad gaat er volgens de kaart door het water, meestal een beek. Na veel regen kan dat diep zijn.";
// ---- "Dit kom je tegen": één overzicht voor je vertrekt (Jonah, 25/12: "het moet gewoon duidelijk zijn voor vertrek voor de loper en hij moet de kans hebben te vermijden") ----
// Rivieren en moeilijke paden uit de kaart, meldingen van lopers, en steile stukken uit de hoogtelijn. Per soort de plekken en, als er een weg omheen kan zijn, één tik.
async function htMeld(r){if(r.mld)return r.mld;const M=await maxWait(statusAll(),4000).catch(()=>null);if(!M)return null;PADW.sync(M);const ll=r.trk.map(q=>[q[0],q[1]]);
  return r.mld=meldingen(M,ll,r.km).map(x=>({...x,k:navProj(ll,r.km,x.p,0,r.km[r.km.length-1]).k})).sort((a,b)=>a.k-b.k)}
const htSteil=r=>r.nz?[]:[...climbs(r),...climbs(r,-1)].filter(c=>c.st>=25).sort((a,b)=>a.a-b.a);
const htErg=r=>watNat(r.wat,0).length+(r.gv||[]).length+(r.mld||[]).length;
// vóór de start bevestigen: rivier, moeilijk stuk, melding, en elke doorwaadplaats waarvan we niet zeker weten dat het een klein beekje is
const htVraag=r=>htErg(r)+watF(r.wat);
const htOnb=r=>!r.wat?"We konden niet nakijken of deze route door een rivier gaat. Kijk zelf op de kaart.":!r.gv?"We konden niet nakijken of er moeilijke stukken op deze route liggen. Kijk zelf op de kaart.":"";
function htRijen(r){const O=[],W=(r.wat||[]).filter(w=>!w.f),F=(r.wat||[]).filter(w=>w.f&&(w.f!==2||w.br)),B=(r.wat||[]).filter(w=>w.f===2&&!w.br),n=watN(W),nd=watN(F),kan=!r.race,km=k=>nf(k),stuk=(a,b)=>km(a)===km(b)?km(a):`${km(a)}–${km(b)}`,chip=(k,t,x)=>`<button type="button" data-go="ht:${k.toFixed(3)}"><span>km ${t}</span>${x||""} ›</button>`,rij=(ic,t,sub,ch,om)=>O.push(`<div class="htr"><div class="row"><b>${ic} <span>${t}</span></b>${om&&kan?`<button type="button" class="pill" data-go="om:${om}">Vermijden</button>`:""}</div>${sub?`<small>${sub}</small>`:""}<div class="wats">${ch.length>8?ch.slice(0,7).join("")+`<button type="button" data-go="htm">en nog ${ch.length-7}</button><span class="htm" hidden>${ch.slice(7).join("")}</span>`:ch.join("")}</div></div>`);
  if(W.length)rij("🌊",n?watKeer(n):"Je pad gaat hier door een rivier, maar vlak ernaast staat een brug op de kaart.",n?WATX:"",W.map(w=>chip(w.k,stuk(w.k,w.k2||w.k),(w.n?` · <span translate="no">${esc(w.n)}</span>`:"")+(w.br?` · <span>brug vlak ernaast</span>`:"")+(w.x?` · <span>${w.x} keer</span>`:"")+(w.dr?` · <span>soms droog</span>`:""))),n?"w":"");
  /* doorwaadplaatsen liggen op ruim de helft van de routes, meestal een beekje: rustig vermelden, zonder stem, zodat de rivier blijft opvallen */const beek=()=>{if(F.length)rij("💧",nd?watDoor(nd):F.some(w=>w.br===1)?"Doorwaadplaats met een brug vlak ernaast":"Stapstenen over het water",nd?DOORX:"",F.map(w=>chip(w.k,stuk(w.k,w.k2||w.k),(w.x?` · <span>${w.x} keer</span>`:"")+(w.br?` · <span>${w.br===2?"stapstenen":"brug vlak ernaast"}</span>`:""))),nd?"f":"");
    if(B.length)rij("💧",beekZin(watN(B)),"Klein volgens de kaart. Na veel regen kan er veel meer water staan.",B.map(w=>chip(w.k,stuk(w.k,w.k2||w.k),w.x?` · <span>${w.x} keer</span>`:"")),"b")};
  if((r.gv||[]).length)rij("⚠️","Moeilijk pad","Bergpad vanaf T4, stuk met kabels of pad zonder zichtbaar spoor.",r.gv.map(g=>chip(g[0],stuk(...g))),"g");
  (r.mld||[]).forEach((x,i)=>rij(mkS(x.kind)[0],mkS(x.kind)[1],`<span>Gemeld door lopers</span> · <span>${ago(x.at)}</span>`,[chip(x.k,km(x.k))],"m"+i));
  beek();
  /* alle steile klimmen op één regel, alle afdalingen op de volgende: anders wordt de lijst op een lange route te lang */const S=htSteil(r);for(const neer of[0,1]){const L=S.filter(c=>c.s<0==neer);if(L.length)rij(neer?"↘":"↗",`${neer?"Steile afdaling":"Steile klim"} tot ${stT(Math.max(...L.map(c=>c.st)))}%`,"",L.map(c=>chip(c.a,stuk(c.a,c.b),L.length>1?` · ${c.st>=ST_MAX?">":""}${Math.round(c.st)}%`:"")))}
  return O}
const HTX="Volgens de kaart en meldingen van lopers. Niet alles is bekend, dus kijk onderweg altijd zelf.";
function watBox(r){const nk=r.wat!==undefined&&htOnb(r)?`<div class="alpw cl">${htOnb(r)}</div>`:"",O=r.wat===undefined?[]:htRijen(r);return nk+(O.length?`<div class="alpw ht${htErg(r)?"":" cl"}"><h2>Dit kom je tegen</h2>${O.join("")}<p class="sample">${HTX}</p></div>`:"")}
// Eén tik "Vermijden": dezelfde route, met enkel de stukken eromheen verlegd over bestaande paden. De oude route blijft staan.
// loopt het nieuwe stuk eerst terug over de route die er al lag? Dan gaat dat heen-en-weer eruit. A = route tot daar (laatste punt = begin van N); antwoord: [punten van A, punten van N] die blijven
function omTrim(A,N){const L=P=>{const c=[0];for(let i=1;i<P.length;i++)c.push(c[i-1]+hav(P[i-1],P[i]));return c},B=A.slice(-1500).reverse(),b=L(B),n=L(N);let x=0,y=0;
  for(let i=1;i<N.length&&n[i]<4;i++){let ok=-1;for(let j=Math.max(1,y);j<B.length&&b[j]<n[i]*1.25+.05;j++){if(b[j]<n[i]*.8-.05)continue;const f=B[j-1],t=B[j],k=Math.cos(f[0]*Math.PI/180),dx=(t[1]-f[1])*k,dy=t[0]-f[0],u=Math.max(0,Math.min(1,((N[i][1]-f[1])*k*dx+(N[i][0]-f[0])*dy)/((dx*dx+dy*dy)||1)));if(hav(N[i],[f[0]+dy*u,f[1]+(t[1]-f[1])*u])<.012){ok=j;break}}if(ok<0)break;x=i;y=ok}
  return x?[A.slice(0,A.length-y),N.slice(x)]:[A,N]}
let omBz=0;async function omDoe(r,soort){if(omBz)return;omBz=1;const klaar=t=>{omBz=0;toast(t)};toast("We zoeken een weg eromheen…");try{
  /* de lijst met routes kan intussen vernieuwd zijn: dan heeft deze route haar plekken nog niet */if(!r.wat||!r.gv)await watRoute(r);if(soort[0]==="m"&&!r.mld)await htMeld(r);
  const T=r.trk.map(q=>q.slice()),x=soort[0]==="m"?(r.mld||[])[+soort.slice(1)]:null,Z0=("wfb".includes(soort)?watNat(r.wat,soort!=="w").filter(w=>soort!=="b"==(w.f!==2)).map(w=>[w.k,w.k2||w.k]):soort==="g"?(r.gv||[]).map(g=>g.slice()):x?[[x.k,x.k]]:[]).sort((a,b)=>a[0]-b[0]),Z=[];
  Z0.forEach(z=>{const o=Z[Z.length-1];if(o&&z[0]-o[1]<.4)o[1]=Math.max(o[1],z[1]);else Z.push(z.slice())});const mis=[];let P=T,goed=0,net=1;const KM=r.km,D=KM[KM.length-1],ix=k=>{let i=KM.findIndex(q=>q>=k);return i<0?KM.length-1:i};
  /* van achter naar voor: dan blijven de plaatsen vooraan juist. De ruimte loopt nooit tot in een stuk dat al verlegd is */let grens=T.length-1;
  for(const[a,b]of Z.reverse()){const C=[],I=[];for(const d of[.12,.35,.8,1.6,3]){const i=ix(Math.max(0,a-d)),j=Math.min(grens,ix(Math.min(D,b+d)));if(KM[i]>=a-.03||KM[j]<=b+.03||I.some(q=>q[0]===i&&q[1]===j))continue;I.push([i,j]);C.push([[T[i][0],T[i][1]],[T[j][0],T[j][1]],KM[j]-KM[i]])}
    let res=null;while(C.length&&!res){const[i,j]=I[I.length-1],K=padBox(T.slice(i,j+1),.7);if(K.length<=42&&await padLoad(K,8000)){res=await padAsk("omleg",[K,C,{w:soort==="w",f:soort==="f"||soort==="b",g:soort==="g",p:x?[x.p]:[]}]);if(!res)net=0;break}else if(K.length<=42)net=0;C.pop();I.pop()}
    /* wat verandert het minst aan je route? Het heen-en-weer aan de uiteinden telt niet mee */let best=null;const was=navCum(P).pop();for(const c of res||[]){const[i,j]=I[c.i];let N=[],A,B;/* om de 25 m een punt: anders kent een recht stuk geen hoogte */c.pts.forEach((q,z)=>{const o=c.pts[z-1]||q,m=Math.ceil(hav(o,q)/.025)||1;for(let y=1;y<=m;y++)N.push([o[0]+(q[0]-o[0])*y/m,o[1]+(q[1]-o[1])*y/m,null])});[A,N]=omTrim(P.slice(0,i+1),N);[B,N]=omTrim(P.slice(j).reverse(),N.reverse());if(!A.length||!B.length)continue;const Q=[...A,...N.reverse(),...B.reverse()],e=navCum(Q).pop()-was;if(e<5&&e>-.25*was&&(!best||Math.abs(e)<Math.abs(best.e)-.05))best={Q,e,g:A.length-1}}
    if(!best){mis.push(a);continue}P=best.Q;grens=Math.min(grens,best.g);goed++}
  if(!goed)return klaar(!net?"Dat lukte nu niet. Probeer het opnieuw.":"wfb".includes(soort)?"Een weg zonder oversteek vonden we hier niet.":"Hier vonden we geen andere weg op de kaart.");
  P=P.map(q=>q.slice());/* blijft er te weinig van je route over, dan is het geen "zelfde route" meer */const vk=navCum(T).pop(),nk=navCum(P).pop(),extra=nk-vk;if(nk<vk*.6)return klaar("Hier vonden we geen andere weg op de kaart.");/* hoogte: van het toestel, anders vloeiend tussen wat we al wisten */const dz=P.map(q=>q.slice()),el=r.nz?false:await maxWait(demSet(dz),6000).catch(()=>false);if(el)P=dz;else zGat(P);
  const c=navCum(P),d=+c[c.length-1].toFixed(1),E=el?eleCalc(P,...el):null,mt=r.meta||{},m={id:"p"+Date.now(),n:`${r.n.replace(/\s+[\d.,]+ km$/,"")} · ${window.tr?tr("andere weg"):"andere weg"}`,w:r.w,c:"Eigen routes",d,e:E?E.up:r.e,ev:E?3:undefined,date:today(),cl:mt.cl||r.cl||undefined,...(jachtD(r).length?{van:r.sugid?r.id:(mine.find(q=>q.id===r.id)||{}).van,jacht:r.jacht||mt.jacht}:{}),alp:soort==="g"?undefined:r.alp||mt.alp||undefined,sacok:soort==="g"?undefined:r.sacok||undefined,nz:r.nz||undefined,trk:P.map((q,i)=>[+q[0].toFixed(6),+q[1].toFixed(6),Math.round((E?E.z[i]:q[2])||0)])};
  mine=[...mine,m];if(!store.set("mine",mine)){mine=mine.filter(q=>q!==m);return klaar("Kon niet bewaren op dit toestel")}build();try{renderCountries();renderList()}catch{}
  document.querySelectorAll(".sheet.on").forEach(q=>q.remove());location.hash="route-"+m.id;const ex=Math.round(extra*10)/10,l=ex>=.1?`${nf(ex)} km langer.`:ex<=-.1?`${nf(-ex)} km korter.`:"Even lang.";
  klaar(mis.length?`Deels gelukt: voor ${mis.length} van de ${mis.length+goed} plekken vonden we geen andere weg. Bewaard bij je routes.`:`Nieuwe versie bewaard bij je routes. ${l}`)}catch(e){console.warn("omleg",e);klaar("Dat lukte nu niet. Probeer het opnieuw.")}}
const watBadge=r=>{const W=(r.wat||(r.sugid&&r.meta&&r.meta.wat||[]).map(w=>({br:w[4],f:w[5]})));return watNat(W,0).length?`<span class="abdg wat">🌊 Door een rivier</span>`:""};
// druppels op de kaart. Niets over niets: ligt een druppel te dicht bij je start of bij een andere, dan wacht ze tot je inzoomt
function watPins(m,W,mijd){const g=L.layerGroup().addTo(m),M=(W||[]).slice().sort((a,b)=>(a.f||0)-(b.f||0)).map(w=>L.marker(w.ll,{interactive:false,keyboard:false,icon:L.divIcon({className:"",html:`<div class="poipin watpin">${w.f?"💧":"🌊"}</div>`,iconSize:[26,26],iconAnchor:[13,13]})}).addTo(g)),
    vrij=()=>{const T=(mijd?mijd():[]).map(q=>m.latLngToContainerPoint(q)),s=T.length;M.forEach(k=>{const p=m.latLngToContainerPoint(k.getLatLng()),ok=T.every((t,i)=>t.distanceTo(p)>(i<s?25:28)),e=k.getElement();if(ok)T.push(p);if(e)e.style.display=ok?"":"none"})};
  vrij();m.on("zoomend resize",vrij);g.kill=()=>{m.off("zoomend resize",vrij);g.remove()};return g}
// een melding met een plek staat al in het overzicht: niet nog eens apart
function htStnu(r){const b=$("stnu");if(b&&b.dataset.km&&(r.mld||[]).length&&location.hash==="#route-"+r.id)b.hidden=true}
// routepagina: vak bovenaan, label en druppels
function watShow(r){Promise.all([watRoute(r),htMeld(r).then(M=>{if(M&&M.length&&r.wat!==undefined&&location.hash==="#route-"+r.id&&$("watx"))$("watx").innerHTML=watBox(r);htStnu(r)})]).then(()=>{if(location.hash!=="#route-"+r.id)return;const b=$("watx"),q=$("watb");if(b)b.innerHTML=watBox(r);beekBij($("navb"),r);if(q)q.innerHTML=watBadge(r);if(dmap&&r.wat&&r.wat.length&&dmap._wat!==r.id){dmap._wat=r.id;watPins(dmap,r.wat,()=>[[r.trk[0][0],r.trk[0][1]]]);dmap.fire("resize")}})}
// ---- navigatie ----
function navWat(n){const q=n.r;n.wat=null;(q===n.r0?watRoute(q):watCalc(q.trk,q.km).catch(()=>null)).then(W=>{if(nav!==n||n.r!==q)return;
    /* andersom gelopen en geen kaart bij de hand: dezelfde plekken, van de andere kant geteld */if(!W&&n.flip&&!q.omw&&n.r0.wat)W=n.r0.wat.map(w=>({...w,k:n.D-(w.k2||w.k),k2:w.k2&&n.D-w.k})).sort((a,b)=>a.k-b.k);
    n.wat=W;if(n.watG)n.watG.kill();n.watG=W&&W.length?watPins(nmap,W,()=>[n.ll[0]]):null;if(n.mode==="run")upd()})}
// de eerstvolgende oversteek binnen 160 m, en m = hoeveel meter nog
const watNu=(n,km,f)=>{const w=n.finished?null:(n.wat||[]).find(w=>!w.f==!f&&w.br!==2&&w.k>km-.012&&w.k-km<.16);return w?{w,m:Math.max(0,(w.k-km)*1000)}:null};
// Van de route af, of er net schuin weer op na een overgeslagen lus: dan klopt de km op de route niet en zwijgt watNu. Kom je zo bij het water, dan op afstand waarschuwen
// (tweede run van 25/12: een lus overgeslagen, en de tweede oversteek kwam pas als "Nu een rivier"). Ook voor de blauwe lijn terug, die zelf door het water kan gaan.
function watDicht(n,pt,ev){const t=n.gt||0;if(n.finished||n.mode!=="run")return;if(n.off||n.wacht||n.uit||ev==="jump")n.watT=t+6e4;if(!(t<n.watT))return;let b=null;
  for(const w of[...(n.wat||[]),...(n.off&&n.back&&n.back.wat||[])]){const d=hav(pt,w.ll),v=w.vd;w.vd=d;if(w.f||d>.08||n.said["v"+w.ll]||n.said["w"+w.k]&&w.k!=null)continue;/* gewoon op de route: dat zegt watNu, met de juiste afstand */if(!n.off&&!n.wacht&&(n.offD||0)<.03&&w.k>n.k-.012&&w.k-n.k<.16)continue;if(!(v>d+.002)&&d>.035)continue;if(!b||d<b.d)b={w,d}}
  if(!b||t<(n.zt||0)&&b.d>.05)return;n.said["v"+b.w.ll]=t;navZeg(n,"Let op, vlakbij gaat je route door een rivier",watZin(b.w,0)[1]);toast("Let op, vlakbij gaat je route door een rivier");try{navigator.vibrate?.([200,100,200])}catch{}}
// waar gaat de blauwe lijn door het water? Nooit langer dan 1,5 s wachten: de weg wijzen gaat voor
const watLijn=P=>Promise.race([watCalc(P,navCum(P)).catch(()=>null),new Promise(r=>setTimeout(r,1500))]).then(W=>(W||[]).map(w=>({...w,k:null})));
function watZin(w,m){const a=m<18?"Nu een rivier":`Over ${Math.round(m/10)*10} meter een rivier`;return[a,w.br?"Neem de brug die er vlak naast ligt":"Op de kaart staat geen brug. Kijk eerst of het kan"]}
// ---- wat wil je vermijden? (zoals bij Waze) Standaard niets: Jonah wil de rivieren erin, wie dat niet wil zet het hier aan ----
const mijdNu=()=>({w:0,g:0,...(store.get("plan.mijd",null)||{})});
const mijdTx=()=>{const m=mijdNu();return m.w&&m.g?"rivieren en gevaarlijke stukken":m.w?"rivieren":m.g?"gevaarlijke stukken":"niets"};
function mijdKnop(){const b=$("pmjt");if(b)b.textContent=mijdTx()}
// de keuze zelf staat als twee tegels bij Instellingen (src/instel.js)
function mijdSheet(){instSheet("mijd")}
// één tik in de planner: aanzetten en meteen opnieuw rekenen
function mijdAan(k){const m=mijdNu();m[k]=1;store.set("plan.mijd",m);mijdKnop();padAsk("zetMijd",[m]);mijdOpnieuw()}
function mijdOpnieuw(){const p=plan;if(!p||!$("v-plan").classList.contains("on"))return;if(p.mode==="disc"){if(disc.start&&disc.opts&&disc.opts.length){disc.seed=0;genLoops()}return}if(p.legs.every(l=>l.off))return;
  planSnap();const N=[];p.legs=p.legs.map((l,i)=>{if(l.off)return l;const h=pendLeg(p.wp[i],p.wp[i+1]);N.push([h,p.wp[i],p.wp[i+1]]);return h});planDraw();N.forEach(q=>fillLeg(...q))}
// planner: zeg het zodra de lijn er ligt, met de plek op de kaart
let watT=0;function planWat(){const p=plan;clearTimeout(watT);const leeg=()=>{if(p.watG){p.watG.kill();p.watG=null}$("pwat").hidden=true;p.wat=null;p.watN=0;p.watH=""};if(p.legs.length<1||p.wp.length<1||planTrack().length<2){leeg();return}if(planBusy())return;
  watT=setTimeout(async()=>{const t=planTrack(),h=t.length+"_"+t[0]+"_"+t[t.length>>1]+"_"+t[t.length-1];if(p.watH===h)return;p.watH=h;const W=await watCalc(t,navCum(t)).catch(()=>null);if(plan!==p||p.watH!==h)return;
    if(!W)p.watH="";const n=watN(W,0),nd=watF(W),nb=watBk(W),g=Math.round(p.legs.reduce((a,l)=>a+(l.gv||0),0)/10)*10,m=mijdNu(),e=$("pwat"),nt=[];p.wat=W;if(p.watG)p.watG.kill();p.watG=W&&W.length?watPins(pmap,W,()=>p.mk.map(k=>k.getLatLng())):null;
    if(n){const K=watNat(W,0).map(w=>nf(w.k)).join(" · ");nt.push(`<span>🌊 <b>${watKeer(n)}</b></span> <span>Op de kaart staat daar geen brug.</span> <span translate="no">(km ${K})</span>`);if(m.w)nt.push("<span>Een weg zonder oversteek vonden we hier niet.</span>");else nt.push(`<button type="button" class="pill" data-go="mijdaan:w">Vermijden</button>`)}
    if(nd){nt.push(`<span>💧 <b>${watDoor(nd)}</b></span>`)}
    if(nb)nt.push(`<span>💧 <b>${beekZin(nb)}</b></span>`);
    if(g>=30){nt.push(`<span>⚠ Ongeveer ${g} m van deze route is een gevaarlijk pad.</span>`);if(m.g)nt.push("<span>Een weg zonder gevaarlijk stuk vonden we hier niet.</span>");else nt.push(`<button type="button" class="pill" data-go="mijdaan:g">Vermijden</button>`)}
    e.innerHTML=nt.join(" ");e.hidden=!nt.length;/* het paneel is klein tijdens het tekenen: dan een melding op de kaart */if(n>(p.watN||0)&&!e.offsetHeight)toast("Let op: deze route gaat door een rivier zonder brug.");p.watN=n},300)}
