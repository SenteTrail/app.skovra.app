# Doorwaadplaatsen en wisselvallige rivieren uit de open OSM-planeet (s3://osm-pds, ORC): dat laat Overture weg.
#   nodes: ford=* op een punt (de meeste doorwaadplaatsen op een pad staan zo op de kaart), binnen Europa: lat, lon, soort (1 = ford, 2 = stapstenen)
#   ways:  id, soort: 1 ford, 2 stapstenen, 4 brug die bij hoog water onder staat (low_water_crossing), 8 rivier die een deel van het jaar droog staat (intermittent/seasonal)
# Gebruik: python3 ford_scan.py uit.npz [werkmap]   (zo'n 2 uur; gedane stukken blijven in de werkmap staan, dus een onderbroken scan gaat gewoon verder)
import sys,os,time,threading,numpy as np,pyarrow as pa,pyarrow.compute as pc
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import get_context
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from tracktype_scan import op,ways
L=threading.local();WM=sys.argv[2] if len(sys.argv)>2 else "/tmp/ford"
KIND=lambda v:0 if v in("no","","None") else 2 if v=="stepping_stones" else 1
def rd(i,cols):
  for t in range(6):
    try:
      if not hasattr(L,"o"):L.o=op()
      return L.o.read_stripe(i,columns=cols)
    except Exception as e:err=e;L.__dict__.pop("o",None);time.sleep(3)
  raise err
def one(q):
  i,way=q;f=f"{WM}/{i}.npz"
  if os.path.exists(f):return
  b=rd(i,["id","type","tags"] if way else ["type","tags","lat","lon"]);b=b.filter(pc.equal(b.column("type"),"way" if way else "node"));m=b.column("tags");off=np.asarray(m.offsets);off=off-off[0];key,val=m.keys,m.items
  def has(k):
    j=np.flatnonzero(pc.fill_null(pc.equal(key,k),False).to_numpy(zero_copy_only=False));return np.searchsorted(off,j,side="right")-1,[str(x) for x in val.take(pa.array(j,type=pa.int64())).to_pylist()]
  r,v=has("ford");k=np.array([KIND(x) for x in v],np.int8);r=r[k>0] if len(r) else r;k=k[k>0]
  if not way:
    x=b.column("lat").take(pa.array(r)).cast(pa.float64()).to_numpy(zero_copy_only=False);y=b.column("lon").take(pa.array(r)).cast(pa.float64()).to_numpy(zero_copy_only=False);e=(x>27)&(x<72)&(y>-32)&(y<46);np.savez(f+".t.npz",a=x[e],b=y[e],k=k[e])
  else:
    o={};
    def zet(r,b):
      for w in r:o[int(w)]=o.get(int(w),0)|b
    h=set(has("highway")[0].tolist());zet([w for w,q in zip(r,k) if q==1 and int(w) in h],1);zet([w for w,q in zip(r,k) if q==2 and int(w) in h],2)
    r,v=has("bridge");zet([w for w,x in zip(r,v) if x=="low_water_crossing"],4)
    r,v=has("waterway");riv={int(w) for w,x in zip(r,v) if x=="river"}
    for t in("intermittent","seasonal"):
      r,v=has(t);zet([w for w,x in zip(r,v) if x!="no" and int(w) in riv],8)
    ids=b.column("id").to_numpy(zero_copy_only=False);np.savez(f+".t.npz",a=np.array([ids[w] for w in o],np.int64),b=np.zeros(0),k=np.array(list(o.values()),np.int8))
  os.replace(f+".t.npz",f)
def part(R):
  with ThreadPoolExecutor(3) as ex:list(ex.map(one,R))
if __name__=="__main__":
  os.makedirs(WM,exist_ok=True);W=ways();n=[(i,True) for i in W]+[(i,False) for i in range(W[0]+1)];N=max(1,int(os.environ.get("PROC",os.cpu_count() or 4)))
  with get_context("spawn").Pool(N) as P:P.map(part,[n[k::N*20] for k in range(N*20)],chunksize=1)
  rd_=lambda q:[np.load(f"{WM}/{i}.npz") for i,w in n if w==q]
  # de stripe op de grens zit in beide lijsten onder één naam: die is als weg gelezen, een handvol punten daarvan missen we
  A=rd_(True);B=[np.load(f"{WM}/{i}.npz") for i in range(W[0])];o=np.argsort(a:=np.concatenate([x["a"] for x in A]))
  np.savez_compressed(sys.argv[1],id=a[o],wk=np.concatenate([x["k"] for x in A])[o],lat=np.concatenate([x["a"] for x in B]),lon=np.concatenate([x["b"] for x in B]),k=np.concatenate([x["k"] for x in B]))
  Z=np.load(sys.argv[1]);print("wegen",len(Z["id"]),"punten in Europa",len(Z["lat"]))
