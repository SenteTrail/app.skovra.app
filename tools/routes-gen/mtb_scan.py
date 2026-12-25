# Mountainbikegegevens uit de open OSM-planeet (s3://osm-pds, ORC), voor wat Overture weglaat:
#   nofoot = 1: voetgangers verboden (foot=no, of access=no zonder foot=yes/designated/permissive); 2: privé (access/foot=private)
#   mtbonly = 1: pad aangelegd voor mountainbikes en niet voor wandelaars (mtb of bicycle=designated met foot=no/discouraged,
#              of mtb:type=downhill/freeride/dirt/bikepark)
#   mtbroute = 1: weg ligt in een bewegwijzerde mtb-route (relatie route=mtb)
# Uitvoer: npz met id (OSM-weg-id, gesorteerd), nofoot, mtbonly, mtbroute (int8). Gebruik: python3 tools/routes-gen/mtb_scan.py uit.npz
import sys,os,time,threading,numpy as np,pyarrow as pa,pyarrow.compute as pc
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import get_context
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from tracktype_scan import op
L=threading.local()
def ranges():
  o=op();n=o.nstripes
  def first(skip,lo):
    hi=n
    while lo<hi:
      m=(lo+hi)//2
      if o.read_stripe(m,columns=["type"]).column(0)[-1].as_py() in skip:lo=m+1
      else:hi=m
    return lo
  a=first(("node",),0);b=first(("node","way"),a);return range(a,min(n,b+1)),range(max(a,b-1),n)
def read(i,cols):
  for t in range(6):
    try:
      if not hasattr(L,"o"):L.o=op()
      return L.o.read_stripe(i,columns=cols)
    except Exception as e:
      err=e;L.__dict__.pop("o",None);time.sleep(3)
  raise err
def tags(b):
  m=b.column(2);off=np.asarray(m.offsets);key,val=m.keys,m.items
  def get(k):
    j=np.flatnonzero(pc.fill_null(pc.equal(key,k),False).to_numpy(zero_copy_only=False))
    return dict(zip((np.searchsorted(off-off[0],j,side="right")-1).tolist(),val.take(pa.array(j,type=pa.int64())).to_pylist()))
  return get
def way(i):
  b=read(i,["id","type","tags"]);b=b.filter(pc.equal(b.column(1),"way"));ids=b.column(0).to_numpy(zero_copy_only=False);g=tags(b)
  hw=g("highway");foot=g("foot");acc=g("access");mtb=g("mtb");bic=g("bicycle");mt=g("mtb:type");out={}
  for r in hw:
    f=(foot.get(r) or "").lower();a=(acc.get(r) or "").lower()
    ok=f in("yes","designated","permissive")
    nf=1 if (f=="no" or (a=="no" and not ok)) else 2 if (f=="private" or (a=="private" and not ok)) else 0
    mo=((mtb.get(r) or "")=="designated" or (bic.get(r) or "")=="designated") and f in("no","discouraged")
    mo=mo or (mt.get(r) or "").lower() in("downhill","freeride","dirt","bikepark","flow")
    if nf or mo:out[int(ids[r])]=(nf,int(mo))
  return out
def rel(i):
  b=read(i,["id","type","tags","members"]);b=b.filter(pc.equal(b.column(1),"relation"))
  if not len(b):return set()
  g=tags(b);rt=g("route");mem=b.column(3).to_pylist();s=set()
  for r,v in rt.items():
    if v=="mtb":
      for m in mem[r] or []:
        if m and m.get("type")=="way":s.add(int(m["ref"]))
  return s
def part(a):
  kind,R=a
  with ThreadPoolExecutor(3) as ex:q=list(ex.map(way if kind=="w" else rel,R))
  if kind=="w":
    o={}
    for x in q:o.update(x)
    return o
  return set().union(*q) if q else set()
if __name__=="__main__":
  W,Rr=ranges();W=list(W);Rr=list(Rr);N=os.cpu_count() or 4
  with get_context("spawn").Pool(N) as P:
    QW=P.map(part,[("w",W[k::N]) for k in range(N)]);QR=P.map(part,[("r",Rr[k::N]) for k in range(N)])
  A={}
  for q in QW:A.update(q)
  M=set().union(*QR)
  ids=np.array(sorted(set(A)|M),dtype=np.int64)
  np.savez_compressed(sys.argv[1],id=ids,nofoot=np.array([A.get(i,(0,0))[0] for i in ids],np.int8),mtbonly=np.array([A.get(i,(0,0))[1] for i in ids],np.int8),mtbroute=np.array([int(i in M) for i in ids],np.int8))
  print("wegen:",len(ids),"verboden voor voetgangers:",sum(1 for v in A.values() if v[0]==1),"privé:",sum(1 for v in A.values() if v[0]==2),"enkel mtb:",sum(1 for v in A.values() if v[1]),"in mtb-route:",len(M))
