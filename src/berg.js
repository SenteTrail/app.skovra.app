/* Het landschap van een loop, in 3D: echte hoogtes (nooit uitvergroot) en echte satellietbeelden, licht zoals op dat moment.
   BERG.laad(spoor,{t}) haalt alles op en kiest de kijkhoek; .teken(ctx,W,H,{vak,c,r}) tekent. Alles in km. x = oost, y = zuid. */
const BERG=(()=>{
const U="https://tiles.mapterhorn.com/",V=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],nrm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)},cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],kl=(x,a,b)=>x<a?a:x>b?b:x,RAD=Math.PI/180,mx3=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t);
const bil=(A,S,u,v)=>{u=kl(u*S-.5,0,S-1.001);v=kl(v*S-.5,0,S-1.001);const i=u|0,j=v|0,a=u-i,b=v-j,k=j*S+i;return(A[k]*(1-a)+A[k+1]*a)*(1-b)+(A[k+S]*(1-a)+A[k+S+1]*a)*b};
const rnd=(x,y)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
const doek=(w,h=w)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c};
/* stand van de zon: [richting vanaf noord, hoogte] in graden */
function zon(ms,la,lo){const d=ms/864e5-10957.5,g=(357.529+.98560028*d)*RAD,q=280.459+.98564736*d,l=(q+1.915*Math.sin(g)+.02*Math.sin(2*g))*RAD,e=(23.439-36e-8*d)*RAD,ra=Math.atan2(Math.cos(e)*Math.sin(l),Math.cos(l)),de=Math.asin(Math.sin(e)*Math.sin(l)),h=(280.46062+360.98564737*d+lo)*RAD-ra,f=la*RAD;
 return[(Math.atan2(-Math.sin(h),Math.tan(de)*Math.cos(f)-Math.sin(f)*Math.cos(h))/RAD+360)%360,Math.asin(Math.sin(f)*Math.sin(de)+Math.cos(f)*Math.cos(de)*Math.cos(h))/RAD]}
async function tegel(pad,sein){for(let i=0;;i++){try{const r=await fetch(U+pad,{signal:sein});if(r.status===404||r.status===204)return null;if(!r.ok)throw Error("tegel "+r.status);return await createImageBitmap(await r.blob(),{premultiplyAlpha:"none",colorSpaceConversion:"none"})}catch(e){if(i>1||sein&&sein.aborted)throw e;await new Promise(o=>setTimeout(o,400*(i+1)))}}}
/* een vierkant (in wereldmaat 0..1) uit de tegels; waar geen tegel is, een grovere */
async function plaat(map,x,y,l,px,maxz,sein){let z=kl(Math.round(Math.log2(px/512/l)-.25),0,maxz);const c=doek(px),g=c.getContext("2d",{willReadFrequently:!map});g.imageSmoothingQuality="high";let N=2**z;const X0=Math.floor(x*N),X1=Math.floor((x+l)*N-1e-9),Y0=Math.floor(y*N),Y1=Math.floor((y+l)*N-1e-9),w=[];
 for(let i=X0;i<=X1;i++)for(let j=Y0;j<=Y1;j++)w.push((async()=>{let zz=z,a=i,b=j,im=null;while(zz>=6&&!(im=await tegel(`${map}${zz}/${a}/${b}.webp`,sein))){zz--;a>>=1;b>>=1}if(!im)return;const s=2**(z-zz),q=512/s,k=px/(l*N),dx=Math.round((i/N-x)/l*px),dy=Math.round((j/N-y)/l*px);
  if(!map)g.imageSmoothingEnabled=false;g.drawImage(im,(i-a*s)*q,(j-b*s)*q,q,q,dx,dy,Math.round(((i+1)/N-x)/l*px)-dx,Math.round(((j+1)/N-y)/l*px)-dy);im.close()})());
 await Promise.all(w);return c}
/* hoogtes: eerst op tegelresolutie lezen, dan pas glad verkleinen (kleuren van hoogtetegels mag je niet mengen) */
async function hoogtes(x,y,l,G,maxz,sein){const z=kl(Math.ceil(Math.log2(G/512/l)-.35),0,maxz),px=Math.min(3072,Math.round(l*2**z*512)),c=await plaat("",x,y,l,px,z,sein),d=c.getContext("2d").getImageData(0,0,px,px).data,A=new Float32Array(px*px);c.width=0;
 for(let i=0;i<A.length;i++)A[i]=d[i*4+3]?Math.max(-.05,(d[i*4]*256+d[i*4+1]+d[i*4+2]/256-32768)/1000):0;
 const H=new Float32Array(G*G),n=Math.max(1,Math.round(px/G));for(let j=0;j<G;j++)for(let i=0;i<G;i++){let s=0;for(let a=0;a<n;a++)for(let b=0;b<n;b++)s+=bil(A,px,(i+(a+.5)/n)/G,(j+(b+.5)/n)/G);H[j*G+i]=s/n/n}return H}
const VS=`#version 300 es
precision highp float;uniform mat4 m;uniform vec3 b;in vec2 a;in float z;out vec3 w;out vec2 u;void main(){u=a;w=vec3(b.xy+a*b.z,z);gl_Position=m*vec4(w,1.);}`,FS=`#version 300 es
precision highp float;precision highp sampler2D;uniform sampler2D l,n;uniform vec3 cam,sun,cLo,cSun,cAmb;uniform float f0,fb,fd,haze,zon,exp0,sat,sch,gloed;uniform vec4 gat;in vec3 w;in vec2 u;out vec4 c;
float r(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(r(i),r(i+vec2(1,0)),f.x),mix(r(i+vec2(0,1)),r(i+vec2(1,1)),f.x),f.y);}
void main(){if(w.x>gat.x&&w.y>gat.y&&w.x<gat.z&&w.y<gat.w)discard;vec4 t=texture(n,u);vec3 N=vec3(t.xy,sqrt(max(.02,1.-dot(t.xy,t.xy))));
vec3 d=w-cam;float dist=length(d);vec3 ruw=texture(l,u).rgb,col=pow(ruw,vec3(2.2));/* zee: op zeehoogte én blauw op het beeld (polders liggen ook laag) */float zee=smoothstep(.014,.006,w.z)*smoothstep(.07,.03,ruw.g-ruw.b)*smoothstep(.05,.02,ruw.r-ruw.b)*smoothstep(.52,.42,ruw.r);col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,sat)*vec3(1.06,1.,.86);
vec3 dn=normalize(d);float glans=pow(max(dot(dn,normalize(vec3(sun.xy,-sun.z))),0.),24.),scheer=pow(1.-clamp(-dn.z,0.,1.),5.);vec3 lit=col*(cSun*max(dot(N,sun),0.)*t.z*zon+cAmb*(.25+.75*t.w)*(.55+.45*N.z));
lit=mix(lit,vec3(.012,.035,.06)+cLo*scheer*.55+cSun*glans*.9,zee*.92);float A=exp(-max(w.z-f0,-.06)*fb),B=exp(-max(cam.z-f0,-.06)*fb),od=max(0.,fd*dist*(abs(d.z)>1e-3?(A-B)/(-d.z*fb):A));vec2 q=w.xy*sch;od=od*(.35+2.6*ns(q*1.1+3.)*ns(q*2.7+1.))*(1.-.8*zee)+dist*haze;float T=exp(-od);
vec3 fc=mix(cLo,cSun,clamp(pow(max(dot(normalize(d),sun),0.),4.)*gloed,0.,1.));lit=(lit*T+fc*(1.-T))*exp0;lit=(lit*(2.51*lit+.03))/(lit*(2.43*lit+.59)+.14);c=vec4(pow(clamp(lit,0.,1.),vec3(.4545)),1.);}`;

async function laad(P,{t=Date.now(),knip=[],sein,G=[840,520,384],B=[2048,1536,1024]}={}){
 P=P.map((p,i)=>p&&[p[0],p[1],knip.includes(i)]).filter(p=>p&&isFinite(p[0])&&isFinite(p[1]));const wx=p=>(p[1]+180)/360,wy=p=>(1-Math.log(Math.tan(p[0]*RAD)+1/Math.cos(p[0]*RAD))/Math.PI)/2;
 let x0=9,x1=-9,y0=9,y1=-9,la=0,lo=0;for(const p of P){const a=wx(p),b=wy(p);x0=Math.min(x0,a);x1=Math.max(x1,a);y0=Math.min(y0,b);y1=Math.max(y1,b);la+=p[0]/P.length;lo+=p[1]/P.length}
 const KM=40075*Math.cos(la*RAD),cx=(x0+x1)/2,cy=(y0+y1)/2,rl=Math.max(x1-x0,y1-y0)*KM,l0=Math.max(5,rl*1.35),ls=[l0,Math.max(18,l0*2.8),Math.max(60,l0*6)];
 /* bij een loop door de nacht: het laatste of eerste licht van die dag */
 let[saz,sel]=zon(t,la,lo);if(sel<4)for(let k=1;k<96;k++){const a=zon(t-k*9e5,la,lo),b=zon(t+k*9e5,la,lo),c=a[1]>=4?a:b[1]>=4?b:null;if(c){[saz,sel]=c;break}}
 const Lv=await Promise.all(ls.map(async(l,i)=>{const s=l/KM,x=cx-s/2,y=cy-s/2,g=G[i];const[H,img]=await Promise.all([hoogtes(x,y,s,g,i?12:14,sein),plaat("imagery/",x,y,s,B[i],13,sein)]);
  const c=doek(g);c.getContext("2d").drawImage(img,0,0,g,g);const k=c.getContext("2d").getImageData(0,0,g,g).data;c.width=0;const C=new Float32Array(g*g),st=l/g*1000;
  /* bos is op het satellietbeeld donkergroen; het krijgt de hoogte van bomen, de rest blijft precies de grond */
  for(let q=0;q<C.length;q++){const r=k[q*4],gg=k[q*4+1],b=k[q*4+2],bos=kl((gg-12)/14,0,1)*kl((gg-b+2)/9,0,1)*kl((gg-r+4)/9,0,1)*kl((68-(r+gg+b)/3)/14,0,1)*(H[q]>2.3?0:1);C[q]=H[q]+bos*.019*(st<14?.62+.55*rnd(q%g,q/g|0):.85)}
  return{G:g,x:-l/2,y:-l/2,l,H,C,img}}));
 const L0=Lv[0],hg=(x,y,k="H")=>{let v=Lv[2];for(const q of Lv)if(x>q.x+q.l*.004&&y>q.y+q.l*.004&&x<q.x+q.l*.996&&y<q.y+q.l*.996){v=q;break}return bil(v[k],v.G,(x-v.x)/v.l,(y-v.y)/v.l)};
 /* spoor in km, hooguit ~900 punten, licht gladgestreken; gaten in de opname (>100 m) blijven gaten */
 let T=P.map(p=>[(wx(p)-cx)*KM,(wy(p)-cy)*KM,p[2]]);const gat=(a,b)=>b[2]===true||Math.hypot(a[0]-b[0],a[1]-b[1])>Math.max(.1,rl*.02);{let s=0;for(let i=1;i<T.length;i++)s+=Math.hypot(T[i][0]-T[i-1][0],T[i][1]-T[i-1][1]);const m=s/900;T=T.filter((p,i,A)=>{if(!i||i===A.length-1||gat(A[i-1],p)||gat(p,A[i+1]))return A.v=p;if(Math.hypot(p[0]-A.v[0],p[1]-A.v[1])<m)return false;return A.v=p})}
 const br=T.map((p,i)=>!i||gat(T[i-1],p));for(let k=0;k<3;k++)T=T.map((p,i)=>br[i]||i===T.length-1||br[i+1]?p:[(T[i-1][0]+2*p[0]+T[i+1][0])/4,(T[i-1][1]+2*p[1]+T[i+1][1])/4,p[2]]);
 const Q=T.map(p=>[p[0],p[1],hg(p[0],p[1])+.004+rl*2e-4]);let s=0;const S=Q.map((p,i)=>s+=br[i]?0:Math.hypot(p[0]-Q[i-1][0],p[1]-Q[i-1][1])),lo_=Q.reduce((m,p)=>Math.min(m,p[2]),9),hi_=Q.reduce((m,p)=>Math.max(m,p[2]),-9);
 const W={P:Q,S,br,lo:lo_,hi:hi_,rl,Lv,hg,saz,sel:kl(sel,7,38)};W.sun=[Math.sin(saz*RAD)*Math.cos(W.sel*RAD),-Math.cos(saz*RAD)*Math.cos(W.sel*RAD),Math.sin(W.sel*RAD)];
 await schaduw(W,sein);kiesKijk(W);return Object.assign(W,{teken:(x,w,h,o)=>teken(W,x,w,h,o),weg:()=>weg(W)})}

const RI=[2,6,18],RX=[],RY=[];for(let i=0;i<6;i++)for(const d of RI){RX.push(Math.cos(i*Math.PI/3+.3)*d);RY.push(Math.sin(i*Math.PI/3+.3)*d)}
/* normaal, schaduw en omgevingslicht per punt; telefoons kunnen float32 niet glad opzoeken, half-float wel */
async function schaduw(W,sein){let rust=performance.now();const s=W.sun,hz=Math.hypot(s[0],s[1]),dx=s[0]/hz,dy=s[1]/hz,tz=s[2]/hz,top=Math.max(...W.Lv.map(v=>v.C.reduce((m,x)=>x>m?x:m,-9)));for(const v of W.Lv){const Q=v.G,o=new Float32Array(Q*Q*4),st=v.l/Q,C=v.C,ver=Math.min(v.l*.5,12);
 for(let y=0;y<Q;y++){/* het scherm blijft vlot: om de 24 ms even plaats maken */if(performance.now()-rust>24){await new Promise(o=>setTimeout(o));if(sein&&sein.aborted)throw Error("gestopt");rust=performance.now()}let a=0;for(let x=0;x<Q;x++){const q=y*Q+x,z=C[q];let m=1;for(let d=1.5;d*st<ver;d=d*1.28+.5){const X=x+dx*d,Y=y+dy*d,D=d*st;if(z+D*tz>top)break;const h=X>=0&&Y>=0&&X<Q-1&&Y<Q-1?C[(Y|0)*Q+(X|0)]:W.hg(v.x+X*st,v.y+Y*st,"C"),c=(z+D*tz-h)/(D*.035+st*.2);if(c<m){m=c;if(m<=0){m=0;break}}}
  if(!(x&1)){a=0;for(let i=0;i<18;i+=3){let mx=0;for(let n=0;n<3;n++){const d=RI[n],X=x+RX[i+n]|0,Y=y+RY[i+n]|0;if(X<0||Y<0||X>=Q||Y>=Q)continue;const e=(C[Y*Q+X]-z)/(d*st);if(e>mx)mx=e}a+=mx/Math.sqrt(1+mx*mx)}}
  const xa=x?q-1:q,xb=x<Q-1?q+1:q,ya=y?q-Q:q,yb=y<Q-1?q+Q:q,nx=(C[xa]-C[xb])/(xb-xa)/st,ny=(C[ya]-C[yb])/((yb-ya)/Q)/st,l=Math.sqrt(1+nx*nx+ny*ny),i=q*4;o[i]=nx/l;o[i+1]=ny/l;o[i+2]=m;o[i+3]=1-a/6}}v.N=o}}

/* camera: kijkt naar het midden van het spoor. az = kijkrichting, el = hoe steil omlaag, d = afstand in km */
function cam(W,w,h,{az,el,d,off=0,ofx=0}){const fov=34,A=az*RAD,E=el*RAD,f=[Math.sin(A)*Math.cos(E),-Math.cos(A)*Math.cos(E),-Math.sin(E)],t=[W.mid[0],W.mid[1],(W.lo+W.hi)/2],K=t.map((x,i)=>x-f[i]*d);const gr=W.hg(K[0],K[1],"C")+.03+d*.01;if(K[2]<gr)K[2]=gr;
 const r=[Math.sin(A+Math.PI/2),-Math.cos(A+Math.PI/2),0];let u=cr(r,f);if(u[2]<0)u=u.map(x=>-x);const k=1/Math.tan(fov*RAD/2),nn=d*.012,ff=Math.max(80,W.Lv[2].l*1.2),R=[r,u,f].map(v=>[...v,-dot(v,K)]);
 const M=[R[0].map((x,i)=>x*k*h/w+2*ofx*R[2][i]),R[1].map((x,i)=>x*k-2*off*R[2][i]),R[2].map((x,i)=>x*(ff+nn)/(ff-nn)+(i===3?-2*ff*nn/(ff-nn):0)),R[2]],m=[];for(let c=0;c<4;c++)for(let j=0;j<4;j++)m.push(M[j][c]);
 return{K,f,m,p:q=>{const e=V(q,K),z=dot(e,f);return[w*(.5+ofx)+dot(e,r)*h/2*k/z,h*(.5+off)-dot(e,u)*h/2*k/z,z]}}}
function zicht(W,K,p){const d=V(K,p),l=Math.hypot(...d),e=.004+l*4e-4;for(let s=Math.max(.04,W.Lv[0].l/W.Lv[0].G*2);s<Math.min(l,12);s=s*1.1+.004){const t=s/l;if(W.hg(p[0]+d[0]*t,p[1]+d[1]*t)>p[2]+d[2]*t+e)return 0}return 1}
/* het spoor past altijd in hetzelfde vak (in delen van 1080 breed) */
function kader(W,w,h,vak,o){let d=o.d||W.rl*2+1,q,f;const k=1080/w,H=h*k;for(let i=0;i<16;i++){const c=cam(W,w,h,{...o,d});q=[9e9,9e9,-9e9,-9e9];for(const p of W.P){const s=c.p(p);if(s[2]<d*.05){q=[-4e3,-4e3,4e3,4e3];break}q=[Math.min(q[0],s[0]*k),Math.min(q[1],s[1]*k),Math.max(q[2],s[0]*k),Math.max(q[3],s[1]*k)]}
  f=Math.max((q[2]-q[0])/(vak[2]-vak[0]),(q[3]-q[1])/(vak[3]-vak[1]));d=kl(d*(1+(Math.min(f,3)-1)*.85),1.2,400);if(Math.abs(f-1)<.005)break}
 return{az:o.az,el:o.el,d,vul:(q[2]-q[0])*(q[3]-q[1])/((vak[2]-vak[0])*(vak[3]-vak[1])),ofx:((vak[0]+vak[2])/2-(q[0]+q[2])/2)/1080,off:(vak[3]-q[3]-Math.max(0,(vak[3]-vak[1]-(q[3]-q[1]))*.4))/H}}
/* kies de kant waar je het meeste van de route ziet, liefst met het licht schuin tegemoet */
function kiesKijk(W){const X=W.P.map(p=>p[0]),Y=W.P.map(p=>p[1]);W.mid=[(Math.min(...X)+Math.max(...X))/2,(Math.min(...Y)+Math.max(...Y))/2];const vak=[110,520,850,1262],st=Math.max(1,W.P.length/110|0),P=W.P.filter((_,i)=>i%st===0);let b=null;
 /* vlak land heeft geen reliëf om naar te kijken: dan van hoger */const vlk=1-kl((W.hi-W.lo)/W.rl/.05,0,1);for(const el of[16,20,25,31,42])for(let i=0;i<24;i++){const az=i*15,o=kader(W,1080,1920,vak,{az,el}),c=cam(W,1080,1920,o);let z=0;for(const p of P)z+=zicht(W,c.K,p);z/=P.length;const m=Math.cos((az-W.saz)*RAD),pt=z*1.5+Math.min(o.vul,1)*.85+m*.22-(el-16)*(.036-.038*vlk);if(!b||pt>b.pt)b={pt,az,el,z}}W.kijk=b}

/* een GL-vlak voor alles: iPhones staan maar enkele vlakken tegelijk toe */
let GLS=null;function glx(){if(GLS&&!GLS.gl.isContextLost())return GLS;const c=doek(16),gl=c.getContext("webgl2",{antialias:true,alpha:true,preserveDrawingBuffer:true});if(!gl)throw Error("geen webgl2");
 const sk=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x)||"shader");return x},pr=gl.createProgram();gl.attachShader(pr,sk(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sk(gl.FRAGMENT_SHADER,FS));gl.bindAttribLocation(pr,0,"a");gl.bindAttribLocation(pr,1,"z");gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error("gl");return GLS={c,gl,pr,an:gl.getExtension("EXT_texture_filter_anisotropic"),W:null}}
function weg(W){const S=GLS;for(const v of W.Lv)if(v.img.width)v.img.width=v.img.height=0;if(S&&S.W===W){for(const v of W.Lv){S.gl.deleteTexture(v.tl);S.gl.deleteTexture(v.tn);v.bf.forEach(b=>S.gl.deleteBuffer(b));S.gl.deleteVertexArray(v.va)}S.W=null;S.c.width=S.c.height=16}}
function zet(W){const S=glx(),{gl}=S;if(S.W===W)return S;if(!W.Lv[0].N)throw Error("landschap al losgelaten");if(S.W)weg(S.W);const tex=(f,mip)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);f();for(const[k,v]of[[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(mip){gl.generateMipmap(gl.TEXTURE_2D);if(S.an)gl.texParameterf(gl.TEXTURE_2D,S.an.TEXTURE_MAX_ANISOTROPY_EXT,8)}return t};
 for(const v of W.Lv){v.tl=tex(()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v.img),1);v.tn=tex(()=>gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,v.G,v.G,0,gl.RGBA,gl.FLOAT,v.N));
  const n=v.G,a=new Float32Array(n*n*3),ix=new Uint32Array((n-1)**2*6);let j=0;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x;a[i*3]=(x+.5)/n;a[i*3+1]=(y+.5)/n;a[i*3+2]=v.C[i];if(x<n-1&&y<n-1){ix[j++]=i;ix[j++]=i+1;ix[j++]=i+n;ix[j++]=i+1;ix[j++]=i+n+1;ix[j++]=i+n}}
  v.n=j;v.va=gl.createVertexArray();gl.bindVertexArray(v.va);v.bf=[gl.createBuffer(),gl.createBuffer()];gl.bindBuffer(gl.ARRAY_BUFFER,v.bf[0]);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,12,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,1,gl.FLOAT,false,12,8);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,v.bf[1]);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW)}
 /* alles staat nu op de grafische kaart: de kopie in het gewone geheugen meteen loslaten (een iPhone sluit te zware pagina's) */for(const v of W.Lv){v.img.width=v.img.height=0;v.N=null}
 S.W=W;return S}
const tm=c=>`rgb(${c.map(x=>Math.round(255*Math.pow(kl((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1),.4545)))})`,zacht=t=>t<0?0:t>1?1:t*t*(3-2*t);
/* c = camera 0..1 (1 = stilstaand beeld), r = hoeveel van de route al getekend is */
function teken(W,x,w,h,{vak=[110,520,850,1262],c=1,r=1}={}){const S=zet(W),{gl,pr}=S;if(S.c.width!==w||S.c.height!==h){S.c.width=w;S.c.height=h}
 const kk=w+"|"+h+"|"+vak.join();if(W.kk!==kk){W.kk=kk;W.ka=kader(W,w,h,vak,W.kijk);W.vK=""}
 const e=1-zacht(c),C=cam(W,w,h,{...W.ka,az:W.ka.az-30*e,el:W.ka.el-W.ka.el*.38*e,d:W.ka.d*(1+.45*e)}),warm=1-zacht((W.sel-9)/20),sch=kl(6/W.ka.d,.05,1.5),rel=Math.max(.12,W.hi-W.lo);
 const O={fd:3.6*sch*(.35+.65*warm),fb:kl(8/rel,5,45),haze:.075/Math.max(6,W.ka.d),zon:3.6+5.4*warm,exp0:1.2-.15*(1-warm),sat:.74+.04*warm,f0:W.lo,sch,gloed:.25+.65*warm,cLo:mx3([.27,.40,.56],[.16,.22,.30],warm),cSun:mx3([.86,.82,.74],[.95,.55,.28],warm),cAmb:mx3([.30,.38,.48],[.20,.29,.42],warm)};
 gl.useProgram(pr);gl.enable(gl.DEPTH_TEST);gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const u=k=>gl.getUniformLocation(pr,k);gl.uniform1i(u("l"),0);gl.uniform1i(u("n"),1);gl.uniformMatrix4fv(u("m"),false,C.m);gl.uniform3fv(u("cam"),C.K);gl.uniform3fv(u("sun"),W.sun);for(const k in O)Array.isArray(O[k])?gl.uniform3fv(u(k),O[k]):gl.uniform1f(u(k),O[k]);
 W.Lv.forEach((v,i)=>{gl.uniform3f(u("b"),v.x,v.y,v.l);const q=W.Lv[i-1];gl.uniform4f(u("gat"),...(q?[q.x+q.l*.015,q.y+q.l*.015,q.x+q.l*.985,q.y+q.l*.985]:[9e9,9e9,-9e9,-9e9]));[v.tl,v.tn].forEach((t,k)=>{gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D,t)});gl.bindVertexArray(v.va);gl.drawElements(gl.TRIANGLES,v.n,gl.UNSIGNED_INT,0)});
 /* lucht */const hy=C.p([C.K[0]+C.f[0]*1e3,C.K[1]+C.f[1]*1e3,C.K[2]])[1],q0=Math.pow(Math.max(0,dot(nrm([C.f[0],C.f[1],0]),W.sun)),4)*O.gloed,fc=mx3(O.cLo,O.cSun,q0).map(v=>v*O.exp0),tp=mx3([.10,.20,.36],[.035,.075,.12],warm),G=x.createLinearGradient(0,Math.min(hy,h*.3)-h*.5,0,hy+h*.01);for(let i=0;i<=8;i++)G.addColorStop(i/8,tm(mx3(tp,fc,Math.pow(i/8,1.9))));x.fillStyle=G;x.fillRect(0,0,w,h);
 const zp=C.p(C.K.map((v,i)=>v+W.sun[i]*1e3));if(zp[2]>0&&warm>.05){x.save();x.globalCompositeOperation="screen";x.globalAlpha=warm;const q=x.createRadialGradient(zp[0],zp[1],0,zp[0],zp[1],w*.95);q.addColorStop(0,"rgba(255,225,180,1)");q.addColorStop(.05,"rgba(255,190,120,.7)");q.addColorStop(.3,"rgba(235,130,70,.28)");q.addColorStop(1,"rgba(200,80,40,0)");x.fillStyle=q;x.fillRect(0,0,w,h);x.restore()}
 x.drawImage(S.c,0,0);
 /* route: wat achter een berg ligt blijft vaag zichtbaar */
 const Z=w/1080,P=W.P,s=W.S,tot=s[s.length-1],eind=Math.max(.002,r)*tot,Q=P.map(C.p),vK=C.K.map(v=>v.toFixed(2)).join();if(W.vK!==vK){W.vK=vK;W.zi=P.map(p=>zicht(W,C.K,p));/* losse punten niet laten flikkeren */W.zi=W.zi.map((v,i,A)=>i&&i<A.length-1&&A[i-1]===A[i+1]?A[i-1]:v)}
 let laatst=0;while(laatst<P.length-1&&s[laatst+1]<=eind)laatst++;x.save();x.lineCap=x.lineJoin="round";for(const[br,kleur,gl_,al]of[[15,"rgba(10,14,12,.6)",0,.55],[8.5,"#FF6A1F",16,1],[3,"#FFE9D2",0,.95]])for(const v of[0,1]){x.globalAlpha=v?al:al*.28;x.strokeStyle=kleur;x.shadowColor=gl_?"rgba(255,110,40,.9)":"transparent";x.shadowBlur=gl_*Z;let i=1;while(i<=laatst){if(W.br[i]||!!(W.zi[i]&&W.zi[i-1])!==!!v){i++;continue}
  x.beginPath();x.moveTo(Q[i-1][0],Q[i-1][1]);const b=i;while(i<=laatst&&!W.br[i]&&!!(W.zi[i]&&W.zi[i-1])===!!v&&(!v||i-b<10)){x.lineTo(Q[i][0],Q[i][1]);i++}x.lineWidth=br*Z*kl(W.ka.d/Q[b][2],.6,1.6);x.stroke()}}
 if(r<1){const q=Q[laatst];x.shadowColor="#ff7a30";x.shadowBlur=50*Z;x.globalAlpha=1;x.fillStyle="#fff";x.beginPath();x.arc(q[0],q[1],13*Z,0,7);x.fill();x.fill()}x.restore()}
return{laad,zon,kan:()=>{try{return!!glx()}catch{return false}}}})();
