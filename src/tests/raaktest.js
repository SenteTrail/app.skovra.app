// Speelt de echte navigatiefuncties uit src.html af (letterlijk eruit geknipt) voor een loper op routes die zichzelf raken.
// Jonah, 25/12, 12:16: verkeerd gelopen over de heenweg en niets gehoord. Proeven van de tweede lezer (ronde 23). Gebruik: node src/tests/raaktest.js
const S=require("fs").readFileSync(__dirname+"/../src.html","utf8"),tus=(a,b)=>{const i=S.indexOf(a),j=S.indexOf(b,i+1);if(i<0||j<0)throw Error("niet gevonden: "+a);return S.slice(i,j)};
const B=new Function([tus("function navProj(","\nfunction"),tus("// Op een ander stuk van de route dan","// lus andersom lopen: route omkeren"),tus("function navStep(","\n// "),tus("function navTurns(","// Enkel een aanwijzing waar"),
  "function offBlok(n,pt){"+tus("  {const ver=n.offD","\n  navBack(")+"}",tus("function navAfZin(","// van de route af: de weg terug"),
  "function stem(n,km,r,say,nf){const watNu=()=>null/* rivieren: riviertest.js */;const navZeg=(n,a,b)=>{n.zt=(n.gt||0)+600+70*(a.length+(b?b.length:0));say(a,b)};\n"+tus("  const nuM=Math.max(5","    if(dm<=300")+"}}",
  "return{navProj,navStep,navFin,navWas,navTurns,turnTxt,offBlok,stem,navAfZin}"].join("\n"))();
global.hav=(a,b)=>{const t=Math.PI/180,dl=(b[0]-a[0])*t,dn=(b[1]-a[1])*t,h=Math.sin(dl/2)**2+Math.cos(a[0]*t)*Math.cos(b[0]*t)*Math.sin(dn/2)**2;return 12742*Math.asin(Math.sqrt(h))};
global.navigator={};global.navVoorbij=()=>{};global.ic=null;const nf=(x,d=1)=>x.toFixed(d).replace('.',',');
const LL=p=>[50+p[1]/110570,5+p[0]/(111320*Math.cos(50*Math.PI/180))];
// lijn in meters verdichten om de `st` meter
function lijn(W,st=5){const o=[W[0]];for(let i=1;i<W.length;i++){const a=W[i-1],b=W[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),c=Math.max(1,Math.round(L/st));for(let z=1;z<=c;z++)o.push([a[0]+(b[0]-a[0])*z/c,a[1]+(b[1]-a[1])*z/c])}return o}
const len=W=>W.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-W[i][0],p[1]-W[i][1]),0);
let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff-.5};
function speel(naam,routeW,loopW,o={}){
  if(o.zaad)seed=o.zaad*7919;const R=lijn(routeW).map(LL),km=[0];for(let i=1;i<R.length;i++)km.push(km[i-1]+hav(R[i-1],R[i]));const D=km[km.length-1];
  const n={ll:R,km,D,r:{d:D,trk:R,km},loopy:hav(R[0],R[R.length-1])<.15,k:0,k0:0,trav:0,i:0,turns:[],said:{},kmSaid:0,off:0,acc:o.acc||8,v:3,kt:0};
  n.turns=B.navTurns({trk:R,km}).map(t=>({...t,u:o.u?1:0}));
  const P=lijn(loopW,o.v||3),ev=[];let wasOff=false,t=0,m=0,alarmM=null,terugM=null;const fout=o.fout;/* meter in de loop waar het misgaat */
  const zeg=(a,b)=>ev.push({m,t,k:n.k,s:"STEM: "+a+(b?". "+b:"")});
  for(let i=0;i<P.length;i++,t+=1000){/* stilstaan: de telefoon geeft dan geen punten */for(const q of o.stil||[])if(i*(o.v||3)>=q[0]&&!q.k){q.k=1;t+=q[1]*1000}m=i*(o.v||3);const ruis=o.ruis||0,pt=LL([P[i][0]+rnd()*ruis,P[i][1]+rnd()*ruis]);n.pt=pt;const k0=n.k;
    const e=B.navStep(n,pt,t);if(e==="toch"){n.kmSaid=Math.floor(n.k);n.na=n.lk=n.k-.01;ev.push({m,t,k:n.k,s:"TOCH"})}
    else if(e==="jump"){n.off=n.wacht=0;wasOff=false;n.kmSaid=Math.floor(n.k);n.na=n.lk=n.k-.01;B.navWas(n);ev.push({m,t,k:n.k,s:`SPRONG van km ${k0.toFixed(2)} naar km ${n.k.toFixed(2)}`})}
    if(e==="flip"){/* zoals navFlip */const q={trk:n.ll.slice().reverse(),km:n.km.slice().reverse().map(k=>D-k)};n.ll=q.trk;n.km=q.km;n.r={d:D,...q};n.turns=B.navTurns(q).map(t=>({...t,u:o.u?1:0}));n.said={};n.kmSaid=0;n.na=n.lk=null;n.af=null;n.k=n.k0=n.trav=0;n.i=0;n.alt=null;n.kt=null;B.navStep(n,pt,t);ev.push({m,t,k:n.k,s:"OMGEDRAAID: 'Je loopt de lus andersom', app nu op km "+n.k.toFixed(2)+" van de omgekeerde route"})}
    {const h=i&&P[i-1];if(h&&(P[i][0]!==h[0]||P[i][1]!==h[1]))n.kh=(Math.atan2(P[i][0]-h[0],P[i][1]-h[1])*180/Math.PI+360)%360}n.gt=t;B.offBlok(n,pt);
    if(!n.finished&&B.navFin(n)){n.finished=true;ev.push({m,t,k:n.k,s:"JE BENT ER"})}
    if(n.off>=2){if(!wasOff){wasOff=true;ev.push({m,t,k:n.k,s:`ALARM ${n.mis||""} ${B.navAfZin(n,Math.round(n.offD*1000)).join(". ")}`});if(alarmM==null&&fout!=null&&m>=fout)alarmM=m}}
    else{if(wasOff){wasOff=false;ev.push({m,t,k:n.k,s:"terug op de route"});if(terugM==null)terugM=m}B.stem(n,n.finished?D:Math.min(n.k,D),{d:D},zeg,nf)}
    }
  const uit={naam,D:+D.toFixed(2),bochten:n.turns.map(x=>`${x.km.toFixed(2)}:${B.turnTxt(x.a,x.u)}`).join(" "),alarmNa:fout==null?null:alarmM==null?"NOOIT":(alarmM-fout)+" m",eindK:+n.k.toFixed(2),teGaan:+(D-n.k).toFixed(2),klaar:!!n.finished,ev};
  return uit}

const klaar=[];let bad=0;const ok=(b,t,x)=>{console.log((b?"ok   ":"FOUT ")+t+(b||x===undefined?"":"  "+x));if(!b)bad++};
const st=u=>u.ev.map(e=>`${e.m}:${e.s}`).join(" | "),AL=u=>u.ev.filter(e=>/^ALARM/.test(e.s)),SP=u=>u.ev.filter(e=>/^SPRONG/.test(e.s));
const J=[0,0],heen=[[-600,-400],[-300,-200],J],lusO=[[300,100],[600,0],[600,-300],[300,-200],[60,-20],J],slot=[[0,22],[-25,30],[-300,-60],[-700,-260]],jr=[...heen,...lusO,...slot],tJ=Math.round(len([...heen,...lusO]));
const S0=[0,0],S1=[500,0],lus=[[700,200],[900,0],[700,-200],S1],steel=[S0,S1,...lus,S0],K=[0,0],l1=[[200,200],[400,0],[200,-200],K],l2=[[-200,200],[-400,0],[-200,-200],K],acht=[K,...l1,...l2],ht=[[0,0],[400,0],[700,300],[1000,300]],hta=[...ht,...ht.slice(0,-1).reverse()],par=[[0,0],[800,0],[820,12],[800,25],[0,25]];
{const u=speel("",jr,[...heen,...lusO,[-300,-200],[-600,-400]],{fout:tJ}),a=AL(u)[0];ok(a&&a.m-tJ<60&&/stuk dat je al had. Keer om/.test(a.s),"op de splitsing de heenweg weer op: binnen 60 m gemeld",st(u));ok(!SP(u).length&&Math.abs(u.eindK-tJ/1000)<.03,"en geen stille sprong terug in de kilometers",u.eindK)}
{const u=speel("",jr,[...heen,...lusO,[-125,-83],J,...slot]);ok(u.klaar&&!SP(u).length&&/terug op de route/.test(st(u)),"na omkeren gewoon verder tot het einde",st(u))}
{const u=speel("",jr,jr);ok(/Nu rechtsaf. Dan meteen linksaf/.test(st(u)),"eerst rechts, na 22 m links: allebei gezegd, in de juiste volgorde",st(u))}
// steel van 1,5 km met een lus eraan: op de splitsing de terugweg van de lus nemen in plaats van de heenweg
{const st2=[[-1500,0],[0,0]],l=[[300,150],[600,0],[300,-150]],r=[...st2,...l,[0,0],[-1500,0]],u=speel("",r,[...st2,[300,-150],[600,0]],{fout:1500}),a=AL(u)[0];ok(a&&a.m-1500<75&&/andersom/.test(a.s),"na 1,5 km de lus langs de verkeerde kant in: binnen 75 m gemeld",a?a.m-1500:st(u))}
for(const L of [15,22,35,50,70]){const r=[[400,-130],[60,-20],[0,0],[0,L],[-25,L+8],[-300,L-80],[-600,L-200]],u=speel("",r,r),z=u.ev.filter(e=>/STEM: Nu/.test(e.s)).map(e=>e.s);ok(/Nu rechtsaf/.test(z[0])&&/Nu linksaf/.test(z[1]),`rechtsaf en ${L} m verder linksaf`,z.join(" | "))}
{const u=speel("",steel,[S0,S1,...lus,[700,200],[900,0]],{fout:1631});ok(AL(u)[0]&&AL(u)[0].m-1631<60,"de lus nog eens in: gemeld",st(u))}
{const u=speel("",acht,[K,...l1,[200,200],[400,0]],{fout:1131});ok(AL(u)[0]&&AL(u)[0].m-1131<60,"acht, eerste lus opnieuw: gemeld",st(u))}
{const u=speel("",[[0,0],[800,0],[830,30],[800,60],[0,60]],[[0,0],[800,0],[0,0]]);ok(AL(u).length===1&&!/OMGEDRAAID/.test(st(u)),"terug over het heenpad terwijl de route ernaast ligt: gemeld, route niet omgedraaid",st(u))}
{const u=speel("",steel,[S0,S1,[700,-200],[900,0],[700,200],S1,S0]);ok(/OMGEDRAAID/.test(st(u))&&u.klaar&&!AL(u).length,"de lus bewust andersom: route draait om, geen alarm",st(u))}
{const u=speel("",steel,[S0,S1,[700,200],[700,-200],S1,S0]);ok(AL(u).length===1&&/meter (links|rechts|achter)/.test(AL(u)[0].s)&&u.klaar,"lus afsnijden: gemeld met afstand en kant, daarna verder",st(u))}
// 12:16 zelf: aan de bocht 26 m rechtdoor over de heenweg, dan terug en toch rechtsaf
{const u=speel("",jr,[...heen,...lusO,[-22,-15],J,...slot],{acc:5,v:2,fout:tJ}),t=st(u);ok(/bocht voorbij. Keer om/.test(t)&&u.klaar&&!SP(u).length,"bocht 26 m voorbijgelopen: gezegd voor je van de route bent",t)}
// heen en weer over hetzelfde pad met een lus erachter: 300 m voor de lus omkeren (Jonah, 25/12, 11:32), en even terug voor een foto
{const u=speel("",steel,[S0,[400,0],S0]),z=SP(u)[0];ok(z&&z.m>440&&z.m<475&&u.klaar&&!AL(u).length,"omkeren voor de lus: binnen 75 m verder op de terugweg",st(u))}
{const u=speel("",steel,[S0,[400,0],[330,0],S1,...lus,S0]);ok(/TOCH/.test(st(u))&&u.ev.find(e=>e.s==="TOCH").m<520&&u.klaar&&!AL(u).length&&/Nu houd links/.test(st(u)),"70 m teruggelopen en toch verder: na 30 m staat de lus er weer",st(u))}
// Tweede run van 25/12, zelfde vorm op een verzonnen plek: tot aan een keerpunt, daar omkeren in plaats van de klimlus te volgen, een eigen weg nemen met lange stops,
// en 1,5 km verder op de route weer aansluiten. Vroeger: "je bent terug op de route", aanwijzingen van de oude plek, en geen woord over wat je oversloeg.
const T0=[[0,0],[600,0],[800,100],[900,300]],klimlus=[[1100,500],[1300,800],[1000,1000],[700,800],[600,500],[300,300]],verder=[[0,400],[-300,600],[-700,600]],r2=[...T0,...klimlus,...verder],eigen=[...T0,[800,100],[600,0],[400,0],[250,150],[200,250],[150,350],...verder];
{const u=speel("",r2,eigen,{v:1.5,stil:[[1300,90],[1500,85],[1550,50],[1600,160]]}),t=st(u),z=SP(u)[0],i=u.ev.indexOf(z),na=u.ev.slice(i+1),tus1=u.ev.slice(u.ev.findIndex(e=>/^ALARM/.test(e.s))+1,i);
  ok(AL(u).length===1&&/stuk dat je al had. Keer om/.test(AL(u)[0].s),"klimlus overgeslagen: eerst gezegd dat je terugloopt",t);ok(z&&SP(u).length===1&&z.k-Number(/km ([\d.]+) naar/.exec(z.s)[1])>1.4,"en verderop weer op de route: de sprong wordt gemeld, niet stil gemaakt",t);
  ok(!tus1.length,"tot dan geen aanwijzingen van de oude plek",JSON.stringify(tus1));ok(u.klaar&&!na.some(e=>/^ALARM/.test(e.s)),"daarna gewoon verder tot het einde",t)}
// hetzelfde, maar je sluit weer aan net voorbij een bocht en loopt er 15 tot 20 m naast: die bocht nam je nooit, dus "keer om" is daar fout (naspelen van 25/12, 16:52)
for(const y of [603,606,609,612]){const u=speel("",[[0,0],[600,0],[900,300],[1300,600],[900,900],[300,600],[0,600],[0,1100]],[[0,0],[600,0],[620,20],[300,300],[13,560],[13,y],[20,y+16],[20,y+30],[0,690],[0,1100]],{v:1.2,acc:5});ok(SP(u).length===1&&u.klaar&&!/bocht voorbij/.test(st(u)),"weer aansluiten net na een bocht die je oversloeg: geen vals keer om ("+y+")",st(u))}
// wie parallel aan de route loopt en weer aansluit, sloeg niets over
{const u=speel("",[[0,0],[1200,0],[1200,600]],[[0,0],[300,0],[330,45],[800,45],[830,0],[1200,0],[1200,600]],{v:2});ok(!SP(u).length&&u.klaar&&AL(u).length===1,"45 m naast de route en terug: geen overgeslagen stuk",st(u))}
// de lijn naar het stuk verderop (navVerder): pas na 2 minuten, enkel als het echt dichter is, en niet voor wie aan het terugkeren is
klaar.push((async()=>{const R=lijn(r2).map(LL),km=[0];for(let i=1;i<R.length;i++)km.push(km[i-1]+hav(R[i-1],R[i]));
  const proef=async(o={})=>{const zin=[],pt=LL(o.p||[250,150]),n={ll:R,km,D:km[km.length-1],k:.95,off:9,mode:"run",back:{m:o.m||.6,line:{remove(){}}}};let wegen=0;
    const f=new Function("n","navProj","OMW","nmap","L_line","navBack","upd","document","navZeg","nf","padRoute","watLijn",tus("function navVerder(","\nconst L_line")+";let nav=n;return(p,t)=>navVerder(n,p,t)")(n,B.navProj,{soort:""},{},()=>({remove(){}}),()=>{},()=>{},{hidden:!!o.uit},(_,a,b)=>zin.push(a+". "+b),nf,async(a,b)=>{wegen++;return{pts:Array.from({length:21},(_,i)=>[a[0]+(b[0]-a[0])*i/20,a[1]+(b[1]-a[1])*i/20])}},async()=>o.riv?[{br:0}]:[]);
    for(let t=0;t<=(o.t||200);t+=5){if(o.terug)n.back.m-=.02;f(pt,1e6+t*1000);await new Promise(r=>setImmediate(r))}return{zin,wegen,v:n.back.v}};
  let q=await proef({t:110});ok(!q.zin.length&&!q.wegen,"eerste 2 minuten: gewoon de weg terug",JSON.stringify(q));
  q=await proef();ok(q.zin.length===1&&/^Verderop is je route dichterbij. Nog \d+ meter. Je slaat 2,\d kilometer over.$/.test(q.zin[0])&&q.v>2,"daarna wijst de lijn naar het dichtste stuk verderop, één keer gezegd",JSON.stringify(q));
  q=await proef({riv:1});ok(q.zin.length===1&&/^Verderop is je route dichterbij, maar daar ga je door een rivier. Nog/.test(q.zin[0]),"gaat die lijn door een rivier, dan zegt ze dat in dezelfde zin",JSON.stringify(q));
  q=await proef({uit:1,t:900});ok(q.zin.length===1&&!q.v&&q.wegen<=3,"scherm uit: enkel de stem, en geen rekenwerk dat blijft lopen",JSON.stringify(q));
  q=await proef({terug:1,m:1.2,t:180});ok(!q.zin.length,"wie aan het terugkeren is, wordt niet afgeleid",JSON.stringify(q));q=await proef({m:.24});ok(!q.zin.length&&!q.wegen,"vlak bij de gemiste plek: gewoon terug",JSON.stringify(q))})());
// te vroeg overgestoken naar de andere oever, waar de route terugkomt (Jonah, 26/12, 12:36): vroeger pas na 115 tot 140 m gemeld
{let max=0,niet=0,vals=0;for(const L of [18,25,32,38,45,60])for(const [v,g] of [[1.3,6],[2.8,6],[1.4,14]])for(let z=1;z<=6;z++){const r=[[-300,0],[0,0],[700,0],[900,200],[1100,60],[900,L],[700,L],[0,L],[-300,L+60],[-600,L+300]],o={v,acc:g,ruis:g,zaad:z},q=SP(speel("",r,[[-300,0],[0,0],[400,0],[392,L],[0,L],[-300,L+60],[-600,L+300]],o))[0];if(!q)niet++;else max=Math.max(max,q.m-700-Math.hypot(8,L));
    vals+=SP(speel("",r,[[-300,0],[0,8],[700,8],[900,200],[1100,60]],o)).length}ok(!niet&&max<55&&!vals,"overgestoken naar de andere oever: binnen 55 m gemeld, en nooit voor wie gewoon doorloopt",[max,niet,vals].join())}
// goed gelopen mag nooit alarm geven, ook niet met slechte gps
{let al=0,sp=0,mis=0,tot=0;for(const [r,b] of [[jr,4],[steel,5],[acht,6],[hta,5],[par,1]])for(const ruis of [0,8,12,15,20])for(let z=1;z<=12;z++){const u=speel("",r,r,{ruis,acc:Math.max(8,ruis),zaad:z});al+=AL(u).length+u.ev.filter(e=>/voorbij/.test(e.s)).length;sp+=SP(u).length;tot+=b;mis+=Math.max(0,b-u.ev.filter(e=>/STEM: Nu/.test(e.s)).length)}
  ok(!al&&!sp,"300 goede runs met gps-ruis tot 20 m: geen vals alarm, geen sprong",al+" "+sp);ok(mis/tot<.01,"bijna elke bocht krijgt een nu",mis+" van "+tot)}
Promise.all(klaar).then(()=>{console.log(bad?`${bad} fout(en)`:"alles goed");process.exit(bad?1:0)}).catch(e=>{console.log("FOUT",e);process.exit(1)});
