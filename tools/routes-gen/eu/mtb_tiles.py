# Tegelbestanden voor de planner: per tegel op zoom 14 de paden die voor lopers niet mogen of enkel voor mountainbikes zijn ("v")
# en de stukken van bewegwijzerde mtb-routes ("m"). Geometrie = Overture-segmenten (OSM-geometrie), geknipt op de OSM-weg (between)
# en op de tegelrand. Uitvoer: mtb/<regio>.json = {"14_x_y": {"v": [[[lat,lon],...],...], "m": [...]}}
# Gebruik: MTB=/tmp/tt/mtb.npz python3 mtb_tiles.py <repo-root> <regio> <w,s,e,n>
import json,os,sys,math,subprocess,numpy as np,shapely,shapely.ops,pyarrow.parquet as pq
HERE=os.path.dirname(os.path.abspath(__file__))
ROOT,REG,BB=sys.argv[1],sys.argv[2],sys.argv[3]
Z=np.load(os.environ.get("MTB","/tmp/tt/mtb.npz"));FI=Z["id"];NF=Z["nofoot"];MO=Z["mtbonly"];MR=Z["mtbroute"]
def flags(w):
  k=np.searchsorted(FI,w)
  return (int(NF[k]),int(MO[k]),int(MR[k])) if k<len(FI) and FI[k]==w else (0,0,0)
o=f"/tmp/mtbtiles_{REG}.parquet"
if not os.path.exists(o):subprocess.run([sys.executable,f"{HERE}/ovx.py","transportation","segment","class,sources,geometry",o],env={**os.environ,"BBOX":BB},check=True,capture_output=True)
T=pq.read_table(o).to_pylist();
def stuk(g,a,b):# deel van een lijn; Overture geeft between als fractie van de echte lengte in meters, niet in graden
  k=math.cos(math.radians(g.coords[0][1]));return shapely.transform(shapely.ops.substring(shapely.transform(g,lambda q:q*[k,1]),a,b,normalized=True),lambda q:q/[k,1])
Z14=2**14
def tile(lon,lat):
  r=math.radians(lat);return int((lon+180)/360*Z14),int((1-math.log(math.tan(r)+1/math.cos(r))/math.pi)/2*Z14)
def tbox(x,y):
  def ll(x,y):
    lon=x/Z14*360-180;lat=math.degrees(math.atan(math.sinh(math.pi*(1-2*y/Z14))));return lon,lat
  a=ll(x,y+1);b=ll(x+1,y);return shapely.box(a[0],a[1],b[0],b[1])
out={};n=dict(v=0,m=0)
for r in T:
  g=shapely.from_wkb(r["geometry"])
  for s in r["sources"] or []:
    if s["dataset"]!="OpenStreetMap" or not s["record_id"].startswith("w"):continue
    nf,mo,mr=flags(int(s["record_id"][1:].split("@")[0]))
    k=[]
    if nf==1 or mo:k.append("v")
    if mr:k.append("m")
    if not k:continue
    a,b=s.get("between") or (0,1);part=stuk(g,a,b) if (a,b)!=(0,1) else g
    if part.is_empty or part.geom_type!="LineString":continue
    xs=set(tile(*c) for c in part.coords)
    x0,x1=min(x for x,_ in xs),max(x for x,_ in xs);y0,y1=min(y for _,y in xs),max(y for _,y in xs)
    for x in range(x0,x1+1):
      for y in range(y0,y1+1):
        c=part.intersection(tbox(x,y))
        for ln in (getattr(c,"geoms",None) or [c]):
          if ln.is_empty or ln.geom_type!="LineString" or ln.length<1e-5:continue
          ln=ln.simplify(0.00003);pts=[[round(q[1],5),round(q[0],5)] for q in ln.coords]
          for kk in k:out.setdefault(f"14_{x}_{y}",{}).setdefault(kk,[]).append(pts);n[kk]+=1
os.makedirs(f"{ROOT}/mtb",exist_ok=True);fn=f"{ROOT}/mtb/{REG}.json"
json.dump(out,open(fn,"w"),separators=(",",":"))
print(REG,"tegels",len(out),"lijnen",n,"grootte",os.path.getsize(fn),"bytes")
