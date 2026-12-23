# Herrekent off (onverhard) en single (smalle paden) van alle Sente-suggesties, met dezelfde indeling als wayCls in src/src.html.
# Verschil met de eerste generator: ondergrond per stuk weg (road_surface met "between") en tracktype=grade1 zonder ondergrond (beton/asfalt) tellen mee.
# Overture heeft geen tracktype, dat komt uit OSM (tracktype_scan.py). Gebruik: python3 tools/routes-gen/recalc_surf.py [regio ...]
import json,os,sys,glob,math,time,numpy as np,shapely
from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from recalc_ele import dec,ROOT
SEG=os.environ.get("SEGCACHE","/tmp/tt/seg");TTF=os.environ.get("TRACKTYPE","/tmp/tt/tracktype.npz");RELEASE=os.environ.get("OVERTURE","2026-12-16.0")
PAVED={"paved","asphalt","concrete","paving_stones","sett","cobblestone","metal","chipseal","concrete:plates","concrete:lanes","bricks","wood","rubber"}
UNP={"unpaved","gravel","fine_gravel","compacted","dirt","ground","earth","grass","mud","sand","rock","pebblestone","woodchips","grass_paver"}
NARROW={"path","bridleway","steps","footway"};TT={}
def tt(i):
  if not TT:
    z=np.load(TTF);TT["i"]=z["id"];TT["g"]=z["g"]
  k=np.searchsorted(TT["i"],i);return int(TT["g"][k]) if k<len(TT["i"]) and TT["i"][k]==i else 0
def cls(c,s,g):
  """(onverhard, smal)"""
  if s in("","unknown"):s={10:"paved",11:"unpaved"}.get(g,"")
  if s in PAVED:return 0,0
  if s in UNP:return 1,int(c in NARROW)
  if c in("footway","steps","cycleway","pedestrian"):o=int(2<=g<=5);return o,o
  if c in("path","bridleway"):return (0,0) if g==1 else (1,1)
  if c=="track":return int(g!=1),0
  return 0,0
def fetch(f,o):
  import pyarrow.fs as fs,pyarrow.dataset as ds,pyarrow.parquet as pq,pyarrow.compute as pc
  R=json.load(open(f));P=[q for r in R for q in (dec(r["p"]) if "p" in r else r["trk"])];la=[p[0] for p in P];lo=[p[1] for p in P]
  s3=fs.S3FileSystem(anonymous=True,region="us-west-2",proxy_options=os.environ.get("HTTPS_PROXY"))
  d=ds.dataset(f"overturemaps-us-west-2/release/{RELEASE}/theme=transportation/type=segment/",filesystem=s3,format="parquet")
  F=(pc.field("bbox","xmin")<max(lo))&(pc.field("bbox","xmax")>min(lo))&(pc.field("bbox","ymin")<max(la))&(pc.field("bbox","ymax")>min(la))&(pc.field("subtype")=="road")
  os.makedirs(SEG,exist_ok=True);pq.write_table(d.to_table(columns=["class","road_surface","sources","geometry"],filter=F),o+".t");os.replace(o+".t",o)
def pieces(row):
  """stukken [a,b,onverhard,smal,gegokt] langs het segment (0-1). gegokt = bos- of veldweg zonder ondergrond en zonder tracktype: kan evengoed beton zijn"""
  S=[(s["value"],*(s.get("between") or (0,1))) for s in row["road_surface"] or []];W=[]
  for s in row["sources"] or []:
    if s["dataset"]=="OpenStreetMap" and s["record_id"].startswith("w"):W.append((tt(int(s["record_id"][1:].split("@")[0])),*(s.get("between") or (0,1))))
  c=sorted({0.,1.,*(x for s in S+W for x in s[1:])});o=[]
  for a,b in zip(c[:-1],c[1:]):
    m=(a+b)/2;s=next((x[0] for x in S if x[1]<=m<=x[2]),"");k=next((x[0] for x in W if x[1]<=m<=x[2]),0);o.append((a,b,*cls(row["class"],s,k),int(s in("","unknown") and not k and row["class"] in("track","unknown",None))))
  return o
def one(f):
  import pyarrow.parquet as pq
  R=json.load(open(f));n=os.path.basename(f)[:-5];o=f"{SEG}/{n}.parquet"
  if not os.path.exists(o):fetch(f,o)
  Tr=[np.array([q[:2] for q in (dec(r["p"]) if "p" in r else r["trk"])],float) for r in R]
  la0=float(np.mean(np.concatenate(Tr)[:,0]));KX=111320*math.cos(math.radians(la0));KY=110574
  # enkel segmenten die vlak bij een route liggen
  T=pq.read_table(o);G=shapely.from_wkb(np.array(T["geometry"].to_pylist(),dtype=object));G=shapely.transform(G,lambda c:c*[KX,KY])
  RL=[shapely.linestrings(np.c_[t[:,1]*KX,t[:,0]*KY]) for t in Tr];tree=shapely.STRtree(G);use=np.unique(tree.query(RL,predicate="dwithin",distance=12)[1])
  T=T.select(["class","road_surface","sources"]).take(use).to_pylist();G=G[use];pc=[pieces(r) for r in T];tree=shapely.STRtree(G);L=shapely.length(G);res=[]
  for r,l in zip(R,RL):
    D=l.length;s=np.arange(10,D,20);p=shapely.line_interpolate_point(l,s);a=shapely.get_coordinates(shapely.line_interpolate_point(l,np.maximum(0,s-6)));b=shapely.get_coordinates(shapely.line_interpolate_point(l,np.minimum(D,s+6)));v=b-a;v/=np.maximum(1e-6,np.hypot(*v.T))[:,None]
    i,j=tree.query(p,predicate="dwithin",distance=12)
    if not len(i):res.append((r["off"],r["off"],0));continue
    g=G[j];q=shapely.line_locate_point(g,p[i]);dd=shapely.distance(g,p[i]);c=shapely.get_coordinates(shapely.line_interpolate_point(g,np.maximum(0,q-6)));e=shapely.get_coordinates(shapely.line_interpolate_point(g,np.minimum(L[j],q+6)));w=e-c;w/=np.maximum(1e-6,np.hypot(*w.T))[:,None]
    # afstand + straf voor een andere richting, zodat een kruisende weg nooit wint van het pad zelf
    sc=dd+15*np.abs(v[i,0]*w[:,1]-v[i,1]*w[:,0]);k=np.lexsort((sc,i));i,j,q=i[k],j[k],q[k];u,first=np.unique(i,return_index=True)
    O=[];N=[];Q=[]
    for x in first:
      h=q[x]/max(1e-6,L[j[x]]);y=next((y for y in pc[j[x]] if y[0]<=h<=y[1]+1e-9),pc[j[x]][-1]);O.append(y[2]);N.append(y[3]);Q.append(y[4])
    cov=len(u)/max(1,len(s));old=r["off"]
    if cov>.9:r["off"]=round(float(np.mean(O)),2);r["single"]=round(float(np.mean(N)),2);r["unk"]=round(float(np.mean(Q))+1-cov,2)
    res.append((old,r["off"],cov,r.get("unk",1)))
  if "--dry" not in sys.argv:json.dump(R,open(f,"w"),ensure_ascii=False,separators=(",",":"))
  return n,res,[r["id"] for r in R]
if __name__=="__main__":
  a=[x for x in sys.argv[1:] if x[:2]!="--"];F=[f"{ROOT}/sug.json"]+sorted(glob.glob(f"{ROOT}/sug/*.json"));F=[f for f in F if not f.endswith("index.json") and (not a or os.path.basename(f)[:-5] in a)]
  A=[];I=[]
  with Pool(4) as P:
    for n,r,ids in P.imap_unordered(one,F):
      A+=r;I+=[(n,i,*x) for i,x in zip(ids,r)];q=np.array(r);print(n,len(r),"oud %.2f nieuw %.2f, dekking min %.2f"%(q[:,0].mean(),q[:,1].mean(),q[:,2].min()),flush=True)
  q=np.array(A);d=q[:,1]-q[:,0];print("totaal",len(q),"gemiddeld verschil %.3f"%d.mean(),"| meer dan 5 punten lager:",int((d<-.05).sum()),"hoger:",int((d>.05).sum()),"| onder 60%:",int((q[:,1]<.6).sum()),"onder 70%:",int((q[:,1]<.7).sum()),"| ondergrond >25%% onbekend: %d"%(q[:,3]>.25).sum(),"| dekking<0.9:",int((q[:,2]<.9).sum()))
  json.dump(I,open("/tmp/tt/surf.json","w"))
