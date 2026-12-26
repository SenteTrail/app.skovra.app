// Paden op het toestel: bouwt een wegennet uit de kaarttegels die de app toch al gebruikt (OpenFreeMap, zoom 14) en
// zoekt daar routes en lussen op. Enkel over paden die in de kaart staan; er wordt nooit iets bijgetekend.
// Draait in een worker (zie padAsk in src.html) en los in Node voor de tests.
function padCore(){
  const EXT=4096,W=EXT*16384,dec=new TextDecoder(),TAGS=[],COST=[],UNP=[],tagIx=new Map();
  const la=y=>Math.atan(Math.sinh(Math.PI*(1-2*y/W)))*180/Math.PI,lo=x=>x/W*360-180;
  const gx=l=>(l+180)/360*W,gy=l=>{const r=l*Math.PI/180;return(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*W};
  // zelfde weging als SENTE_PROFILE voor de routeserver
  function wayOf(o){const c=o.class,s=o.surface,u=s==="unpaved",p=s==="paved",sub=o.subclass||"",ok=/^(yes|designated|permissive)$/;
    if((o.access==="no"||o.access==="private")&&!ok.test(o.foot||"")||/^(no|private|use_sidepath)$/.test(o.foot||""))return null;
    if(c==="service"&&/^(driveway|parking_aisle|drive-through)$/.test(o.service||""))return null;// opritten en parkings: meestal privé, nooit een route
    let h=null,k=0;
    if(c==="path"){if(sub==="footway"){h="footway";k=u?1:p?5:4}else if(sub==="cycleway"||sub==="pedestrian"){h=sub;k=u?1.4:7}else if(sub==="steps"){h=sub;k=u?1:3}else if(sub==="path"||sub==="bridleway"){h=sub;k=p?4:1}else return null}
    else if(c==="track"){h="track";k=p?4:1.05}
    else if(c==="minor"||c==="service"){h=c==="minor"?"residential":"service";k=u?1.4:8}
    else if(c==="tertiary"){h=c;k=u?1.4:12}else if(c==="secondary"){h=c;k=20}else if(c==="primary"){h=c;k=40}/* hoofdweg door een dorp (Betws-y-Coed, 25/12): enkel om over te steken of een paar huizen verder te lopen, zie kort in net(). Telt als drukke weg */else if(c==="trunk"&&!o.expressway&&!o.ramp){h="primary";k=80}else return null;
    const t="highway="+h+(u?" surface="+(h==="path"||h==="footway"||h==="track"||h==="bridleway"?"ground":"gravel"):p?" surface=paved":"")+(h==="path"&&o.mtb_scale!=null?" mtb:scale="+o.mtb_scale:"");
    let i=tagIx.get(t);if(i==null){i=TAGS.length;tagIx.set(t,i);TAGS.push(t);COST.push(k);UNP.push(u||!p&&/^(path|bridleway|track)$/.test(h))}return i}
  // vectortegel lezen: enkel de laag met wegen
  function read(b){let p=0;const vi=()=>{let r=0,m=1,c;do{c=b[p++];r+=(c&127)*m;m*=128}while(c&128);return r},out=[];
    const each=(end,fn)=>{while(p<end){const t=vi(),w=t&7;if(w===2){const e=vi()+p;fn(t>>3,e);p=e}else if(w===0)fn(t>>3,0,vi());else p+=w===5?4:8}};
    const zz=()=>{const q=vi();return q%2?-(q+1)/2:q/2};out.riv=[];out.dicht=[];
    const lijnen=(G,ext,fn)=>{p=G[0];let x=0,y=0,L=null;const q=EXT/ext;while(p<G[1]){const h=vi(),n=h>>3,c=h&7;if(c===7)continue;for(let i=0;i<n;i++){x+=zz();y+=zz();if(c===1)fn(L=[]);L.push([Math.round(x*q),Math.round(y*q)])}}};
    each(b.length,(f,e)=>{if(f!==3)return;let nm="",ext=EXT;const K=[],V=[],F=[];
      each(e,(f,e,v)=>{if(f===1)nm=dec.decode(b.subarray(p,e));else if(f===2)F.push([p,e]);else if(f===3)K.push(dec.decode(b.subarray(p,e)));else if(f===4){let s=null;each(e,(f,e2,v)=>{if(f===1)s=dec.decode(b.subarray(p,e2));else if(v!=null)s=v});V.push(s)}else if(f===5)ext=v});
      if(nm==="waterway"){for(const[a,e]of F){const o={};let ty=0,G=null;p=a;each(e,(f,e,v)=>{if(f===2)while(p<e){const k=K[vi()];o[k]=V[vi()]}else if(f===3)ty=v;else if(f===4)G=[p,e]});if(ty===2&&G&&o.class==="river"&&o.brunnel!=="tunnel")lijnen(G,ext,L=>out.riv.push({L,n:o.name||"",d:o.intermittent>0||o.intermittent===true?1:0}))}return}
      if(nm!=="transportation")return;
      for(const[a,e]of F){const o={};let ty=0,G=null;p=a;each(e,(f,e,v)=>{if(f===2)while(p<e){const k=K[vi()];o[k]=V[vi()]}else if(f===3)ty=v;else if(f===4)G=[p,e]});
        if(ty!==2||!G)continue;const t=wayOf(o);if(t==null){/* verboden of privé: nooit een route, maar je ziet het pad wel liggen. Voor de afslagen telt het als splitsing (Jonah, 26/12, 12:51) */if(o.class==="path"||o.class==="track")lijnen(G,ext,L=>out.dicht.push(L));continue}const lay=o.brunnel==="bridge"||o.brunnel==="tunnel"||o.layer?1:0;
        const f=o.brunnel==="ford"?1:0;lijnen(G,ext,L=>out.push({t,lay,f,L}))}});return out}
  // tegelrand: precies op de rand afknippen, zodat het stuk in de buurtegel erop aansluit
  function clip(w){const R=[];let c=null;const inn=q=>q[0]>=0&&q[0]<=EXT&&q[1]>=0&&q[1]<=EXT;
    for(let i=1;i<w.L.length;i++){const a=w.L[i-1],b=w.L[i];let f0=0,f1=1,ok=true;const d=[b[0]-a[0],b[1]-a[1]];
      for(const k of[0,1]){if(!d[k]){if(a[k]<0||a[k]>EXT)ok=false;continue}let u=(0-a[k])/d[k],v=(EXT-a[k])/d[k];if(u>v)[u,v]=[v,u];f0=Math.max(f0,u);f1=Math.min(f1,v)}
      if(!ok||f0>=f1&&!(inn(a)&&inn(b))){c=null;continue}
      const A=f0>0?[Math.round(a[0]+d[0]*f0),Math.round(a[1]+d[1]*f0)]:a,B=f1<1?[Math.round(a[0]+d[0]*f1),Math.round(a[1]+d[1]*f1)]:b;
      if(!c||f0>0){c=[A];R.push({t:w.t,lay:w.lay,f:w.f,L:c})}if(A[0]!==B[0]||A[1]!==B[1])c.push(B);if(f1<1)c=null}
    return R.filter(r=>r.L.length>1)}
  // ---- door het water (Jonah, 25/12: twee keer door de Warche, zonder dat de app het zei) ----
  // Een pad of bosweg die een rivier kruist zonder brug of tunnel op de kaart, of een stuk dat als doorwaadplaats getekend is. Een beek telt niet mee: dat is
  // meestal een buis of één stap. Een gewone straat zonder brug-label ook niet: daar ontbreekt gewoon het label. E.nat = [x,y,droog,naam] per plek in de tegel.
  const kruis=(a,b,c,d)=>{const x=b[0]-a[0],y=b[1]-a[1],u=d[0]-c[0],v=d[1]-c[1],D=x*v-y*u;if(!D)return null;const f=((c[0]-a[0])*v-(c[1]-a[1])*u)/D,g=((c[0]-a[0])*y-(c[1]-a[1])*x)/D;return f<0||f>1||g<0||g>1?null:[a[0]+x*f,a[1]+y*f,f]},
    kruisL=(P,Q,fn)=>{let x0=1e18,x1=-1e18,y0=1e18,y1=-1e18;for(const q of Q){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1])}for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i];if(Math.max(a[0],b[0])<x0||Math.min(a[0],b[0])>x1||Math.max(a[1],b[1])<y0||Math.min(a[1],b[1])>y1)continue;for(let j=1;j<Q.length;j++){const q=kruis(a,b,Q[j-1],Q[j]);if(q)fn(q,i)}}},
    straat=t=>/highway=(residential|service|tertiary|secondary|primary)/.test(TAGS[t]);
  function natAdd(E,ws,ox,oy){const N=E.nat=[],BR=new Map(),kn=q=>q[0]*8192+q[1],mp=40075016.686/W/Math.cosh(Math.PI*(1-2*oy/W));for(const w of ws)if(w.lay)for(const q of[w.L[0],w.L[w.L.length-1]])BR.set(kn(q),q);
    /* de kaart vereenvoudigt lijnen: dan kruist een pad de rivier soms een paar meter naast zijn eigen brug. Sluit dit pad tot 10 m verder op een brug aan, dan is het die brug */const aan=(w,x,y)=>[w.L[0],w.L[w.L.length-1]].some(q=>BR.has(kn(q))&&Math.hypot(q[0]-x,q[1]-y)*mp<10);for(const w of ws){const n0=N.length;for(const r of E.riv)kruisL(w.L.map(z=>[z[0]+ox,z[1]+oy]),r.L,q=>N.push([q[0],q[1],w.lay||!w.f&&(straat(w.t)||aan(w,q[0]-ox,q[1]-oy))?1:0,r.n]));if(w.f&&N.length===n0){const q=w.L[w.L.length>>1],o=w.L[(w.L.length>>1)-1];N.push([(q[0]+o[0])/2+ox,(q[1]+o[1])/2+oy,0,"",q[0]-o[0],q[1]-o[1]])}}}
  const tiles=new Map();
  // één tegel: kruispunten vinden en in stukken tussen kruispunten knippen
  function addTile(X,Y,buf){const k=X+"_"+Y;if(tiles.has(k))return;const rd=read(buf),ws=rd.flatMap(clip),C=128,H=new Map(),cell=(x,y)=>x*4099+y;
    const use=new Map(),key=q=>q[0]*8192+q[1];ws.forEach(w=>w.L.forEach(q=>{const z=key(q);use.set(z,(use.get(z)||0)+1)}));
    const segs=[];ws.forEach((w,wi)=>{for(let i=1;i<w.L.length;i++){const a=w.L[i-1],b=w.L[i],s={wi,i,a,b};segs.push(s);
      for(let x=Math.floor((Math.min(a[0],b[0])-2)/C);x<=Math.floor((Math.max(a[0],b[0])+2)/C);x++)for(let y=Math.floor((Math.min(a[1],b[1])-2)/C);y<=Math.floor((Math.max(a[1],b[1])+2)/C);y++){const c=cell(x+2,y+2);(H.get(c)||H.set(c,[]).get(c)).push(s)}}});
    const ins=ws.map(()=>[]),put=(s,q,f)=>{ins[s.wi].push([s.i,f,q])};
    // eindpunt dat op een doorlopende weg ligt (het hoekpunt van die weg kan bij het vereenvoudigen van de kaart weggevallen zijn)
    ws.forEach((w,wi)=>{for(const q of[w.L[0],w.L[w.L.length-1]]){if(use.get(key(q))>1)continue;let best=1.6,hit=null;for(const s of H.get(cell(Math.floor(q[0]/C)+2,Math.floor(q[1]/C)+2))||[]){if(s.wi===wi)continue;const dx=s.b[0]-s.a[0],dy=s.b[1]-s.a[1],f=Math.max(0,Math.min(1,((q[0]-s.a[0])*dx+(q[1]-s.a[1])*dy)/(dx*dx+dy*dy))),d=Math.hypot(s.a[0]+dx*f-q[0],s.a[1]+dy*f-q[1]);if(d<best){best=d;hit=[s,f]}}
      if(hit){put(hit[0],q,hit[1]);use.set(key(q),2)}}});
    // twee wegen die elkaar op dezelfde hoogte kruisen
    const seen=new Set();H.forEach(L=>{for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const s=L[i],r=L[j];if(s.wi===r.wi||ws[s.wi].lay||ws[r.wi].lay)continue;
      const d1=[s.b[0]-s.a[0],s.b[1]-s.a[1]],d2=[r.b[0]-r.a[0],r.b[1]-r.a[1]],D=d1[0]*d2[1]-d1[1]*d2[0];if(!D)continue;const ex=r.a[0]-s.a[0],ey=r.a[1]-s.a[1],f=(ex*d2[1]-ey*d2[0])/D,g=(ex*d1[1]-ey*d1[0])/D;
      if(f<=0||f>=1||g<=0||g>=1)continue;const id=s.wi+"_"+s.i+"_"+r.wi+"_"+r.i;if(seen.has(id))continue;seen.add(id);const q=[Math.round(s.a[0]+d1[0]*f),Math.round(s.a[1]+d1[1]*f)];put(s,q,f);put(r,q,g);use.set(key(q),2)}});
    const E=[],ox=X*EXT,oy=Y*EXT;ws.forEach((w,wi)=>{let L=w.L;if(ins[wi].length){ins[wi].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const M=[];let z=0;L.forEach((q,i)=>{while(z<ins[wi].length&&ins[wi][z][0]===i)M.push(ins[wi][z++][2]);M.push(q)});L=M}
      let c=[L[0]];for(let i=1;i<L.length;i++){const q=L[i],p=c[c.length-1];if(p[0]===q[0]&&p[1]===q[1])continue;c.push(q);if(i===L.length-1||use.get(key(q))>1){E.push({t:w.t,p:c.map(z=>[z[0]+ox,z[1]+oy])});c=[q]}}if(c.length>1)E.push({t:w.t,p:c.map(z=>[z[0]+ox,z[1]+oy])})});
    E.riv=rd.riv.map(r=>({n:r.n,d:r.d,L:r.L.map(z=>[z[0]+ox,z[1]+oy])}));natAdd(E,ws,ox,oy);E.dicht=rd.dicht.map(L=>L.map(z=>[z[0]+ox,z[1]+oy]));tiles.set(k,E);/* een net dat gemaakt werd toen deze tegel nog ontbrak, klopt niet meer */for(let i=NETS.length;i--;)if(NETS[i].keys.includes(k))NETS.splice(i,1)}
  // ---- netwerk over alle geladen tegels ----
  const NETS=[];
  // Paden die er niet meer zijn (gemeld door de loper zelf, of bevestigd door meer lopers): het stuk tussen twee kruispunten kost dan zo veel dat
  // geen enkele route er nog over gaat, tenzij je er zelf op staat en ervan af moet. WL = lijst met punten [lat,lon]
  let WL=[],WV=0;function zetWeg(L){WL=L||[];WV++;return 1}
  const dun=g=>{if(g.wv!==WV){g.wv=WV;g.weg=new Set();for(const q of WL){const o=snap(g,q,15,1);if(o)g.weg.add(o.k)}g.no=new Set(g.weg);if(g.fv!==FV)natNet(g);g.gev=verb(g,GV);g.mtb=verb(g,VB);g.mtb.forEach(e=>g.no.add(e))}return g};
  // Paden waar je te voet niet mag of die enkel voor mountainbikers zijn (mtb/, uit OpenStreetMap), per tegel als lijst van lijnen. De kaarttegels zeggen dat niet.
  // Elk punt van zo'n lijn telt bij het dichtste stuk van het net; ligt een stuk er voor meer dan de helft op, dan kost het zo veel dat we het mijden.
  // Enkel het dichtste: een wandelpad dat er vlak naast loopt of het kruist, blijft gewoon mee doen.
  const VB=new Map();function zetVerbod(o){for(const k in o)VB.set(k,o[k]);WV++;return 1}
  function pl5(z){const o=[];let i=0,a=0,b=0;const v=()=>{let r=0,h=0,c;do{c=z.charCodeAt(i++)-63;r|=(c&31)<<h;h+=5}while(c>=32);return r&1?~(r>>1):r>>1};while(i<z.length){a+=v();b+=v();o.push([gx(b/1e5),gy(a/1e5)])}return o}
  function verb(g,VB){const uit=new Set(),n=new Map(),st=5/g.M,lim=5/g.M,seen=new Set();for(const k of g.keys)for(const z of VB.get(k)||[]){if(seen.has(z))continue;seen.add(z);const P=pl5(z);
      for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.round(d/st));for(let j=0;j<m;j++){const q=[a[0]+(b[0]-a[0])*(j+.5)/m,a[1]+(b[1]-a[1])*(j+.5)/m];let w=lim,e=-1;
        for(const c of g.grid.get(Math.floor(q[0]/g.S)*1e6+Math.floor(q[1]/g.S))||[]){const L=g.E[c].p;for(let y=1;y<L.length;y++){const u=L[y-1],v=L[y],dx=v[0]-u[0],dy=v[1]-u[1],f=Math.max(0,Math.min(1,((q[0]-u[0])*dx+(q[1]-u[1])*dy)/((dx*dx+dy*dy)||1))),h=Math.hypot(u[0]+dx*f-q[0],u[1]+dy*f-q[1]);if(h<w){w=h;e=c}}}
        if(e>=0)n.set(e,(n.get(e)||0)+d/m*g.M)}}}
    n.forEach((l,e)=>{if(l>=15&&l>g.E[e].l*.55)uit.add(e)});return uit}
  // Gevaarlijke stukken (gev/: bergpad T4 of hoger, via ferrata, of geen zichtbaar spoor) en wat de loper wil vermijden (mijd: w = rivieren, g = gevaarlijk).
  // FO = doorwaadplaatsen en stapstenen uit OpenStreetMap (zelfde bestanden, "f": [punten van soort 1, soort 2, soort 3, soort 4]), want de kaarttegels kennen er maar een deel van.
  // soort 1 = doorwaadplaats, 2 = stapstenen, 3 = doorwaadplaats met vlak ernaast een brug, 4 = doorwaadplaats waarvan zeker is dat ze op een klein beekje ligt (zie water_scan.py). Wie grote zekerheid vraagt staat eerst: binnen 40 m telt er maar één
  const GV=new Map(),FO=new Map();let FV=0;function zetGevaar(o){for(const k in o){const z=o[k],f=Array.isArray(z)?0:z.f;GV.set(k,f===0?z:z.g||[]);if(f){FO.set(k,[0,2,1,3].flatMap(s=>pl5(f[s]||"").map(q=>[q[0],q[1],s+1])));FV++}}WV++;return 1}
  const MD={w:0,g:0};function zetMijd(o){MD.w=o.w?1:0;MD.g=o.g?1:0;return 1}
  // Een oversteek zonder brug kost 5 km omweg als je rivieren wil vermijden; anders 60 m, genoeg om de brug te nemen die er vlak naast ligt
  // Een doorwaadplaats op een beek telt niet als rivier (het zijn er heel veel, meestal een paar stappen): die kost niets, en 500 m omweg als je wil vermijden
  const natK=q=>q[6]?MD.w?500:0:MD.w?5000:60,natL=(g,i)=>(g.nat.get(i)||[]).reduce((a,q)=>a+natK(q),0),natOp=(g,i,P,k)=>{let n=0;for(const q of g.nat.get(i)||[]){let m=1e18;for(let z=1;z<P.length;z++){const a=P[z-1],b=P[z],dx=b[0]-a[0],dy=b[1]-a[1],f=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/((dx*dx+dy*dy)||1)));m=Math.min(m,Math.hypot(a[0]+dx*f-q[0],a[1]+dy*f-q[1]))}/* een via-punt precies op de oversteek knipt ze in twee: dan telt enkel het stuk dat er echt over gaat */if(m*g.M<1.5&&(P.length>2||Math.hypot(P[0][0]-P[P.length-1][0],P[0][1]-P[P.length-1][1])*g.M>.5))n+=k?natK(q):q[6]?0:1}return n};
  function natNet(g){g.nat=new Map();g.fv=FV;for(const k of g.keys)for(let q of[...(tiles.get(k)||{}).nat||[],...(FO.get(k)||[]).filter(q=>q[2]!==2).map(q=>[q[0],q[1],0,"",0,0,1])]){if(q[2])continue;const beek=q[6]||q[4]!=null;/* een doorwaadplaats staat op het echte pad, en de tegel tekent dat tot een paar meter ernaast */let b=(q[6]?6:1.5)/g.M,e=-1,op=q;for(const c of g.grid.get(Math.floor(q[0]/g.S)*1e6+Math.floor(q[1]/g.S))||[]){const L=g.E[c].p;for(let y=1;y<L.length;y++){const u=L[y-1],v=L[y],dx=v[0]-u[0],dy=v[1]-u[1],f=Math.max(0,Math.min(1,((q[0]-u[0])*dx+(q[1]-u[1])*dy)/((dx*dx+dy*dy)||1))),h=Math.hypot(u[0]+dx*f-q[0],u[1]+dy*f-q[1]);if(h<b){b=h;e=c;op=beek?[u[0]+dx*f,u[1]+dy*f,0,"",0,0,1]:q}}}
      if(e<0)continue;q=op;const L=g.nat.get(e)||g.nat.set(e,[]).get(e);if(!L.some(z=>Math.hypot(z[0]-q[0],z[1]-q[1])*g.M<30))L.push(q)}return g}
  const natN=(g,seg)=>{let n=0;for(const[i,P]of seg)if(g.nat.has(i))n+=natOp(g,i,P);return n},gvM=(g,seg)=>{let l=0;for(const[i,P]of seg)if(g.gev.has(i))l+=plen(g,P);return Math.round(l)};
  // Waar gaat deze route door het water? T = [lat,lon] punten, km = km per punt. Antwoord per plek: k = km, ll, n = naam van de rivier, br = 1 als er tot 25 m ernaast een brug op de kaart staat, 2 = stapstenen, f = 1: doorwaadplaats, 2: doorwaadplaats op een klein beekje, dr = 1: rivier die een deel van het jaar droog staat.
  // Het pad dat de rivier het dichtst bij die plek kruist, beslist: is dat een brug, dan is er niets aan de hand. Kruist er binnen 30 m geen enkel pad, dan weten we het niet (gps naast de lijn).
  function water(keys,T,km){const X=T.map(p=>[gx(p[1]),gy(p[0])]),R=[],N=[];if(X.length<2)return R;const M=40075016.686/W*Math.cos(T[0][0]*Math.PI/180);for(const k of keys)for(const q of(tiles.get(k)||{}).nat||[])N.push(q);
    const zet=(q,i,f,nm,dr)=>{const L=N.map(z=>({z,d:Math.hypot(z[0]-q[0],z[1]-q[1])*M})).filter(z=>z.d<=30).sort((a,b)=>a.d-b.d);if(!L.length||L[0].z[2])return;R.push({k:+(km[i-1]+(km[i]-km[i-1])*f).toFixed(3),ll:[+la(q[1]).toFixed(5),+lo(q[0]).toFixed(5)],n:L[0].z[3]||nm||"",br:L.some(z=>z.z[2]&&z.d<=25)?1:0,...(dr?{dr:1}:{})})};
    for(const k of keys)for(const r of(tiles.get(k)||{}).riv||[])kruisL(X,r.L,(q,i)=>zet(q,i,q[2],r.n,r.d));
    // doorwaadplaats op een beek: geen rivierlijn om te kruisen, wel een plek op de route zelf
    for(const z of N)if(!z[2]&&!z[3])for(let i=1;i<X.length;i++){const a=X[i-1],b=X[i],dx=b[0]-a[0],dy=b[1]-a[1],f=Math.max(0,Math.min(1,((z[0]-a[0])*dx+(z[1]-a[1])*dy)/((dx*dx+dy*dy)||1)));/* en in de richting van dat pad: soms gaat het onder de brug van een straat door, en wie over de brug loopt blijft droog */const h=Math.abs(dx*z[5]-dy*z[4])/((Math.hypot(dx,dy)*Math.hypot(z[4],z[5]))||1);if(h<.6&&Math.hypot(a[0]+dx*f-z[0],a[1]+dy*f-z[1])*M<4){const n=R.length;zet(z,i,f,"");if(R.length>n)R[n].f=1}}
    // en die uit OpenStreetMap: elke keer dat de route er binnen 8 m langs komt, één keer. Staat daar al een rivier of doorwaadplaats uit de tegel, dan telt die
    for(const k of keys)for(const z of FO.get(k)||[]){let b=null;const klaar=()=>{if(!b)return;const o=R.filter(x=>Math.abs(x.k-b.k)<.04);/* de tegel weet niet hoe groot het water is, OpenStreetMap soms wel. Bij twijfel telt het grootste */if(z[2]===1)o.forEach(x=>{if(x.f)x.f=x.z=1});else if(z[2]===4)o.forEach(x=>{if(x.f&&!x.z&&!x.br)x.f=2});if(!o.length)R.push({k:+b.k.toFixed(3),ll:[+la(z[1]).toFixed(5),+lo(z[0]).toFixed(5)],n:"",br:z[2]===2?2:z[2]===3?1:0,f:z[2]===4?2:1,...(z[2]===1?{z:1}:{})});b=null};
      for(let i=1;i<X.length;i++){const a=X[i-1],c=X[i],dx=c[0]-a[0],dy=c[1]-a[1],f=Math.max(0,Math.min(1,((z[0]-a[0])*dx+(z[1]-a[1])*dy)/((dx*dx+dy*dy)||1))),d=Math.hypot(a[0]+dx*f-z[0],a[1]+dy*f-z[1])*M;if(d>8)continue;const q=km[i-1]+(km[i]-km[i-1])*f;if(b&&q-b.k>.06)klaar();if(!b||d<b.d)b={d,k:q}}klaar()}
    R.sort((a,b)=>a.k-b.k);return R.filter((x,i)=>{delete x.z;return!i||x.k-R[i-1].k>.03})}
  // Waar loopt deze route over een moeilijk pad (gev/)? Antwoord: [[van km, tot km], ...]. Enkel waar het spoor er echt over gaat, niet waar het zo'n pad kruist.
  function gevaar(keys,T,km){const M=40075016.686/W*Math.cos(T[0][0]*Math.PI/180),S=60/M,G=new Map(),seen=new Set(),O=[];for(const k of keys)for(const z of GV.get(k)||[]){if(seen.has(z))continue;seen.add(z);const P=pl5(z);for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],s=[a,b];
      for(let x=Math.floor(Math.min(a[0],b[0])/S);x<=Math.floor(Math.max(a[0],b[0])/S);x++)for(let y=Math.floor(Math.min(a[1],b[1])/S);y<=Math.floor(Math.max(a[1],b[1])/S);y++){const c=x*1e6+y;G.has(c)?G.get(c).push(s):G.set(c,[s])}}}
    if(!G.size)return O;const lim=12/M,op=(q,ux,uy)=>{for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(const[a,b]of G.get((Math.floor(q[0]/S)+x)*1e6+Math.floor(q[1]/S)+y)||[]){const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(!l||Math.abs(ux*dx+uy*dy)/l<.8)continue;const f=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/(l*l)));if(Math.hypot(a[0]+dx*f-q[0],a[1]+dy*f-q[1])<=lim)return 1}return 0};
    for(let i=1;i<T.length;i++){const a=[gx(T[i-1][1]),gy(T[i-1][0])],b=[gx(T[i][1]),gy(T[i][0])],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!l)continue;const n=Math.max(1,Math.ceil(l*M/10)),d=(km[i]-km[i-1])/n;for(let j=0;j<n;j++){const f=(j+.5)/n;if(!op([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f],(b[0]-a[0])/l,(b[1]-a[1])/l))continue;const k0=km[i-1]+d*j,o=O[O.length-1];if(o&&k0-o[1]<.05)o[1]=k0+d;else O.push([k0,k0+d])}}
    return O.filter(o=>o[1]-o[0]>=.04).map(o=>o.map(x=>+x.toFixed(2)))}
  // Eén stuk van een route verleggen: C = [[begin, einde, km die dan wegvalt], ...] van krap naar ruim. o.w = zonder rivier, o.g = zonder moeilijk pad, o.p = plekken om weg te blijven.
  // Enkel bestaande paden. Antwoord: alle stukken die echt lukken; de app kiest dat wat het minst aan de route verandert.
  function omleg(keys,C,o){const oud={...MD},wl=WL,hv=(a,b)=>Math.hypot((a[0]-b[0])*110570,(a[1]-b[1])*111320*Math.cos(a[0]*Math.PI/180)),p=o.p||[];MD.w=MD.g=1;if(p.length){WL=WL.concat(p);WV++}
    try{const uit=[];C.forEach(([a,b,weg],i)=>{const r=between1(keys,a,b,60);if(!r||hv(a,r.pts[0])>40||hv(b,r.pts[r.pts.length-1])>40||o.w&&r.nat||o.f&&water(keys,r.pts,r.pts.reduce((c,q,z)=>(z&&c.push(c[z-1]+hv(r.pts[z-1],q)/1000),c),[0])).some(x=>x.f&&!x.br)||o.g&&(r.gv>=25||gevaar(keys,r.pts,r.pts.reduce((c,q,z)=>(z&&c.push(c[z-1]+hv(r.pts[z-1],q)/1000),c),[0])).length))return;
        for(const q of p)for(let z=1;z<r.pts.length;z++){const A=r.pts[z-1],B=r.pts[z],n=Math.ceil(hv(A,B)/8)||1;for(let y=0;y<=n;y++)if(hv(q,[A[0]+(B[0]-A[0])*y/n,A[1]+(B[1]-A[1])*y/n])<15)return}
        const x=r.len/1000-weg;if(x<5)uit.push({i,x,pts:r.pts})});return uit}finally{Object.assign(MD,oud);if(p.length){WL=wl;WV++}}}
  // hoeveel meter van een route over zo'n pad gaat
  const vbM=(g,seg)=>{let l=0;for(const[i,P]of seg)if(g.mtb.has(i))l+=plen(g,P);return Math.round(l)};
  function net(keys){const id=keys.slice().sort().join(),old=NETS.find(x=>x.id===id);if(old)return dun(old);const N=new Map(),NX=[],NY=[],adj=[],E=[];
    const mid=keys.length?+keys[keys.length>>1].split("_")[1]*EXT:0,M=40075016.686/W*Math.cos(la(mid)*Math.PI/180);
    const node=q=>{const k=q[0]*W+q[1];let n=N.get(k);if(n==null){n=NX.length;N.set(k,n);NX.push(q[0]);NY.push(q[1]);adj.push([])}return n};
    const add=(t,p)=>{const a=node(p[0]),b=node(p[p.length-1]);let l=0;for(let i=1;i<p.length;i++)l+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);const i=E.length;E.push({a,b,t,p,l:l*M});adj[a].push(i);if(b!==a)adj[b].push(i)};
    /* hoofdweg (trunk): enkel een kort stukje, om over te steken. Verder loop je daar niet */const kort=p=>{let l=0;for(let i=1;i<p.length;i++)l+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return l*M<150};for(const k of keys)for(const e of tiles.get(k)||[])if(COST[e.t]<80||kort(e.p))add(e.t,e.p);
    // randpunten van buurtegels die door afronding een paar decimeter uit elkaar liggen
    const n0=NX.length;for(let n=0;n<n0;n++)if(NX[n]%EXT===0||NY[n]%EXT===0)for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){if(!dx&&!dy)continue;const m=N.get((NX[n]+dx)*W+NY[n]+dy);if(m!=null&&m>n&&adj[n].length&&adj[m].length)add(E[adj[n][0]].t,[[NX[n],NY[n]],[NX[m],NY[m]]])}
    const comp=new Int32Array(NX.length).fill(-1),size=[];for(let s=0;s<NX.length;s++)if(comp[s]<0){const c=size.length,st=[s];let l=0;comp[s]=c;while(st.length){const v=st.pop();for(const i of adj[v]){const w=E[i].a===v?E[i].b:E[i].a;l+=E[i].l/2;if(comp[w]<0){comp[w]=c;st.push(w)}}}size.push(l)}
    // vakje van 45 m per stuk: zo telt een pad vlak naast een al gelopen pad ook als heen en terug
    const Z=Math.round(45/M),zk=(x,y)=>Math.floor(x/Z)*4e6+Math.floor(y/Z);E.forEach(e=>{const h=e.p.length>>1,a=e.p[h-1],b=e.p[h];e.x=(a[0]+b[0])/2;e.y=(a[1]+b[1])/2;e.z=zk(e.x,e.y)});
    const S=Math.round(150/M),grid=new Map();E.forEach((e,i)=>{const s=new Set();for(let k=1;k<e.p.length;k++){const a=e.p[k-1],b=e.p[k],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/S*2)||1;for(let m=0;m<=n;m++)s.add(Math.floor((a[0]+(b[0]-a[0])*m/n)/S)*1e6+Math.floor((a[1]+(b[1]-a[1])*m/n)/S))}s.forEach(k=>{(grid.get(k)||grid.set(k,[]).get(k)).push(i)})});
    const G={id,keys:keys.slice(),NX,NY,adj,E,M,S,Z,zk,grid,comp,size,big:Math.max(0,...size),dist:new Float64Array(NX.length),prev:new Int32Array(NX.length),st:new Int32Array(NX.length),cl:new Int32Array(NX.length),n:0};NETS.unshift(G);NETS.length=Math.min(2,NETS.length);natNet(G);return dun(G)}
  function snap(g,ll,maxM=400,trail){const x=gx(ll[1]),y=gy(ll[0]),cx=Math.floor(x/g.S),cy=Math.floor(y/g.S),seen=new Set();let best=maxM/g.M,o=null;const T=Math.ceil(maxM/150);
    for(let R=0;R<=T;R++){if(o&&best<(R-1)*g.S)break;for(let i=cx-R;i<=cx+R;i++)for(let j=cy-R;j<=cy+R;j++){if(R&&Math.max(Math.abs(i-cx),Math.abs(j-cy))<R)continue;for(const k of g.grid.get(i*1e6+j)||[]){if(seen.has(k))continue;seen.add(k);const e=g.E[k];if(g.size[g.comp[e.a]]<Math.min(3000,g.big)||trail&&!UNP[e.t])continue;
      for(let z=1;z<e.p.length;z++){const a=e.p[z-1],b=e.p[z],dx=b[0]-a[0],dy=b[1]-a[1],f=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/((dx*dx+dy*dy)||1))),q=[a[0]+dx*f,a[1]+dy*f],h=Math.hypot(q[0]-x,q[1]-y);if(h<best){best=h;o={k,z,q}}}}}}
    if(o)o.m=best*g.M;return o}
  const plen=(g,P)=>{let l=0;for(let i=1;i<P.length;i++)l+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);return l*g.M};
  // A*: goedkoopste weg tussen twee punten op het net. used = stukken die al in de lus zitten (die kosten extra)
  // prijs per stuk van het net, één keer uitgerekend per zoekbeurt in plaats van bij elke stap (lange lussen: dubbel zo veel lussen in dezelfde tijd)
  function prijs(g,cost,nw){const k=nw||0,c=cost.pr;if(c&&c.g===g&&c.wv===g.wv&&c.oud===g.oud&&c.md===MD.g){if(c[k])return c[k]}else cost.pr={g,wv:g.wv,oud:g.oud,md:MD.g};const E=g.E,O=k&&g.oud,W=new Float64Array(E.length);for(let i=0;i<E.length;i++)W[i]=cost[E[i].t]*(O?1+k*O[i]:1);g.no.forEach(i=>W[i]*=40);if(MD.g)g.gev.forEach(i=>W[i]*=40);return cost.pr[k]=W}
  // het net als platte lijsten: per knoop de stukken die er vertrekken (bs = begin, bn = buurknoop, be = stuk), per stuk de lengte en het nummer van zijn vakje
  function plat(g){if(g.bs)return;const{NX,E,adj}=g,n=NX.length,bs=g.bs=new Int32Array(n+1);for(let v=0;v<n;v++)bs[v+1]=bs[v]+adj[v].length;const bn=g.bn=new Int32Array(bs[n]),be=g.be=new Int32Array(bs[n]);for(let v=0,q=0;v<n;v++)for(const i of adj[v]){be[q]=i;bn[q++]=E[i].a===v?E[i].b:E[i].a}
    g.el=Float64Array.from(E,e=>e.l);g.zm=new Map();g.zn=Int32Array.from(E,e=>{let k=g.zm.get(e.z);if(k==null)g.zm.set(e.z,k=g.zm.size);return k})}
  let HF=new Float64Array(4096),HV=new Int32Array(4096);// wachtrij van de zoeker: afstand en knoop
  function path(g,A,B,cost,used){plat(g);const pr=prijs(g,cost,used&&used.nw),us=used&&used.s,uz=used&&used.z,{bs,bn,be,el,zn}=g,cm=i=>us&&(us[i]||uz[zn[i]])?pr[i]*3:pr[i],half=(s,b)=>{const e=g.E[s.k];return b?[s.q,...e.p.slice(s.z)]:[s.q,...e.p.slice(0,s.z).reverse()]},hk=(s,b)=>{const P=half(s,b);return plen(g,P)*cm(s.k)+(g.nat.has(s.k)?natOp(g,s.k,P,1):0)};
    let recht=null;if(A.k===B.k){const e=g.E[A.k],on=s=>plen(g,half(s,0)),f=on(A)<=on(B),P=A.z===B.z?[A.q,B.q]:f?[A.q,...e.p.slice(A.z,B.z),B.q]:[A.q,...e.p.slice(B.z,A.z).reverse(),B.q],w=g.nat.has(A.k)?natOp(g,A.k,P,1):0;recht={seg:[[A.k,P]],c:plen(g,P)*cm(A.k)+w};if(!w)return recht}
    const s=++g.n,{dist,prev,st,cl,NX,NY,E,M,nat}=g,mn=Math.min(...cost)*M,bx=B.q[0],by=B.q[1];let hn=0,pf=0;
    const push=(f,v)=>{if(hn===HF.length){const a=new Float64Array(hn*2),b=new Int32Array(hn*2);a.set(HF);b.set(HV);HF=a;HV=b}let i=hn++;while(i){const p=(i-1)>>1;if(HF[p]<=f)break;HF[i]=HF[p];HV[i]=HV[p];i=p}HF[i]=f;HV[i]=v},
      pop=()=>{const v=HV[0];pf=HF[0];const f=HF[--hn],x=HV[hn];let i=0;for(;;){let c=2*i+1;if(c>=hn)break;if(c+1<hn&&HF[c+1]<HF[c])c++;if(HF[c]>=f)break;HF[i]=HF[c];HV[i]=HV[c];i=c}HF[i]=f;HV[i]=x;return v};
    const set=(v,d,p)=>{if(st[v]!==s||d<dist[v]){st[v]=s;dist[v]=d;prev[v]=p;const x=NX[v]-bx,y=NY[v]-by;push(d+Math.sqrt(x*x+y*y)*mn,v)}};
    const ea=E[A.k],eb=E[B.k];set(ea.b,hk(A,1),-1);set(ea.a,hk(A,0),-1);const fa=hk(B,0),fb=hk(B,1);let best=Infinity,end=-1;
    while(hn){const v=pop();if(pf>=best)break;if(cl[v]===s)continue;cl[v]=s;if(v===eb.a&&dist[v]+fa<best){best=dist[v]+fa;end=v}if(v===eb.b&&dist[v]+fb<best){best=dist[v]+fb;end=v}
      const d0=dist[v];for(let q=bs[v],z=bs[v+1];q<z;q++){const w=bn[q];if(cl[w]===s)continue;const i=be[q],d=d0+el[i]*cm(i);if(st[w]===s&&d>=dist[w])continue;set(w,d+(nat.has(i)?natL(g,i):0),i)}}
    if(end<0||recht&&recht.c<=best)return recht;const seg=[];let v=end;while(prev[v]>=0){const i=prev[v],e=E[i];seg.push([i,e.b===v?e.p:e.p.slice().reverse()]);v=e.b===v?e.a:e.b}
    seg.reverse();seg.unshift([A.k,half(A,v===ea.b)]);seg.push([B.k,half(B,end===eb.b).reverse()]);return{seg,c:best}}
  const cut=(g,seg)=>{let l=0,u=0;seg.forEach(([i,P])=>{const d=plen(g,P);l+=d;if(UNP[g.E[i].t])u+=d});return{l,u:l?u/l:0}};
  // antwoord voor de app: punten + per stuk de soort weg
  function out(g,seg){const pts=[],sc=[];for(const[i,P]of seg){P.forEach((q,k)=>{if(k||!pts.length)pts.push([+la(q[1]).toFixed(6),+lo(q[0]).toFixed(6)])});const t=g.E[i].t,z=sc[sc.length-1];if(z&&z[1]===t)z[0]=pts.length-1;else sc.push([pts.length-1,t])}
    return{pts,vb:vbM(g,seg),gv:gvM(g,seg),nat:natN(g,seg),sc:sc.filter((s,i)=>s[0]>(i?sc[i-1][0]:0)).map(([k,t])=>[k,TAGS[t]])}}
  // Tekenen: trail zolang de omweg klein blijft (zelfde regel als bij de routeserver: hooguit 30% langer dan de kortste weg)
  // Vermijden mag een flinke omweg kosten, maar geen halve wereldreis: dan liever de gewone weg, en de app zegt wat erin zit (nooit een rechte lijn door het water)
  const omMax=(a,b)=>Math.max(MD.w||MD.g?3000:1500,Math.hypot((a[0]-b[0])*110.57,(a[1]-b[1])*111.32*Math.cos(a[0]*Math.PI/180))*4500);
  function between(keys,a,b,mx=120){const mxl=omMax(a,b),r=between1(keys,a,b,mx),o={...MD};if(!r)return r;if(r.len<mxl||!o.w&&!o.g)return{...r,lim:mxl};MD.w=MD.g=0;try{const q=between1(keys,a,b,mx);return q&&{...q,lim:omMax(a,b)}}finally{Object.assign(MD,o)}}
  function between1(keys,a,b,mx){const g=net(keys),A=snap(g,a,mx),B=snap(g,b,mx);if(!A||!B||g.comp[g.E[A.k].a]!==g.comp[g.E[B.k].a])return null;
    const sh=path(g,A,B,COST.map(c=>c>=20?2:1));if(!sh)return null;const min=cut(g,sh.seg).l;
    for(const f of[1,.6,.3]){const r=path(g,A,B,COST.map(c=>c**f));if(r&&cut(g,r.seg).l<=min*1.3+30)return{...out(g,r.seg),len:cut(g,r.seg).l}}
    return{...out(g,sh.seg),len:min}}
  // ---- lussen: trail eerst ----
  // punten voor nieuw onverhard pad (zelfde regel in genLoops): de eerste helft telt het zwaarst. Is er veel nieuw, dan wint de meeste trail;
  // liep je hier al vaak, dan niet terugvallen op dezelfde paden (tweede ronde 25/12: de derde lus in Malmedy was maar 20% nieuw)
  const nieuwP=n=>n<.45?1.4*n:.63+(n-.45)*.8;
  // Al gelopen (Jonah, 25/12: "hij valt toch terug op grotendeels dezelfde wegen"): own = de vakjes van je eigen runs, zelfde vakjes als kAdd/kHit in de app,
  // sleutel = breedtevak*2e6+lengtevak. g.oud = per stuk van het net welk deel je al liep (0 tot 1).
  const KV=.00025;function oudNet(g,own){g.oud=null;if(!own||!own.size)return;const O=g.oud=new Float32Array(g.E.length),st=15/g.M,hit=(x,y)=>{const a=Math.round(la(y)/KV),b=Math.round(lo(x)/KV/1.5);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)if(own.has((a+i)*2e6+b+j))return 1;return 0};
    g.E.forEach((e,k)=>{let n=0,h=0;for(let i=1;i<e.p.length;i++){const a=e.p[i-1],b=e.p[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.round(d/st));for(let j=0;j<m;j++){const w=d/m;n+=w;if(hit(a[0]+(b[0]-a[0])*(j+.5)/m,a[1]+(b[1]-a[1])*(j+.5)/m))h+=w}}O[k]=n?h/n:0})}
  // een via-punt halverwege een zijpad geeft een stukje heen en terug: dat gaat eruit, ook rond de start van de lus blijft alles aan elkaar
  function snoei(g,seg){const S=[];for(const x of seg){const y=S[S.length-1];if(y&&y[0]===x[0]){const A=y[1],B=x[1],q=B[0],z=A[A.length-1];if(q[0]===z[0]&&q[1]===z[1]&&A.length>1&&B.length>1){const e=g.E[x[0]],op=p=>{let l=0;for(let i=1;i<e.p.length;i++){const a=e.p[i-1],b=e.p[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]),f=d?((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/(d*d):0;if(f>=-1e-6&&f<=1+1e-6&&Math.hypot(a[0]+(b[0]-a[0])*f-p[0],a[1]+(b[1]-a[1])*f-p[1])<.01)return l+d*f;l+=d}return l},a=op(A[0]),m=op(z),b=op(B[B.length-1]);
          if((m-a)*(b-m)<0){/* keert om op hetzelfde stuk: enkel het verschil blijft over */S.pop();if(Math.abs(a-b)>.01){const P=e.p,L=[A[0]],lo=Math.min(a,b),hi=Math.max(a,b),M=[];let l=0;for(let i=0;i<P.length;i++){if(i)l+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);if(l>lo+.01&&l<hi-.01)M.push(P[i])}if(a>b)M.reverse();L.push(...M,B[B.length-1]);S.push([x[0],L,x[2]])}continue}}}S.push(x)}return S}
  let rs=1;const rnd=()=>(rs=rs*16807%2147483647)/2147483647;
  // trailkaart: hoeveel km onverhard pad ligt er in elk vak van ongeveer 220 m, en welke stukken horen daarbij
  function dens(g){if(g.den)return g.den;const S=Math.round(220/g.M),m=new Map();g.E.forEach((e,i)=>{if(!UNP[e.t]||g.comp[e.a]!==g.main)return;const q=e.p[e.p.length>>1],k=Math.floor(q[0]/S)*1e6+Math.floor(q[1]/S),c=m.get(k)||m.set(k,{l:0,s:0,e:[]}).get(k);const f=g.oud?1-.85*g.oud[i]:1;c.l+=e.l*f;c.km=(c.km||0)+e.l;c.e.push(i)});
    m.forEach((c,k)=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const b=m.get(k+i*1e6+j);if(b)c.s+=b.l*(i||j?.35:1)}});return g.den={S,m}}
  function loopOf(g,V,cost,nw=0){plat(g);const used=new Map(),alle=[];used.s=new Uint8Array(g.E.length);used.z=new Uint8Array(g.zm.size);used.nw=nw;const merk=k=>{used.set(k,1);used.s[k]=1;const e=g.E[k];if(Math.hypot(e.x-V[0].q[0],e.y-V[0].q[1])*g.M>250)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const c=g.zm.get(g.zk(e.x+a*g.Z*.7,e.y+b*g.Z*.7));if(c!=null)used.z[c]=1}};
    for(let i=0;i<V.length;i++){const r=path(g,V[i],V[(i+1)%V.length],cost,used);if(!r)return null;for(const s of r.seg){s[2]=i;alle.push(s)}r.seg.forEach(s=>merk(s[0]))}
    const seg=snoei(g,alle);let l=0,u=0,big=0,dup=0,nu=0,n=0,leg=-1,E1=[];used.clear();used.s.fill(0);used.z.fill(0);
    for(const s of seg){if(s[2]!==leg){E1.forEach(merk);E1=[];leg=s[2]}const d=plen(g,s[1]),t=g.E[s[0]].t,f=g.oud?1-g.oud[s[0]]:0;l+=d;n+=d*f;if(UNP[t]){u+=d;nu+=d*f}if(COST[t]>=12)big+=d;if(used.s[s[0]]||used.z[g.zn[s[0]]])dup+=d;E1.push(s[0])}E1.forEach(merk);
    /* alles was heen en terug: na het snoeien blijft er geen lus over */if(l<100)return null;
    return{seg,V,vb:vbM(g,seg),nat:natN(g,seg),gv:gvM(g,seg),l:l/1000,u:l?u/l:0,rt:l?dup/l:0,big:l?big/l:0,nu:l?nu/l:0,nw:l?n/l:0,used:(used.s=used.z=null,used)}}
  // o.tick: tussendoor even plaats maken voor andere vragen (tekenen gaat altijd voor)
  async function loops(keys,st,D,o={}){const g=net(keys);rs=o.seed||Math.floor(Math.random()*1e9)+1;const s=snap(g,st,600);if(!s)return{L:[],km:0,no:1};g.main=g.comp[g.E[s.k].a];g.den=null;oudNet(g,o.own);
    const den=dens(g),X=s.q[0],Y=s.q[1],hub=[];den.m.forEach((c,k)=>{const x=(Math.floor(k/1e6)+.5)*den.S,y=(k%1e6+.5)*den.S,r=Math.hypot(x-X,y-Y)*g.M/1000;if(r>.3&&r<D*.38)hub.push({c,x,y,r})});
    const km=hub.reduce((a,h)=>a+h.c.km,0)/1000;if(hub.length<3)return{L:[],km};
    let T=0;const cum=hub.map(h=>T+=Math.min(1200,h.c.s)**1.5),draw=()=>{const r=rnd()*T;let a=0,b=cum.length-1;while(a<b){const m=(a+b)>>1;cum[m]<r?a=m+1:b=m}return hub[a]};
    const pin=h=>{let i=h.c.e[Math.floor(rnd()*h.c.e.length)];for(let t=0;t<5&&g.no.has(i);t++)i=h.c.e[Math.floor(rnd()*h.c.e.length)];const e=g.E[i],z=Math.max(1,e.p.length>>1),a=e.p[z-1],b=e.p[z];return{k:i,z,q:[(a[0]+b[0])/2,(a[1]+b[1])/2],h}};
    const ds=(a,b)=>Math.hypot(a.q[0]-b.q[0],a.q[1]-b.q[1])*g.M/1000,cost=COST.map(c=>c**.85),NV=D>45?6:D>25?5:4;
    // via-punten in volgorde rond hun midden, zodat de lus niet over zichzelf kruist
    const order=v=>{const A=[s,...v],cx=A.reduce((t,q)=>t+q.q[0],0)/A.length,cy=A.reduce((t,q)=>t+q.q[1],0)/A.length;A.sort((a,b)=>Math.atan2(a.q[1]-cy,a.q[0]-cx)-Math.atan2(b.q[1]-cy,b.q[0]-cx));const i=A.indexOf(s);return[...A.slice(i),...A.slice(0,i)]};
    const air=V=>V.reduce((t,q,i)=>t+ds(q,V[(i+1)%V.length]),0);
    const WN=g.oud?nieuwP:()=>0,WK=g.oud?1.5:0,score=x=>x.u*1.1+WN(x.nu)-x.rt*1.1-Math.max(0,x.rt-.05)*1.5-Math.max(0,x.rt-.1)*3-x.big*.5-Math.min(1,x.vb/200)-(MD.w?Math.min(1.5,x.nat*.6):0)-(MD.g?Math.min(1,x.gv/150):0)-Math.max(0,Math.abs(x.l-D)/D-.02)*2,done=[];let kk=1.5;const ks=[];
    // nieuw mag wat trail kosten, maar niet veel: meer dan 25 procentpunt minder onverhard dan de beste lus op afstand telt zwaar af
    let um=0;const sc=x=>x.s-(g.oud?Math.max(0,um-.25-x.u)*1.5:0);
    const t0=Date.now(),lim=o.ms||2500,N=o.n||70;
    let tk=Date.now();const go=async v=>{if(o.tick&&Date.now()-tk>50){if(await o.tick()===false)throw 0;tk=Date.now()}if(!v)return null;const V=order(v),x=loopOf(g,V,cost,WK*[1,.5,1,0][done.length%4]);if(!x)return null;ks.push(x.l/air(V));kk=ks.slice().sort((a,b)=>a-b)[ks.length>>1];x.s=score(x);if(Math.abs(x.l-D)/D<=.05&&x.rt<.12)um=Math.max(um,x.u);x.nr=done.length;done.push(x);return x};
    const fresh=()=>{let b=null,bs=9;for(let t=0;t<40;t++){const nv=NV-Math.floor(rnd()*3)||1,v=[pin(draw())];let c=0;while(v.length<Math.max(2,nv)&&c++<20){const q=pin(draw());if(v.every(z=>ds(z,q)>D*.05))v.push(q)}const e=Math.abs(air(order(v))*kk-D)/D;if(e<bs){bs=e;b=v}if(e<.06)break}return b};
    const LK=new Map(),lijkt=(a,b)=>{const p=a.nr<b.nr?a.nr*1e5+b.nr:b.nr*1e5+a.nr;let r=LK.get(p);if(r==null){let l=0;a.used.forEach((_,k)=>{if(b.used.has(k))l+=g.E[k].l});LK.set(p,r=l/1000/Math.min(a.l,b.l))}return r};
    // traag toestel (26/12, iPhone-simulator: 50 km gaf maar één lus, van 59 km): is de tijd op en zijn er nog geen drie verschillende lussen op afstand, dan zoekt hij
    // verder tot o.max. Na 60 lussen niet meer: dan ligt het aan de paden en niet aan de tijd
    const max=Math.max(lim,o.max||0);let gk=-1,gn=0;const genoeg=()=>{if(gk!==done.length){gk=done.length;/* zelfde keuze als op het einde */const G=[];for(const x of done.slice().sort((a,b)=>sc(b)-sc(a)))if(G.every(y=>lijkt(x,y)<=.6))G.push(x);gn=G.filter(x=>Math.abs(x.l-D)/D<=.1&&x.rt<.3).length}return gn>2},
      tijd=f=>{const t=Date.now()-t0;return t<lim*f||t<max*f&&done.length<60&&!genoeg()};
    for(let i=0;i<N*.5&&tijd(.55);i++)await go(fresh());
    // de beste lussen verfijnen: telkens één punt verleggen. Bijna dezelfde lus telt maar één keer mee, anders blijft het zoeken in één hoek hangen
    for(let i=0;i<N&&tijd(1)&&done.length;i++){const P=[];for(const y of done.slice().sort((a,b)=>sc(b)-sc(a)).slice(0,40)){if(P.length>7)break;if(P.every(z=>lijkt(y,z)<.6))P.push(y)}const x=P[i%P.length],v=x.V.filter(q=>q!==s),j=Math.floor(rnd()*v.length),w=v.slice();
      if(x.l>D*1.05&&v.length>2&&rnd()<.3)w.splice(j,1);else{let q=null,bb=9;/* om de beurt een heel andere plek, of een plek vlak bij de huidige */const bij=i&1?hub.filter(h=>Math.hypot(h.x-v[j].q[0],h.y-v[j].q[1])*g.M<D*90):[];for(let t=0;t<12;t++){const c=pin(bij.length>3?bij[Math.floor(rnd()*bij.length)]:draw()),y=v.slice();y[j]=c;const e=Math.abs(air(order(y))*x.l/air(x.V)-D)/D+(rnd()*.05);if(e<bb){bb=e;q=c}}w[j]=q}await go(w)}
    // echt verschillende lussen teruggeven
    const R=[],same=(a,b)=>{let l=0;a.used.forEach((_,k)=>{if(b.used.has(k))l+=g.E[k].l});return l/1000/Math.min(a.l,b.l)};
    // wil je rivieren of gevaarlijke stukken vermijden en bestaat er een lus zonder die op afstand blijft, dan tonen we enkel zulke lussen
    const vuil=x=>MD.w&&x.nat>0||MD.g&&x.gv>=25,rein=done.filter(x=>!vuil(x)&&Math.abs(x.l-D)/D<=.1);
    for(const x of(rein.length?done.filter(x=>!vuil(x)):done).sort((a,b)=>sc(b)-sc(a)))if(R.length<(o.top||12)&&!R.some(y=>same(x,y)>.6))R.push(x);
    return{L:R.map(x=>({...out(g,x.seg),d:x.l,u:x.u,rt:x.rt,nu:x.nu,nw:x.nw})),km,n:done.length,ms:Date.now()-t0}}
  // beste startplaats in de buurt: een kruispunt met veel trail errond, op een weg waar je kan komen
  function starts(keys,st,max,own){const g=net(keys),s=snap(g,st,600);if(!s)return[];g.main=g.comp[g.E[s.k].a];g.den=null;oudNet(g,own);const den=dens(g),R=[];
    [...den.m].map(([k,c])=>{let t=0;for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){const b=den.m.get(k+i*1e6+j);if(b)t+=b.l}return{x:(Math.floor(k/1e6)+.5)*den.S,y:(k%1e6+.5)*den.S,t}}).sort((a,b)=>b.t-a.t).forEach(h=>{const r=Math.hypot(h.x-s.q[0],h.y-s.q[1])*g.M/1000;if(r<.8||r>max||R.length>=3||R.some(q=>Math.hypot(h.x-q.x,h.y-q.y)*g.M<1500))return;R.push({...h,r})});
    return R.map(h=>{let b=null,bd=1e9;g.E.forEach(e=>{if(g.comp[e.a]!==g.main||COST[e.t]<7||COST[e.t]>12)return;const q=e.p[0],d=Math.hypot(q[0]-h.x,q[1]-h.y);if(d<bd){bd=d;b=q}});return b?{ll:[+la(b[1]).toFixed(5),+lo(b[0]).toFixed(5)],r:h.r,t:h.t/1000}:null}).filter(Boolean)}
  // welke tegels nog laden: vertrek rond de start en groei naar waar de meeste trail ligt
  const tkm=k=>{const E=tiles.get(k);if(!E)return 0;if(E.km==null)E.km=E.reduce((a,e)=>{if(!UNP[e.t])return a;let l=0;for(let i=1;i<e.p.length;i++)l+=Math.hypot(e.p[i][0]-e.p[i-1][0],e.p[i][1]-e.p[i-1][1]);return a+l},0)/4096;return E.km};
  function grow(have,st,D,n){const x0=gx(st[1])/EXT,y0=gy(st[0])/EXT,w=40075.017/16384*Math.cos(st[0]*Math.PI/180),H=new Set(have),F=new Map();
    if(!have.length){const R=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)R.push((Math.floor(x0)+i)+"_"+(Math.floor(y0)+j));return R}
    have.forEach(k=>{const[a,b]=k.split("_").map(Number);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const q=(a+i)+"_"+(b+j);if(H.has(q)||F.has(q))continue;const r=Math.hypot(a+i+.5-x0,b+j+.5-y0)*w;if(r>D*.36+w*.5)continue;
      let t=0,c=0;for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){const z=(a+i+u)+"_"+(b+j+v);if(H.has(z)){t+=tkm(z);c++}}F.set(q,(t+.5)/(c+1)*(1+c*.12)*(1-r/(D*.36+w)*.4))}});
    return[...F].sort((a,b)=>b[1]-a[1]).slice(0,n).map(x=>x[0])}
  // splitsingen op een route: waar sluit een ander pad aan? Enkel daar kan je kiezen, een bocht in hetzelfde pad is geen afslag.
  // Per splitsing: k = km op de route, a = hoek van de route zelf, o = hoeken van de andere paden (0 = rechtdoor, + = rechts)
  function forks(keys,T,km){const g=net(keys),X=T.map(p=>[gx(p[1]),gy(p[0])]),R=[],nd=d=>((d+540)%360)-180,br=(a,b)=>Math.atan2(b[0]-a[0],a[1]-b[1])*180/Math.PI;
    const S=Math.round(60/g.M),H=new Map();g.NX.forEach((x,n)=>{if(g.adj[n].length<3)return;const k=Math.floor(x/S)*1e6+Math.floor(g.NY[n]/S);(H.get(k)||H.set(k,[]).get(k)).push(n)});
    const hit=new Map(),lim=14/g.M;for(let i=1;i<X.length;i++){const a=X[i-1],b=X[i],dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy;
      for(let u=Math.floor((Math.min(a[0],b[0])-lim)/S);u<=Math.floor((Math.max(a[0],b[0])+lim)/S);u++)for(let v=Math.floor((Math.min(a[1],b[1])-lim)/S);v<=Math.floor((Math.max(a[1],b[1])+lim)/S);v++)for(const n of H.get(u*1e6+v)||[]){
        const f=L?Math.max(0,Math.min(1,((g.NX[n]-a[0])*dx+(g.NY[n]-a[1])*dy)/L)):0,d=Math.hypot(a[0]+dx*f-g.NX[n],a[1]+dy*f-g.NY[n]);if(d>lim)continue;const k=km[i-1]+(km[i]-km[i-1])*f,Q=hit.get(n)||hit.set(n,[]).get(n),l=Q[Q.length-1];if(l&&k-l.k<.06){if(d<l.d){l.k=k;l.d=d;l.i=i;l.f=f}}else Q.push({k,d,i,f})}}
    const op=(k)=>{let i=km.findIndex(q=>q>=k);if(i<0)return X[X.length-1];if(!i)return X[0];const f=(k-km[i-1])/((km[i]-km[i-1])||1);return[X[i-1][0]+(X[i][0]-X[i-1][0])*f,X[i-1][1]+(X[i][1]-X[i-1][1])*f]};
    // richting van een zijpad: 20 m ver langs dat pad gemeten
    const arm=(e,n)=>{const P=e.a===n?e.p:e.p.slice().reverse();let l=0;for(let i=1;i<P.length;i++){const d=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1])*g.M;if(l+d>=20){const f=(20-l)/d;return[P[i-1][0]+(P[i][0]-P[i-1][0])*f,P[i-1][1]+(P[i][1]-P[i-1][1])*f]}l+=d}return l<12&&g.adj[e.a===n?e.b:e.a].length<2?null:P[P.length-1]};
    const E1=km[km.length-1];hit.forEach((Q,n)=>Q.forEach(q=>{if(q.k<.015||E1-q.k<.015)return;const c=[g.NX[n],g.NY[n]],p0=op(q.k),A=op(Math.max(0,q.k-.022)),B=op(Math.min(E1,q.k+.022)),inn=br(A,p0),a=nd(br(p0,B)-inn),o=[];
      for(const i of g.adj[n]){const e=g.E[i];if(e.a===e.b)continue;const z=arm(e,n);if(!z)continue;/* ligt dat pad op de route zelf (waar je vandaan komt of heen gaat), dan is het geen keuze */let w=1e9;for(let m=-.03;m<=.0301;m+=.003){const r=op(Math.max(0,Math.min(E1,q.k+m)));w=Math.min(w,Math.hypot(r[0]-z[0],r[1]-z[1])*g.M)}if(w<8)continue;const h=nd(br(c,z)-inn);if(Math.abs(h)>160)continue;o.push(Math.round(h))}
      if(o.length)R.push({k:q.k,a:Math.round(a),o})}));
    // paden waar je niet in mag: enkel om een bocht van de route zelf als afslag te herkennen (z = 1), nooit om er een bij te maken
    const nabij=(q,l)=>{let b=null;for(let i=1;i<X.length;i++){const u=X[i-1],v=X[i],dx=v[0]-u[0],dy=v[1]-u[1],L=dx*dx+dy*dy;if(Math.min(u[0],v[0])-l>q[0]||Math.max(u[0],v[0])+l<q[0]||Math.min(u[1],v[1])-l>q[1]||Math.max(u[1],v[1])+l<q[1])continue;const f=L?Math.max(0,Math.min(1,((q[0]-u[0])*dx+(q[1]-u[1])*dy)/L)):0,d=Math.hypot(u[0]+dx*f-q[0],u[1]+dy*f-q[1]);if(d<=l&&(!b||d<b.d-1e-9))b={d,k:km[i-1]+(km[i]-km[i-1])*f}}return b};
    for(const key of keys)for(const P of(tiles.get(key)||{}).dicht||[]){let j=-1,b=null;P.forEach((q,i)=>{const z=nabij(q,lim);if(z&&(!b||z.d<b.d)){b=z;j=i}});if(!b||b.k<.015||E1-b.k<.015)continue;const o=[],c=op(b.k),inn=br(op(Math.max(0,b.k-.022)),c);
      for(const st of[-1,1]){let l=0,z=null;for(let i=j+st;i>=0&&i<P.length;i+=st){l+=Math.hypot(P[i][0]-P[i-st][0],P[i][1]-P[i-st][1])*g.M;z=P[i];if(l>=20)break}if(l<15)continue;const w=nabij(z,8/g.M);if(w&&Math.abs(w.k-b.k)<.06)continue;const h=nd(br(P[j],z)-inn);if(Math.abs(h)<=160)o.push(Math.round(h))}
      if(o.length)R.push({k:b.k,a:0,o,z:1})}
    /* ligt de route hier op geen enkel pad dat we kennen (gpx die ernaast ligt, of een pad dat nog niet op de kaart staat), dan weten we niet of je kan kiezen: een echte bocht zeggen we dan wel */
    for(let k=.03;k<E1-.03;k+=.01){const c=op(k);if(Math.abs(nd(br(c,op(k+.022))-br(op(k-.022),c)))>=45&&!snap(g,[la(c[1]),lo(c[0])],14))R.push({k,a:0,o:[0],z:1})}
    return R.sort((a,b)=>a.k-b.k)}
  // Pad geblokkeerd: een omweg over bestaande paden naar een punt verderop op de route (Jonah, 25/12: een obstakel op de weg).
  // Dicht = het stuk route vlak voor je tot de volgende splitsing. pt = waar je staat, k = km op de route, T en km = de route.
  // o.van = je bent van de route af en dit punt [lat,lon] ligt op de weg terug: zoek dan enkel vooruit, weg van dat punt ("Verder" naast "Terug").
  // o.mijd = stukken van eerdere voorstellen (die kosten nu veel meer), o.max = hoe ver vooruit we aansluiten. Geen omweg gevonden = {no:reden}
  function omweg(keys,pt,T,km,k,o={}){const g=net(keys),A=snap(g,pt,120);if(!A)return{no:"pad"};const {adj,E,NX,NY,M}=g,D=km[km.length-1],kM=Math.min(D,k+(o.max||5)),X=T.map(p=>[gx(p[1]),gy(p[0])]);
    const op=q=>{let i=km.findIndex(z=>z>=q);if(i<0)return X[X.length-1];if(!i)return X[0];const f=(q-km[i-1])/((km[i]-km[i-1])||1);return[X[i-1][0]+(X[i][0]-X[i-1][0])*f,X[i-1][1]+(X[i][1]-X[i-1][1])*f]};
    // knopen die op de route liggen, met hun km (een plek waar de route twee keer komt, telt de eerste keer na nu)
    const R=[],lim=9/M,H=new Map();for(let i=1;i<X.length;i++){if(km[i]<k-.4||km[i-1]>kM)continue;const a=X[i-1],b=X[i],dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy,x0=Math.min(a[0],b[0])-lim,x1=Math.max(a[0],b[0])+lim,y0=Math.min(a[1],b[1])-lim,y1=Math.max(a[1],b[1])+lim;
      for(let n=0;n<NX.length;n++){const x=NX[n],y=NY[n];if(x<x0||x>x1||y<y0||y>y1)continue;const f=L?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L)):0,d=Math.hypot(a[0]+dx*f-x,a[1]+dy*f-y);if(d>lim)continue;const q=km[i-1]+(km[i]-km[i-1])*f;let h=H.get(n);if(!h)H.set(n,h=[]);const z=h[h.length-1];if(z&&q-z.k<.03){if(d<z.d){z.k=q;z.d=d}}else h.push({k:q,d})}}
    H.forEach((h,n)=>h.forEach(q=>R.push({n,k:q.k,s:adj[n].length>2})));R.sort((a,b)=>a.k-b.k);
    // het dichte stuk: van vlak voor je tot de eerste splitsing op de route
    const v=k+.012,eind=o.van?null:R.find(q=>q.s&&q.k>v+.004),kb=o.van?Math.min(D,k+.02):eind?eind.k:D,ban=new Set(),ligt=(e,q)=>{let m=1e18;for(let i=1;i<e.p.length;i++){const a=e.p[i-1],b=e.p[i],dx=b[0]-a[0],dy=b[1]-a[1],f=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/((dx*dx+dy*dy)||1)));m=Math.min(m,Math.hypot(a[0]+dx*f-q[0],a[1]+dy*f-q[1]))}return m*M};
    const st=Math.max(.004,Math.min(.02,(kb-v)/6)),mid=[];for(let q=v+Math.min(st,(kb-v)/2);q<kb;q+=st)mid.push(op(q));if(!mid.length)mid.push(op((v+kb)/2));if(o.van)mid.length=0;
    for(const q of mid){const s=new Set(g.grid.get(Math.floor(q[0]/g.S)*1e6+Math.floor(q[1]/g.S))||[]);let b=10,j=-1;s.forEach(i=>{const d=ligt(E[i],q);if(d<b){b=d;j=i}});/* naast een splitsing kan het dichtste stuk een zijpad zijn: enkel wat er over minstens drie punten of helemaal op ligt */if(j>=0){const e=E[j],t=mid.filter(z=>ligt(e,z)<6).length;if(t>=Math.min(3,mid.length))ban.add(j)}}
    if(!o.van&&!ban.size&&kb-v>.03)return{no:"route"};
    const mijd=new Set(o.mijd||[]),W=i=>COST[E[i].t]**.6*(mijd.has(i)?5:1)*(g.no.has(i)||g.gev.has(i)?40:1)+(g.nat.has(i)?natL(g,i)*(MD.w?1:8)/Math.max(1,E[i].l):0),dist=new Float64Array(NX.length).fill(Infinity),prev=new Int32Array(NX.length).fill(-1),Q=[];
    const push=(f,v)=>{let i=Q.length;Q.push(null);while(i){const p=(i-1)>>1;if(Q[p][0]<=f)break;Q[i]=Q[p];i=p}Q[i]=[f,v]},pop=()=>{const r=Q[0],x=Q.pop();if(Q.length){let i=0;for(;;){let c=2*i+1;if(c>=Q.length)break;if(c+1<Q.length&&Q[c+1][0]<Q[c][0])c++;if(Q[c][0]>=x[0])break;Q[i]=Q[c];i=c}Q[i]=x}return r},set=(v,d,p)=>{if(d<dist[v]){dist[v]=d;prev[v]=p;push(d,v)}};
    const e0=E[A.k],half=b=>b?[A.q,...e0.p.slice(A.z)]:[A.q,...e0.p.slice(0,A.z).reverse()],vrij=[1,1];
    // sta je op het dichte stuk zelf, dan kan je enkel terug
    if(ban.has(A.k)){const q=op(kb),d=n=>{const h=(H.get(n)||[]).filter(z=>z.k<=k+.01).pop();return h?h.k:null},ka=d(e0.a),kz=d(e0.b);if(ka==null&&kz==null){const f=Math.hypot(NX[e0.a]-q[0],NY[e0.a]-q[1])<Math.hypot(NX[e0.b]-q[0],NY[e0.b]-q[1]);vrij[f?0:1]=0}else if(kz==null||ka!=null&&ka>=kz)vrij[1]=0;else vrij[0]=0}
    if(o.van){const z=[gx(o.van[1]),gy(o.van[0])],d=b=>{const P=half(b);let m=1e18;for(let i=1;i<P.length;i++){const a=P[i-1],c=P[i],dx=c[0]-a[0],dy=c[1]-a[1],f=Math.max(0,Math.min(1,((z[0]-a[0])*dx+(z[1]-a[1])*dy)/((dx*dx+dy*dy)||1)));m=Math.min(m,Math.hypot(a[0]+dx*f-z[0],a[1]+dy*f-z[1]))}return m};vrij[d(1)<d(0)?1:0]=0}
    if(vrij[1])set(e0.b,plen(g,half(1))*W(A.k),-1);if(vrij[0])set(e0.a,plen(g,half(0))*W(A.k),-1);const s0=[dist[e0.a],dist[e0.b]];
    const lang=(o.lang||8)*1000,af=new Uint8Array(NX.length);/* vooruit gaat niet langs de plek waar je de route verliet */if(o.van)for(const q of R)if(q.k<kb)af[q.n]=1;while(Q.length){const[f,v]=pop();if(af[v])continue;af[v]=1;if(f>lang*3)break;for(const i of adj[v]){if(ban.has(i))continue;const e=E[i],w=e.a===v?e.b:e.a;if(!af[w])set(w,f+e.l*W(i),i)}}
    // aansluiten: liefst snel terug op de route. Overgeslagen route telt voor een derde mee, zodat je er niet de helft van mist
    let best=1e18,b=null;for(const q of R){if(q.k<kb-.002||!isFinite(dist[q.n]))continue;const c=dist[q.n]+(q.k-k)*330+Math.max(0,q.k-k-1)*900;if(c<best){best=c;b=q}}
    if(!b)return{no:"weg"};const seg=[];let n=b.n;while(prev[n]>=0){const i=prev[n],e=E[i];seg.push([i,e.b===n?e.p:e.p.slice().reverse()]);n=e.b===n?e.a:e.b}seg.reverse();seg.unshift([A.k,half(n===e0.b?1:0)]);
    // het eerste stuk dat gewoon terugloopt over de route hoort erbij: zo weet je dat je moet keren
    const c=cut(g,seg),z=op(Math.min(kb,v+.01));if(c.l>lang)return{no:"weg"};let smal=0,mtb=null;for(const[i,P]of seg){const t=TAGS[E[i].t],m=/mtb:scale=(\d)/.exec(t);if(/highway=(path|footway|bridleway|steps)/.test(t))smal+=plen(g,P);if(m)mtb=Math.max(mtb||0,+m[1])}
    return{...out(g,seg),smal:c.l?smal/c.l:0,mtb,weg:seg.some(q=>g.weg.has(q[0]))?1:0,len:Math.round(c.l),u:c.u,k2:b.k,kb,dicht:[+la(z[1]).toFixed(6),+lo(z[0]).toFixed(6)],E:seg.map(q=>q[0])}}
  return{zetWeg,zetVerbod,zetGevaar,zetMijd,water,gevaar,omleg,omweg,forks,loops,starts,grow,addTile,has:(k)=>tiles.has(k),net,snap,path,cut,out,route:between,COST,TAGS,gx,gy,la,lo,tiles}}
if(typeof module!=="undefined"&&module.exports)module.exports=padCore;
