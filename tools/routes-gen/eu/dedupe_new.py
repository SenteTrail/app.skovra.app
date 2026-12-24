# Haalt routes uit nieuwe gebieden weg die bijna dezelfde lus zijn als een route uit een bestaand, overlappend gebied
# (minstens 70% van de punten binnen 60 m van één bestaande route). Bestaande routes blijven ongemoeid (bewaarde ids).
# Gebruik: python3 dedupe_new.py <repo-root> nieuwe-regio ...   (KEEP=bestand met ids die nooit weg mogen, bv. al gepubliceerde routes)
import json,os,sys,math,numpy as np,shapely
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),".."))
from recalc_ele import dec
ROOT=sys.argv[1];NEW=sys.argv[2:]
KEEP=set(json.load(open(os.environ["KEEP"]))) if os.environ.get("KEEP") else set()
I={x["id"]:x for x in json.load(open(f"{ROOT}/sug/index.json"))}
def path(k):return f"{ROOT}/sug.json" if k=="ardennen" else f"{ROOT}/sug/{k}.json"
def ov(a,b):return a[0]<b[2] and b[0]<a[2] and a[1]<b[3] and b[1]<a[3]
for reg in NEW:
  if reg not in I or not os.path.exists(path(reg)):continue
  bb=I[reg]["b"];R=json.load(open(path(reg)))
  # eerder verwerkte nieuwe gebieden tellen ook als bestaand, zo blijft er van twee bijna gelijke lussen één over
  oth=[k for k,x in I.items() if k!=reg and ov(bb,x["b"]) and (k not in NEW or NEW.index(k)<NEW.index(reg))]
  E=[np.array([q[:2] for q in dec(r["p"])],float) for k in oth for r in json.load(open(path(k)))]
  la0=(bb[1]+bb[3])/2;KX=111320*math.cos(math.radians(la0));KY=110574
  EL=[shapely.linestrings(np.c_[t[:,1]*KX,t[:,0]*KY]) for t in E if len(t)>1]
  tree=shapely.STRtree(EL) if EL else None;keep=[]
  for r in R:
    t=np.array([q[:2] for q in dec(r["p"])],float);l=shapely.linestrings(np.c_[t[:,1]*KX,t[:,0]*KY])
    p=shapely.line_interpolate_point(l,np.arange(0,l.length,50));dup=False
    if tree is not None:
      i,j=tree.query(p,predicate="dwithin",distance=60)
      if len(j):dup=np.bincount(j).max()>=0.7*len(p)
    if not dup or r["id"] in KEEP:keep.append(r)
  json.dump(keep,open(path(reg),"w"),ensure_ascii=False,separators=(",",":"))
  print(reg,len(R),"dubbel met bestaand gebied:",len(R)-len(keep),flush=True)
