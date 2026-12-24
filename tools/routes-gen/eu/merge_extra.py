# Voegt nieuw berekende lussen (/tmp/eu/out/<regio>.json) toe aan een bestaand gebied, zonder de bestaande te raken (bewaarde ids blijven):
# een nieuwe lus komt er enkel bij als ze voor minder dan 70% (binnen 60 m) samenvalt met een lus die er al is of al toegevoegd werd.
# Gebruik: python3 merge_extra.py <repo-root> regio ...
import json,os,sys,math,numpy as np,shapely
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),".."))
from recalc_ele import dec
ROOT=sys.argv[1]
for reg in sys.argv[2:]:
  fn=f"{ROOT}/sug.json" if reg=="ardennen" else f"{ROOT}/sug/{reg}.json";src=f"/tmp/eu/out/{reg}.json"
  if not os.path.exists(src):continue
  R=json.load(open(fn));N=json.load(open(src));ids={r["id"] for r in R}
  la0=float(np.mean([q[0] for r in R+N for q in dec(r["p"])[:1]]));KX=111320*math.cos(math.radians(la0));KY=110574
  L=lambda r:shapely.linestrings(np.array([[q[1]*KX,q[0]*KY] for q in dec(r["p"])]))
  have=[L(r) for r in R];add=[]
  for r in N:
    if r["id"] in ids:continue
    l=L(r);p=shapely.line_interpolate_point(l,np.arange(0,l.length,50))
    if have:
      t=shapely.STRtree(have);i,j=t.query(p,predicate="dwithin",distance=60)
      if len(j) and np.bincount(j).max()>=0.7*len(p):continue
    add.append(r);have.append(l);ids.add(r["id"])
  json.dump(R+add,open(fn,"w"),ensure_ascii=False,separators=(",",":"))
  print(reg,"bestaand",len(R),"nieuw erbij",len(add),flush=True)
