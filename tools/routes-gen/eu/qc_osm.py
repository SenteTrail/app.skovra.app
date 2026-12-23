# Tweede kwaliteitscontrole met de volledige OSM-gegevens (osm_flags_scan.py, open planeet op S3):
# - Jonah 22/12: "volledig en juist informeren, niet verbergen" en "de paden moeten bestaan":
#   T6 (klimwerk) en via ferrata blijven, als afgeraden en op eigen risico; trail_visibility=no (geen pad te zien) over 100 m: weg;
#   meer dan 150 m zonder bestaand pad onder de route: weg
# - T4 en T5 (alpien, Jonah 22/12: "niets mis mee, moet alleen goed vermeld staan"): route blijft, met veld alp
#   {g: hoogste graad, km: {graad: km}} en een waarschuwing met uitleg; T3 over 1 km: waarschuwing
# - trail_visibility horrible over 200 m: waarschuwing
# - seizoens- of tijdsafsluiting (access/foot:conditional, seasonal) over 100 m: met maanden -> veld cl (app verbergt buiten seizoen),
#   anders een waarschuwing; T3 over 1 km en trail_visibility=bad over 500 m: waarschuwing
# Gebruik: OSMFLAGS=/tmp/tt/osmflags.npz python3 qc_osm.py <repo-root> [regio ...]
import json,os,sys,re,math,numpy as np,shapely
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),".."))
from recalc_surf import fetch,SEG
from recalc_ele import dec
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from nl_text import voorwaarde
ROOT=sys.argv[1];ONLY=[a for a in sys.argv[2:] if a[:2]!="--"];HERE=os.path.dirname(os.path.abspath(__file__))
FF=os.environ.get("OSMFLAGS","/tmp/tt/osmflags.npz");Z=np.load(FF);FI=Z["id"];FS=Z["sac"];FV=Z["vis"];FC=Z["cond"];FVF=Z["vf"] if "vf" in Z.files else np.zeros(len(FI),np.int8)
CT=json.load(open(FF.replace(".npz","_cond.json")))
MON={m:i+1 for i,m in enumerate("jan feb mar apr may jun jul aug sep oct nov dec".split())}
def flags(w):
  k=np.searchsorted(FI,w)
  return (int(FS[k]),int(FV[k]),int(FC[k]),int(FVF[k])) if k<len(FI) and FI[k]==w else (0,0,0,0)
KEY=re.compile(r"\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|wet|snow|flood|flooding|winter|hunting|breeding|nesting|sunset|sunrise)|\d{1,2}:\d\d",re.I)
def relevant(t):
  # toegangsbeperkingen per seizoen, weer of uur (ook zonsondergang-zonsopgang, Jonah 22/12: vermelden); seasonal=yes/no zegt te weinig
  parts=[x.strip() for x in t.split(";") if x.strip()]
  keep=[x for x in parts if x.split("=")[0] in("access:conditional","foot:conditional") and KEY.search(x)]
  return "; ".join(keep)
def months(t):
  m=re.search(r"no\s*@\s*\(?\s*([A-Za-z]{3})[a-z]*\s*\d{0,2}\s*-\s*([A-Za-z]{3})",t)
  if not m or m.group(1).lower() not in MON or m.group(2).lower() not in MON:return None
  a,b=MON[m.group(1).lower()],MON[m.group(2).lower()];return [b%12+1,(a-2)%12+1]  # open = na de sluiting tot ervoor
rep=json.load(open(f"{HERE}/qc_report.json"))
F=[f"{ROOT}/sug.json"]+sorted(f"{ROOT}/sug/{x}" for x in os.listdir(f"{ROOT}/sug") if x.endswith(".json") and x!="index.json")
for f in F:
  reg="ardennen" if f.endswith("/sug.json") else os.path.basename(f)[:-5]
  if ONLY and reg not in ONLY:continue
  R=json.load(open(f))
  if not R:continue
  o=f"{SEG}/{os.path.basename(f)[:-5]}.parquet"
  if not os.path.exists(o):
    try:fetch(f,o)
    except Exception as e:print("fetch fout",reg,e,flush=True);continue
  import pyarrow.parquet as pq
  Tr=[np.array([q[:2] for q in dec(r["p"])],float) for r in R];la0=float(np.mean(np.concatenate(Tr)[:,0]));KX=111320*math.cos(math.radians(la0));KY=110574
  T=pq.read_table(o);G=shapely.from_wkb(np.array(T["geometry"].to_pylist(),dtype=object));G=shapely.transform(G,lambda c:c*[KX,KY])
  RL=[shapely.linestrings(np.c_[t[:,1]*KX,t[:,0]*KY]) for t in Tr];tree=shapely.STRtree(G);use=np.unique(tree.query(RL,predicate="dwithin",distance=12)[1])
  S=T.select(["sources","class"]).take(use).to_pylist();G=G[use];L=shapely.length(G);tree=shapely.STRtree(G)
  PC=np.array([x["class"] in("path","footway","steps") for x in S]);W=[[(int(s["record_id"][1:].split("@")[0]),*(s.get("between") or (0,1))) for s in (x["sources"] or []) if s["dataset"]=="OpenStreetMap" and s["record_id"].startswith("w")] for x in S]
  keep=[];out=[];nw=0;ncl=0;nalp=0
  for r,l in zip(R,RL):
    D=l.length;s=np.arange(10,D,20);p=shapely.line_interpolate_point(l,s)
    i,j=tree.query(p,predicate="dwithin",distance=10)
    acc={"vf":0,"off":0,"onb":0,"T6":0,"T5":0,"T4":0,"T3":0,"vis5":0,"vis4":0,"vis3":0};cond={};first={}
    if len(i):
      d=shapely.distance(G[j],p[i]);k=np.lexsort((d,i));i,j=i[k],j[k];u,fi=np.unique(i,return_index=True)
      for x in fi:
        h=shapely.line_locate_point(G[j[x]],p[i[x]])/max(1e-6,L[j[x]]);w=next((w for w in W[j[x]] if w[1]<=h<=w[2]),None)
        if not w:continue
        sac,vis,cd,vf=flags(w[0])
        if vf:acc["vf"]+=20
        km=s[i[x]]/1000*(r["d"]/max(D/1000,.1))
        if sac==0 and PC[j[x]]:acc["onb"]+=20
        if sac>=6:acc["T6"]+=20
        elif sac==5:acc["T5"]+=20
        elif sac==4:acc["T4"]+=20
        elif sac==3:acc["T3"]+=20
        if vis>=5:acc["vis5"]+=20
        elif vis==4:acc["vis4"]+=20
        elif vis==3:acc["vis3"]+=20
        if cd:cond[w[0]]=cond.get(w[0],0)+20;first.setdefault(w[0],km)
    acc["off"]=20*(len(s)-len(np.unique(i)))
    why=None
    if acc["off"]>=150:why="niet op een bestaand pad"
    elif acc["vis5"]>=100:why="geen pad zichtbaar op het terrein"
    if why:out.append(dict(id=r["id"],n=r["n"],why=why,m=max(acc.values())));continue
    sf=r.get("safe") if isinstance(r.get("safe"),dict) else {};wl=[x for x in sf.get("warn",[]) if not str(x[1]).startswith(("Afgeraden","Via ferrata","Alpien pad","Moeilijk alpien pad","Veeleisend bergpad","Pad slecht zichtbaar","Pad op het terrein","Graad onbekend","Afsluiting volgens"))]
    r.pop("alp",None)
    if acc["T6"]>=50:g=6
    elif acc["T5"]>=50:g=5
    elif acc["T4"]>=100:g=4
    else:g=0
    el=np.array([q[2] for q in dec(r["p"]) if len(q)>2] or [0]);berg=el.max()>=1800 or r.get("e",0)/max(r["d"],1)>=60
    onb=acc["onb"]>=500 and berg
    if g or onb:
      r["alp"]=dict(g=g,km={str(k):round(acc[f"T{k}"]/1000,1) for k in (3,4,5,6) if acc[f"T{k}"]>=(50 if k>=5 else 100)})
      if acc["T6"]>=50:wl.append([0,f"Afgeraden: klimwerk (T6) over {round(max(acc['T6'],100)/1000,1)} km. Lopen is daar wellicht niet mogelijk; klimervaring en vaak materiaal nodig. Op eigen risico."])
      if acc["T5"]>=50:wl.append([0,f"Moeilijk alpien pad (T5) over {round(max(acc['T5'],100)/1000,1)} km: klauterwerk met handen, blootgestelde passages, alpiene ervaring nodig en vast ter been zijn"])
      if acc["T4"]>=100:wl.append([0,f"Alpien pad (T4) over {round(acc['T4']/1000,1)} km: soms handen nodig, steil en blootgesteld, vast ter been en zonder hoogtevrees"])
      if onb:r["alp"]["onb"]=round(acc["onb"]/1000,1);wl.append([0,f"Graad onbekend over {round(acc['onb']/1000,1)} km bergpad: niet ingeschaald, reken op ruw en mogelijk alpien terrein"])
      nalp+=1
    if acc["vf"]>=20:
      r.setdefault("alp",dict(g=0,km={}))["vf"]=round(max(acc["vf"],100)/1000,1)
      wl.append([0,f"Afgeraden: via ferrata over {round(max(acc['vf'],100)/1000,1)} km. Enkel met via-ferrataset, helm en ervaring; lopen is daar niet mogelijk. Op eigen risico."])
    if acc["vis4"]>=200:wl.append([0,"Pad op het terrein nauwelijks zichtbaar over %s km: goede navigatie en ervaring nodig"%round(acc["vis4"]/1000,1)])
    if acc["T3"]>=1000:wl.append([0,f"Veeleisend bergpad (T3) over {round(acc['T3']/1000,1)} km: vast ter been, soms handen nodig"])
    if acc["vis3"]>=500:wl.append([0,"Pad slecht zichtbaar over %s km: navigatie nodig"%round(acc["vis3"]/1000,1)])
    cl=[c for c in r.get("cl",[]) if not c["id"].startswith("osm")]
    for w,m in cond.items():
      if m<100:continue
      t=relevant(CT.get(str(w),""))
      if not t:continue
      mo=months(t)
      if mo:cl.append(dict(id=f"osm{w}",naam="Pad",open=mo,why=voorwaarde(t),tag=t,km=round(m/1000,1)))
      else:wl.append([round(first[w],1),f"Afsluiting volgens OpenStreetMap: {voorwaarde(t)}"])
    if cl:r["cl"]=cl;ncl+=1
    elif "cl" in r:r.pop("cl")
    if wl or sf.get("warn"):sf["warn"]=wl;r["safe"]=sf;nw+=bool(wl)
    keep.append(r)
  rep.setdefault(reg,dict(checked=len(R),removed=[]))["removed"]+=out
  if "--dry" not in sys.argv:json.dump(keep,open(f,"w"),ensure_ascii=False,separators=(",",":"))
  print(reg,len(R),"weg:",len(out),[o["why"] for o in out][:4],"waarschuwing:",nw,"alpien:",nalp,"seizoen:",ncl,flush=True)
if "--dry" not in sys.argv:json.dump(rep,open(f"{HERE}/qc_report.json","w"),ensure_ascii=False,indent=0)
