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
    else if(c==="tertiary"){h=c;k=u?1.4:12}else if(c==="secondary"){h=c;k=20}else if(c==="primary"){h=c;k=40}else return null;
    const t="highway="+h+(u?" surface="+(h==="path"||h==="footway"||h==="track"||h==="bridleway"?"ground":"gravel"):p?" surface=paved":"")+(h==="path"&&o.mtb_scale!=null?" mtb:scale="+o.mtb_scale:"");
    let i=tagIx.get(t);if(i==null){i=TAGS.length;tagIx.set(t,i);TAGS.push(t);COST.push(k);UNP.push(u||!p&&/^(path|bridleway|track)$/.test(h))}return i}
  // vectortegel lezen: enkel de laag met wegen
  function read(b){let p=0;const vi=()=>{let r=0,m=1,c;do{c=b[p++];r+=(c&127)*m;m*=128}while(c&128);return r},out=[];
    const each=(end,fn)=>{while(p<end){const t=vi(),w=t&7;if(w===2){const e=vi()+p;fn(t>>3,e);p=e}else if(w===0)fn(t>>3,0,vi());else p+=w===5?4:8}};
    const zz=()=>{const q=vi();return q%2?-(q+1)/2:q/2};
    each(b.length,(f,e)=>{if(f!==3)return;let nm="",ext=EXT;const K=[],V=[],F=[];
      each(e,(f,e,v)=>{if(f===1)nm=dec.decode(b.subarray(p,e));else if(f===2)F.push([p,e]);else if(f===3)K.push(dec.decode(b.subarray(p,e)));else if(f===4){let s=null;each(e,(f,e2,v)=>{if(f===1)s=dec.decode(b.subarray(p,e2));else if(v!=null)s=v});V.push(s)}else if(f===5)ext=v});
      if(nm!=="transportation")return;
      for(const[a,e]of F){const o={};let ty=0,G=null;p=a;each(e,(f,e,v)=>{if(f===2)while(p<e){const k=K[vi()];o[k]=V[vi()]}else if(f===3)ty=v;else if(f===4)G=[p,e]});
        if(ty!==2||!G)continue;const t=wayOf(o);if(t==null)continue;const lay=o.brunnel==="bridge"||o.brunnel==="tunnel"||o.layer?1:0;
        p=G[0];let x=0,y=0,L=null;const q=EXT/ext;while(p<G[1]){const h=vi(),n=h>>3,c=h&7;if(c===7)continue;for(let i=0;i<n;i++){x+=zz();y+=zz();if(c===1){L=[];out.push({t,lay,L})}L.push([Math.round(x*q),Math.round(y*q)])}}}});return out}
  // tegelrand: precies op de rand afknippen, zodat het stuk in de buurtegel erop aansluit
  function clip(w){const R=[];let c=null;const inn=q=>q[0]>=0&&q[0]<=EXT&&q[1]>=0&&q[1]<=EXT;
    for(let i=1;i<w.L.length;i++){const a=w.L[i-1],b=w.L[i];let f0=0,f1=1,ok=true;const d=[b[0]-a[0],b[1]-a[1]];
      for(const k of[0,1]){if(!d[k]){if(a[k]<0||a[k]>EXT)ok=false;continue}let u=(0-a[k])/d[k],v=(EXT-a[k])/d[k];if(u>v)[u,v]=[v,u];f0=Math.max(f0,u);f1=Math.min(f1,v)}
      if(!ok||f0>=f1&&!(inn(a)&&inn(b))){c=null;continue}
      const A=f0>0?[Math.round(a[0]+d[0]*f0),Math.round(a[1]+d[1]*f0)]:a,B=f1<1?[Math.round(a[0]+d[0]*f1),Math.round(a[1]+d[1]*f1)]:b;
      if(!c||f0>0){c=[A];R.push({t:w.t,lay:w.lay,L:c})}if(A[0]!==B[0]||A[1]!==B[1])c.push(B);if(f1<1)c=null}
    return R.filter(r=>r.L.length>1)}
  const tiles=new Map();
  // één tegel: kruispunten vinden en in stukken tussen kruispunten knippen
  function addTile(X,Y,buf){const k=X+"_"+Y;if(tiles.has(k))return;const ws=read(buf).flatMap(clip),C=128,H=new Map(),cell=(x,y)=>x*4099+y;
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
    tiles.set(k,E)}
  // ---- netwerk over alle geladen tegels ----
  const NETS=[];
  function net(keys){const id=keys.slice().sort().join(),old=NETS.find(x=>x.id===id);if(old)return old;const N=new Map(),NX=[],NY=[],adj=[],E=[];
    const mid=keys.length?+keys[keys.length>>1].split("_")[1]*EXT:0,M=40075016.686/W*Math.cos(la(mid)*Math.PI/180);
    const node=q=>{const k=q[0]*W+q[1];let n=N.get(k);if(n==null){n=NX.length;N.set(k,n);NX.push(q[0]);NY.push(q[1]);adj.push([])}return n};
    const add=(t,p)=>{const a=node(p[0]),b=node(p[p.length-1]);let l=0;for(let i=1;i<p.length;i++)l+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);const i=E.length;E.push({a,b,t,p,l:l*M});adj[a].push(i);if(b!==a)adj[b].push(i)};
    for(const k of keys)for(const e of tiles.get(k)||[])add(e.t,e.p);
    // randpunten van buurtegels die door afronding een paar decimeter uit elkaar liggen
    const n0=NX.length;for(let n=0;n<n0;n++)if(NX[n]%EXT===0||NY[n]%EXT===0)for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){if(!dx&&!dy)continue;const m=N.get((NX[n]+dx)*W+NY[n]+dy);if(m!=null&&m>n&&adj[n].length&&adj[m].length)add(E[adj[n][0]].t,[[NX[n],NY[n]],[NX[m],NY[m]]])}
    const comp=new Int32Array(NX.length).fill(-1),size=[];for(let s=0;s<NX.length;s++)if(comp[s]<0){const c=size.length,st=[s];let l=0;comp[s]=c;while(st.length){const v=st.pop();for(const i of adj[v]){const w=E[i].a===v?E[i].b:E[i].a;l+=E[i].l/2;if(comp[w]<0){comp[w]=c;st.push(w)}}}size.push(l)}
    // vakje van 45 m per stuk: zo telt een pad vlak naast een al gelopen pad ook als heen en terug
    const Z=Math.round(45/M),zk=(x,y)=>Math.floor(x/Z)*4e6+Math.floor(y/Z);E.forEach(e=>{const h=e.p.length>>1,a=e.p[h-1],b=e.p[h];e.x=(a[0]+b[0])/2;e.y=(a[1]+b[1])/2;e.z=zk(e.x,e.y)});
    const S=Math.round(150/M),grid=new Map();E.forEach((e,i)=>{const s=new Set();for(let k=1;k<e.p.length;k++){const a=e.p[k-1],b=e.p[k],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/S*2)||1;for(let m=0;m<=n;m++)s.add(Math.floor((a[0]+(b[0]-a[0])*m/n)/S)*1e6+Math.floor((a[1]+(b[1]-a[1])*m/n)/S))}s.forEach(k=>{(grid.get(k)||grid.set(k,[]).get(k)).push(i)})});
    const G={id,NX,NY,adj,E,M,S,Z,zk,grid,comp,size,big:Math.max(0,...size),dist:new Float64Array(NX.length),prev:new Int32Array(NX.length),st:new Int32Array(NX.length),cl:new Int32Array(NX.length),n:0};NETS.unshift(G);NETS.length=Math.min(2,NETS.length);return G}
  function snap(g,ll,maxM=400,trail){const x=gx(ll[1]),y=gy(ll[0]),cx=Math.floor(x/g.S),cy=Math.floor(y/g.S),seen=new Set();let best=maxM/g.M,o=null;const T=Math.ceil(maxM/150);
    for(let R=0;R<=T;R++){if(o&&best<(R-1)*g.S)break;for(let i=cx-R;i<=cx+R;i++)for(let j=cy-R;j<=cy+R;j++){if(R&&Math.max(Math.abs(i-cx),Math.abs(j-cy))<R)continue;for(const k of g.grid.get(i*1e6+j)||[]){if(seen.has(k))continue;seen.add(k);const e=g.E[k];if(g.size[g.comp[e.a]]<Math.min(3000,g.big)||trail&&!UNP[e.t])continue;
      for(let z=1;z<e.p.length;z++){const a=e.p[z-1],b=e.p[z],dx=b[0]-a[0],dy=b[1]-a[1],f=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/((dx*dx+dy*dy)||1))),q=[a[0]+dx*f,a[1]+dy*f],h=Math.hypot(q[0]-x,q[1]-y);if(h<best){best=h;o={k,z,q}}}}}}
    if(o)o.m=best*g.M;return o}
  const plen=(g,P)=>{let l=0;for(let i=1;i<P.length;i++)l+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);return l*g.M};
  // A*: goedkoopste weg tussen twee punten op het net. used = stukken die al in de lus zitten (die kosten extra)
  function path(g,A,B,cost,used){const cm=(i)=>cost[g.E[i].t]*(used&&(used.has(i)||used.c.has(g.E[i].z))?3:1),half=(s,b)=>{const e=g.E[s.k];return b?[s.q,...e.p.slice(s.z)]:[s.q,...e.p.slice(0,s.z).reverse()]};
    if(A.k===B.k){const e=g.E[A.k],on=s=>plen(g,half(s,0)),f=on(A)<=on(B),P=A.z===B.z?[A.q,B.q]:f?[A.q,...e.p.slice(A.z,B.z),B.q]:[A.q,...e.p.slice(B.z,A.z).reverse(),B.q];return{seg:[[A.k,P]],c:plen(g,P)*cm(A.k)}}
    const s=++g.n,H=[],{dist,prev,st,cl,NX,NY,adj,E}=g,mn=Math.min(...cost);
    const push=(f,v)=>{let i=H.length;H.push(null);while(i){const p=(i-1)>>1;if(H[p][0]<=f)break;H[i]=H[p];i=p}H[i]=[f,v]},pop=()=>{const r=H[0],x=H.pop();if(H.length){let i=0;for(;;){let c=2*i+1;if(c>=H.length)break;if(c+1<H.length&&H[c+1][0]<H[c][0])c++;if(H[c][0]>=x[0])break;H[i]=H[c];i=c}H[i]=x}return r};
    const set=(v,d,p)=>{if(st[v]!==s||d<dist[v]){st[v]=s;dist[v]=d;prev[v]=p;push(d+Math.hypot(NX[v]-B.q[0],NY[v]-B.q[1])*g.M*mn,v)}};
    const ea=E[A.k],eb=E[B.k];set(ea.b,plen(g,half(A,1))*cm(A.k),-1);set(ea.a,plen(g,half(A,0))*cm(A.k),-1);const fa=plen(g,half(B,0))*cm(B.k),fb=plen(g,half(B,1))*cm(B.k);let best=Infinity,end=-1;
    while(H.length){const[f,v]=pop();if(f>=best)break;if(cl[v]===s)continue;cl[v]=s;if(v===eb.a&&dist[v]+fa<best){best=dist[v]+fa;end=v}if(v===eb.b&&dist[v]+fb<best){best=dist[v]+fb;end=v}
      for(const i of adj[v]){const e=E[i],w=e.a===v?e.b:e.a;if(cl[w]!==s)set(w,dist[v]+e.l*cm(i),i)}}
    if(end<0)return null;const seg=[];let v=end;while(prev[v]>=0){const i=prev[v],e=E[i];seg.push([i,e.b===v?e.p:e.p.slice().reverse()]);v=e.b===v?e.a:e.b}
    seg.reverse();seg.unshift([A.k,half(A,v===ea.b)]);seg.push([B.k,half(B,end===eb.b).reverse()]);return{seg,c:best}}
  const cut=(g,seg)=>{let l=0,u=0;seg.forEach(([i,P])=>{const d=plen(g,P);l+=d;if(UNP[g.E[i].t])u+=d});return{l,u:l?u/l:0}};
  // antwoord voor de app: punten + per stuk de soort weg
  function out(g,seg){const pts=[],sc=[];for(const[i,P]of seg){P.forEach((q,k)=>{if(k||!pts.length)pts.push([+la(q[1]).toFixed(6),+lo(q[0]).toFixed(6)])});const t=g.E[i].t,z=sc[sc.length-1];if(z&&z[1]===t)z[0]=pts.length-1;else sc.push([pts.length-1,t])}
    return{pts,sc:sc.filter((s,i)=>s[0]>(i?sc[i-1][0]:0)).map(([k,t])=>[k,TAGS[t]])}}
  // Tekenen: trail zolang de omweg klein blijft (zelfde regel als bij de routeserver: hooguit 30% langer dan de kortste weg)
  function between(keys,a,b,mx=120){const g=net(keys),A=snap(g,a,mx),B=snap(g,b,mx);if(!A||!B||g.comp[g.E[A.k].a]!==g.comp[g.E[B.k].a])return null;
    const sh=path(g,A,B,COST.map(c=>c>=20?2:1));if(!sh)return null;const min=cut(g,sh.seg).l;
    for(const f of[1,.6,.3]){const r=path(g,A,B,COST.map(c=>c**f));if(r&&cut(g,r.seg).l<=min*1.3+30)return{...out(g,r.seg),len:cut(g,r.seg).l}}
    return{...out(g,sh.seg),len:min}}
  // ---- lussen: trail eerst ----
  let rs=1;const rnd=()=>(rs=rs*16807%2147483647)/2147483647;
  // trailkaart: hoeveel km onverhard pad ligt er in elk vak van ongeveer 220 m, en welke stukken horen daarbij
  function dens(g){if(g.den)return g.den;const S=Math.round(220/g.M),m=new Map();g.E.forEach((e,i)=>{if(!UNP[e.t]||g.comp[e.a]!==g.main)return;const q=e.p[e.p.length>>1],k=Math.floor(q[0]/S)*1e6+Math.floor(q[1]/S),c=m.get(k)||m.set(k,{l:0,s:0,e:[]}).get(k);c.l+=e.l;c.e.push(i)});
    m.forEach((c,k)=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const b=m.get(k+i*1e6+j);if(b)c.s+=b.l*(i||j?.35:1)}});return g.den={S,m}}
  function loopOf(g,V,cost){const used=new Map(),seg=[];used.c=new Set();let l=0,u=0,big=0,dup=0;for(let i=0;i<V.length;i++){const r=path(g,V[i],V[(i+1)%V.length],cost,used);if(!r)return null;const E1=[];
      for(const s of r.seg){const d=plen(g,s[1]),c=COST[g.E[s[0]].t];l+=d;if(UNP[g.E[s[0]].t])u+=d;if(c>=12)big+=d;if(used.has(s[0])||used.c.has(g.E[s[0]].z))dup+=d;E1.push(s[0]);seg.push(s)}E1.forEach(k=>{used.set(k,1);const e=g.E[k];if(Math.hypot(e.x-V[0].q[0],e.y-V[0].q[1])*g.M>250)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)used.c.add(g.zk(e.x+a*g.Z*.7,e.y+b*g.Z*.7))})}
    return{seg,V,l:l/1000,u:l?u/l:0,rt:l?dup/l:0,big:l?big/l:0,used}}
  // o.tick: tussendoor even plaats maken voor andere vragen (tekenen gaat altijd voor)
  async function loops(keys,st,D,o={}){const g=net(keys);rs=o.seed||Math.floor(Math.random()*1e9)+1;const s=snap(g,st,600);if(!s)return{L:[],km:0,no:1};g.main=g.comp[g.E[s.k].a];g.den=null;
    const den=dens(g),X=s.q[0],Y=s.q[1],hub=[];den.m.forEach((c,k)=>{const x=(Math.floor(k/1e6)+.5)*den.S,y=(k%1e6+.5)*den.S,r=Math.hypot(x-X,y-Y)*g.M/1000;if(r>.3&&r<D*.38)hub.push({c,x,y,r})});
    const km=hub.reduce((a,h)=>a+h.c.l,0)/1000;if(hub.length<3)return{L:[],km};
    let T=0;const cum=hub.map(h=>T+=Math.min(1200,h.c.s)**1.5),draw=()=>{const r=rnd()*T;let a=0,b=cum.length-1;while(a<b){const m=(a+b)>>1;cum[m]<r?a=m+1:b=m}return hub[a]};
    const pin=h=>{const i=h.c.e[Math.floor(rnd()*h.c.e.length)],e=g.E[i],z=Math.max(1,e.p.length>>1),a=e.p[z-1],b=e.p[z];return{k:i,z,q:[(a[0]+b[0])/2,(a[1]+b[1])/2],h}};
    const ds=(a,b)=>Math.hypot(a.q[0]-b.q[0],a.q[1]-b.q[1])*g.M/1000,cost=COST.map(c=>c**.85),NV=D>45?6:D>25?5:4;
    // via-punten in volgorde rond hun midden, zodat de lus niet over zichzelf kruist
    const order=v=>{const A=[s,...v],cx=A.reduce((t,q)=>t+q.q[0],0)/A.length,cy=A.reduce((t,q)=>t+q.q[1],0)/A.length;A.sort((a,b)=>Math.atan2(a.q[1]-cy,a.q[0]-cx)-Math.atan2(b.q[1]-cy,b.q[0]-cx));const i=A.indexOf(s);return[...A.slice(i),...A.slice(0,i)]};
    const air=V=>V.reduce((t,q,i)=>t+ds(q,V[(i+1)%V.length]),0);
    const score=x=>x.u*1.1-x.rt*1.1-x.big*.5-Math.max(0,Math.abs(x.l-D)/D-.02)*2,done=[];let kk=1.5;const ks=[];
    const t0=Date.now(),lim=o.ms||2500,N=o.n||70;
    let tk=Date.now();const go=async v=>{if(o.tick&&Date.now()-tk>50){if(await o.tick()===false)throw 0;tk=Date.now()}if(!v)return null;const V=order(v),x=loopOf(g,V,cost);if(!x)return null;ks.push(x.l/air(V));kk=ks.slice().sort((a,b)=>a-b)[ks.length>>1];x.s=score(x);done.push(x);return x};
    const fresh=()=>{let b=null,bs=9;for(let t=0;t<40;t++){const nv=NV-Math.floor(rnd()*3)||1,v=[pin(draw())];let c=0;while(v.length<Math.max(2,nv)&&c++<20){const q=pin(draw());if(v.every(z=>ds(z,q)>D*.05))v.push(q)}const e=Math.abs(air(order(v))*kk-D)/D;if(e<bs){bs=e;b=v}if(e<.06)break}return b};
    for(let i=0;i<N*.5&&Date.now()-t0<lim*.55;i++)await go(fresh());
    // de beste lussen verfijnen: telkens één punt verleggen
    for(let i=0;i<N&&Date.now()-t0<lim&&done.length;i++){const P=done.slice().sort((a,b)=>b.s-a.s).slice(0,8),x=P[i%P.length],v=x.V.filter(q=>q!==s),j=Math.floor(rnd()*v.length),w=v.slice();
      if(x.l>D*1.05&&v.length>2&&rnd()<.3)w.splice(j,1);else{let q=null,bb=9;for(let t=0;t<12;t++){const c=pin(draw()),y=v.slice();y[j]=c;const e=Math.abs(air(order(y))*x.l/air(x.V)-D)/D+(rnd()*.05);if(e<bb){bb=e;q=c}}w[j]=q}await go(w)}
    // echt verschillende lussen teruggeven
    const R=[],same=(a,b)=>{let l=0;a.used.forEach((_,k)=>{if(b.used.has(k))l+=g.E[k].l});return l/1000/Math.min(a.l,b.l)};
    for(const x of done.sort((a,b)=>b.s-a.s))if(R.length<(o.top||12)&&!R.some(y=>same(x,y)>.6))R.push(x);
    return{L:R.map(x=>({...out(g,x.seg),d:x.l,u:x.u,rt:x.rt})),km,n:done.length,ms:Date.now()-t0}}
  // beste startplaats in de buurt: een kruispunt met veel trail errond, op een weg waar je kan komen
  function starts(keys,st,max){const g=net(keys),s=snap(g,st,600);if(!s)return[];g.main=g.comp[g.E[s.k].a];g.den=null;const den=dens(g),R=[];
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
    return R.sort((a,b)=>a.k-b.k)}
  return{forks,loops,starts,grow,addTile,has:(k)=>tiles.has(k),net,snap,path,cut,out,route:between,COST,TAGS,gx,gy,la,lo,tiles}}
if(typeof module!=="undefined"&&module.exports)module.exports=padCore;
