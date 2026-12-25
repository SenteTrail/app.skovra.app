// Geeft elke suggestie (en de vaste routes) een naam uit src/naam.js. Schrijft tools/routes-gen/eu/namen.json: {id:[plek,plek] | [plek] | "plaats"}.
// gebruik: node naam_sug.js <map met <gebied>.json uit naam_feat.py> [--alles]   (zonder --alles enkel routes die nog geen naam hebben)
const fs=require("fs"),path=require("path"),ROOT=path.join(__dirname,"../../.."),N=require(path.join(ROOT,"src/naam.js"))(),UIT=path.join(__dirname,"namen.json");
const J=f=>JSON.parse(fs.readFileSync(f,"utf8")),D=process.argv[2],alles=process.argv.includes("--alles");
const dp=s=>{const o=[],v=[0,0,0];let i=0;while(i<s.length){for(let k=0;k<3;k++){let b,h=0,r=0;do{b=s.charCodeAt(i++)-63;r|=(b&31)<<h;h+=5}while(b>=32);v[k]+=r&1?~(r>>1):r>>1}o.push([v[0]/1e5,v[1]/1e5])}return o};
const oud=!alles&&fs.existsSync(UIT)?J(UIT):{},uit={...oud},key=p=>[...p].map(x=>x.toLowerCase()).sort().join("|"),bezet=new Set(Object.values(oud).filter(Array.isArray).map(key));
let n=0,een=0,rond=0,dub=0;
function groep(id,L){const f=path.join(D,id+".json"),T=L.filter(r=>!uit[r.id]);if(!T.length||!fs.existsSync(f))return;const F=J(f);
  // korte routes eerst: die hebben het minst keuze
  for(const r of T.sort((a,b)=>a.d-b.d)){const t=r.p?dp(r.p):r.trk,k=N.kies(N.paren(t,F,{plaats:String(r.w||"").split(",")[0]}),bezet);n++;
    if(k){uit[r.id]=k.p;bezet.add(k.k);if(k.p.length<2)een++;if(k.dub)dub++}else{uit[r.id]=String(r.w||r.n).split(",")[0];rond++}}}
const mag=process.env.GEBIEDEN?new Set(process.env.GEBIEDEN.split(",")):null;
for(const g of J(path.join(ROOT,"sug/index.json"))){if(mag&&!mag.has(g.id))continue;const f=g.id==="ardennen"?"sug.json":"sug/"+g.id+".json";if(fs.existsSync(path.join(ROOT,f)))groep(g.id,J(path.join(ROOT,f)))}
{const s=fs.readFileSync(path.join(ROOT,"src/routes.js"),"utf8"),i=s.indexOf("const ROUTES=")+13,A=JSON.parse(s.slice(i,s.indexOf("\n",i)).replace(/;$/,""));for(const r of A)groep("vast-"+r.id,[r])}
fs.writeFileSync(UIT,"{\n"+Object.keys(uit).sort().map(k=>JSON.stringify(k)+":"+JSON.stringify(uit[k])).join(",\n")+"\n}\n");
console.log(`namen: ${n} nieuw, ${een} met één plek, ${rond} "Rond <plaats>", ${dub} dubbel, ${Object.keys(uit).length} in totaal`);
