/* Een film (h264 in mp4) maken uit getekende beelden, op het toestel zelf. FILM.kan() zegt of het toestel dat kan (iPhone vanaf iOS 16.4). */
const FILM=(()=>{
const COD=["avc1.640028","avc1.4d0028","avc1.42e028"];let keus=null;
const conf=(codec,w,h,fps,snel)=>({codec,width:w,height:h,framerate:fps,bitrate:9e6,avc:{format:"avc"},...(snel?{latencyMode:"realtime"}:{})});
const tijd=(p,ms,wat)=>{let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(Error(wat)),ms)})]).finally(()=>clearTimeout(t))};
/* De encoder draait in een eigen draad: loopt hij vast, dan gooien we die weg en merkt de app er niets van (nooit wachten op close()) */
const DRAAD=`let e=null,n=0;onmessage=async({data:m})=>{try{if(m.c){e=new VideoEncoder({output:(c,x)=>{const b=x&&x.decoderConfig&&x.decoderConfig.description,d=new Uint8Array(c.byteLength);c.copyTo(d);postMessage({d,t:c.timestamp,k:c.type==="key",b:b?(ArrayBuffer.isView(b)?new Uint8Array(b.buffer,b.byteOffset,b.byteLength).slice():new Uint8Array(b).slice()):null},[d.buffer])},error:x=>postMessage({fout:String(x&&x.message||x)})});e.configure(m.c)}
else if(m.f){e.encode(m.f,{keyFrame:m.k});m.f.close();postMessage({in:1})}else if(m.p){const w=m.w,h=m.h,b=new Uint8Array(w*h*1.5);for(let i=0;i<6;i++){b.fill(40*i);const f=new VideoFrame(b,{format:"I420",codedWidth:w,codedHeight:h,timestamp:Math.round(i*1e6/30)});e.encode(f,{keyFrame:!i});f.close()}await e.flush();postMessage({af:1})}else if(m.af){await e.flush();postMessage({af:1})}}catch(x){postMessage({fout:String(x&&x.message||x)})}}`;
function draad(c,op){const u=URL.createObjectURL(new Blob([DRAAD],{type:"text/javascript"})),w=new Worker(u);w.onmessage=({data:m})=>op(m);w.onerror=e=>op({fout:e.message||"draad"});w.postMessage({c});return{zend:(m,o)=>w.postMessage(m,o||[]),weg:()=>{w.terminate();URL.revokeObjectURL(u)}}}
/* "Ondersteund" zegt niet alles: in de iPhone-simulator (25/12) zei hij ja en kwam er nooit een beeld uit. Daarom eerst echt enkele beelden maken */
async function proef(c){let n=0,w=null;try{await tijd(new Promise((ok,no)=>{w=draad(c,m=>{if(m.fout)no(Error(m.fout));else if(m.d)n++;else if(m.af)n?ok():no(Error("leeg"))});w.zend({p:1,w:c.width,h:c.height})}),6000,"encoder antwoordt niet");return true}catch(e){return e.message==="encoder antwoordt niet"?null:false}finally{if(w)w.weg()}}
/* zegt: enkel wat het toestel belooft (snel en zonder risico). kan: echt geprobeerd */
const zegt=async(w=1080,h=1920,fps=30)=>{if(!window.VideoEncoder||!window.VideoFrame||!window.Worker)return[];const o=[];for(const snel of[false,true])for(const k of COD)try{const c=conf(k,w,h,fps,snel);if((await tijd(VideoEncoder.isConfigSupported(c),3000,"x")).supported){o.push(c);break}}catch{}return o};
const kan=(w=1080,h=1920,fps=30)=>keus||(keus=(async()=>{for(const c of await zegt(w,h,fps)){const p=await proef(c);if(p)return c;/* antwoordt hij niet, dan niet nog eens: elke poging houdt beelden vast in het geheugen */if(p===null)break}return null})());
/* mp4 schrijven: alle getallen groot-eerst, een doos = lengte + naam + inhoud */
const u32=(...v)=>v.flatMap(n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255]),u16=(...v)=>v.flatMap(n=>[n>>8&255,n&255]),tk=s=>[...s].map(c=>c.charCodeAt(0));
const doos=(n,...d)=>{const p=d.map(x=>x instanceof Uint8Array?x:Uint8Array.from(x)),l=p.reduce((s,x)=>s+x.length,8),o=new Uint8Array(l);o.set(u32(l));o.set(tk(n),4);let i=8;for(const x of p){o.set(x,i);i+=x.length}return o};
const MAT=u32(65536,0,0,0,65536,0,0,0,0x40000000),nul=n=>new Uint8Array(n);
function mp4(S,avcC,w,h,fps,eind){const T=100,TS=fps*T,n=S.length,ts=S.map(s=>Math.round(s.t/1e6*TS)),dt=[...ts].sort((a,b)=>a-b),D=Math.round(eind*TS)-dt[0],du=dt.map((t,i)=>Math.max(1,(i<n-1?dt[i+1]:dt[0]+D)-t)),af=ts.map((t,i)=>t-dt[i]),sh=-Math.min(0,...af),moov=pos=>doos("moov",
  doos("mvhd",u32(0,0,0,TS,D,65536),u16(256),nul(10),MAT,nul(24),u32(2)),
  doos("trak",doos("tkhd",u32(3,0,0,1,0,D),nul(8),u16(0,0,0,0),MAT,u32(w*65536,h*65536)),
   doos("mdia",doos("mdhd",u32(0,0,0,TS,D),u16(0x55C4,0)),doos("hdlr",u32(0,0),tk("vide"),nul(12),tk("Video"),[0]),
    doos("minf",doos("vmhd",u32(1),nul(8)),doos("dinf",doos("dref",u32(0,1),doos("url ",u32(1)))),
     doos("stbl",doos("stsd",u32(0,1),doos("avc1",nul(6),u16(1),nul(16),u16(w,h),u32(72*65536,72*65536,0),u16(1),nul(32),u16(24,65535),doos("avcC",avcC),doos("colr",tk("nclx"),u16(1,1,1),[0]))),
      doos("stts",u32(0,n,...du.flatMap(d=>[1,d]))),...(af.some(x=>x!==af[0])?[doos("ctts",u32(0,n,...af.flatMap(x=>[1,x+sh])))]:[]),
      doos("stss",u32(0,S.filter(s=>s.k).length,...S.flatMap((s,i)=>s.k?[i+1]:[]))),doos("stsc",u32(0,1,1,n,1)),doos("stsz",u32(0,0,n,...S.map(s=>s.d.length))),doos("stco",u32(0,1,pos)))))));
 const kop=doos("ftyp",tk("isom"),u32(512),tk("isomiso2avc1mp41")),m=moov(kop.length+moov(0).length+8),l=S.reduce((s,x)=>s+x.d.length,8);
 return new Blob([kop,m,Uint8Array.from([...u32(l),...tk("mdat")]),...S.map(s=>s.d)],{type:"video/mp4"})}
/* teken(i) zet beeld i op het doek; stop() waar = afgebroken, dan komt er null */
async function maak(doek,n,teken,{fps=30,stop=()=>false,stap=()=>{}}={}){const keuze=await kan(doek.width,doek.height,fps);if(!keuze)return null;const S=[];let avcC=null,fout=null,uit=0,af=null,laatst=performance.now();const rust=()=>new Promise(r=>setTimeout(r,4));
 const w=draad({...keuze,width:doek.width,height:doek.height},m=>{laatst=performance.now();if(m.fout)fout=Error(m.fout);else if(m.in)uit++;else if(m.d){if(m.b&&!avcC)avcC=m.b;S.push(m)}else if(m.af)af=true});
 try{for(let i=0;i<n;i++){if(stop())return null;teken(i);const f=new VideoFrame(doek,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});w.zend({f,k:i%(fps*2)===0},[f]);stap((i+1)/n);
   /* hoogstens een handvol beelden tegelijk onderweg: elk neemt 8 MB. Sommige encoders houden beelden vast tot er meer komen, dus na 0,4 s toch het volgende geven */
   const t0=performance.now();do await new Promise(r=>setTimeout(r));while(!fout&&!stop()&&(i+1-uit>2||i+1-S.length>4&&performance.now()-t0<400||i+1-S.length>20)&&performance.now()-laatst<8000);if(fout)throw fout;if(performance.now()-laatst>=8000)throw Error("encoder staat stil")}
  w.zend({af:1});laatst=performance.now();while(!af){if(fout)throw fout;if(stop())return null;if(performance.now()-laatst>15000)throw Error("encoder rondt niet af");await rust()}
  if(!avcC||!S.length)throw Error("film leeg");return mp4(S,avcC,doek.width,doek.height,fps,n/fps)}finally{w.weg()}}
return{kan,zegt,maak}})();
