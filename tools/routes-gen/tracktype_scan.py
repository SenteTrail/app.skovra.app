# Haalt uit de open OSM-planeet (s3://osm-pds, ORC) per weg: tracktype (1-5) als surface ontbreekt, en anders 10/11 voor ondergronden die Overture niet kent.
# Nodig omdat Overture tracktype weglaat en grade1 (beton/asfalt) anders als onverhard telt. Gebruik: python3 tools/routes-gen/tracktype_scan.py uit.npz
import sys,os,time,threading,numpy as np,pyarrow as pa,pyarrow.compute as pc,pyarrow.fs as fs,pyarrow.orc as orc
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import get_context
COMMON=["asphalt","paved","concrete","unpaved","gravel","dirt","ground"]
HARD={"paving_stones","sett","cobblestone","unhewn_cobblestone","metal","wood","chipseal","brick","bricks","tartan","rubber","concrete","asphalt","paved"}
SOFT={"compacted","fine_gravel","pebblestone","grass","grass_paver","earth","soil","mud","sand","rock","stone","stones","scree","clay","roots","woodchips","unpaved","gravel","dirt","ground"}
def surf(x):
  x=(x or "").lower().split(";")[0].split(":")[0].strip();return 10 if x in HARD else 11 if x in SOFT else 0
SRC="osm-pds/planet/planet-latest.orc";L=threading.local()
def op():return orc.ORCFile(fs.S3FileSystem(anonymous=True,region="us-east-1",proxy_options=os.environ.get("HTTPS_PROXY")).open_input_file(SRC))
def ways():
  o=op();n=o.nstripes
  def first(skip,lo):
    hi=n
    while lo<hi:
      m=(lo+hi)//2
      if o.read_stripe(m,columns=["type"]).column(0)[-1].as_py() in skip:lo=m+1
      else:hi=m
    return lo
  a=first(("node",),0);b=first(("node","way"),a);return range(a,min(n,b+1))
def one(i):
  for t in range(6):
    try:
      if not hasattr(L,"o"):L.o=op()
      b=L.o.read_stripe(i,columns=["id","type","tags"]);break
    except Exception as e:
      err=e;L.__dict__.pop("o",None);time.sleep(3)
  else:raise err
  b=b.filter(pc.equal(b.column(1),"way"));ids=b.column(0).to_numpy(zero_copy_only=False);m=b.column(2);off=np.asarray(m.offsets);key,val=m.keys,m.items
  def has(k):
    j=np.flatnonzero(pc.fill_null(pc.equal(key,k),False).to_numpy(zero_copy_only=False))+0
    return np.searchsorted(off-off[0],j,side="right")-1,j
  r,j=has("tracktype");s,q=has("surface");h,_=has("highway");k=np.isin(r,h)&~np.isin(r,s);r,j=r[k],j[k]
  g=np.array([int(x[5]) if x and x[:5]=="grade" and x[5:] in("1","2","3","4","5") else 0 for x in val.take(pa.array(j)).to_pylist()],dtype=np.int8)
  # ondergronden die Overture als "unknown" doorgeeft: 10 = verhard, 11 = onverhard
  k=np.isin(s,h);s,q=s[k],q[k];v=val.take(pa.array(q));k=~pc.is_in(v,value_set=pa.array(COMMON)).to_numpy(zero_copy_only=False);s=s[k];u=np.array([surf(x) for x in v.filter(pa.array(k)).to_pylist()],dtype=np.int8)
  i=np.r_[ids[r[g>0]],ids[s[u>0]]];return i,np.r_[g[g>0],u[u>0]]
def part(R):
  with ThreadPoolExecutor(3) as ex:q=list(ex.map(one,R))
  return np.concatenate([x[0] for x in q]),np.concatenate([x[1] for x in q])
if __name__=="__main__":
  R=list(ways());N=os.cpu_count() or 4
  with get_context("spawn").Pool(N) as P:Q=P.map(part,[R[k::N] for k in range(N)])
  i=np.concatenate([q[0] for q in Q]);g=np.concatenate([q[1] for q in Q]);o=np.argsort(i);np.savez_compressed(sys.argv[1],id=i[o],g=g[o]);print("wegen met extra ondergrondinfo:",len(i))
