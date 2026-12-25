# Rivieroversteken en gevaarlijke paden, heel Europa, uit Overture (OSM-geometrie) + osmflags.npz (Jonah 25/12: "er moet wel duidelijk
# op voorhand gemeld worden dat dat erin zit" en "gevaarlijke stukken vermijden").
#  1. wat.json  = {route-id: [[km, lat, lon, naam, brug], ...]}: plek waar een suggestie een rivier kruist over een pad of bosweg zonder brug of
#     tunnel op de kaart. brug = 1: vlak ernaast (tot 25 m) ligt wel een brug. Enkel waterlopen van het type "river": een beek is meestal een duiker of een stap.
#     Gewone straten zonder brug-label tellen niet: dat is bijna altijd een vergeten label.
#  2. gev/<x10>_<y10>.json = {"14_x_y": {"g": [polyline,...]}}: paden met SAC-graad T4 of hoger, via ferrata, of zonder zichtbaar spoor
#     (trail_visibility horrible/no), voor de planner. Zelfde vorm als mtb/ (zie mtb_tiles_eu.py).
# Gebruik: OSMFLAGS=osmflags.npz python3 water_scan.py <repo-map> <uitvoermap> [w,s,e,n]
import json,os,sys,math,glob,collections,numpy as np,pyarrow as pa,shapely,shapely.ops,pyarrow.fs as fs,pyarrow.dataset as ds,pyarrow.compute as pc
from concurrent.futures import ThreadPoolExecutor
ROOT,OUT=sys.argv[1:3];BB=sys.argv[3] if len(sys.argv)>3 else "-25,34,45,72";X0,Y0,X1,Y1=map(float,BB.split(","))
REL=os.environ.get("OVERTURE","2026-12-16.0")
s3=fs.S3FileSystem(anonymous=True,region="us-west-2",proxy_options=os.environ.get("HTTPS_PROXY"))
BOX=(pc.field("bbox","xmin")<X1)&(pc.field("bbox","xmax")>X0)&(pc.field("bbox","ymin")<Y1)&(pc.field("bbox","ymax")>Y0)
def dset(p):return ds.dataset(f"overturemaps-us-west-2/release/{REL}/{p}/",filesystem=s3,format="parquet")
def dec(p):
  o=[];v=[0,0,0];i=0
  while i<len(p):
    for k in range(3):
      s=r=0
      while True:
        b=ord(p[i])-63;i+=1;r|=(b&31)<<s;s+=5
        if b<32:break
      v[k]+=~(r>>1) if r&1 else r>>1
    o.append((v[1]/1e5,v[0]/1e5))
  return o
def m(a,b):
  c=math.cos(math.radians(a[1]));return math.hypot((a[0]-b[0])*c*111320,(a[1]-b[1])*110570)
R=[]
for f in [ROOT+"/sug.json"]+sorted(glob.glob(ROOT+"/sug/*.json")):
  if f.endswith("index.json"):continue
  for x in json.load(open(f)):
    if x.get("p"):R.append((x["id"],dec(x["p"])))
TL=[shapely.LineString(t) for _,t in R];tree=shapely.STRtree(TL);print("routes",len(R),flush=True)
def each(d,flt,cols,fn,w=4):
  fr=list(d.get_fragments(filter=flt));print("fragmenten",len(fr),flush=True);done={}
  def one(q):
    for t in range(5):
      try:
        # in brokken: een heel bestand tegelijk paste met vier tegelijk niet in 16 GB
        n=0
        for b in q.scanner(columns=cols,filter=flt,batch_size=20000,batch_readahead=1,fragment_readahead=1).to_batches():
          if n>=done.get(id(q),0):fn(b);done[id(q)]=n+1
          n+=1
        return
      except Exception as e:err=e
    raise err
  with ThreadPoolExecutor(w) as ex:
    for i,_ in enumerate(ex.map(one,fr)):
      if i%10==0:print(" ",i,len(fr),flush=True)
# 1. rivieren die een route kruisen
C=[]
def water(t):
  for g,n in zip(shapely.from_wkb(t["geometry"].to_numpy(zero_copy_only=False)),t["names"].to_pylist()):
    if g.geom_type not in("LineString","MultiLineString"):continue
    for i in tree.query(g,predicate="intersects"):
      q=TL[i].intersection(g)
      for p in getattr(q,"geoms",[q]):
        p=p.interpolate(.5,normalized=True) if p.geom_type=="LineString" else p
        if p.geom_type=="Point":C.append((int(i),p.x,p.y,(n or {}).get("primary") or "",g.intersection(p.buffer(.0008))))# enkel het stuk rivier daar: een hele rivier per wegje snijden duurde te lang
each(dset("theme=base/type=water"),BOX&(pc.field("class")=="river"),["geometry","names"],water)
print("kruisingen route x rivier",len(C),flush=True)
os.makedirs(OUT+"/gev",exist_ok=True)
CT=shapely.STRtree([shapely.Point(c[1],c[2]) for c in C]) if C else None
# 2. wegen: bij die kruisingen (brug of niet) en gevaarlijke paden
Z=np.load(os.environ["OSMFLAGS"]);sel=(Z["sac"]>=4)|(Z["vf"]>0)|(Z["vis"]>=4);FI=Z["id"][sel];print("gevaarlijke wegen",len(FI),flush=True)
WEG={"motorway","trunk","primary","secondary","tertiary","unclassified","residential","living_street","service"}
near=collections.defaultdict(list);Z14=2**14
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
B=collections.defaultdict(lambda:collections.defaultdict(list));n=collections.Counter()
def seg(t):
  G=shapely.from_wkb(t["geometry"].to_numpy(zero_copy_only=False))
  if CT is not None:
    a,b=CT.query(G,predicate="dwithin",distance=.0005)
    I=np.unique(a);u=t.take(pa.array(I));cl=dict(zip(I.tolist(),u["class"].to_pylist()));fl=dict(zip(I.tolist(),u["road_flags"].to_pylist()))
    for i,j in zip(a.tolist(),b.tolist()):
      c=C[j];q=G[i].intersection(c[4])
      for p in getattr(q,"geoms",[q]):
        if p.is_empty or p.geom_type!="Point" or m((p.x,p.y),(c[1],c[2]))>30:continue
        f=G[i].project(p,normalized=True);dry=cl[i] in WEG or any((x.get("between") or [0,1])[0]-.01<=f<=(x.get("between") or [0,1])[1]+.01 and set(x.get("values") or [])&{"is_bridge","is_tunnel","is_covered"} for x in fl[i] or [])
        near[j].append((m((p.x,p.y),(c[1],c[2])),dry))
  # enkel de wegen met een id uit de lijst uitpakken: alles naar Python halen duurde een kwartier
  S=t["sources"];rid=S.flatten().field("record_id");idn=pc.cast(pc.if_else(pc.match_substring_regex(rid,"^w[0-9]+(@|$)"),pc.replace_substring_regex(rid,"^w([0-9]+).*","\\1"),"0"),pa.int64()).fill_null(0).to_numpy(zero_copy_only=False)
  J=np.unique(pc.list_parent_indices(S).to_numpy(zero_copy_only=False)[np.isin(idn,FI)]);v=S.take(pa.array(J))
  for g,src in zip(G[J],v.to_pylist()):
    for s in src or []:
      rid=s.get("record_id") or ""
      if s.get("dataset")!="OpenStreetMap" or not rid.startswith("w"):continue
      w=int(rid[1:].split("@")[0]);k=np.searchsorted(FI,w)
      if k>=len(FI) or FI[k]!=w:continue
      a,b=s.get("between") or (0,1);part=g if (a,b)==(0,1) else shapely.ops.substring(g,a,b,normalized=True)
      if part.is_empty or part.geom_type!="LineString":continue
      xs=[tile(*c) for c in part.coords];xa,xb=min(x for x,_ in xs),max(x for x,_ in xs);ya,yb=min(y for _,y in xs),max(y for _,y in xs)
      for x in range(xa,xb+1):
        for y in range(ya,yb+1):
          c=part if xa==xb and ya==yb else part.intersection(tbox(x,y))
          for ln in (getattr(c,"geoms",None) or [c]):
            if ln.is_empty or ln.geom_type!="LineString" or ln.length<1e-5:continue
            B[(x>>4,y>>4)][f"14_{x}_{y}"].append(enc([(q[1],q[0]) for q in ln.simplify(.00003).coords]));n["g"]+=1
each(dset("theme=transportation/type=segment"),BOX&(pc.field("subtype")=="road"),["sources","geometry","class","road_flags"],seg,3)
W=collections.defaultdict(list)
for j,c in enumerate(C):
  L=sorted(near.get(j,[]))
  if not L or L[0][1]:n["brug of onbekend"]+=1;continue
  P=R[c[0]][1];km=0;b=(1e9,0)
  for a,e in zip(P,P[1:]):
    s=shapely.LineString([a,e]);d=s.distance(shapely.Point(c[1],c[2])) if a!=e else 1e9
    f=s.project(shapely.Point(c[1],c[2]),normalized=True) if a!=e else 0
    if d<b[0]-1e-9:b=(d,km+m(a,e)*f)
    # een plek waar de route twee keer langskomt, telt twee keer
    elif d<1e-6 and km+m(a,e)*f-b[1]>60:W[R[c[0]][0]].append([round((km+m(a,e)*f)/1000,2),round(c[2],5),round(c[1],5),c[3],int(any(z[1] and z[0]<=25 for z in L))])
    km+=m(a,e)
  W[R[c[0]][0]].append([round(b[1]/1000,2),round(c[2],5),round(c[1],5),c[3],int(any(z[1] and z[0]<=25 for z in L))])
for k,v in W.items():
  v.sort(key=lambda x:x[0]);o=[]
  for x in v:
    if not o or x[0]-o[-1][0]>.03:o.append(x)
  W[k]=o
json.dump([i for i,_ in R],open(OUT+"/ids.json","w"))# ook de routes zonder oversteek zijn nagekeken
json.dump(W,open(OUT+"/wat.json","w"),ensure_ascii=False,separators=(",",":"))
tot=0
for (bx,by),T in B.items():
  fn=f"{OUT}/gev/{bx}_{by}.json";json.dump({k:{"g":v} for k,v in T.items()},open(fn,"w"),separators=(",",":"));tot+=os.path.getsize(fn)
print("klaar: routes met oversteek",len(W),"oversteken",sum(map(len,W.values())),dict(n),"gev-blokken",len(B),"bytes",tot,flush=True)
