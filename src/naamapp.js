// Namen en de drie bijzonderste dingen van een run, het deel in de app. Het rekenwerk zelf staat in naam.js.
// ---- in de app ----
const NMC=naamCore(),nmI=()=>({fr:1,en:2,de:3})[window.LANG]||0,nmT=(...a)=>a[nmI()];
const nmZin=p=>p.join(nmT(" en "," et "," and "," und ")),nmRond=p=>p?nmT("Rond ","Autour de ","Around ","Rund um ")+p:"";
// namen die de app zelf gaf (ook oudere, in elke taal). Al de rest typte de loper: daar blijven we af.
const NMAUTO=/^(Trailrun|Wandeling|Hike|(Nieuwe lus|Lus|Mijn route)( bij .+)?|(Nouvelle boucle|Boucle|Mon parcours) près de .+|(New loop|Loop|My route) near .+|(Neue Runde|Runde|Meine Route) bei .+)$/;
const nmKaal=n=>String(n||"").replace(/\s+\d+(?:[.,]\d+)?\s?km$/i,"");
const NML=["mountain_peak","poi","waterway","water_name","place","park"];
// vectortegel lezen: enkel de lagen met namen
function nmLees(b,X,Y,z){let p=0;const N=2**z,dec=new TextDecoder(),dv=new DataView(b.buffer,b.byteOffset,b.byteLength),out=[],vi=()=>{let r=0,m=1,c;do{c=b[p++];r+=(c&127)*m;m*=128}while(c&128);return r},zz=()=>{const q=vi();return q%2?-(q+1)/2:q/2};
  const each=(end,fn)=>{while(p<end){const t=vi(),w=t&7;if(w===2){const e=vi()+p;fn(t>>3,e);p=e}else if(w===0)fn(t>>3,0,vi());else p+=w===5?4:8}};
  each(b.length,(f,e)=>{if(f!==3)return;let nm="",ext=4096;const K=[],V=[],F=[];
    each(e,(f,e,v)=>{if(f===1)nm=dec.decode(b.subarray(p,e));else if(f===2)F.push([p,e]);else if(f===3)K.push(dec.decode(b.subarray(p,e)));else if(f===4){let s=null;while(p<e){const t=vi(),w=t&7;if(w===2){const l=vi();s=dec.decode(b.subarray(p,p+l));p+=l}else if(w===5){s=dv.getFloat32(p,true);p+=4}else if(w===1){s=dv.getFloat64(p,true);p+=8}else{s=vi();if(t>>3===6)s=s%2?-(s+1)/2:s/2}}V.push(s)}else if(f===5)ext=v});
    if(!NML.includes(nm))return;
    for(const[a,e]of F){const o={};let G=null,ty=0;p=a;each(e,(f,e,v)=>{if(f===2)while(p<e){const k=K[vi()];o[k]=V[vi()]}else if(f===3)ty=v;else if(f===4)G=[p,e]});
      let n=o.name||"";if(/[\u0370-\u03ff\u0400-\u04ff]/.test(n))n=o["name:latin"]||o["name:en"]||"";if(!G||!n)continue;
      const g=[];let x=0,y=0,L=null;p=G[0];while(p<G[1]){const h=vi(),c=h&7;if(c===7)continue;for(let i=0;i<h>>3;i++){x+=zz();y+=zz();if(c===1){L=[];g.push(L)}L.push([Math.atan(Math.sinh(Math.PI*(1-2*(Y+y/ext)/N)))/Math.PI*180,(X+x/ext)/N*360-180])}}
      out.push({l:nm,c:o.class||"",s:o.subclass||"",n,ty,z:o.ele||0,g})}});return out}
// alles met een naam langs dit spoor, uit dezelfde kaarttegels als de kaart (zonder bereik: wat offline bewaard is). null = niet gelukt.
const nmMem=new Map(),nmKey=T=>T.length+"_"+[0,T.length>>2,T.length>>1,T.length-1].map(i=>T[i][0].toFixed(5)+T[i][1].toFixed(5)).join("_");
function nmKaart(T){const k=nmKey(T);if(nmMem.has(k))return nmMem.get(k);const q=nmKaart0(T).catch(()=>null).then(F=>{if(!F)nmMem.delete(k);return F});nmMem.set(k,q);if(nmMem.size>3)nmMem.delete(nmMem.keys().next().value);return q}
async function nmKaart0(T){if(!REMOTE)return null;let z=14,K;const keys=()=>{const S=new Set(),n=2**z;for(let i=0;i<T.length;i++){const a=T[Math.max(0,i-1)],b=T[i],c=Math.ceil(hav(a,b)/.5)||1;for(let j=1;j<=c;j++){const la=a[0]+(b[0]-a[0])*j/c,r=la*Math.PI/180,x=(a[1]+(b[1]-a[1])*j/c+180)/360*n,y=(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*n;for(const d of[-.09,.09])for(const e of[-.09,.09])S.add(Math.floor(x+d)+"_"+Math.floor(y+e))}}return[...S]};
  K=keys();if(K.length>90&&navigator.onLine){z=13;K=keys()}const u=await padTpl(),F=[];let bad=0;
  const een=async(z,x,y,lg)=>{const U=u.replace("{z}",z).replace("{x}",x).replace("{y}",y),r=navigator.onLine?await brFetch(U,{},9000).catch(()=>null):await offGet(U);if(!r||!r.ok){if(!r||r.status!==404&&r.status!==204)bad++;return}if(r.status!==200)return;const L=nmLees(new Uint8Array(await r.arrayBuffer()),x,y,z);for(const f of L)if(!lg||f.l===lg)F.push(f)};
  /* de dorpen rond de start staan op een ruimere tegel */const [sx,sy]=padXY(T[0][0],T[0][1]).map(v=>v/8),J=new Set();for(const d of[-.4,.4])for(const e of[-.4,.4])J.add(Math.floor(sx+d)+"_"+Math.floor(sy+e));
  const W=[...K.map(k=>[z,k]),...[...J].map(k=>[11,k])];let i=0;await Promise.all([0,1,2,3].map(async()=>{while(i<W.length){const[q,k]=W[i++],[x,y]=k.split("_");await een(q,+x,+y,q===11?"place":"")}}));
  return bad>K.length*.1?null:F}
const nmDicht=T=>{const h=hzTest(T);return q=>h(q)};
// {nn:["Warche","Chôdes"]} of {ro:"Malmedy"} als er geen plek met naam ligt; null = kaart nu niet te lezen
async function nmVoor(T,bezet){const F=await nmKaart(T);if(!F)return null;const R=NMC.paren(T,F,{dicht:nmDicht(T)}),k=NMC.kies(R,bezet);return k?{nn:k.p,pl:R.plaats}:R.plaats?{ro:R.plaats,pl:R.plaats}:null}
const nmTx=x=>x.nn&&x.nn.length?nmZin(x.nn):x.ro?nmRond(x.ro):"";
const nmBezet=id=>new Set(mine.filter(m=>m.nn&&m.id!==id).map(m=>m.nn.map(v=>v.toLowerCase()).sort().join("|")));
// hoogstens ms wachten: de naam mag nooit in de weg zitten
const nmWacht=(p,ms)=>Promise.race([p.catch(()=>null),new Promise(r=>setTimeout(r,ms,null))]);
// eigen opname zonder gekozen naam: één keer een echte naam geven, op het toestel en in je account
const nmBezig=new Set();async function nmRun(id){const x=recs.get(id);if(!x||x.draft||!hasTrk(x)||x.dist<500||!NMAUTO.test(nmKaal(x.name))||nmBezig.has(id))return false;nmBezig.add(id);
  try{const v=await nmVoor(x.pts);if(!v)return false;const y=recs.get(id),n=nmTx(v);if(!y||!n||!NMAUTO.test(nmKaal(y.name)))return false;y.name=n;y.nn=v.nn;y.pl=v.pl;y.nau=n;recs.put(y);if(y.cloud&&sbUser)naamUit(new Date(y.t0).toISOString(),n);
    if($("rsheet").dataset.id===id&&$("rsheet").classList.contains("on")&&document.activeElement!==$("rname")){$("rname").value=n;$("rttl").textContent=n;$("rttl").setAttribute("translate","no");$("rttl").classList.toggle("lang",n.length>30);if(RSX&&RSX.id===id){RSX.name=n;recNewUI(y)}}
    actsNew();return true}finally{nmBezig.delete(id)}}
// runs die nog "Trailrun" of "Lus bij …" heten: rustig na de start, hoogstens een paar per keer
async function nmInhaal(){if(!navigator.onLine||recLive()||nav)return;let n=0;for(const x of recs.all().slice()){if(n>=6||recLive()||nav)return;if(!x.draft&&recs.vanMij(x)&&x.dist>=500&&NMAUTO.test(nmKaal(x.name))){n++;await nmRun(x.id)}}}
setTimeout(()=>nmInhaal().catch(()=>{}),9000);

// ---- de drie bijzonderste dingen van een run (Jonah 25/12: "Idd de 3 beste voor die route", "mooie structuur erin") ----
// Taalneutraal: [{k:soort,n:naam,v:getal}], beste eerst, hoogstens drie. Enkel wat de gelopen lijn en de kaart zeker weten; twijfel = weglaten.
// Niets uit de thuiszone of vlak bij start en einde: volgers en Strava zien deze lijst ook.
const HLI={top:"🏔",val:"💦",riv:"🌊",burcht:"🏰",rots:"🪨",zicht:"👀",meer:"🏞",klim:"⛰",onv:"🌲",donker:"🌙",zon:"🌅",langst:"🏆"};
function zonHoogte(t,la,lo){const r=Math.PI/180,d=t/864e5-10957.5,g=(357.529+.98560028*d)*r,l=(280.459+.98564736*d+1.915*Math.sin(g)+.02*Math.sin(2*g))*r,e=23.439*r,ra=Math.atan2(Math.cos(e)*Math.sin(l),Math.cos(l)),dc=Math.asin(Math.sin(e)*Math.sin(l)),h=(280.46062+360.98564737*d+lo)*r-ra;return Math.asin(Math.sin(la*r)*Math.sin(dc)+Math.cos(la*r)*Math.cos(dc)*Math.cos(h))/r}
async function runHl(x,o={}){const T=x.pts,C=[],zet=(k,w,n,v)=>C.push({k,w,...(n?{n}:{}),...(v!=null?{v}:{})}),km=x.dist/1000,up=Math.round(runUp(x));if(!hasTrk(x)||km<1)return[];
  const dicht=nmDicht(T),[F,W,S]=await Promise.all([nmKaart(T),nmWacht(watCalc(T,navCum(T)),o.ms||9000),nmWacht((async()=>{const s=runStats(T,x);return s?runSurf(x.id,s):null})(),o.ms||9000)]);
  if(F){const P=NMC.plekken(T,F,{dicht}).A,een=(t,m,f)=>P.filter(p=>p.t===t&&p.m<=m&&(!f||f(p))).sort((a,b)=>(b.z||0)-(a.z||0)||b.w-a.w)[0];let q;
    /* een top telt enkel als je er echt stond */if(q=een("top",45,p=>p.z))zet("top",10,q.n,Math.round(q.z));if(q=een("val",90))zet("val",9,q.n);if(q=een("burcht",120,p=>p.w>6))zet("burcht",7,q.n);if(q=een("rots",60))zet("rots",6,q.n);if(q=een("zicht",60))zet("zicht",5.4,q.n);if(q=een("water",120,p=>p.meer))zet("meer",5.2,q.n)}
  /* door het water: de kaart kent er geen brug */const w=(W||[]).filter(w=>!w.br&&!dicht(w.ll));if(w.length){const N=new Set(w.map(z=>z.n));zet("riv",8.6,N.size===1?NMC.clean([...N][0]):"",w.length)}
  if(up>=100&&up/km>=12)zet("klim",Math.min(9.3,4.2+up/km/12+Math.min(1.5,up/1000)),"",up);
  if(S&&!S.few&&S.kn>=.6){const u=Math.round(["single","pad","bosweg","grindweg"].reduce((a,k)=>a+(S.w[k]?S.w[k].km:0),0)/(S.tot*S.kn)*100);if(u>=60)zet("onv",u>=95?6.8:u>=85?6:u>=75?5:4,"",u)}
  if(T[0][3]>1e12){const m=T.filter((_,i)=>i%Math.max(1,T.length>>6)===0),A=m.map(p=>zonHoogte(p[3],p[0],p[1])),d=A.filter(a=>a<-5).length/A.length;if(d>=.5)zet("donker",6.4);else{const i=A.findIndex(a=>a>-.8);if(i>0&&A[i-1]<=-.8&&A[A.length-1]>A[0])zet("zon",6.2)}}
  if(!x.sp){const V=[...recs.all().filter(y=>y.id!==x.id&&recs.vanMij(y)&&!y.sp&&!y.draft&&y.t0<x.t0).map(y=>y.dist),...ACTS.filter(y=>y.t0<x.t0-3e5&&!y.nr).map(y=>y.dist)].filter(d=>d>=1000);/* pas als we genoeg van je runs kennen */if(V.length>=5&&x.dist>Math.max(...V)*1.02)zet("langst",9.6)}
  /* de drie sterkste, en dan het bijzonderste bovenaan: klim en ondergrond kan elke run hebben */const laat=h=>h.k==="onv"?2:h.k==="klim"?1:0;
  return C.sort((a,b)=>b.w-a.w).slice(0,3).sort((a,b)=>laat(a)-laat(b)||b.w-a.w).map(({w,...r})=>r)}
const hlRegel=h=>{const v=h.v,k=v>1?v+"x ":"",hf=t=>t[0].toUpperCase()+t.slice(1);
  const t=h.k==="top"?`${h.n}${v?` (${nf(v,0)} m)`:""}`:h.k==="klim"?nmT(`${nf(v,0)} m geklommen`,`${nf(v,0)} m de montée`,`${nf(v,0)} m climbed`,`${nf(v,0)} Höhenmeter`):h.k==="onv"?nmT(`${v}% onverhard`,`${v}% non revêtu`,`${v}% unpaved`,`${v}% unbefestigt`)
    :h.k==="riv"?hf(h.n?nmT(`${k}door de ${h.n}`,`${k}à gué : ${h.n}`,`${k}through the ${h.n}`,`${k}durchs Wasser: ${h.n}`):nmT(`${k}door het water`,`${k}à gué`,`${k}through the water`,`${k}durchs Wasser`))
    :h.k==="donker"?nmT("In het donker gelopen","Couru de nuit","Run in the dark","Im Dunkeln gelaufen"):h.k==="zon"?nmT("Bij zonsopgang","Au lever du soleil","At sunrise","Bei Sonnenaufgang"):h.k==="langst"?nmT("Mijn langste trail tot nu toe","Mon plus long trail jusqu'ici","My longest trail so far","Mein längster Trail bisher"):h.n||"";
  return t?HLI[h.k]+" "+t:""};
// berekend? Dan bij de run bewaren, ook in je account (kolom hl; bestaat die nog niet, dan blijft het op het toestel)
let hlKol=1;async function runHlVast(id,ms){const x=recs.get(id);if(!x)return[];let h=x.hl;if(!h){h=await runHl(x,{ms});const y=recs.get(id);/* zonder kaart is de lijst niet af: dan later opnieuw */if(y&&await nmKaart(x.pts)){y.hl=h;recs.put(y)}}
  const y=recs.get(id);if(y&&y.hl&&y.cloud&&!y.hlc&&sbUser&&hlKol)try{const{error}=await sb.from("runs").update({hl:y.hl}).eq("user_id",sbUser.id).eq("started_at",new Date(y.t0).toISOString());if(error)hlKol=0;else{const q=recs.get(id);if(q){q.hlc=1;recs.put(q)}}}catch{}return h}
// titel op Strava: "Warche en Chôdes · Malmedy trailrun". Een naam die je zelf typte, gaat ongewijzigd mee.
function stravaTitel(x){const r=x.route&&R.find(y=>y.id===x.route),n=nmKaal(x.name)||x.name;if(!(x.nau===x.name||r&&(r.nn||r.ro)&&n===nmKaal(ownN(r))))return x.name;const pl=x.pl||(r&&!r.mine?String(r.w||"").split(",")[0]:"")||"",s=x.sp==="Walk"?nmT("wandeling","marche","walk","Wanderung"):x.sp==="Hike"?nmT("hike","rando","hike","Hike"):nmT("trailrun","trail","trail run","Trailrun");
  return`${n} · ${pl&&!n.includes(pl)?pl+" "+s:s[0].toUpperCase()+s.slice(1)}`}
// volgde je echt een route uit de app (minstens 60% van je punten erop)? Een GPX van elders of een wedstrijd maakten wij niet.
function routeVanOns(x){const r=x.route&&R.find(y=>y.id===x.route);if(!r||r.race||/^g/.test(r.id))return false;const S=new Set(),c=(a,b)=>Math.round(a/.0006)+"_"+Math.round(b/.0009);r.trk.forEach((p,i)=>{const o=r.trk[i-1]||p,m=Math.ceil(hav(o,p)/.04)||1;for(let k=1;k<=m;k++)for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)S.add(c(o[0]+(p[0]-o[0])*k/m+a*.0006,o[1]+(p[1]-o[1])*k/m+b*.0009))});const st=Math.max(1,x.pts.length>>9);let n=0,h=0;for(let i=0;i<x.pts.length;i+=st){n++;if(S.has(c(x.pts[i][0],x.pts[i][1])))h++}return h/n>=.6}
async function stravaTekst(x,ms=9000){const L=(await nmWacht(runHlVast(x.id,ms),ms+2000)||[]).map(hlRegel).filter(Boolean),s=$("rtag").checked?(routeVanOns(x)?nmT("Route gemaakt met Sente","Parcours créé avec Sente","Route made with Sente","Route erstellt mit Sente"):nmT("Opgenomen met Sente","Enregistré avec Sente","Recorded with Sente","Aufgezeichnet mit Sente")):"";
  return L.join("\n")+(L.length&&s?"\n\n":"")+s}
if(location.hostname==="localhost")setTimeout(()=>{window.__nm={recs,nmRun,nmVoor,nmLees,nmKaart,runHl,runHlVast,hlRegel,stravaTitel,stravaTekst,routeVanOns,runSheet:id=>runSheet(id),mineFix:()=>mineFix(),zonHoogte,nmKort,NMAUTO,get mine(){return mine},set mine(v){mine=v;store.set("mine",v);build()},get R(){return R}}},0);
