# Haalt uit de open OSM-planeet (s3://osm-pds, ORC) per pad/weg de gegevens die Overture weglaat en die de veiligheid
# en toegang van een route bepalen (Jonah 21/12: "beter niet tonen dan fout"):
#   sac_scale (bergwandelschaal T1-T6), trail_visibility, via ferrata (highway=via_ferrata of via_ferrata_scale), access/foot:conditional en seasonal (tijdelijke of seizoensafsluiting).
# Uitvoer: npz met id (OSM-weg-id, gesorteerd), sac (0-6), vis (0-5), cond (0/1), vf (0/1) + json met de conditional-teksten.
# Gebruik: python3 tools/routes-gen/osm_flags_scan.py uit.npz
import sys,os,json,time,threading,numpy as np,pyarrow as pa,pyarrow.compute as pc
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import get_context
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from tracktype_scan import op,ways
SAC={"hiking":1,"mountain_hiking":2,"demanding_mountain_hiking":3,"alpine_hiking":4,"demanding_alpine_hiking":5,"difficult_alpine_hiking":6}
VIS={"excellent":0,"good":1,"intermediate":2,"bad":3,"horrible":4,"no":5}
CK=("access:conditional","foot:conditional","seasonal","access:seasonal")
L=threading.local()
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
    j=np.flatnonzero(pc.fill_null(pc.equal(key,k),False).to_numpy(zero_copy_only=False))
    return np.searchsorted(off-off[0],j,side="right")-1,j
  h,hj=has("highway");out={}
  for w,v in zip(ids[h],val.take(pa.array(hj,type=pa.int64())).to_pylist()):
    if v=="via_ferrata":out.setdefault(int(w),{})["vf"]=1
  r,_=has("via_ferrata_scale")
  for w in ids[r[np.isin(r,h)]]:out.setdefault(int(w),{})["vf"]=1
  for k,tab,f in(("sac_scale",SAC,"sac"),("trail_visibility",VIS,"vis")):
    r,j=has(k);kk=np.isin(r,h);r,j=r[kk],j[kk]
    for w,v in zip(ids[r],val.take(pa.array(j,type=pa.int64())).to_pylist()):
      x=tab.get((v or "").split(";")[0].strip(),0)
      if x:out.setdefault(int(w),{})[f]=x
  for k in CK:
    r,j=has(k);kk=np.isin(r,h);r,j=r[kk],j[kk]
    for w,v in zip(ids[r],val.take(pa.array(j,type=pa.int64())).to_pylist()):
      if k.startswith("seasonal") or "no" in (v or "") or "private" in (v or ""):
        d=out.setdefault(int(w),{});d["cond"]=1;d["txt"]=(d.get("txt","")+f"{k}={v}; ")[:200]
  return out
def part(R):
  with ThreadPoolExecutor(3) as ex:q=list(ex.map(one,R))
  o={}
  for x in q:o.update(x)
  return o
if __name__=="__main__":
  R=list(ways());N=os.cpu_count() or 4
  with get_context("spawn").Pool(N) as P:Q=P.map(part,[R[k::N] for k in range(N)])
  A={}
  for q in Q:A.update(q)
  ids=np.array(sorted(A),dtype=np.int64)
  np.savez_compressed(sys.argv[1],id=ids,sac=np.array([A[i].get("sac",0) for i in ids],np.int8),vis=np.array([A[i].get("vis",0) for i in ids],np.int8),cond=np.array([A[i].get("cond",0) for i in ids],np.int8),vf=np.array([A[i].get("vf",0) for i in ids],np.int8))
  json.dump({str(i):A[i]["txt"] for i in ids if A[i].get("txt")},open(sys.argv[1].replace(".npz","_cond.json"),"w"))
  print("wegen met sac_scale/zichtbaarheid/afsluiting:",len(ids),"afsluiting:",sum(1 for i in ids if A[i].get("cond")),"via ferrata:",sum(1 for i in ids if A[i].get("vf")))
