// ---------- dubbeltik op elke kaart (Jonah, 26/12: "Dubbeltik op de kaart moet inzoomen") ----------
// Twee keer tikken zoomt één niveau in op de plek waar je tikt, met twee vingers tikken zoomt uit. Leaflet zelf aanvaardt op een telefoon enkel
// twee tikken binnen 0,2 s, zoomde op de hoofdkaart maar een half niveau, en de eerste tik had dan al een route, een bel of een punt geopend.
// Daarom regelen we het zelf, voor beide kaartsoorten. Een enkele tik doet meteen wat hij deed; volgt er een tweede, dan draaien we dat terug (m._dt.terug).
// Enkel wat een blad over de kaart legt, wacht heel even op een tweede tik (naTik).
const DT={ms:300,vinger:0,t:0,W:new Set()};
function naTik(f){if(Date.now()-DT.vinger>700){f();return}const t=setTimeout(()=>{DT.W.delete(t);f()},DT.ms);DT.W.add(t)}
// o: staat() = wat er is voor de eerste tik, terug(staat) = dat herstellen, anker() = punt dat op zijn plaats blijft (als de kaart je volgt), mag() = zoomen kan nu
function dubbelTik(m,o){if(m._dt)return;m._dt=o=o||{};
  const c=m.getContainer(),ml=!m.latLngToContainerPoint,op={capture:true,passive:false};let een=null,nu=null,twee=null,doel=null;
  const weg=e=>{const x=e.target.closest&&e.target.closest(".leaflet-popup,.leaflet-control,.maplibregl-ctrl,.leaflet-marker-icon,.maplibregl-marker,button,a,input");return x&&!x.matches(".leaflet-marker-icon,.maplibregl-marker")},
   plek=(x,y)=>{const R=c.getBoundingClientRect();let u=x-R.left,v=y-R.top;
    /* met looprichting boven is de navigatiekaart gedraaid: de tik eerst terugdraaien */if(m===nmap&&KO.on&&KO.h){const h=KO.h*Math.PI/180,p=u-R.width/2,q=v-R.height/2;u=p*Math.cos(h)-q*Math.sin(h)+c.offsetWidth/2;v=p*Math.sin(h)+q*Math.cos(h)+c.offsetHeight/2}
    const l=ml?m.unproject([u,v]):m.containerPointToLatLng([u,v]);return[l.lat,l.lng]},
   /* de kaart zoals ze is, of waar ze door onze eigen zoom naartoe gaat (nog eens dubbeltikken tijdens het zoomen telt gewoon op) */
   beeld=()=>{const n=Date.now();if(doel&&(n<doel.t||n<doel.t+900&&(ml?m.isEasing():m._animatingZoom)))return{z:doel.z,c:doel.c};const q=m.getCenter();return{z:m.getZoom(),c:[q.lat,q.lng]}},
   Y=a=>Math.log(Math.tan(Math.PI/4+a*Math.PI/360)),La=y=>Math.atan(Math.exp(y))*360/Math.PI-90;
  const zoom=(b,ll,d)=>{if(o.mag&&!o.mag())return;const a=o.anker&&o.anker()||ll;let z=Math.max(m.getMinZoom(),Math.min(m.getMaxZoom(),b.z+d));if(!ml)z=m._limitZoom(z);
    /* het punt onder je vinger blijft onder je vinger */const k=2**(b.z-z),y=Y(a[0]),n=[La(y+(Y(b.c[0])-y)*k),a[1]+(b.c[1]-a[1])*k];doel={z,c:n,t:Date.now()+280};if(o.voor)o.voor();
    m.stop();if(ml)m.easeTo({center:[n[1],n[0]],zoom:z,duration:250,essential:true});else{if(m._animatingZoom)m._onZoomTransitionEnd();m.setView(n,z,{animate:true})}};
  c.addEventListener("touchstart",e=>{DT.vinger=Date.now();const t=e.touches[0];/* een bel die onder je vinger hertekend wordt, zit niet meer in de kaart: het loslaten komt dan enkel nog bij haarzelf aan */e.target.addEventListener("touchend",los,{...op,once:true});
    if(e.touches.length===2){const u=e.touches[1];twee=nu&&e.timeStamp-nu.t<DT.ms||!nu?{t:nu?nu.t:e.timeStamp,b:beeld(),P:[[t.clientX,t.clientY],[u.clientX,u.clientY]]}:null;nu=een=null;return}
    if(e.touches.length>2){twee=nu=een=null;return}twee=null;
    /* tijd van de vinger zelf, niet van wanneer de app eraan toekwam: tekent de kaart net, dan komt een tik later binnen */const na=een&&e.timeStamp-een.t<DT.ms&&Math.hypot(t.clientX-een.x,t.clientY-een.y)<40;
    if(!na&&weg(e)){nu=een=null;return}
    nu={t:e.timeStamp,x:t.clientX,y:t.clientY,na:na?een:null};if(!na){nu.b=beeld();try{nu.ll=plek(nu.x,nu.y);nu.s=o.staat?o.staat():0}catch{nu=null}}een=null},op);
  c.addEventListener("touchmove",e=>{const T=[...e.touches];if(nu&&Math.hypot(T[0].clientX-nu.x,T[0].clientY-nu.y)>12)nu=null;
    if(twee&&T.some((t,i)=>twee.P[i]&&Math.hypot(t.clientX-twee.P[i][0],t.clientY-twee.P[i][1])>14))twee=null},{capture:true,passive:true});
  c.addEventListener("touchcancel",()=>{nu=een=twee=null},{capture:true,passive:true});
  let vorig=null;function los(e){if(e===vorig)return;vorig=e;const n=e.timeStamp;DT.vinger=Date.now();
    if(twee){if(e.touches.length)return;const w=twee;twee=null;if(n-w.t>DT.ms+60)return;if(e.cancelable)e.preventDefault();const P=w.P,ll=plek((P[0][0]+P[1][0])/2,(P[0][1]+P[1][1])/2);setTimeout(()=>zoom(w.b,ll,-1),0);return}
    const x=nu;nu=null;if(!x||e.touches.length||n-x.t>400)return;
    if(!x.na){een={...x,t:n};return}
    /* tweede tik: geen gewone tik meer, wat de eerste deed gaat terug */if(e.cancelable)e.preventDefault();const f=x.na;DT.W.forEach(clearTimeout);DT.W.clear();
    setTimeout(()=>{if(o.terug)o.terug(f.s);if(!ml)m.closePopup();zoom(f.b,f.ll,1)},0)}
  c.addEventListener("touchend",los,op);
  /* met de muis, en geen tweede keer zoomen als de telefoon zelf ook nog een dubbeltik meldt */if(ml)m.doubleClickZoom.disable();
  c.addEventListener("dblclick",e=>{if(Date.now()-DT.vinger<900){e.stopPropagation();return}if(!ml||weg(e))return;e.preventDefault();zoom(beeld(),plek(e.clientX,e.clientY),e.shiftKey?-1:1)},true)}
// hoofdkaart: de gekozen route of bel van voor de eerste tik blijft gekozen
const DT_HOOFD={staat:()=>({sel:selId,cl:clFocus}),terug:s=>{selId=s.sel;clFocus=s.cl;carKey="";clusterize();styleLines();renderCarousel()}};
