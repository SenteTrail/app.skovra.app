// Welke routes lopen er op het hoofdscherm? (Jonah 25/12: "Ik wil ze wel zien lopen. Maar misschien maximum 3", "minder kriskras door elkaar")
// Hooguit TRK_N routes: de beste binnen de filters die zo weinig mogelijk over elkaar lopen. Eén fel (die van het kaartje onderaan), de rest gedempt.
// Waar twee routes hetzelfde pad volgen, liggen ze netjes naast elkaar.
const KR={sc:-1e9,tch:false,ids:[],k:"",f:"",z:0,fel:"",g:new WeakMap(),fk:"",F:[]},KR_ST=20,KR_COL=["#E8743B","#c2a57e","#b0705a"];
// spoor om de 20 m bemonsterd, met een raster om snel buren te vinden
function krS(r){let g=KR.g.get(r.trk);if(g)return g;const T=r.trk,P=[],my=111320,mx=my*Math.cos(T[0][0]*Math.PI/180);let rest=0;
  for(let i=1;i<T.length;i++){const a=T[i-1],b=T[i],L=Math.hypot((b[0]-a[0])*my,(b[1]-a[1])*mx);let d=rest;for(;d<L;d+=KR_ST){const t=d/L;P.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}rest=d-L}
  P.push([T[T.length-1][0],T[T.length-1][1]]);
  let a0=90,a1=-90,o0=180,o1=-180;for(const p of P){if(p[0]<a0)a0=p[0];if(p[0]>a1)a1=p[0];if(p[1]<o0)o0=p[1];if(p[1]>o1)o1=p[1]}
  g={P,bb:[a0,o0,a1,o1],C:new Set(P.map(p=>krC(p)))};KR.g.set(r.trk,g);return g}
// vakjes van ongeveer 45 m; de breedte volgt de breedtegraad in stappen van een halve graad, zodat buren in hetzelfde raster liggen
const krXY=p=>{const la=Math.round(p[0]*2)/2;return[Math.round(p[0]*2500),Math.round(p[1]*2500*Math.cos(la*Math.PI/180))]},krC=p=>{const[a,b]=krXY(p);return a*1e6+b};
// hoeveel van route b loopt over de routes in A, en hoe vaak kruist ze die
function krOver(b,A){let n=0,x=0,was=false;const S=krS(b).P,C=A.map(r=>krS(r).C);for(let i=0;i<S.length;i+=2){const[u,v]=krXY(S[i]);let on=false;for(const c of C){for(let d=-1;d<2&&!on;d++)for(let e=-1;e<2;e++)if(c.has((u+d)*1e6+v+e)){on=true;break}if(on)break}if(on){n++;if(!was)x++}was=on}return{deel:n/(S.length/2),x}}
function krVrij(){const b=map.getBounds(),H=$("map").clientHeight||800,hg=b.getNorth()-b.getSouth();return L.latLngBounds([b.getSouth()+hg*Math.min(.4,200/H),b.getWest()],[b.getNorth()-hg*Math.min(.25,125/H),b.getEast()])}
// welk deel van de route ligt in het vrije stuk van het beeld
function krIn(r,b){const S=krS(r).P,st=Math.max(1,S.length>>6);let n=0,k=0;for(let i=0;i<S.length;i+=st){k++;if(b.contains(S[i]))n++}return n/k}
function krGroot(r){const[a,o,c,d]=krS(r).bb,p=map.latLngToLayerPoint([a,o]),q=map.latLngToLayerPoint([c,d]);return Math.max(Math.abs(p.x-q.x),Math.abs(p.y-q.y))}
const krFilter=()=>["q","fd","fe","ft","fc","fl"].map(i=>$(i).value).join("|")+lvSel+srcSel+racesOn;
function trackIds(){const s=new Set();if(!map)return s;const z=map.getZoom(),b=map.getBounds(),ff=krFilter(),k=[z.toFixed(2),b.getSouth().toFixed(4),b.getWest().toFixed(4),b.getNorth().toFixed(4),b.getEast().toFixed(4),selId,ff,R.length,clFocus?[...clFocus].join():""].join();
  if(k===KR.k)return new Set(KR.ids);
  const sel=selId&&R.find(r=>r.id===selId),uit=[];if(sel)uit.push(sel);
  if(z>=TRK_ZV||clFocus){const ver=z<TRK_Z,c=map.getCenter(),me=gpsPos&&b.contains([gpsPos[0],gpsPos[1]])?gpsPos:[c.lat,c.lng],bron=clFocus?R.filter(r=>clFocus.has(r.id)):filtered();
    // enkel wat je echt ziet telt: niet achter de zoekbalk bovenaan of de kaartjes onderaan
    const vrij=krVrij();
    const V=[];for(const r of bron){if(r===sel)continue;const h=krS(r).bb;if(h[2]<b.getSouth()||h[0]>b.getNorth()||h[3]<b.getWest()||h[1]>b.getEast())continue;const d=krIn(r,vrij),g=krGroot(r);if(d<.06||g<(ver?34:60))continue;V.push({r,d,s:rankR(r,me)+3*d+(ver?Math.min(2,g/60):0)/* ver uitgezoomd: liever routes die groot genoeg zijn om te volgen */})}
    // liever routes die goed in beeld liggen; is er zo geen enkele, dan toch wat er langs de rand loopt: nooit een lege kaart terwijl er iets ligt
    {const g=V.filter(v=>v.d>=.3);if(g.length)V.splice(0,V.length,...g)}
    // Wat al getoond werd, blijft staan zolang het in beeld is: geen lijnen die verspringen bij elke kleine beweging
    const houd=KR.f===ff&&Math.abs(KR.z-z)<1?V.filter(v=>KR.ids.includes(v.r.id)):[];if(!houd.length||KR.f!==ff)KR.z=z;
    for(const v of houd)if(uit.length<TRK_N&&(!uit.length||krOver(v.r,uit).deel<.6))uit.push(v.r);
    V.sort((x,y)=>y.s-x.s);const top=V.slice(0,25).filter(v=>!uit.includes(v.r));
    while(uit.length<TRK_N&&top.length){let best=-1,bs=-1e9;top.forEach((v,i)=>{const o=uit.length?krOver(v.r,uit):{deel:0,x:0};if(o.deel>.6)return;const w=v.s-2.5*o.deel-.12*Math.min(o.x,12);if(w>bs){bs=w;best=i}});if(best<0)break;uit.push(top.splice(best,1)[0].r)}}
  // vaste volgorde: wat er al stond eerst, zodat vegen de kaartjes niet door elkaar gooit
  const oud=KR.ids;uit.sort((x,y)=>{const i=oud.indexOf(x.id),j=oud.indexOf(y.id);return(i<0?9:i)-(j<0?9:j)});
  KR.k=k;KR.f=ff;KR.ids=uit.map(r=>r.id);return new Set(KR.ids)}
// Een bel ligt niet op een getekende route: ze schuift naar een ander vertrekpunt uit haar groepje, of een klein stukje opzij
function krBelVrij(){const P=[];for(const id of trackIds()){const r=R.find(r=>r.id===id);if(!r)continue;let l=null;for(const q of krS(r).P){const p=toScr(q);if(!l||Math.hypot(p.x-l.x,p.y-l.y)>7){P.push(p);l=p}}}
  const los=(p,m)=>!P.some(q=>Math.abs(q.x-p.x)<m&&Math.abs(q.y-p.y)<m&&Math.hypot(q.x-p.x,q.y-p.y)<m);
  return(g,ll)=>{if(!P.length)return ll;const m=g.length>1?25:15,p0=toScr(ll);if(los(p0,m))return ll;
    const V=g.map(r=>[r.trk[0][0],r.trk[0][1]]).map(q=>{const p=toScr(q);return[Math.hypot(p.x-p0.x,p.y-p0.y),q,p]}).filter(x=>x[0]<60).sort((a,b)=>a[0]-b[0]).find(x=>los(x[2],m));if(V)return V[1];
    for(const d of[14,24,34,46])for(let k=0;k<8;k++){const p={x:p0.x+d*Math.cos(k*Math.PI/4),y:p0.y+d*Math.sin(k*Math.PI/4)};if(los(p,m))return fromScr(p)}return ll}}
// de felle route: wat je koos, anders het eerste kaartje
function felId(){const T=[...trackIds()];return selId&&T.includes(selId)?selId:T[0]||""}
// Stukken voor de kaart. Loopt een route over een pad dat al getekend is, dan volgt ze precies die lijn, een paar pixels ernaast (o = kant).
function krStukken(ids){const RS=ids.map(id=>R.find(r=>r.id===id)).filter(Boolean),G=new Map(),uit=[];
  RS.forEach((r,k)=>{const S=krS(r).P,cs=Math.cos(S[0][0]*Math.PI/180),M=[];
    S.forEach((p,i)=>{const[u,v]=krXY(p);let best=null,bd=30;for(let d=-1;d<2;d++)for(let e=-1;e<2;e++)for(const q of G.get((u+d)*1e6+v+e)||[]){if(q.k===k&&i-q.i<12)continue;const m=Math.hypot((q.p[0]-p[0])*111320,(q.p[1]-p[1])*111320*cs);if(m<bd){bd=m;best=q}}
      if(!best){const c=u*1e6+v;if(!G.has(c))G.set(c,[]);G.get(c).push({k,i,p})}M.push(best&&best.k!==k?best:null)});
    if(!k){uit.push({r,k,o:0,c:r.trk.map(p=>[p[1],p[0]])});return}
    // korte gaten en korte raakpunten wegwerken: een kruising is geen gedeeld pad
    const runs=[];for(let i=0;i<M.length;){let j=i+1;while(j<M.length&&(M[j]?.k)===(M[i]?.k)&&(!M[i]||Math.abs(M[j].i-M[j-1].i)<8))j++;runs.push([i,j,M[i]?M[i].k:-1]);i=j}
    const deel=runs.map(([a,b,w])=>w>=0&&b-a>=8?[a,b,w]:[a,b,-1]),nu=[];for(const x of deel){const l=nu[nu.length-1];if(l&&l[2]===-1&&x[2]===-1)l[1]=x[1];else nu.push([...x])}
    nu.forEach(([a,b,w])=>{if(w<0){const c=S.slice(Math.max(0,a-1),Math.min(S.length,b+1)).map(p=>[p[1],p[0]]);if(c.length>1)uit.push({r,k,o:0,c});return}
      let c=M.slice(a,b).map(q=>q);const om=c[c.length-1].i<c[0].i;if(om)c.reverse();const L=[];let l=-1e9;for(const q of c)if(q.i>l){l=q.i;L.push([q.p[1],q.p[0]])}
      if(L.length>1)uit.push({r,k,o:k===1?1:-1,c:L})})});
  return uit}
// Je veegde naar een ander kaartje: ligt die route niet goed in beeld, dan schuift de kaart mee. De rij kaartjes blijft staan tot je zelf de kaart aanraakt.
function krVeeg(id){const r=R.find(x=>x.id===id);if(!r||!map)return;KR.vast=[...$("car").querySelectorAll("[data-cid]")].map(e=>e.dataset.cid);
  if(krIn(r,krVrij())<.75)map.flyToBounds(L.latLngBounds(r.trk.map(p=>[p[0],p[1]])),{paddingTopLeft:[36,170],paddingBottomRight:[80,300],maxZoom:15,duration:.7})}
["pointerdown","wheel"].forEach(e=>$("map").addEventListener(e,()=>{KR.vast=null},{capture:true,passive:true}));
document.addEventListener("change",e=>{if(e.target.closest?.("select,input"))KR.vast=null},true);
["touchstart","touchend","touchcancel"].forEach((e,i)=>$("car").addEventListener(e,ev=>{KR.tch=!i||ev.touches.length>0;if(i)KR.sc=performance.now()},{passive:true}));
