# Mountainbikepaden in de Sente-suggesties (mtb_scan.py, open OSM-planeet):
# - minstens 40 m over een pad waar voetgangers niet mogen (foot=no, access=no): route weg ("verboden voor voetgangers")
# - minstens PRIVE m (standaard 200) over een privéweg (access=private zonder toelating voor voetgangers): veld prive = m en een duidelijke
#   waarschuwing (Jonah: volledig en juist informeren). Met PRIVEWEG=weg gaat de route weg.
# - minstens 100 m over een pad dat enkel voor mountainbikes is aangelegd (downhill, flowtrail, bikepark): route weg
# - minstens 500 m over een bewegwijzerde mtb-route: veld mtb = km, en de waarschuwing "Hier rijden ook mountainbikers"
# Gewone gedeelde bospaden blijven gewoon goed. Gebruik: MTB=/tmp/tt/mtb.npz python3 qc_mtb.py <repo-root> [regio ...]
import json,os,sys,math,numpy as np,shapely,pyarrow.parquet as pq
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,os.path.join(HERE,".."))
from recalc_surf import fetch,SEG
from recalc_ele import dec
ROOT=sys.argv[1];ONLY=[a for a in sys.argv[2:] if a[:2]!="--"]
Z=np.load(os.environ.get("MTB","/tmp/tt/mtb.npz"));FI=Z["id"];NF=Z["nofoot"];MO=Z["mtbonly"];MR=Z["mtbroute"]
def flags(w):
  k=np.searchsorted(FI,w)
  return (int(NF[k]),int(MO[k]),int(MR[k])) if k<len(FI) and FI[k]==w else (0,0,0)
# foot=no op een gewone autoweg betekent bijna altijd: er ligt een apart voet- of fietspad naast, en daar loopt de route over
WEG={"motorway","trunk","primary","secondary","tertiary","unclassified","residential","living_street"}
def mee(l,s0,g,h0):
  a=shapely.line_interpolate_point(l,[max(0,s0-8),min(l.length,s0+8)]);b=shapely.line_interpolate_point(g,[max(0,h0-8),min(g.length,h0+8)])
  u=np.array([a[1].x-a[0].x,a[1].y-a[0].y]);v=np.array([b[1].x-b[0].x,b[1].y-b[0].y]);n=np.linalg.norm(u)*np.linalg.norm(v)
  return n==0 or abs(u@v)/n>=math.cos(math.radians(35))
TXT="Hier rijden ook mountainbikers";PTXT="Deels over een privéweg"
rep=json.load(open(f"{HERE}/qc_report.json"))
F=[f"{ROOT}/sug.json"]+sorted(f"{ROOT}/sug/{x}" for x in os.listdir(f"{ROOT}/sug") if x.endswith(".json") and x!="index.json")
tot=dict(weg=0,mtb=0,routes=0)
for f in F:
  reg="ardennen" if f.endswith("/sug.json") else os.path.basename(f)[:-5]
  if ONLY and reg not in ONLY:continue
  R=json.load(open(f))
  if not R:continue
  o=f"{SEG}/{os.path.basename(f)[:-5]}.parquet"
  if not os.path.exists(o):
    try:fetch(f,o)
    except Exception as e:print("fetch fout",reg,e,flush=True);continue
  Tr=[np.array([q[:2] for q in dec(r["p"])],float) for r in R];la0=float(np.mean(np.concatenate(Tr)[:,0]));KX=111320*math.cos(math.radians(la0));KY=110574
  T=pq.read_table(o);G=shapely.from_wkb(np.array(T["geometry"].to_pylist(),dtype=object));G=shapely.transform(G,lambda c:c*[KX,KY])
  RL=[shapely.linestrings(np.c_[t[:,1]*KX,t[:,0]*KY]) for t in Tr];tree=shapely.STRtree(G);use=np.unique(tree.query(RL,predicate="dwithin",distance=12)[1])
  S=T.select(["sources","class"]).take(use).to_pylist();G=G[use];L=shapely.length(G);tree=shapely.STRtree(G)
  W=[[(int(s["record_id"][1:].split("@")[0]),*(s.get("between") or (0,1))) for s in (x["sources"] or []) if s["dataset"]=="OpenStreetMap" and s["record_id"].startswith("w")] for x in S]
  keep=[];out=[];nm=0
  for r,l in zip(R,RL):
    D=l.length;s=np.arange(10,D,20);p=shapely.line_interpolate_point(l,s)
    i,j=tree.query(p,predicate="dwithin",distance=10);acc=dict(nf=0,pr=0,mo=0,mr=0)
    if len(i):
      d=shapely.distance(G[j],p[i]);k=np.lexsort((d,i));i,j=i[k],j[k];u,fi=np.unique(i,return_index=True)
      for x in fi:
        h=shapely.line_locate_point(G[j[x]],p[i[x]])/max(1e-6,L[j[x]]);w=next((w for w in W[j[x]] if w[1]<=h<=w[2]),None)
        if not w:continue
        nf,mo,mr=flags(w[0])
        # een kruising telt niet: enkel waar de route langs het pad loopt (richting binnen 35 graden)
        if (nf==1 or mo) and not mee(l,s[i[x]],G[j[x]],h*L[j[x]]):nf=0;mo=0
        acc["nf"]+=20*(nf==1 and S[j[x]]["class"] not in WEG);acc["pr"]+=20*(nf==2);acc["mo"]+=20*mo;acc["mr"]+=20*mr
    sc=r["d"]/max(D/1000,.1)/1000
    PR=int(os.environ.get("PRIVE","200"))
    why="verboden voor voetgangers" if acc["nf"]>=40 else "privéweg" if os.environ.get("PRIVEWEG")=="weg" and acc["pr"]>=PR else "pad enkel voor mountainbikes" if acc["mo"]>=100 else None
    if why:out.append(dict(id=r["id"],n=r["n"],why=why,m=max(acc["nf"],acc["pr"],acc["mo"])));tot[why]=tot.get(why,0)+1;continue
    sf=r.get("safe") if isinstance(r.get("safe"),dict) else {};wl=[x for x in sf.get("warn",[]) if not str(x[1]).startswith((TXT,PTXT))];r.pop("mtb",None);r.pop("prive",None)
    if acc["pr"]>=PR:
      m=int(round(acc["pr"]*sc*1000,-1));r["prive"]=m;wl.append([1,f"{PTXT} over ongeveer {m} m (volgens OpenStreetMap). Of je er te voet mag, hangt af van de eigenaar en de plaatselijke regels: volg de borden ter plaatse."])
    if acc["mr"]>=500:
      km=round(acc["mr"]*sc,1);r["mtb"]=km;wl.append([0,f"{TXT} (bewegwijzerde mtb-route over {km} km)"]);nm+=1
    if wl or sf.get("warn"):sf["warn"]=wl;r["safe"]=sf
    keep.append(r)
  rep.setdefault(reg,dict(checked=len(R),removed=[]))["removed"]+=out
  if "--dry" not in sys.argv:json.dump(keep,open(f,"w"),ensure_ascii=False,separators=(",",":"))
  tot["weg"]+=len(out);tot["mtb"]+=nm;tot["routes"]+=len(R)
  print(reg,len(R),"weg:",len(out),[o["why"] for o in out][:3],"met mtb-route:",nm,flush=True)
if "--dry" not in sys.argv:json.dump(rep,open(f"{HERE}/qc_report.json","w"),ensure_ascii=False,indent=0)
print("totaal",tot)
