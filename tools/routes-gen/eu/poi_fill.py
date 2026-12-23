# Vult drinkwater en bevoorrading opnieuw aan voor routes waarvan de lijst op de oude grens van 12 stopte.
# Enkel safe.water en safe.food veranderen; lijn, hoogtemeters, tijd en ondergrond blijven zoals ze zijn.
# Zelfde bronnen en afstanden als pipeline.py (Overture infrastructure/water/places).
# Gebruik: python3 poi_fill.py <repo-root> [regio ...]
import json,os,sys,math,subprocess,numpy as np,pyarrow.parquet as pq,shapely
from scipy.spatial import cKDTree
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE);sys.path.insert(0,os.path.join(HERE,".."))
from poi_lists import water_list,food_list
from recalc_ele import dec
ROOT=sys.argv[1];ONLY=sys.argv[2:];C="/tmp/poifill";os.makedirs(C,exist_ok=True)
FOOD=("restaurant","cafe","bar","casual_eatery","food_and_beverage_store","bakery","grocery_store","supermarket")
def ov(theme,typ,cols,out,bb):
  if not os.path.exists(out):
    subprocess.run([sys.executable,f"{HERE}/ovx.py",theme,typ,cols,out],env={**os.environ,"BBOX":",".join(map(str,bb))},check=True,capture_output=True)
  return pq.read_table(out).to_pylist()
def pt(g):
  g=shapely.from_wkb(g);c=g if g.geom_type=="Point" else g.representative_point();return c.x,c.y
F=[f"{ROOT}/sug.json"]+sorted(f"{ROOT}/sug/{x}" for x in os.listdir(f"{ROOT}/sug") if x.endswith(".json") and x!="index.json")
tot=0
for f in F:
  reg="ardennen" if f.endswith("/sug.json") else os.path.basename(f)[:-5]
  if ONLY and reg not in ONLY:continue
  R=json.load(open(f))
  hit=[r for r in R if isinstance(r.get("safe"),dict) and (len(r["safe"].get("water",[]))>=12 or len(r["safe"].get("food",[]))>=12)]
  if not hit:continue
  T={r["id"]:np.array([q[:2] for q in dec(r["p"])],float) for r in hit}
  A=np.concatenate(list(T.values()));bb=(A[:,1].min()-.01,A[:,0].min()-.01,A[:,1].max()+.01,A[:,0].max()+.01)
  inf=ov("base","infrastructure","class,names,geometry",f"{C}/{reg}_inf.parquet",bb)
  wa=ov("base","water","class,names,geometry",f"{C}/{reg}_wa.parquet",bb)
  pl=ov("places","place","names,basic_category,confidence,operating_status,geometry",f"{C}/{reg}_pl.parquet",bb)
  la0=A[:,0].mean();KX=111320*math.cos(math.radians(la0));KY=110574
  nm=lambda r:(r.get("names") or {}).get("primary") if r.get("names") else None
  K={"drinking_water":[],"fountain":[],"spring":[],"food":[]}
  for r in inf:
    if r["class"] in("drinking_water","fountain"):x,y=pt(r["geometry"]);K[r["class"]].append((x*KX,y*KY,nm(r)))
  for r in wa:
    if r["class"]=="spring":x,y=pt(r["geometry"]);K["spring"].append((x*KX,y*KY,nm(r)))
  for r in pl:
    if r["basic_category"] in FOOD and (r["confidence"] or 0)>0.6 and r.get("operating_status") in(None,"open"):x,y=pt(r["geometry"]);K["food"].append((x*KX,y*KY,nm(r)))
  TR={k:(cKDTree(np.array([v[:2] for v in V])),V) for k,V in K.items() if V}
  for r in hit:
    t=T[r["id"]];l=shapely.linestrings(np.c_[t[:,1]*KX,t[:,0]*KY]);s=np.arange(0,l.length,20)
    xy=shapely.get_coordinates(shapely.line_interpolate_point(l,s));km=s/1000*(r["d"]/max(l.length/1000,.1))
    def near(k,Rm):
      if k not in TR:return []
      tr,V=TR[k];h={}
      for i,js in enumerate(tr.query_ball_point(xy,Rm)):
        for j in js:h.setdefault(j,i)
      return [(float(km[i]),V[j][2]) for j,i in h.items()]
    sf=r["safe"];ow,of=len(sf.get("water",[])),len(sf.get("food",[]))
    sf["water"]=water_list(near("drinking_water",150)+near("fountain",100),near("spring",80),r["d"])
    sf["food"]=food_list(near("food",120),r["d"]);sf["vol"]=1
    tot+=1
  json.dump(R,open(f,"w"),ensure_ascii=False,separators=(",",":"))
  print(reg,len(hit),"routes bijgewerkt",flush=True)
print("totaal",tot)
