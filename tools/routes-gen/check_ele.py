# Zijn de hoogtemeters betrouwbaar? Rekent elke suggestie na op twee andere modellen: AWS Terrain Tiles en Copernicus GLO-30.
# eu=1 (onzeker, de app toont dan "±"): waar Sente een precieze nationale meting gebruikt als beide andere meer dan 25% en 40 m in
# dezelfde richting afwijken; waar die niet bestaat (en AWS de bron is) als Copernicus meer dan 25% en 40 m afwijkt.
# Gebruik: python3 tools/routes-gen/check_ele.py [regio ...] [--dry]
import json,os,sys,glob,math,urllib.request,numpy as np
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from recalc_ele import dec,grid,gain,xy,fkeys,fine,terr,ahn,GAP,ROOT
C=os.environ.get("COPCACHE","/tmp/cop");os.makedirs(C,exist_ok=True)
def name(la,lo):return "Copernicus_DSM_COG_10_%s%02d_00_%s%03d_00_DEM"%("N" if la>=0 else "S",abs(la),"E" if lo>=0 else "W",abs(lo))
def get(k):
  f=f"{C}/{k[0]}_{k[1]}.tif"
  if os.path.exists(f):return
  n=name(*k)
  for a in range(4):
    try:urllib.request.urlretrieve(f"https://copernicus-dem-30m.s3.amazonaws.com/{n}/{n}.tif",f+".t");os.replace(f+".t",f);return
    except Exception as e:err=e
  print("geen tegel",k,err,flush=True)
def sample(la,lo):
  import rasterio;from rasterio.windows import Window
  z=np.full(len(la),np.nan)
  for k in set(zip(np.floor(la).astype(int),np.floor(lo).astype(int))):
    f=f"{C}/{k[0]}_{k[1]}.tif";m=(np.floor(la)==k[0])&(np.floor(lo)==k[1])
    if not os.path.exists(f):continue
    with rasterio.open(f) as d:
      c,r=~d.transform*(lo[m],la[m]);c=np.asarray(c)-.5;r=np.asarray(r)-.5;x0,y0=max(0,int(c.min())-1),max(0,int(r.min())-1);x1,y1=min(d.width,int(c.max())+3),min(d.height,int(r.max())+3)
      A=d.read(1,window=Window(x0,y0,x1-x0,y1-y0)).astype(float);c=np.clip(c-x0,0,A.shape[1]-1.001);r=np.clip(r-y0,0,A.shape[0]-1.001);i=c.astype(int);j=r.astype(int);a=c-i;b=r-j
      z[m]=A[j,i]*(1-a)*(1-b)+A[j,i+1]*a*(1-b)+A[j+1,i]*(1-a)*b+A[j+1,i+1]*a*b
  return z
def one(f):
  R=json.load(open(f));o=[]
  for r in R:
    G=grid(dec(r["p"]) if "p" in r else r["trk"]);z=sample(*G);e=r["e"];g=gain(z,5,2) if np.isfinite(z).all() else None;ok=all(fine(k) for k in fkeys(*xy(*G)));t=gain(terr(*G)) if ok else None
    off=lambda v,p:0 if v is None or abs(v-e)<=40 or abs(v-e)<=p*max(v,e) else (1 if v>e else -1)
    bad=off(g,.25)*off(t,.25)>0 if ok else g is None or off(gain(z,7,2),.25)!=0
    q=(dec(r["p"]) if "p" in r else r["trk"])
    if bad and not ok and GAP[0][0]<q[0][0]<GAP[0][2] and GAP[0][1]-.1<q[0][1]<GAP[0][3] and ahn(q) is not None:bad=False# komt uit de lasermeting AHN zelf
    r.pop("eu",None)
    if bad:r["eu"]=1
    o.append((r["id"],r["n"],r["d"],r["e"],g,int(bad)))
  if "--dry" not in sys.argv:json.dump(R,open(f,"w"),ensure_ascii=False,separators=(",",":"))
  return os.path.basename(f)[:-5],o
if __name__=="__main__":
  a=[x for x in sys.argv[1:] if x[:2]!="--"];F=[f"{ROOT}/sug.json"]+sorted(glob.glob(f"{ROOT}/sug/*.json"));F=[f for f in F if not f.endswith("index.json") and (not a or os.path.basename(f)[:-5] in a)]
  T=set()
  for f in F:
    for r in json.load(open(f)):T|={(math.floor(q[0]),math.floor(q[1])) for q in (dec(r["p"]) if "p" in r else r["trk"])}
  with ThreadPoolExecutor(12) as ex:list(ex.map(get,T))
  A=[]
  with Pool(4) as P:
    for n,o in P.imap_unordered(one,F):
      A+=[(n,*x) for x in o];q=[x[4]/max(1,x[3]) for x in o if x[4] is not None];print(n,len(o),"Copernicus/Sente %.2f"%np.median(q),"onzeker",sum(x[5] for x in o),flush=True)
  q=np.array([x[5]/max(1,x[4]) for x in A if x[5] is not None]);print("totaal",len(A),"mediaan %.3f, 5%%-95%% %.2f-%.2f"%(np.median(q),*np.percentile(q,[5,95])),"onzeker",sum(x[6] for x in A));json.dump(A,open(C+"/ele.json","w"))
