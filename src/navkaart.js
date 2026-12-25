// Kaart tijdens het navigeren (Jonah, 25/12: "uitzoeken waar je beter loopt is moeilijker dan op Garmin").
// Een eigen, rustige kaartstijl op dezelfde kaartgegevens: paden springen eruit, straten staan stil op de achtergrond, geen parkings en
// bushaltes. Werkt ook op de bewaarde offline kaart. "licht" is gemaakt om buiten in de zon te lezen, "donker" voor de avond.
const NKP={
  licht:{bg:"#f7f4e8",bos:"#cfe3b4",gras:"#e6efcf",woon:"#ebe5da",rots:"#e2ddd2",ijs:"#e6f2f7",water:"#6fb4e8",beek:"#1f78c1",waterT:"#0f5594",huis:"#c9beae",
    straat:"#ffffff",straatR:"#857d70",groot:"#ffc933",grootR:"#3d2f0a",spoor:"#9a958a",pad:"#4a2508",padR:"#fffdf5",bosweg:"#6f5237",boswegR:"#fffdf5",verhard:"#8d8578",prive:"#b3aa9b",
    tekst:"#2a2a24",halo:"#fffdf5",lijn:"#a97a3f",lijnO:[.9,.5],lijnT:"#80551f",hs:["#4f4426","#ffffff",.45],
    route:"#ee5a12",routeR:"#3b1400",rand:"#ffffff",later:"#f3935f",laterR:"#8a3a12",klaar:"#d9a184",echt:"#5a6880",echtR:"#ffffff",terug:"#0b57d0",terugR:"#ffffff",om:"#b3128f",omR:"#ffffff"},
  donker:{bg:"#1a1f1c",bos:"#26382c",gras:"#212b25",woon:"#262a28",rots:"#2b2e2c",ijs:"#5f7480",water:"#1f506f",beek:"#4ea6dd",waterT:"#8fd0f7",huis:"#363c39",
    straat:"#59605b",straatR:"#121513",groot:"#c9a94a",grootR:"#121513",spoor:"#4b514d",pad:"#ffffff",padR:"#0a0d0b",bosweg:"#ffd98a",boswegR:"#0a0d0b",verhard:"#7f8781",prive:"#5b625d",
    tekst:"#e3e6e0",halo:"#121513",lijn:"#b08d5a",lijnO:[.7,.35],lijnT:"#d8b684",hs:["#000000","#a8c2ae",.4],
    route:"#ff7a35",routeR:"#0c0f0d",rand:"#f4efe6",later:"#a9603c",laterR:"#0c0f0d",klaar:"#5e4335",echt:"#9fb0bd",echtR:"#0c0f0d",terug:"#58b7ff",terugR:"#0c0f0d",om:"#ff7be0",omR:"#0c0f0d"}};
function nkStijl(st,k,o={}){const P=NKP[k]||NKP.licht,src=Object.keys(st.sources).find(q=>st.sources[q].type==="vector"),V=st.sources[src],
    z=(...a)=>["interpolate",["exponential",1.5],["zoom"],...a],zl=(...a)=>["interpolate",["linear"],["zoom"],...a],c=["get","class"],is=(...a)=>["in",c,["literal",a]],font=["Noto Sans Regular"],
    F=(id,sl,col,filter,x)=>({id,type:"fill",source:src,"source-layer":sl,...(filter?{filter}:{}),paint:{"fill-color":col,"fill-antialias":false,...x}}),
    R=(id,filter,col,w,x,m=12)=>({id,type:"line",source:src,"source-layer":"transportation",minzoom:m,filter,layout:{"line-cap":x&&x["line-dasharray"]?"butt":"round","line-join":"round"},paint:{"line-color":col,"line-width":w,...x}}),
    // verboden of privé: wel tonen, maar bleek. Zo kies je er geen omweg over
    dicht=["all",["in",["get","access"],["literal",["no","private"]]],["!",["in",["coalesce",["get","foot"],""],["literal",["yes","designated","permissive"]]]]],vrij=["!",dicht],
    verhard=["any",["==",["get","surface"],"paved"],["all",["in",["get","subclass"],["literal",["footway","cycleway","pedestrian","steps","platform","corridor"]]],["!=",["get","surface"],"unpaved"]]],
    pad=["all",is("path"),["!",verhard]],voet=["all",is("path"),verhard],en=(...a)=>["all",...a],hard=["==",["get","surface"],"paved"],track=en(is("track"),["!",hard]),
    groot=is("motorway","trunk","primary","secondary","tertiary"),klein=["any",is("minor"),en(is("track"),hard)],smal=is("service");
  const S={version:8,sources:{[src]:V},glyphs:st.glyphs||"https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",...(st.sprite?{sprite:st.sprite}:{}),layers:[{id:"bg",type:"background",paint:{"background-color":P.bg}},
    F("gras","landcover",P.gras,is("grass","farmland")),F("rots","landcover",P.rots,is("rock","sand")),F("ijs","landcover",P.ijs,is("ice")),F("woon","landuse",P.woon,is("residential","industrial","commercial","retail")),F("bos","landcover",P.bos,is("wood"))]};
  const L=S.layers;
  if(!o.off&&typeof DEMURL!=="undefined"){S.sources.dem={type:"raster-dem",tiles:[DEMURL],encoding:"terrarium",tileSize:256,maxzoom:13};
    L.push({id:"hs",type:"hillshade",source:"dem",paint:{"hillshade-shadow-color":P.hs[0],"hillshade-highlight-color":P.hs[1],"hillshade-accent-color":P.hs[0],"hillshade-exaggeration":P.hs[2]}});
    if(o.ct){S.sources.ct={type:"vector",tiles:[o.ct],maxzoom:15};L.push({id:"ct",type:"line",source:"ct","source-layer":"c",minzoom:12,paint:{"line-color":P.lijn,"line-opacity":["match",["get","l"],1,P.lijnO[0],P.lijnO[1]],"line-width":["match",["get","l"],1,1.3,.7]}})}}
  L.push(F("water","water",P.water),{id:"beek",type:"line",source:src,"source-layer":"waterway",filter:["!=",["get","brunnel"],"tunnel"],layout:{"line-cap":"round","line-join":"round"},paint:{"line-color":P.beek,"line-width":["interpolate",["exponential",1.5],["zoom"],12,["match",c,"river",2,1],15,["match",c,"river",4,2],18,["match",c,"river",9,4.5]]}},
    F("huis","building",P.huis,null,{"fill-opacity":zl(13.5,0,14.5,1)}),
    {...R("spoor",is("rail"),P.spoor,z(12,.8,17,2.4),{"line-dasharray":[4,2]})},
    // brug: een donkere rand, zodat je ziet waar je over het water kan
    R("brug",["==",["get","brunnel"],"bridge"],P.straatR,z(13,3.5,15,8,18,19),{"line-dasharray":[100,1]},13),
    // Vier soorten weg, meteen uit elkaar te houden (Jonah, 25/12: "onderscheid tussen grote en kleine wegen"). Niet enkel in kleur maar ook in
    // breedte en vorm, dus ook leesbaar als je kleuren minder ziet: grote weg = brede gele band met donkere rand, kleine weg = smalle witte met
    // grijze rand, bosweg = volle bruine lijn, smal pad = donkere streepjes. nkUitleg() toont dezelfde vier.
    R("w-kr",klein,P.straatR,z(12,.7,14,2,15,4,16,6,18,12)),R("w-ks",smal,P.straatR,z(13,.5,15,1.8,18,7),null,13.5),R("w-gr",groot,P.grootR,z(9,1.6,12,4,14,6.5,15,9,16,12,18,24),null,8),
    R("w-k",klein,P.straat,z(12,.2,14,1,15,2.6,16,4.4,18,10)),R("w-s",smal,P.straat,z(13,.1,15,.8,18,5.4),null,13.5),R("w-g",groot,P.groot,z(9,.9,12,2.6,14,4.6,15,6.6,16,9.2,18,20),null,8),
    R("voet",en(voet,vrij),P.verhard,zl(13,.7,17,2),{"line-dasharray":[2,1.5]},13.5),
    R("dicht",en(is("path","track"),dicht),P.prive,zl(13,.7,17,1.8),{"line-dasharray":[1,2.5]},13),
    R("tr-r",en(track,vrij),P.boswegR,zl(12,2.4,14,5,17,8)),R("tr",en(track,vrij),P.bosweg,zl(12,1.2,14,2.8,17,4.6)),
    R("p-r",en(pad,vrij),P.padR,zl(12,1.6,14,3.4,17,5.6),{"line-opacity":.9}),R("p",en(pad,vrij),P.pad,zl(12,.8,14,1.5,17,2.5),{"line-dasharray":[2.6,1.7]}));
  const T=(id,sl,x)=>({id,type:"symbol",source:src,"source-layer":sl,...x,layout:{"text-font":font,"text-field":o.naam||["get","name"],...x.layout},paint:{"text-color":P.tekst,"text-halo-color":P.halo,"text-halo-width":1.8,...x.paint}});
  // Namen en herkenningspunten. Jonah kijkt buiten eerst naar wegen, hoogte en water (25/12), dan pas naar gebouwen en borden: wat onderaan
  // in deze lijst staat krijgt voorrang als er geen plaats is. Niets mag over iets anders komen, dus wat niet past blijft weg.
  const naam=o.naam||["get","name"],it=["Noto Sans Italic"];
  if(S.sprite)L.push(T("n-punt","poi",{minzoom:14.5,filter:["any",["in",["get","subclass"],["literal",["guidepost","shelter","camp_site","cemetery","monument","castle","ruins","attraction","museum","information"]]],["==",c,"place_of_worship"],["==",c,"castle"]],
    layout:{"icon-image":["match",c,"place_of_worship","place_of_worship_11","shelter","shelter_11","campsite","campsite_11","cemetery","cemetery_11","monument","monument_11","castle","castle_11","information","information_11","museum","museum_11","attraction_11"],"icon-size":1.15,"text-field":["step",["zoom"],"",15.5,naam],"text-size":11.5,"text-anchor":"top","text-offset":[0,.8],"text-optional":true,"text-max-width":8,"symbol-sort-key":["match",["get","subclass"],"guidepost",2,1]}}));
  L.push(T("n-w","transportation_name",{minzoom:14.5,filter:is("minor","service","track","path"),layout:{"symbol-placement":"line","symbol-spacing":450,"text-size":zl(14.5,11,17,13)},paint:{"text-opacity":.9}}),
    T("n-pl","place",{minzoom:8,filter:is("town","village","hamlet","suburb","city","isolated_dwelling"),layout:{"text-font":["Noto Sans Bold"],"text-size":zl(10,12,15,15),"text-max-width":8}}));
  if(S.sources.ct)L.push({id:"ctl",type:"symbol",source:"ct","source-layer":"c",minzoom:13,filter:[">",["get","l"],0],layout:{"symbol-placement":"line","symbol-spacing":220,"text-size":12,"text-field":["concat",["number-format",["get","e"],{}]," m"],"text-font":font},paint:{"text-color":P.lijnT,"text-halo-color":P.halo,"text-halo-width":1.8}});
  L.push(T("n-top","mountain_peak",{minzoom:12,filter:["any",["has","name"],["has","ele"]],layout:{...(S.sprite?{"icon-image":"mountain_11"}:{}),"text-size":12.5,"text-anchor":"top","text-offset":[0,.7],"text-field":["case",["has","ele"],["concat",["coalesce",["get","name"],""]," ",["to-string",["get","ele"]]," m"],naam]}}),
    T("n-beek","waterway",{minzoom:12.5,filter:["has","name"],layout:{"symbol-placement":"line","symbol-spacing":300,"text-size":zl(13,11.5,17,14),"text-font":it},paint:{"text-color":P.waterT}}),
    T("n-meer","water_name",{minzoom:11,layout:{"text-size":13,"text-font":it,"text-max-width":7},paint:{"text-color":P.waterT}}),
    T("n-g","transportation_name",{minzoom:12.5,filter:is("motorway","trunk","primary","secondary","tertiary"),layout:{"symbol-placement":"line","symbol-spacing":350,"text-size":zl(13,11.5,17,14),"text-font":["Noto Sans Bold"],"text-field":["case",["all",["has","ref"],["has","name"]],["concat",["get","ref"],"  ",["get","name"]],["has","ref"],["get","ref"],naam]}}));
  return S}
// ---- keuze van de kaart, en de lijnen erop ----
const NK={k:"licht",ct:store.get("nav.lijnen",true)};
// Jonah koos op 25/12 "licht met hoogtelijnen". Donker bestaat al (nav.kaart = "donker"), nog zonder knop.
function nkKies(){const w=store.get("nav.kaart",null);NK.k=NKP[w]?w:"licht"}
const nkAan=m=>m&&m._loop&&baseMode!=="sat"?NK.k:null,nkP=()=>NKP[nkAan(nmap)||"donker"];
const nkCt=()=>NK.ct&&ctSrc?ctSrc.contourProtocolUrl({thresholds:{12:[20,100],13:[20,100],14:[10,50],15:[10,50]},contourLayer:"c",elevationKey:"e",levelKey:"l"}):null;
// In één seconde zien waar je heen moet (Jonah, 25/12, liep op een splitsing verkeerd: "ik moet 3 dubbel kijken voordat ik besef dat ik de oranje
// route moet volgen"). Van onder naar boven: wat voorbij is (dun en bleek), je echte spoor (dun, grijs), wat later komt (smaller en lichter), de
// eerstvolgende honderden meters (breed en fel) en op de volgende bocht een witte pijl die het pad volgt. Kom je twee keer op hetzelfde pad, dan
// ligt wat je nu moet volgen dus altijd bovenaan.
const NKN=.35;// km fel voor je uit
function nkStuk(ll,km,a,b){/* de route van km a tot km b */const op=k=>{let i=km.findIndex(q=>q>=k);if(i<0)i=km.length-1;if(!i)return ll[0];const f=(k-km[i-1])/((km[i]-km[i-1])||1),A=ll[i-1],B=ll[i];return[A[0]+(B[0]-A[0])*f,A[1]+(B[1]-A[1])*f]};
  a=Math.max(0,a);b=Math.min(km[km.length-1],b);if(!(b>a))return[];return[op(a),...ll.filter((q,i)=>km[i]>a&&km[i]<b),op(b)]}
function nkRoute(m,ll){for(const[k,z]of[["nk1",390],["nk2",395],["nk3",405],["nk4",410]])if(!m.getPane(k)){const e=m.createPane(k);e.style.zIndex=z;e.style.pointerEvents="none"}
  const P=nkP(),l=(w,c,x)=>L.polyline(ll,{interactive:false,color:c,weight:w,...x}).addTo(m),A=l(3.5,P.klaar,{pane:"nk1",opacity:.9}),B=[l(7,P.laterR,{opacity:.75}),l(4.5,P.later)],C=[l(17,P.rand,{pane:"nk3",opacity:.95}),l(13.5,P.routeR,{pane:"nk3"}),l(9.5,P.route,{pane:"nk3"})],D=[l(8.5,P.routeR,{pane:"nk4",lineCap:"butt"}),l(5,"#ffffff",{pane:"nk4",lineCap:"butt"})],kop=L.marker(ll[0],{interactive:false,keyboard:false,zIndexOffset:-400,icon:L.divIcon({className:"",html:"",iconSize:[26,26],iconAnchor:[13,13]})});
  let v=null;const bocht=()=>{/* pijl op de kaart zelf: van net voor tot net na de bocht, even groot op elke zoom, nooit tot voorbij de bocht erna */const t=v&&v.t,z=m.getZoom();if(!t||z<14.5){D.forEach(x=>x.setLatLngs([]));kop.remove();return null}
    const px=40075016.686*Math.cos(ll[0][0]*Math.PI/180)/2**(z+8)/1000,D1=v.km[v.km.length-1],max=Math.min(D1,t.na?(t.km+t.na)/2:1e9,t.km+px*90),op=k=>nkStuk(v.ll,v.km,k,D1)[0]||v.ll[v.ll.length-1],ri=(p,q)=>Math.atan2((q[1]-p[1])*Math.cos(p[0]*Math.PI/180),q[0]-p[0])*180/Math.PI;
    // de punt komt op een recht stuk, nooit in een knik: daar kan je niet zien welke kant ze op wijst
    let b=0,h=0,best=1e9;for(let k=t.km+px*40;;k+=px*5){const e=Math.min(k,max),p=op(e-px*20),m0=op(e-px*8),q=op(e),n=op(Math.min(D1,e+px*12)),r=ri(p,q),af=Math.max(...[ri(p,m0),ri(m0,q),e+px*4<D1?ri(q,n):r].map(x=>Math.abs((x-r+540)%360-180)));if(af<best-1){best=af;b=e;h=r}if(best<14||k>=max)break}
    const a=Math.max(v.k,t.km-px*30),q=nkStuk(v.ll,v.km,a,b-px*9);if(q.length<2||b-t.km<px*10){D.forEach(x=>x.setLatLngs([]));kop.remove();return null}
    if(best>25)h=ri(op(b-px*7),op(b));/* enkel korte knikken achter elkaar: dan telt het laatste stukje */D.forEach(x=>x.setLatLngs(q));R.kop={h,k:b};
    kop.setLatLng(op(b)).addTo(m);kop._icon.innerHTML=`<svg class="nkb" viewBox="0 0 26 26" style="transform:rotate(${h.toFixed(0)}deg)"><path d="M13 1L22 23L13 18.5L4 23Z" fill="#fff" stroke="${P.routeR}" stroke-width="2" stroke-linejoin="round"/></svg>`;return[a-px*14,b+px*24]};
  const R={boven:C[2],vrij:null,zet:q=>{ll=q;v=null;[A,...B].forEach(x=>x.setLatLngs(q));/* fel is enkel voor wat meteen voor je ligt */[...C,...D].forEach(x=>x.setLatLngs([]));kop.remove()},rest:(n,f)=>{/* de eerstvolgende bocht, ook als je er net voorbij bent zonder af te slaan */
      const T=n.finished?[]:n.turns,i=T.findIndex(t=>t.km>n.k-.012),t=i<0||T[i].km-n.k>1?null:{km:T[i].km,na:T[i+1]&&T[i+1].km},e=Math.max(n.k+NKN,t&&t.km-n.k<.6?t.km+.12:0);
      v={k:n.k,t,ll:n.ll,km:n.km};const D1=n.km[n.km.length-1],x=nkStuk(n.ll,n.km,n.k,e),y=nkStuk(n.ll,n.km,e,D1);if(x.length)x[0]=f;C.forEach(q=>q.setLatLngs(x.length?x:[f,f]));B.forEach(q=>q.setLatLngs(y));R.vrij=bocht()}};
  m.on("zoomend",()=>{R.vrij=bocht()});R.zet(ll);return R}
// Witte pijlen met een donkere rand op de route, op elke zoom ongeveer even ver uit elkaar op het scherm; enkel wat in beeld is wordt getekend
function nkPijlen(m,trk,km){const g=L.layerGroup().addTo(m);let sig="";let van=-1,vrij=null;const D=km[km.length-1]||0,upd=()=>{if(!m._loaded||!m._mapPane)return;const z=m.getZoom();if(z<13){g.clearLayers();sig="";return}
    const c=m.getCenter(),mpp=40075016.686*Math.cos(c.lat*Math.PI/180)/2**(z+8),st=2**Math.round(Math.log2(95*mpp/1000/.025))*.025,b=m.getBounds().pad(.25),I=[];let i=1;
    for(let k=st/2;k<D;k+=st){while(i<km.length-1&&km[i]<k)i++;const a=trk[i-1],e=trk[i],f=(k-km[i-1])/((km[i]-km[i-1])||1),la=a[0]+(e[0]-a[0])*f,lo=a[1]+(e[1]-a[1])*f;if(k>van+.012&&!(vrij&&k>vrij[0]&&k<vrij[1])&&b.contains([la,lo]))I.push([la,lo,Math.atan2((e[1]-a[1])*Math.cos(la*Math.PI/180),e[0]-a[0])*180/Math.PI,k])}
    const s=st+"|"+I.map(q=>q[3].toFixed(3)+(q[3]>van+NKN?"v":"")).join();if(s===sig)return;sig=s;g.clearLayers();I.forEach(q=>L.marker([q[0],q[1]],{interactive:false,keyboard:false,zIndexOffset:-500,icon:L.divIcon({className:"",html:`<svg class="rarr nkp${q[3]>van+NKN?" ver":""}" viewBox="0 0 20 20" style="transform:rotate(${q[2].toFixed(0)}deg)"><path d="M10 3l7 9-2.6 3L10 9.6 5.6 15 3 12z" fill="#fff" stroke="#1a120c" stroke-width="1.6" stroke-linejoin="round"/></svg>`,iconSize:[20,20],iconAnchor:[10,10]})}).addTo(g))};
  m.on("moveend zoomend",upd);upd();g.van=(k,w)=>{/* wat voorbij is, heeft geen pijl meer nodig */const s=w?w.map(q=>q.toFixed(2)).join():"";if(Math.abs(k-van)>.008||s!==g.w){van=k;vrij=w;g.w=s;upd()}};g.kill=()=>{m.off("moveend zoomend",upd);m.removeLayer(g)};return g}
// Wat je echt liep, naast de geplande route (Jonah, 25/12). In stukken van 150 punten: enkel het laatste stuk groeit, dus ook na uren blijft het licht.
// Na een pauze of een herstart begint een nieuw stuk, zonder rechte lijn ertussen.
function nkSpoor(m){const P=nkP(),S={o:null,n:0,a:[],g:L.layerGroup().addTo(m),lijn(w){return L.polyline([],{interactive:false,pane:"nk2",color:w?P.echtR:P.echt,weight:w?5:2.5,opacity:w?.7:1,smoothFactor:1.2}).addTo(S.g)}};
  const nieuw=()=>{S.a=[];S.w=S.lijn(1);S.l=S.lijn(0)},toon=()=>{S.w.setLatLngs(S.a);S.l.setLatLngs(S.a)};
  // Liep je op de route, dan ligt je spoor op de lijn van de route: één rustige lijn. Pas als je er echt van af ging (meer dan 20 m) zie je je eigen lijn.
  let R=null,i0=0,uit=0;const op=(i,q)=>{const L0=R.ll,c=Math.cos(q[0]*Math.PI/180),A=L0[i-1],B=L0[i],dx=(B[1]-A[1])*c,dy=B[0]-A[0],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((q[1]-A[1])*c*dx+(q[0]-A[0])*dy)/l)):0,p=[A[0]+dy*t,A[1]+(B[1]-A[1])*t];return{p,i,d:Math.hypot((q[1]-p[1])*c,q[0]-p[0])*111.2}},
    zoek=(q,a,b)=>{let z=null;for(let i=Math.max(1,a);i<=Math.min(R.ll.length-1,b);i++){const x=op(i,q);if(!z||x.d<z.d-1e-6)z=x}return z},
    leg=q=>{/* geeft de punten om te tekenen */if(!R)return[q];let z=zoek(q,i0-3,i0+12);const gr=uit?.012:.02;if(!z||z.d>gr)z=zoek(q,1,1e9);if(!z||z.d>gr){uit=1;return[q]}
      const T=[];if(!uit&&S.a.length&&z.i!==i0&&Math.abs(z.i-i0)<=12&&Math.abs(R.km[z.i]-R.km[i0])<.15){if(z.i>i0)for(let i=i0;i<z.i;i++)T.push(R.ll[i]);else for(let i=i0-1;i>=z.i;i--)T.push(R.ll[i])}i0=z.i;uit=0;T.push(z.p);return T};
  S.bij=(o,pt,n)=>{if(!o||!o.pts)return;if(n&&(!R||R.ll!==n.ll)){R={ll:n.ll,km:n.km};S.o=null}if(S.o!==o.id||S.n>o.pts.length){S.o=o.id;S.n=0;i0=0;uit=0;S.g.clearLayers();nieuw()}
    const gi=new Set(o.gi||[]);let ch=0;for(;S.n<o.pts.length;S.n++){const q=o.pts[S.n],l=[q[0],q[1]];if(gi.has(S.n)&&S.a.length){toon();nieuw()}else if(S.a.length>=150){toon();const v=S.a[S.a.length-1];nieuw();S.a.push(v)}S.a.push(...leg(l));ch=1}
    /* tot aan je stip, ook als dat laatste punt niet in de opname kwam */if(pt&&S.a.length&&hav(S.a[S.a.length-1],pt)<.04){const i1=i0,u1=uit,e=leg(pt);i0=i1;uit=u1;S.w.setLatLngs([...S.a,...e]);S.l.setLatLngs([...S.a,...e])}else if(ch)toon()};
  S.weg=()=>m.removeLayer(S.g);nieuw();return S}
// ---- pad geblokkeerd: een omweg over bestaande paden (Jonah, 25/12, na een obstakel op zijn route) ----
const OMW={n:null,x:null,g:null,mijd:[]};
const omM=m=>Math.abs(m)<1000?Math.round(Math.abs(m)/10)*10+" m":nf(Math.abs(m)/1000)+" km";
function omKaart(h){const c=$("nomw");c.hidden=!h;c.innerHTML=h||"";/* een korte melding die er al stond, schuift opzij */const t=$("toast");if(h&&t.classList.contains("on"))toastSpot(t)}
function omWeg(){OMW.uit=0;OMW.soort="";OMW.n=OMW.x=null;OMW.mijd=[];clearTimeout(OMW.t);if(OMW.g){OMW.g.remove();OMW.g=null}omKaart("")}
// de omweg past boven het kaartje
const omPad=()=>{const p=navPad(30);const h=$("nomw").offsetHeight+10;if(KO.on)["paddingTopLeft","paddingBottomRight"].forEach(k=>p[k]=p[k].map(v=>v+h*.45));else p.paddingBottomRight[1]+=h;return p};
// knop enkel tonen als je echt aan het navigeren bent
function omKnop(){const n=nav;$("npad").hidden=!(n&&n.mode==="run"&&!n.finished&&!n.demo)}
async function omZoek(){const n=nav;if(!n||!n.pt||n.mode!=="run"||n.finished)return;OMW.uit=0;OMW.soort="omweg";clearTimeout(OMW.t);OMW.n=n;const pt=n.pt,k=n.k,my=OMW.my=(OMW.my||0)+1,oud=()=>nav!==n||OMW.my!==my||OMW.n!==n;
  omKaart('<b>Omweg zoeken…</b><small>Enkel over paden die op de kaart staan.</small>');
  let r=null,K=[];for(const mx of[5,2.5]){const P=n.ll.filter((q,i)=>n.km[i]>=k-.4&&n.km[i]<=k+mx);K=padBox([pt,...P],.7);if(K.length<=36){r={mx};break}}
  if(r){if(!await padLoad(K,9000)){if(oud())return;omKaart(`<b>Omweg zoeken lukt nu niet</b><small>${navigator.onLine?"De kaart laadt niet. Probeer het zo nog eens.":"Je hebt geen bereik en deze streek staat niet offline op je telefoon."}</small><div><button data-o="weer" class="btn p">Opnieuw</button><button data-o="weg0" class="btn s">Sluit</button></div>`);return}
    r=await padAsk("omweg",[K,pt,n.ll,n.km,k,{mijd:OMW.mijd,max:r.mx}])}
  if(oud())return;if(OMW.g){OMW.g.remove();OMW.g=null}
  if(!r||r.no||!r.pts||r.pts.length<2){OMW.x=null;omKaart(`<b>${OMW.mijd.length?"Geen andere omweg gevonden":"Geen omweg gevonden"}</b><small>We vinden geen pad dat verderop weer op je route uitkomt. Terug langs waar je kwam is het zekerst.</small><div><button data-o="weg0" class="btn s">Sluit</button></div>`);return}
  OMW.x={...r,k,pt};const P=nkP(),ll=[pt,...r.pts],f={interactive:false};OMW.g=L.layerGroup([L.polyline(ll,{...f,color:P.omR,weight:10}),L.polyline(ll,{...f,color:P.om,weight:6}),L.marker(r.dicht,{...f,icon:L.divIcon({className:"",html:'<div class="omx">✕</div>',iconSize:[26,26],iconAnchor:[13,13]})})]).addTo(nmap);
  const extra=r.len-(r.k2-k)*1000,toon=up=>{omKaart(`<b>${esc(`Omweg van ${omM(r.len)}`)}</b><small>${[Math.abs(extra)<40?"Even lang als je route":extra>0?`${omM(extra)} langer dan je route`:`${omM(extra)} korter dan je route`,...(up!=null?[`${up} m klimmen`]:[]),`${Math.round(r.u*100)}% onverhard`,`terug op de route bij km ${nf(r.k2)}`].map(t=>`<span>${t}</span>`).join(" · ")}</small><div><button data-o="ja" class="btn p">Neem deze omweg</button><button data-o="ander" class="btn s">Andere</button><button data-o="weg0" class="btn s">Sluit</button></div>`)};
  toon(null);navCtr(false);n.tik=Date.now()+6e4;/* de kaart blijft op de omweg staan terwijl je kiest */setTimeout(()=>{if(!oud())nmap.fitBounds(L.latLngBounds(ll),{...omPad(),maxZoom:17,animate:false})},50);
  say(`Omweg van ${r.len<1000?Math.round(r.len/10)*10+" meter":nf(r.len/1000)+" kilometer"} gevonden. Kijk op je scherm.`);
  demSet(r.pts).then(el=>{if(!el||oud()||!OMW.x)return;OMW.x.el=1;toon(Math.round(eleCalc(r.pts,...el).up))}).catch(()=>{})}
// de route van de navigatie vervangen door een nieuwe lijn (omweg, of dezelfde omweg na een herstart van de app)
function navZet(n,trk,km,k,rest){const q={...n.r,trk,km,d:km[km.length-1],_osm:null,omw:1,...rest};n.r=q;n.ll=trk.map(p=>[p[0],p[1]]);n.p=trk.map(p=>p[2]);n.km=km;n.D=q.d;n.cls=climbs(q);n.turns=navTurns(q);n.turns.forEach(t=>t.u=1);navForks(n);n.said={};n.na=n.lk=null;n.af=null;n.alt=null;n.zij=null;n.off=0;n.wasOff=false;if(n.back){n.back.line.remove();n.back=null}
  n.k=k;n.i=Math.max(0,km.findIndex(z=>z>=k));try{n.arr.kill()}catch{}n.arr=nkPijlen(nmap,trk,km);n.lijn.zet(n.ll);store.set("nav.omw",{id:n.r0.id,t:n.omT=n.omT||Date.now(),flip:!!n.flip,trk:trk.map(p=>[p[0],p[1],p[2]])});if(nav===n)navPaint(n)}
function omNeem(zelf){const n=OMW.n,x=OMW.x;if(!n||!x||nav!==n)return;const T=n.r.trk,km=n.km,i=km.findIndex(z=>z>x.k),j=km.findIndex(z=>z>x.k2+.002),z=(q,b)=>{const a=T[b-1],e=T[b];return a[2]==null||e[2]==null?null:a[2]+(e[2]-a[2])*Math.max(0,Math.min(1,(q-km[b-1])/((km[b]-km[b-1])||1)))};
  const i1=i<0?T.length:i,voor=T.slice(0,Math.max(1,i1)),na=j<0?[]:T.slice(j),za=z(x.k,Math.max(1,Math.min(T.length-1,i1))),zb=z(x.k2,Math.max(1,j<0?T.length-1:j)),m=x.pts.length+(x.aan||[]).length-1;
  // hoogte onbekend (geen bereik): gelijkmatig tussen begin en einde, nooit een sprong naar nul
  const mid=[...(x.aan||[]),...x.pts].map((p,a)=>[p[0],p[1],p[2]!=null?p[2]:za==null||zb==null?null:za+(zb-za)*a/m]),trk=[...voor,...mid,...na],K=navCum(trk),k=K[voor.length+(x.aan||[]).length];
  if(n.poi)n.poi=n.poi.filter(q=>q.km<=x.k||q.km>=x.k2).map(q=>q.km<=x.k?q:{...q,km:q.km+K[K.length-1]-km[km.length-1]});n.omT=0;navZet(n,trk,K,k);n.kmSaid=Math.floor(k);
  if(x.verder){const nog=x.nog||x.len-(n.vg&&n.vg.gk||0)*1000;omWeg();n.vg={k:"verder"};n.tik=0;navCtr(true);navVolg(n,1);upd();navKeep();beep();say(`${zelf?"Je loopt verder.":"Je gaat verder."} Over ${nog<1000?Math.round(nog/10)*10+" meter":nf(nog/1000)+" kilometer"} ben je weer op de route.`,x.smal>.3?"De staat van het pad is onbekend.":"");return}
  /* begint de omweg met een stuk terug? Dan zeggen we dat, want je kijkt de andere kant op */let t0=0,q=mid[0];for(let a=1;a<mid.length&&t0<.025;a++){t0+=hav(mid[a-1],mid[a]);q=mid[a]}const w=navProj(voor.map(p=>[p[0],p[1]]),km.slice(0,voor.length),q,Math.max(0,x.k-.4),x.k),terug=voor.length>1&&w.d<.012&&x.k-w.k>.012;
  const plek=x.dicht;omWeg();n.tik=0;navCtr(true);navVolg(n,1);upd();navKeep();beep();say(terug?"Omweg gestart. Keer om en volg het oranje spoor.":"Omweg gestart. Volg het oranje spoor.");
  // andere lopers waarschuwen: enkel met een eigen tik, nooit vanzelf
  if(SB_ON&&(sbUser||recOwn()))redenen(n,plek,1);else toast("De omweg staat op je kaart.")}
// Waarom kan je er niet door? Elke knop stuurt meteen, en enkel dan. "Pad bestaat niet meer" (Jonah, 25/12: een pad op de kaart dat in het echt
// onder de takken lag) vermijden we op deze telefoon vanaf nu altijd; voor anderen is één melding een waarschuwing.
const REDEN={boom:["boom",null,"Boom of obstakel"],slecht:["gevaarlijk","Pad in slechte staat","Slechte staat"],weg:["afgesloten","Pad bestaat niet meer","Pad bestaat niet meer"],afgesloten:["afgesloten",null,"Afgesloten"]};
function redenen(n,plek,na){OMW.n=n;OMW.plek=plek;OMW.uit=0;OMW.soort="meld";clearTimeout(OMW.t);omKaart(`<b>${na?"Waarschuw de lopers na jou?":"Wat is er met dit pad?"}</b><small><span>Lopers na jou zien de plek en de dag, niet je naam.</span></small><div class="vier">${Object.entries(REDEN).map(([k,v])=>`<button data-o="${k}" class="btn s">${v[2]}</button>`).join("")}</div><div><button data-o="weg0" class="btn s">${na?"Nee":"Sluit"}</button></div>`);OMW.t=setTimeout(omWeg,9e4)}
// Verdwenen paden: eigen meldingen blijven op de telefoon, die van anderen tellen pas mee vanaf drie lopers op dezelfde plek.
const PADW={t:"Pad bestaat niet meer",ander:[],eigen:()=>store.get("pad.weg",[]),lijst:()=>[...PADW.eigen(),...PADW.ander].map(q=>[q[0],q[1]]),stuur(){if(padWk)padAsk("zetWeg",[PADW.lijst()])},
  bij(p){const L=PADW.eigen();if(!L.some(q=>hav(q,p)<.03))store.set("pad.weg",[...L,[+p[0].toFixed(5),+p[1].toFixed(5),Date.now()]].slice(-300));PADW.stuur()},af(p){store.set("pad.weg",PADW.eigen().filter(q=>hav(q,p)>.06));PADW.stuur()},
  sync(M){const P=[];for(const L of Object.values(M||{}))for(const x of L)if(x.note===PADW.t&&!BLK?.has(x.user_id)){const p=meldPlek(x);if(p)P.push([...p,x.user_id])}const A=P.filter((p,i)=>new Set(P.filter(q=>hav(p,q)<.04).map(q=>q[2])).size>2&&!P.slice(0,i).some(q=>hav(p,q)<.04)).map(p=>[p[0],p[1]]);if(JSON.stringify(A)!==JSON.stringify(PADW.ander)){PADW.ander=A;PADW.stuur()}}};
const soortVan=x=>x.note===PADW.t?"weg":x.note===REDEN.slecht[1]?"slecht":x.kind,MKS={weg:["🚫","Pad bestaat niet meer","#e5484d"],slecht:["🌿","Pad in slechte staat","#b7791f"]},mkS=k=>MKS[k]||STK[k];
// wat lopers bij deze lijn meldden (eigen melding eerst)
async function padMeld(P,d=.03){const dicht=q=>P.length>1?navProj(P,P.map((_,i)=>i),q,-1,1e9).d<d:hav(P[0],q)<d;if(PADW.eigen().some(dicht))return{k:"weg",zelf:1};const M=await maxWait(statusAll(),2500).catch(()=>null);let b=null;for(const L of Object.values(M||{}))for(const x of L){if(!MELDK.includes(x.kind)||BLK?.has(x.user_id))continue;const p=meldPlek(x);if(p&&dicht(p)){const k=soortVan(x);if(!b||k==="weg"&&b.k!=="weg")b={k,at:x.created_at}}}return b}
// Een melding op een route van Skovra staat op die route, met de km. Op een eigen lus kent niemand anders je route: dan telt de plek zelf ("@lat,lon").
const omPubliek=r=>!r.mine&&!/^p\d/.test(r.id)&&R.some(x=>x.id===r.id);
async function omMeld(soort){const n=OMW.n,p=OMW.plek,Z=REDEN[soort];omWeg();if(!n||!p||!Z)return;const[kind,note]=Z,r=n.r0,u=sbUser?sbUser.id:recOwn();let d;if(soort==="weg")PADW.bij(p);
  if(!SB_ON||!u){toast(soort==="weg"?"Je telefoon vermijdt dit pad vanaf nu. Log in om ook anderen te waarschuwen.":"Log in om andere lopers te waarschuwen.");return}
  const g=omPubliek(r)?navProj(r.trk.map(q=>[q[0],q[1]]),r.km,p,0,r.km[r.km.length-1]):null;if(g&&g.d<.03)d={route_id:r.id,km:+g.k.toFixed(1)};
  else{const o=n.rc&&n.rc.pts[0];if(o&&hav(o,p)<.5){toast("Dit is vlak bij je vertrekpunt. Voor je privacy delen we het niet.");return}d={route_id:`@${p[0].toFixed(5)},${p[1].toFixed(5)}`,km:null}}
  const y=await UIT.now([{id:uitId("s"+soort),t:"route_status",o:"insert",d:{...d,user_id:u,kind,note},ok:"Je melding is doorgestuurd."}]);stAll=null;toast(y?"Bedankt! Wie hier na jou komt, krijgt een seintje.":"Geen bereik. Je melding vertrekt vanzelf zodra er internet is.")}
$("nomw").onclick=e=>{const o=e.target.closest("[data-o]")?.dataset.o;if(!o)return;if(o==="weg0"){if(OMW.soort==="keus"&&nav)nav.vg={k:"terug"};const n=nav,k=OMW.x||OMW.soort==="keus";omWeg();if(n&&k){n.tik=0;navCtr(true);navVolg(n,1)}}else if(o==="ja")omNeem();else if(o==="ander"){OMW.mijd=[...OMW.mijd,...(OMW.x&&OMW.x.E||[])];omZoek()}else if(o==="weer")omZoek();else if(o==="uitleg"){omWeg();nkUitleg()}else if(o==="melddit")redenen(OMW.n||nav,OMW.plek);else if(o==="goed"){PADW.af(OMW.plek);omWeg();toast("Je telefoon gebruikt dit pad weer.")}else omMeld(o)};
$("npad").onclick=()=>{OMW.mijd=[];if(!nav||!nav.pt){toast("Locatie zoeken…");return}omZoek()};
// ---- meldingen van andere lopers op jouw route: icoon op de kaart en een gesproken seintje vooraf ----
const MELDK=["boom","afgesloten","overstroomd","gevaarlijk","werken","jacht"];
function meldPlek(x){const m=/^@(-?[\d.]+),(-?[\d.]+)$/.exec(x.route_id);if(m)return[+m[1],+m[2]];if(x.km==null)return null;const r=R.find(q=>q.id===x.route_id);if(!r||!r.trk||!r.km)return null;const i=r.km.findIndex(k=>k>=+x.km);return i<0?null:[r.trk[i][0],r.trk[i][1]]}
function meldingen(M,ll,km){const O=[];for(const L0 of Object.values(M||{})){L0.forEach((x,i)=>{if(!MELDK.includes(x.kind)||BLK?.has(x.user_id))return;/* daarna weer "goed" gemeld door dezelfde loper of door twee anderen: weg */const g=L0.slice(0,i).filter(q=>q.kind==="goed");if(g.some(q=>q.user_id===x.user_id)||new Set(g.map(q=>q.user_id)).size>1)return;
    const p=meldPlek(x);if(!p||navProj(ll,km,p,0,km[km.length-1]).d>.025||O.some(o=>o.kind===soortVan(x)&&hav(o.p,p)<.06))return;O.push({p,kind:soortVan(x),at:x.created_at})})}return O}
async function navMeld(n){const M=await statusAll().catch(()=>null);if(M)PADW.sync(M);if(nav!==n||!nmap||!M)return;n.meld=meldingen(M,n.r0.trk.map(q=>[q[0],q[1]]),n.r0.km);
  n.meld.forEach(x=>L.marker(x.p,{icon:L.divIcon({className:"",html:`<div class="poipin" style="background:${mkS(x.kind)[2]}">${mkS(x.kind)[0]}</div>`,iconSize:[26,26],iconAnchor:[13,13]})}).bindPopup(`<b>${mkS(x.kind)[1]}</b><br><span>Gemeld door lopers</span> · <span>${ago(x.at)}</span>`).addTo(nmap))}
function meldTik(n){if(!n.meld||n.mode!=="run"||n.finished)return;for(const x of n.meld){if(x.z)continue;const g=navProj(n.ll,n.km,x.p,Math.max(0,n.k-.02),n.k+.16);if(g.d>.03)continue;const m=(g.k-n.k)*1000;if(m<15||m>150||(n.gt||0)<(n.zt||0))continue;x.z=1;const t=mkS(x.kind)[1];n.zt=(n.gt||0)+4500;say(`Let op, over ${Math.round(m/10)*10} meter gemeld door lopers:`,t);notify("Let op verderop",t);toast(tr("Let op verderop")+": "+tr(t));try{navigator.vibrate?.([200,100,200])}catch{}}}
// ---- schaal en "omgeving": even uitzoomen om te zien waar je bent, en vanzelf terug (Jonah, 25/12: "moeilijk om mij te oriënteren") ----
function nkSchaal(){const e=$("nschaal"),m=nmap;if(!m||!m._loaded){e.hidden=true;return}const c=nav&&nav.pt?nav.pt[0]:m.getCenter().lat,mpp=40075016.686*Math.cos(c*Math.PI/180)/2**(m.getZoom()+8),st=[10,20,50,100,200,500,1000,2000,5000,1e4,2e4,5e4,1e5].filter(x=>x/mpp<=96).pop()||10;
  e.hidden=false;e.firstElementChild.style.width=Math.round(st/mpp)+"px";e.lastElementChild.textContent=st<1000?st+" m":st/1000+" km"}
// Uitleg bij de lijnen: tik op de schaal
function nkUitleg(){const n=nav,P=nkP();if(!n)return;if(OMW.uit){omWeg();return}if(!$("nomw").hidden)return;const l=(...a)=>`<svg viewBox="0 0 46 16" aria-hidden="true">${a.map(([c,w,d])=>`<path d="M0 8H46" stroke="${c}" stroke-width="${w}"${d?` stroke-dasharray="${d}"`:""}/>`).join("")}</svg>`,
    r=[[l([P.grootR,11],[P.groot,7.5]),"Grote weg"],[l([P.straatR,6],[P.straat,3.6]),"Kleine weg"],[l([P.bosweg,3.4]),"Bosweg"],[l([P.pad,2.2,"6 4"]),"Smal pad"],[l([P.routeR,11],[P.route,7]),"Nog te lopen"],[l([P.echt,2.6]),"Wat je liep"],[l([P.beek,3]),"Water"],[l([P.lijn,1.4]),"Hoogtelijn"]];
  omKaart(`<b>Wat zie je op de kaart?</b><div class="nkl" style="--kl:${P.bg};--kt:${P.tekst}">${r.map(q=>`<span>${q[0]}<em>${q[1]}</em></span>`).join("")}</div><small><span>Tik op een lijn op de kaart en je ziet wat het is.</span></small><div><button data-o="weg0" class="btn s">Sluit</button></div>`);OMW.uit=1;OMW.t=setTimeout(omWeg,2e4)}
$("nschaal").onclick=nkUitleg;
// de uitleg één keer vanzelf, bij je eerste navigatie (Jonah, 25/12: "wat betekenen die stippellijnen?")
function uitlegEens(m){if(m!==nmap||!nav||nav.demo||store.get("nav.uitleg",0)||!$("nomw").hidden)return;store.set("nav.uitleg",1);nkUitleg()}
// Tik op een lijn op de kaart: wat is het, en wat weten we ervan? Wat niet in de kaart staat, zeggen we ook zo.
async function lijnTik(e){const n=nav,m=nmap,g=m&&m._vecGL&&m._vecGL.getMaplibreMap(),o=e.originalEvent;if(!n||!g||!o||!nkAan(m)||!$("nomw").hidden&&!OMW.uit)return;
  /* met looprichting boven is de kaart gedraaid: de tik eerst terugdraaien */const C=m.getContainer(),R=C.getBoundingClientRect(),h=(KO.on?KO.h:0)*Math.PI/180,x=o.clientX-R.left-R.width/2,y=o.clientY-R.top-R.height/2,ll=m.containerPointToLatLng([x*Math.cos(h)-y*Math.sin(h)+C.offsetWidth/2,x*Math.sin(h)+y*Math.cos(h)+C.offsetHeight/2]),q=[ll.lat,ll.lng],px=40075.016686*Math.cos(q[0]*Math.PI/180)/2**(m.getZoom()+8);
  const op=(L0)=>{const k=L0.map((_,i)=>i);return L0.length>1?navProj(L0,k,q,-1,1e9).d/px:1e9},c=g.project([q[1],q[0]]),L1=["p","p-r","tr","tr-r","voet","dicht","beek","w-g","w-gr","w-k","w-kr","w-s","w-ks","water","ct"].filter(i=>g.getLayer(i));let f=null,t="",w=[],pad=0;
  const vooruit=nkStuk(n.ll,n.km,n.k,n.D);if(op(vooruit)<9)t="Je route";else {/* de lijn die echt het dichtst bij je vinger ligt; een hoogtelijn enkel als er niets anders in de buurt is */let best=16;for(const z of g.queryRenderedFeatures([[c.x-15,c.y-15],[c.x+15,c.y+15]],{layers:L1})){const G=z.geometry,vl=/Polygon/.test(G.type),d=vl?15:Math.min(...(G.type==="LineString"?[G.coordinates]:G.coordinates).map(q=>op(q.map(v=>[v[1],v[0]]))))+(z.layer.id==="ct"?7:0);if(d<best){best=d;f=z}}}
  if(!t&&!f){if(OMW.uit)omWeg();return}
  if(t)w=[`nog ${omM((n.D-n.k)*1000)} te gaan`];else{const P=f.properties,i=f.layer.id,hard=P.surface==="paved",on=P.surface==="unpaved";
    if(i==="ct"){t="Hoogtelijn";w=[`${P.e} m boven zee`]}else if(i==="water")t="Water";else if(i==="beek"){t=P.class==="river"?"Rivier":"Beek";if(P.name)w=[P.name]}
    else{pad=/^(p|tr|voet|dicht)/.test(i);t=i==="dicht"?"Privé of verboden":/^p/.test(i)?"Smal pad":/^tr/.test(i)?"Bosweg":i==="voet"?P.subclass==="steps"?"Trap":"Voetpad":/^w-g/.test(i)?"Grote weg":"Kleine weg";
      if(hard)w.push("verhard");else if(on)w.push("onverhard");if(P.brunnel==="bridge")w.push("brug");if(P.brunnel==="ford")w.push("je loopt hier door het water");if(P.mtb_scale!=null)w.push(`technisch: niveau ${P.mtb_scale} van 6`);if(/^(p|tr)/.test(i))w.push("staat van het pad onbekend")}}
  OMW.uit=1;OMW.soort="lijn";OMW.n=n;OMW.plek=q;const my=OMW.my=(OMW.my||0)+1;if(OMW.g)OMW.g.remove();OMW.g=L.layerGroup([L.marker(q,{interactive:false,icon:L.divIcon({className:"",html:'<div class="lijnp"></div>',iconSize:[22,22],iconAnchor:[11,11]})})]).addTo(m);
  const toon=M=>{const W=M?[...(M.zelf?["Jij meldde: pad bestaat niet meer"]:[`Gemeld door lopers: ${mkS(M.k)[1].toLowerCase()}`]),...w.filter(z=>!/onbekend/.test(z))]:w;omKaart(`<b>${t}</b><small>${W.map(z=>`<span>${esc(z)}</span>`).join(" · ")}</small><div>${pad?M&&M.zelf?'<button data-o="goed" class="btn s">Toch weer goed</button>':'<button data-o="melddit" class="btn s">Meld dit pad</button>':'<button data-o="uitleg" class="btn s">Alle lijnen</button>'}<button data-o="weg0" class="btn s">Sluit</button></div>`)};
  toon(null);clearTimeout(OMW.t);OMW.t=setTimeout(omWeg,15e3);if(pad){const M=await padMeld([q]);if(M&&OMW.my===my&&OMW.soort==="lijn")toon(M)}}
// ---- van de route af: terug of verder? (Jonah, 25/12 12:29: Skovra stuurde 187 m terug, terwijl hetzelfde pad verderop weer op de route kwam) ----
// Terug over het pad dat je net liep is altijd de veilige keuze. "Verder" staat ernaast als het pad op de kaart verderop echt weer op je route uitkomt,
// met wat we van dat pad weten en hoeveel je overslaat. Loop je gewoon door, dan volgt de navigatie vanzelf die weg.
const lijntje=(c,d)=>`<svg class="lj" viewBox="0 0 22 8" aria-hidden="true"><path d="M1 4H21" stroke="#fff" stroke-width="7"/><path d="M1 4H21" stroke="${c}" stroke-width="4"${d?` stroke-dasharray="${d}"`:""}/></svg>`;
async function verTik(n,pt){if(n.off<2||!n.back||n.finished||n.demo||n.mode!=="run"){if(!n.off&&n.vg){if(OMW.soort==="keus")omWeg();n.vg=null}return}
  const v=n.vg;if(v&&v.x){if(OMW.soort!=="keus")return;const L0=[v.pt,...v.x.pts],K=v.K,g=navProj(L0,K,pt,0,1e9);/* smal of onbekend pad: pas na 150 m, want de alarmtoon stopt dan ook */if(g.d<.02&&g.k>(v.x.smal>.3?.15:.08)){v.x.nog=Math.max(20,(K[K.length-1]-g.k)*1000);OMW.x=v.x;OMW.n=n;omNeem(1)}else{/* beide wegen en afstanden schuiven mee met waar je bent */const zet=(k,t)=>{const b=document.querySelector(`#nomw [data-${k}]`);if(b&&b.dataset[k]!==t){b.dataset[k]=t;b.textContent=t}};zet("t",`Terug: ${omM(n.back.m*1000)}`);if(g.d<.03){v.gk=g.k;zet("v",`Verder: ${omM(Math.max(0,K[K.length-1]-g.k)*1000)}`);const R=[pt,...nkStuk(L0,K,g.k,1e9).slice(1)];if(OMW.g&&R.length>1)OMW.g.eachLayer(l=>l.setLatLngs(R))}}return}
  if(v&&(v.k||v.b)||document.hidden||!$("nomw").hidden&&!OMW.uit)return;if(v&&v.t&&hav(v.pt,pt)<.12)return;
  const B=n.back.pts,vg=n.vg={b:1,pt},e=B[B.length-1],k0=navProj(n.ll,n.km,e,Math.max(0,n.k-.3),n.k+.15).k,P=n.ll.filter((q,i)=>n.km[i]>=k0-.4&&n.km[i]<=k0+2.5),K=padBox([pt,...P],.4),klaar=()=>{if(n.vg===vg){vg.b=0;vg.t=1}};
  /* een punt op de weg terug, een meter of 15 van je af */let van=B[B.length-1],a=0,z=pt;for(const q of B){a+=hav(z,q);z=q;if(a>.015){van=q;break}}
  if(K.length>30||!await padLoad(K,8000))return klaar();const x=await padAsk("omweg",[K,pt,n.ll,n.km,k0,{van,max:2.5,lang:2.5}]);if(nav!==n||n.vg!==vg||n.off<2||!n.back)return klaar();
  if(!x||x.no||!x.pts||x.pts.length<2||x.weg||x.len>2000||x.len-(x.k2-k0)*1000>1000)return klaar();const M=await padMeld([pt,...x.pts],.025);if(nav!==n||n.vg!==vg||n.off<2||!n.back||!$("nomw").hidden&&!OMW.uit)return klaar();
  vg.b=0;omWeg();if(M&&M.k==="weg"){vg.k="terug";OMW.soort="terug";omKaart('<b>Keer beter terug</b><small><span>Verderop meldden lopers: pad bestaat niet meer</span></small><div><button data-o="weg0" class="btn s">Sluit</button></div>');OMW.t=setTimeout(omWeg,3e4);return}
  vg.x={...x,k:k0,pt,verder:1,aan:B.slice().reverse().map(q=>[q[0],q[1]])};vg.K=navCum([pt,...x.pts]);OMW.n=n;OMW.x=vg.x;OMW.soort="keus";OMW.plek=pt;const Q=nkP(),f={interactive:false},ll=[pt,...x.pts];OMW.g=L.layerGroup([L.polyline(ll,{...f,color:Q.omR,weight:9}),L.polyline(ll,{...f,color:Q.om,weight:5})]).addTo(nmap);
  const toon=H=>omKaart(`<b>Terug of verder?</b><small>${["Terug is het zekerst",x.smal>.3?"verder is een smal pad":x.u>.5?"verder is onverhard":"verder is een weg",...(M?[`gemeld door lopers: ${mkS(M.k)[1].toLowerCase()}`]:x.smal>.3||x.u>.5?["staat van het pad onbekend"]:[]),...(x.mtb?[`technisch: niveau ${x.mtb} van 6`]:[]),...(H?[H]:[]),`je slaat ${omM((x.k2-k0)*1000)} van je route over`].map(q=>`<span>${esc(q)}</span>`).join(" · ")}</small><div><button data-o="weg0" class="btn p">${lijntje(Q.terug,"5 4")}<span data-t>Terug: ${omM((n.back?n.back.m:vg.m)*1000)}</span></button><button data-o="ja" class="btn s">${lijntje(Q.om)}<span data-v>Verder: ${omM(x.len-(vg.gk||0)*1000)}</span></button></div><div><button data-o="melddit" class="btn s">Meld dit pad</button></div>`);
  const m0=n.back.m;vg.m=m0;toon("");navCtr(false);n.tik=Date.now()+45e3;/* beide wegen in beeld boven het kaartje */setTimeout(()=>{if(OMW.soort==="keus"&&n.vg===vg)nmap.fitBounds(L.latLngBounds([...ll,...B]),{...omPad(),maxZoom:17,animate:false})},50);
  say("Terug is het zekerst.",`Verder kom je over ${x.len<1000?Math.round(x.len/10)*10+" meter":nf(x.len/1000)+" kilometer"} ook weer op de route.`);
  demSet(vg.x.pts).then(el=>{if(!el||OMW.soort!=="keus"||n.vg!==vg)return;/* steilte over stukken van minstens 40 m, anders meet je de fout van het hoogtemodel */const T=vg.x.pts;let s=0;for(let i=0,j=0;i<T.length;i++){while(j<T.length-1&&vg.K[j+1]-vg.K[i+1]<.04)j++;const d=vg.K[j+1]-vg.K[i+1];if(d>=.04)s=Math.abs(T[j][2]-T[i][2])/d/10>Math.abs(s)?(T[j][2]-T[i][2])/d/10:s}if(Math.abs(s)>=15)toon(`steil ${s>0?"omhoog":"omlaag"}, tot ${Math.round(Math.abs(s)/5)*5}%`)}).catch(()=>{})}
function kijkUit(){const n=nav;$("nkijk").setAttribute("aria-pressed","false");if(n&&n.kijk){n.kijk=0;clearTimeout(n.kijkT);n.zm=0;n.tik=0;if(nmap){navCtr(true);if(n.pt)navVolg(n,1)}}}
function kijkAan(){const n=nav;if(!n||!nmap)return;if(n.kijk){kijkUit();return}n.kijk=Math.max(12,Math.min(14.25,nmap.getZoom()-1.75));$("nkijk").setAttribute("aria-pressed","true");n.zm=0;navCtr(true);if(n.pt)navNaar(n.pt,n.kijk,{animate:false});else nmap.setZoom(n.kijk,{animate:false});
  n.kijkA=Date.now();const w=()=>{if(nav!==n||!n.kijk)return;/* zolang je zelf kijkt en schuift, blijft het zo; 12 seconden na je laatste aanraking terug */const d=Date.now()-Math.max(n.kijkA,n.tik||0);if(d>=12e3)kijkUit();else n.kijkT=setTimeout(w,12e3-d+50)};n.kijkT=setTimeout(w,12e3)}
$("nkijk").onclick=kijkAan;
