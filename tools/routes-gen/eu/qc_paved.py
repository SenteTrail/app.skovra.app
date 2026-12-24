# Kwaliteitscontrole asfalt: langste aaneengesloten verhard stuk per route, met dezelfde indeling als recalc_surf.py (wayCls in de app).
# Telt enkel zeker verhard (wegen, of paden met opgegeven verharde ondergrond). Meer dan max(2 km, 4% van de afstand) verhard na elkaar = route weg ("lang stuk asfalt aan één stuk"); veld pav = dat stuk in m.
# Gebruik: python3 qc_paved.py <repo-root> regio ...   (ardennen = sug.json)
import json,os,sys,math,numpy as np,shapely,pyarrow.parquet as pq
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,os.path.join(HERE,".."));os.environ.setdefault("TRACKTYPE","/tmp/tt/tracktype.npz")
from recalc_surf import pieces,SEG,fetch
from recalc_ele import dec
ROOT=sys.argv[1];REG=sys.argv[2:];rep=json.load(open(f"{HERE}/qc_report.json"))
def lim(r):return max(2000,40*r["d"])
for reg in REG:
  fn=f"{ROOT}/sug.json" if reg=="ardennen" else f"{ROOT}/sug/{reg}.json"
  if not os.path.exists(fn):continue
  R=json.load(open(fn))
  if not R:continue
  o=f"{SEG}/{os.path.basename(fn)[:-5]}.parquet"
  if not os.path.exists(o):fetch(fn,o)
  Tr=[np.array([q[:2] for q in dec(r["p"])],float) for r in R]
  la0=float(np.mean(np.concatenate(Tr)[:,0]));KX=111320*math.cos(math.radians(la0));KY=110574
  T=pq.read_table(o);G=shapely.from_wkb(np.array(T["geometry"].to_pylist(),dtype=object));G=shapely.transform(G,lambda c:c*[KX,KY])
  RL=[shapely.linestrings(np.c_[t[:,1]*KX,t[:,0]*KY]) for t in Tr];tree=shapely.STRtree(G);use=np.unique(tree.query(RL,predicate="dwithin",distance=12)[1])
  T=T.select(["class","road_surface","sources"]).take(use).to_pylist();G=G[use];pc=[pieces(r) for r in T]
  # voet- en fietspaden zonder opgegeven ondergrond: onbekend (in de bergen en op het platteland vaak onverhard), niet als asfalt tellen
  SOFT=np.array([(r["class"] in("footway","path","steps","bridleway","cycleway") and not r["road_surface"]) for r in T]);tree=shapely.STRtree(G);L=shapely.length(G)
  for r,l in zip(R,RL):
    D=l.length;s=np.arange(10,D,20);p=shapely.line_interpolate_point(l,s)
    a=shapely.get_coordinates(shapely.line_interpolate_point(l,np.maximum(0,s-6)));b=shapely.get_coordinates(shapely.line_interpolate_point(l,np.minimum(D,s+6)));v=b-a;v/=np.maximum(1e-6,np.hypot(*v.T))[:,None]
    i,j=tree.query(p,predicate="dwithin",distance=12);flag=np.full(len(s),-1)
    if len(i):
      g=G[j];q=shapely.line_locate_point(g,p[i]);dd=shapely.distance(g,p[i])
      c=shapely.get_coordinates(shapely.line_interpolate_point(g,np.maximum(0,q-6)));e=shapely.get_coordinates(shapely.line_interpolate_point(g,np.minimum(L[j],q+6)));w=e-c;w/=np.maximum(1e-6,np.hypot(*w.T))[:,None]
      # zelfde keuze als recalc_surf: dichtstbij en in dezelfde richting
      sc=dd+15*np.abs(v[i,0]*w[:,1]-v[i,1]*w[:,0]);k=np.lexsort((sc,i));i,j,q=i[k],j[k],q[k];u,first=np.unique(i,return_index=True)
      for x in first:
        h=q[x]/max(1e-6,L[j[x]]);y=next((y for y in pc[j[x]] if y[0]<=h<=y[1]+1e-9),pc[j[x]][-1]);flag[i[x]]=-1 if (y[2]==0 and SOFT[j[x]]) else y[2]
    # punten zonder gekende weg breken een verhard stuk niet en verlengen het ook niet
    best=cur=0
    for fv in flag:
      if fv==0:cur+=1;best=max(best,cur)
      elif fv==1:cur=0
    r["pav"]=round(best*20*r["d"]/max(D/1000,.1))
  keep=[r for r in R if r["pav"]<=lim(r)];out=[dict(id=r["id"],n=r["n"],why="lang stuk asfalt aan één stuk",m=r["pav"]) for r in R if r["pav"]>lim(r)]
  rep.setdefault(reg,dict(checked=len(R),removed=[]))["removed"]+=out
  json.dump(keep,open(fn,"w"),ensure_ascii=False,separators=(",",":"))
  print(reg,len(R),"weg (asfalt aan één stuk):",len(out),flush=True)
json.dump(rep,open(f"{HERE}/qc_report.json","w"),ensure_ascii=False,indent=0)
