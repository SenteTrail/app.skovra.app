# mtb-tegels voor de planner, heel Europa, in blokken van 16x16 tegels op zoom 14 (= één tegel op zoom 10).
# Uitvoer: <out>/<x10>_<y10>.json = {"14_x_y": {"v": [polyline,...], "m": [polyline,...]}}, enkel blokken waar iets ligt.
# Polyline = Google-codering op 5 decimalen (zoals veld p in sug.json, zonder hoogte).
# v = verboden voor voetgangers (foot=no, access=no, niet op gewone autowegen) of enkel voor mtb, vereenvoudigd tot ~3 m; m = bewegwijzerde mtb-route, ~10 m.
# Geometrie = Overture-segmenten (OSM-geometrie), geknipt op het stuk van de OSM-weg (between) en op de tegelrand.
# Gebruik: MTB=/tmp/tt/mtb.npz python3 mtb_tiles_eu.py <uitvoermap> [w,s,e,n]
import json,os,sys,math,pickle,collections,numpy as np,shapely,shapely.ops,pyarrow.fs as fs,pyarrow.dataset as ds,pyarrow.compute as pc
OUT=sys.argv[1];BB=sys.argv[2] if len(sys.argv)>2 else "-32,27,45,72";X0,Y0,X1,Y1=map(float,BB.split(","))
Z=np.load(os.environ.get("MTB","/tmp/tt/mtb.npz"));FI=Z["id"];NF=Z["nofoot"];MO=Z["mtbonly"];MR=Z["mtbroute"]
sel=(NF==1)|(MO>0)|(MR>0);FI,NF,MO,MR=FI[sel],NF[sel],MO[sel],MR[sel]
s3=fs.S3FileSystem(anonymous=True,region="us-west-2",proxy_options=os.environ["HTTPS_PROXY"])
d=ds.dataset("overturemaps-us-west-2/release/2026-12-16.0/theme=transportation/type=segment/",filesystem=s3,format="parquet")
f=(pc.field("bbox","xmin")<X1)&(pc.field("bbox","xmax")>X0)&(pc.field("bbox","ymin")<Y1)&(pc.field("bbox","ymax")>Y0)
def stuk(g,a,b):# deel van een lijn; Overture geeft between als fractie van de echte lengte in meters, niet in graden
  k=math.cos(math.radians(g.coords[0][1]));return shapely.transform(shapely.ops.substring(shapely.transform(g,lambda q:q*[k,1]),a,b,normalized=True),lambda q:q/[k,1])
Z14=2**14
# foot=no op een gewone autoweg = er ligt een apart voet- of fietspad naast; die weg blokkeren we niet
WEG={"motorway","trunk","primary","secondary","tertiary","unclassified","residential","living_street"}
def tile(lon,lat):
  r=math.radians(max(-85,min(85,lat)));return int((lon+180)/360*Z14),int((1-math.log(math.tan(r)+1/math.cos(r))/math.pi)/2*Z14)
def ll(x,y):return x/Z14*360-180,math.degrees(math.atan(math.sinh(math.pi*(1-2*y/Z14))))
def tbox(x,y):a=ll(x,y+1);b=ll(x+1,y);return shapely.box(a[0],a[1],b[0],b[1])
def enc(pts):
  o=[];pl=pn=0
  for la,lo in pts:
    a,b=int(round(la*1e5)),int(round(lo*1e5))
    for v in (a-pl,b-pn):
      v=~(v<<1) if v<0 else v<<1
      while v>=0x20:o.append(chr((0x20|(v&0x1f))+63));v>>=5
      o.append(chr(v+63))
    pl,pn=a,b
  return "".join(o)
B=collections.defaultdict(lambda:collections.defaultdict(lambda:{"v":[],"m":[]}));n=collections.Counter();done=0
for frag in d.get_fragments(filter=f):
  t=frag.to_table(columns=["sources","geometry","class"],filter=f)
  for src,g,cl in zip(t["sources"].to_pylist(),t["geometry"].to_pylist(),t["class"].to_pylist()):
    hit=[];road=cl in WEG
    for s in src or []:
      rid=s.get("record_id") or ""
      if s.get("dataset")!="OpenStreetMap" or not rid.startswith("w"):continue
      w=int(rid[1:].split("@")[0]);k=np.searchsorted(FI,w)
      if k<len(FI) and FI[k]==w:hit.append((s.get("between") or (0,1),(NF[k]==1 and not road) or MO[k]>0,MR[k]>0))
    if not hit:continue
    G=shapely.from_wkb(g)
    for (a,b),v,m in hit:
      part=G if (a,b)==(0,1) else stuk(G,a,b)
      if part.is_empty or part.geom_type!="LineString":continue
      xs=[tile(*c) for c in part.coords];xa,xb=min(x for x,_ in xs),max(x for x,_ in xs);ya,yb=min(y for _,y in xs),max(y for _,y in xs)
      for x in range(xa,xb+1):
        for y in range(ya,yb+1):
          c=part if xa==xb and ya==yb else part.intersection(tbox(x,y))
          for ln in (getattr(c,"geoms",None) or [c]):
            if ln.is_empty or ln.geom_type!="LineString" or ln.length<1e-5:continue
            for kk,tol,ok in (("v",0.00003,v),("m",0.0001,m)):
              if not ok:continue
              q=ln.simplify(tol);B[(x>>4,y>>4)][f"14_{x}_{y}"][kk].append(enc([(c2[1],c2[0]) for c2 in q.coords]));n[kk]+=1
  done+=1;print("fragment",done,dict(n),"blokken",len(B),flush=True)
os.makedirs(OUT,exist_ok=True);tot=0
# Afgesproken met de planner (25/12): enkel "v" (MET_M=1 voor ook "m"), en enkel gewijzigde blokken herschrijven (kleine geschiedenis); wekelijks draaien
KEYS=("v","m") if os.environ.get("MET_M")=="1" else ("v",);nieuw=set();gewijzigd=0
for (bx,by),T in B.items():
  T={k:{a:b for a,b in v.items() if b and a in KEYS} for k,v in T.items()};T={k:v for k,v in T.items() if v}
  if not T:continue
  fn=f"{OUT}/{bx}_{by}.json";s_=json.dumps(T,separators=(",",":"),sort_keys=True);nieuw.add(os.path.basename(fn));tot+=len(s_)
  if not os.path.exists(fn) or open(fn).read()!=s_:open(fn,"w").write(s_);gewijzigd+=1
for f in os.listdir(OUT):
  if f.endswith(".json") and f not in nieuw:os.remove(f"{OUT}/{f}");gewijzigd+=1
print("gewijzigd",gewijzigd)
print("klaar: blokken",len(nieuw),"lijnen",dict(n),"totaal",tot,"bytes",flush=True)
