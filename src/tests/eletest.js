// Bewaakt de routecijfers bij elke release: hoogtemeters tegen openbare bronnen (ele_ref.json: hoogteprofiel uit het open terreinmodel van
// UTMB-parcoursen met de hoogtemeters van de organisator, en vlakke routes met die uit de laserkaarten van Vlaanderen, Nederland en Frankrijk)
// en de indeling verhard/onverhard. Gebruik: node src/tests/eletest.js
const fs=require("fs"),path=require("path"),s=fs.readFileSync(path.join(__dirname,"../src.html"),"utf8");
const cut=(a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);if(i<0||j<0)throw Error("niet gevonden: "+a);return s.slice(i,j)};
const line=a=>cut(a,"\n");
const M=new Function(line("const hav=")+"\n"+cut("const EL_ST=","// Hoogte uit het open terreinmodel")+line("const wayTagStr=")+"\n"+cut("function wayCls(","function parseLeg(")+"return{eleCalc,EL_DEM,wayCls,legSurf}")();
let bad=0;const ok=(c,t)=>{console.log((c?"✓ ":"✗ ")+t);if(!c)bad++};
const REF=JSON.parse(fs.readFileSync(path.join(__dirname,"ele_ref.json"))),K=1/111.19492664;// 1 km in graden
const run=(r,raw)=>M.eleCalc(r.z.map((z,i)=>[i*r.st/1000*K,0,z]),...(raw===1?[]:M.EL_DEM)).up,med=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
const H=REF.filter(r=>r.t==="heuvel"),V=REF.filter(r=>r.t==="vlak"),q=H.map(r=>run(r)/r.up);
ok(med(q)>.94&&med(q)<1.05,`heuvels en bergen: mediaan ${med(q).toFixed(2)} van de organisator (${H.length} parcoursen)`);
ok(q.filter(x=>Math.abs(x-med(q))<.15).length>=q.length*.75,"heuvels en bergen: minstens 3 op 4 parcoursen binnen 15% van die mediaan");
const v=V.map(r=>run(r)).reduce((a,b)=>a+b,0)/V.reduce((a,r)=>a+r.up,0);ok(v>.9&&v<1.1,`vlak land: ${v.toFixed(2)} van de lasermeting (${V.length} routes)`);
// trillende hoogtedata op vlak land mag geen klimmeters opleveren
ok(run({st:20,z:Array.from({length:700},(_,i)=>10+(i%2)+(i%3)*.5)},1)<=4,"trilling van 1 à 2 m in ruwe hoogtes telt niet als klimmen");
for(const [t,c] of [["highway=track surface=unpaved","bos"],["highway=path surface=unpaved","single"],["highway=path surface=woodchips","single"],["highway=cycleway surface=compacted","grind"],["highway=footway","verhard"],["highway=track tracktype=grade1","verhard"],["highway=track","bos"],["highway=path","single"],["highway=residential","verhard"],["highway=path surface=paved","verhard"],["highway=service surface=concrete:plates","verhard"],["highway=footway tracktype=grade4","single"],["highway=path surface=gravel","single"],["highway=track tracktype=grade3","bos"]])ok(M.wayCls(t)===c,`${t} = ${c}${M.wayCls(t)===c?"":" (kreeg "+M.wayCls(t)+")"}`);
const l=M.legSurf({pts:[[0,0,1],[K,0,1,"bos"],[2*K,0,1,"bos"],[4*K,0,1,"verhard"]]});ok(Math.abs(l.paved-.5)<.01&&l.surf.length===2,"ondergrond per stuk telt op tot de juiste verdeling");
if(bad){console.error("✗ "+bad+" fout(en) in de routecijfers");process.exit(1)}
