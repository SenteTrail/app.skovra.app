#!/usr/bin/env python3
# Kenmerken met een naam (toppen, water, bossen, watervallen, uitkijkpunten, burchten, dorpen) uit Overture voor één gebied,
# in de vorm die src/naam.js leest. gebruik: naam_feat.py x0,y0,x1,y1 uit.json, of veel gebieden tegelijk via stdin
import concurrent.futures as cf,json,os,re,sys
import pyarrow.compute as pc,pyarrow.dataset as ds,pyarrow.fs as fs,shapely
REL=os.environ.get("OVERTURE","2026-12-16.0")
s3=fs.S3FileSystem(anonymous=True,region="us-west-2",**({"proxy_options":os.environ["HTTPS_PROXY"]} if os.environ.get("HTTPS_PROXY") else {}))
T=[("base","land"),("base","water"),("base","infrastructure"),("base","land_use"),("places","place"),("divisions","division")]
DS={t:ds.dataset(f"overturemaps-us-west-2/release/{REL}/theme={th}/type={t}/",filesystem=s3,format="parquet") for th,t in T}
def naam(n):
  p=n["primary"]
  if re.search(r"[\u0370-\u03ff\u0400-\u04ff]",p):
    c=dict(n.get("common") or []);p=c.get("en") or c.get("fr") or c.get("de") or ""
  return p
def punt(r):
  g=shapely.from_wkb(r["geometry"])
  if g.geom_type!="Point":r["geometry"]=shapely.to_wkb(g.representative_point())
  return r
def gebied(B,out):
  X0,Y0,X1,Y1=map(float,B.split(","));F=[]
  def rd(theme,typ,cols,extra=None):
    f=(pc.field("bbox","xmin")<X1)&(pc.field("bbox","xmax")>X0)&(pc.field("bbox","ymin")<Y1)&(pc.field("bbox","ymax")>Y0)&pc.field("names","primary").is_valid()
    if extra is not None:f=f&extra
    return DS[typ].to_table(columns=cols,filter=f).to_pylist()
  def add(l,c,s,r,z=None):
    n=naam(r["names"])
    if not n:return
    g=shapely.from_wkb(r["geometry"])
    if g.length>.002:g=g.simplify(.00005)
    P=[]
    for q in getattr(g,"geoms",[g]):
      if q.geom_type=="Polygon":P+=[list(q.exterior.coords)]+[list(i.coords) for i in q.interiors]
      elif q.geom_type in("LineString","Point"):P.append(list(q.coords))
    ty=3 if "Polygon" in g.geom_type else 2 if "Line" in g.geom_type else 1
    if not P:return
    o=dict(l=l,c=c,s=s,n=n,ty=ty,g=[[[round(y,5),round(x,5)] for x,y,*_ in q] for q in P])
    if z:o["z"]=z
    F.append(o)
  G=["class","subtype","names","geometry"]
  for r in rd("base","land",G+["elevation"]):
    c,s=r["class"],r["subtype"]
    if c in("peak","volcano","saddle","ridge"):add("mountain_peak",c,"",punt(r),r["elevation"])
    elif c in("cave_entrance",) or s=="rock" and c in("bare_rock","stone"):add("mountain_peak","rots","",punt(r))
    elif s in("forest","wetland") or c=="heath":add("bos",c,"",r)
  for r in rd("base","water",G):
    c=r["class"]
    if c=="waterfall":add("poi","waterval","",punt(r))
    elif c in("river","stream"):add("waterway",c,"",r)
    elif c in("lake","reservoir","pond","water","lagoon","oxbow"):add("water_name","lake","",r)
  for r in rd("base","infrastructure",G):
    if r["class"]=="viewpoint":add("poi","attraction","viewpoint",punt(r))
  for r in rd("base","land_use",G,pc.field("subtype")=="protected"):
    if r["class"] in("nature_reserve","species_management_area","strict_nature_reserve","wilderness_area"):add("park","reserve","",r)
  for r in rd("places","place",["names","basic_category","confidence","geometry"],pc.field("confidence")>.75):
    if r["basic_category"] in("castle","fort"):add("poi","castle","",r)
  for r in rd("divisions","division",G):
    if r["subtype"]=="locality" and r["class"] in("village","hamlet","town","city"):add("place",r["class"],"",punt(r))
  json.dump(F,open(out+".tmp","w"),ensure_ascii=False);os.replace(out+".tmp",out);print(out,len(F),flush=True)
# regels "x0,y0,x1,y1 uit.json" op stdin, of één gebied als argumenten
def doe(l):
  for i in range(3):
    try:return gebied(*l)
    except Exception as e:err=e
  print("FOUT",l[1],err,flush=True)
J=[sys.argv[1:3]] if len(sys.argv)>2 else [l.split() for l in sys.stdin if l.strip()]
with cf.ThreadPoolExecutor(int(os.environ.get("P",10))) as ex:list(ex.map(doe,[j for j in J if not os.path.exists(j[1])]))
