// Naam van een route: korte naam met karakter uit wat er echt op of vlak langs ligt (Jonah 25/12, "optie 2": "Warche en Mont").
// Plaats, afstand, hoogtemeters en type staan eronder en horen niet in de naam. Nooit iets verzinnen: geen kenmerk = geen kenmerk.
// Draait in de app (kaarttegels van OpenFreeMap, zoom 14) en in Node voor de suggesties (tools/routes-gen/eu/naam_sug.js).
function naamCore(){
  const RD=Math.PI/180,hv=(a,b)=>{const k=Math.cos((a[0]+b[0])/2*RD);return Math.hypot((a[0]-b[0])*111320,(a[1]-b[1])*111320*k)};
  const segD=(p,a,b)=>{const k=Math.cos(p[0]*RD),ax=(a[1]-p[1])*k,ay=a[0]-p[0],dx=(b[1]-a[1])*k,dy=b[0]-a[0],t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy||1)));return Math.hypot(ax+dx*t,ay+dy*t)*111320};
  const inP=(p,g)=>{let c=false;for(const r of g)for(let i=0,j=r.length-1;i<r.length;j=i++)if(r[i][0]>p[0]!==r[j][0]>p[0]&&p[1]<(r[j][1]-r[i][1])*(p[0]-r[i][0])/(r[j][0]-r[i][0])+r[i][1])c=!c;return c};
  const VAL=/(^|[\s-])(cascades?|cascatelles|waterfall|chutes?|slap|cascat[ae]|cascada|waterval|saut|salto|siklawa|vodopád|fossen)(?=$|[\s-])|wasserfall|foss$|fossen$/i;
  // soortnamen zonder eigen naam, en dingen die geen plek op een trail zijn
  const GEN=/^(uitkijk(punt|toren)?|belv[ée]d[èe]re|viewpoint|(beau )?point de vue|aussicht(spunkt)?|panorama|mirador|vista|lake|see|[ée]tang|mare|vijver|poel|ven|lac|weiher|teich|speicherteich|pond|lago|laguna|jezero|staw|cascade|waterfall|wasserfall|waterval|cascata|cascada|forest|bos|bois|wald|forêt|picnic|hoek|bassin|tosbecken|beek|bach|rivier|stream|croix|kreuz|cruz|kruis|barre|enfer|chateaux?|dam|barrage|.{0,2})$/i;
  const BAD=/\d|["“”:;|/\\<>=]|\b(parking|parkplatz|bus|hotel|h[ôo]tel|camping|panneau|info|informatie|voies?|shop|kasse|caisse|priv[ée]|private|station|zones?|zonne|wildruhe\w*|biotop\w*|bathing|picnic|view|field|barbecue|toilet\w*|verboden|interdit\w*|[ée]tapes?|trasa|speel\w*|verrekijker|wildscherm|grafkelder|ori[ëe]ntatie\S*|piste|loipe|pipeline|kunstwerk|jeunesse|begraaf\w*|kerkhof|cimeti[èe]re|friedhof|cemetery|crematori\w*|k\.?z\.?|concentratiekamp|slachthuis|stort|afval\w*|d[ée]charge|kl[äa]ranlage|gemeente\w*|vnr|bassin|pla[cçz]a|parkplatz|tosbecken|staatsforst|staatswald)\b|natuurschoon|^p\.|\b\w\.\w\./i;
  const clean=n=>{n=String(n||"").split(/ \/ | - | – |;/)[0].replace(/\s*[(\[].*?[)\]]/g,"").replace(/\b([dl]['’]) /gi,"$1").replace(/\s+/g," ").trim();
    n=n.replace(/^(ruisseau|rau|ru) (de la |de l['’]|des |du |de |d['’]|le |la )?(?=\S{3})/i,"").replace(/^(la|le|les|de|het|der|die|das|the) (?=\S{3})/i,"").replace(/^l['’](?=\S{3})/i,"");return n&&n[0].toUpperCase()+n.slice(1)};
  const lc=x=>x.toLowerCase(),zelfde=(a,b)=>{a=lc(a);b=lc(b);if(a.includes(b)||b.includes(a))return true;const w=q=>q.split(/[\s'’-]+/).filter(z=>z.length>4);return w(a).some(z=>w(b).includes(z))};
  // T: spoor [[lat,lon],…]. F: [{l:soort laag,c:klasse,s:subklasse,n:naam,ty:1 punt/2 lijn/3 vlak,z:hoogte,g:[[[lat,lon],…]]}]
  // o.dicht(punt) = true: daar mag niets uit gekozen worden (thuiszone, start en einde van eigen routes: een naam verraadt niet waar je woont)
  // o.ruim = tweede poging als er niets dicht genoeg ligt: iets verder kijken en ook kleine beken
  function plekken(T,F,o0={}){const X=o0.ruim?2.5:1;const S=[T[0]],D=[0];let d=0,r=0;
    for(let i=1;i<T.length;i++){const a=T[i-1],b=T[i],m=hv(a,b),n=Math.max(1,Math.round(m/40));for(let j=1;j<=n;j++){d+=m/n;r+=m/n;if(r>=40||i===T.length-1&&j===n){S.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);D.push(d);r=0}}}
    const ok=S.map(q=>!o0.dicht||!o0.dicht(q)),nOk=ok.filter(Boolean).length||1,C=new Map(),L={};
    let y0=90,y1=-90,x0=180,x1=-180;S.forEach(q=>{y0=Math.min(y0,q[0]);y1=Math.max(y1,q[0]);x0=Math.min(x0,q[1]);x1=Math.max(x1,q[1])});
    const put=(n,t,w,at,x)=>{const k=t+lc(n),o=C.get(k);if(!o||o.w<w)C.set(k,{n,t,w,at,...x})};
    for(const f of F){const raw=f.n;if(!raw||BAD.test(raw)||GEN.test(raw.trim()))continue;const n=clean(raw);if(!n||GEN.test(n)||n.length>28||n.split(" ").length>5)continue;const q0=f.g[0]&&f.g[0][0];if(!q0)continue;
      const lang=n.length>20?-1.2:0;let a0=90,a1=-90,b0=180,b1=-180;for(const g of f.g)for(const q of g){a0=Math.min(a0,q[0]);a1=Math.max(a1,q[0]);b0=Math.min(b0,q[1]);b1=Math.max(b1,q[1])}
      if(a1<y0-.004||a0>y1+.004||b1<x0-.006||b0>x1+.006)continue;
      const buiten=(p,m)=>{const v=m/111320,h=v/Math.cos(p[0]*RD);return p[0]<a0-v||p[0]>a1+v||p[1]<b0-h||p[1]>b1+h};
      const lijn=(p,m)=>{let z=1e9;for(const g of f.g){if(g.length<2)z=Math.min(z,hv(p,g[0]));for(let j=1;j<g.length&&z>m/4;j++)z=Math.min(z,segD(p,g[j-1],g[j]))}return z};
      if(f.l==="waterway"||f.l==="park"||f.l==="bos"){const wa=f.l==="waterway";if(!wa&&f.ty!==3)continue;if(f.l==="park"&&!/reserve|protected|natuurschoon/i.test(f.c))continue;
        /* een hele streek (Veluwe, natuurpark) zegt niets over deze route */if(!wa&&hv([a0,b0],[a1,b1])>14e3)continue;
        const k=(wa?"w":"n")+lc(n),o=L[k]=L[k]||{n,l:f.l,c:"",s:new Set,lang};if(f.c==="river")o.c="river";
        S.forEach((p,i)=>{if(!ok[i]||o.s.has(i)||buiten(p,wa?100:0))return;if(wa?lijn(p,100)<100:inP(p,f.g))o.s.add(i)});continue}
      if(f.l==="water_name"){if(/bay|ocean|sea|strait/.test(f.c))continue;let z=1e9,at=0,h=0;S.forEach((p,i)=>{if(!ok[i]||buiten(p,300))return;const m=f.ty===3&&inP(p,f.g)?0:lijn(p,300);if(m<300)h++;if(m<z){z=m;at=D[i]}});
        const groot=f.ty===2||f.ty===3&&(a1-a0)*111320>400;if(z<(groot?300:120))put(n,"water",(groot?7.5:5)+Math.min(1.5,h/25)+lang-z/300,at,{m:z,meer:1});continue}
      let w=0,m=0,t="";const c=f.c,s=f.s||"";
      if(f.l==="mountain_peak"){if(/^(peak|volcano)$/.test(c)){w=7.4;m=90;t="top"}else if(c==="saddle"){w=6;m=80;t="col"}else if(/ridge|arete/.test(c)){w=6.3;m=120;t="top"}else if(c==="rots"){w=5.5;m=80;t="rots"}}
      else if(f.l==="poi"){if(c==="waterval"||VAL.test(raw)&&(c==="attraction"||s==="viewpoint")){w=8.6;m=130;t="val"}else if(c==="castle"){w=s==="castle"||/burg|kasteel|ch[âa]teau|castle|castel|zamek|hrad|ru[iï]n/i.test(raw)?7.6:5;m=170;t="burcht"}else if(s==="viewpoint"){w=5.3;m=90;t="zicht"}else if(s==="attraction"){w=4;m=60;t="plek"}else if(s==="alpine_hut"){w=5.2;m=110;t="hut"}else if(c==="place_of_worship"&&/chap|kapel|ermita|kluis|cappella|kapl/i.test(raw)){w=2.8;m=60;t="kapel"}}
      if(f.l==="poi"&&c==="park"&&s==="park"){w=3.6;m=60;t="natuur"}
      else if(f.l==="place"&&/village|hamlet/.test(c)&&!/(straat|laan|weg|dreef|stra[ßs]s?e|steenweg|gata|street|road)$|^(rue|chemin|avenue|route|calle|via) /i.test(raw)){w=c==="village"?3.7:3.2;m=300;t="dorp"}
      if(!w)continue;let z=1e9,at=0;for(let i=0;i<S.length;i++)if(ok[i]){const q=hv(S[i],q0);if(q<z){z=q;at=D[i]}}if(z<=m*X)put(n,t,w+lang-z/(m*X),at,{m:z,s,...(f.z?{z:f.z}:{})})}
    for(const o of Object.values(L)){const fr=o.s.size/nOk,m=o.s.size*40,A=[...o.s];if(!m)continue;const at=D[A[A.length>>1]];
      if(o.l==="waterway"){if(m>=600/X||fr>.1/X)put(o.n,"water",(o.c==="river"?4.7:3.2)+4.2*Math.min(1,fr*1.4)+o.lang,at)}
      else if(fr>=(o.l==="bos"?.15:.25)/X)put(o.n,"natuur",3+3.8*fr+o.lang,at)}
    const A=[...C.values()];/* de hoogste top op de route is de naam waard, de kleinere ernaast minder */const Z=A.filter(x=>x.t==="top"&&x.z).sort((a,b)=>b.z-a.z);if(Z[0])Z[0].w+=1.6;
    return{A:A.sort((a,b)=>b.w-a.w),d}}
  // plaatsnaam van de start: dorp of stad, nooit een gehucht of straat
  function plaats(p,F){let b=null;for(const f of F)if(f.l==="place"&&/^(village|town|city)$/.test(f.c)&&f.g[0]&&f.g[0][0]){const m=hv(p,f.g[0][0])-(f.c==="town"?1200:f.c==="city"?2000:0);if(!b||m<b.m)b={m,n:f.n}}return b&&b.m<25e3?b.n.split(/ \/ | - /)[0]:""}
  // alle bruikbare naamparen, beste eerst: [["Warche","Mont"],["Warche"],…]
  function paren(T,F,o={}){const pn=o.plaats!=null?o.plaats:plaats(T[0],F),U=[];let{A}=plekken(T,F,o);if(!A.some(x=>lc(x.n)!==lc(pn||"")))A=plekken(T,F,{...o,ruim:1}).A;
    for(const x of A){if(pn&&(lc(x.n)===lc(pn)||x.t==="dorp"&&zelfde(x.n,pn)))continue;if(!U.some(y=>zelfde(y.n,x.n)))U.push(x);if(U.length>9)break}
    const P=[];for(let i=0;i<U.length;i++)for(let j=i+1;j<U.length;j++)P.push({p:[U[i].n,U[j].n],w:U[i].w*1.4+U[j].w-(U[i].t===U[j].t&&U[i].t!=="top"?1.5:0)-(U[i].n.length+U[j].n.length>34?3:0)});
    if(U[0]&&!P.length)P.push({p:[U[0].n],w:0});
    return{plaats:pn,U,P:P.sort((a,b)=>b.w-a.w).map(x=>x.p)}}
  // eerste paar dat nog niet gebruikt is
  function kies(R,bezet=new Set){const k=p=>[...p].map(lc).sort().join("|");for(const p of R.P)if(!bezet.has(k(p)))return{p,k:k(p)};
    if(R.U[0]&&R.plaats){const p=[R.U[0].n,R.plaats];if(!zelfde(...p)&&!bezet.has(k(p)))return{p,k:k(p)}}return R.P[0]?{p:R.P[0],k:k(R.P[0]),dub:1}:null}
  return{plekken,plaats,paren,kies,clean,hv}
}
if(typeof module!=="undefined"&&module.exports)module.exports=naamCore;
