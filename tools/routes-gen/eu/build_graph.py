# Bouwt een routeerbare graaf + rasters voor de Ardennen uit Overture (OSM-afgeleid, ODbL).
import pyarrow.parquet as pq, numpy as np, shapely, pickle, math, json, collections, time
from PIL import Image, ImageDraw
from scipy import ndimage
import os,sys
sys.path.insert(0,"/tmp/eu");sys.path.insert(0,"tools/routes-gen")
from recalc_surf import pieces
t0=time.time()
import os
X0,Y0,X1,Y1=map(float,os.environ["BBOX"].split(","));D=os.environ["D"]
LAT0,LON0=round((Y0+Y1)/2,2),round((X0+X1)/2,2);KX=math.cos(math.radians(LAT0))*111320;KY=110574
def P(lon,lat):return (np.asarray(lon)-LON0)*KX,(np.asarray(lat)-LAT0)*KY
gx0,gy0=P(X0,Y0);gx1,gy1=P(X1,Y1);RES=50.0
W=int((gx1-gx0)/RES)+1;H=int((gy1-gy0)/RES)+1
def pix(x,y):return (np.asarray(x)-gx0)/RES,(gy1-np.asarray(y))/RES
print("grid",W,H,flush=True)
def raster_polys(geoms,img=None):
  img=img or Image.new("L",(W,H),0);d=ImageDraw.Draw(img)
  for g in geoms:
    if g is None:continue
    polys=[g] if g.geom_type=="Polygon" else (list(g.geoms) if g.geom_type=="MultiPolygon" else [])
    for p in polys:
      c=np.asarray(p.exterior.coords);x,y=P(c[:,0],c[:,1]);px,py=pix(x,y)
      if len(px)>2:d.polygon(list(zip(px.tolist(),py.tolist())),fill=255)
      for h in p.interiors:
        c=np.asarray(h.coords);x,y=P(c[:,0],c[:,1]);px,py=pix(x,y)
        if len(px)>2:d.polygon(list(zip(px.tolist(),py.tolist())),fill=0)
  return img
def raster_lines(geoms,width=1,img=None):
  img=img or Image.new("L",(W,H),0);d=ImageDraw.Draw(img)
  for g in geoms:
    if g is None:continue
    ls=[g] if g.geom_type=="LineString" else (list(g.geoms) if g.geom_type=="MultiLineString" else [])
    for l in ls:
      c=np.asarray(l.coords);x,y=P(c[:,0],c[:,1]);px,py=pix(x,y)
      if len(px)>1:d.line(list(zip(px.tolist(),py.tolist())),fill=255,width=width)
  return img
# ---- bos
land=pq.read_table(D+"/land.parquet").to_pylist()
lc=pq.read_table(D+"/lc.parquet").to_pylist()
fg=[shapely.from_wkb(r["geometry"]) for r in land if r["subtype"]=="forest"]
forest=np.asarray(raster_polys(fg))>0
urban=np.asarray(raster_polys([shapely.from_wkb(r["geometry"]) for r in lc if r["subtype"]=="urban"]))>0
print("forest",forest.mean(),"urban",urban.mean(),time.time()-t0,flush=True)
# ---- POI's uit land: kliffen, rotsen, toppen
feat=collections.defaultdict(list)
for r in land:
  if r["class"] in("cliff","bare_rock","scree","peak","cave_entrance","ridge","rock","stone"):
    g=shapely.from_wkb(r["geometry"]);c=g.representative_point() if g.geom_type!="Point" else g
    feat[r["class"]].append((c.x,c.y,(r.get("names") or {}).get("primary") if r.get("names") else None))
cliffimg=raster_lines([shapely.from_wkb(r["geometry"]) for r in land if r["class"]=="cliff"],width=1)
rockimg=raster_polys([shapely.from_wkb(r["geometry"]) for r in land if r["subtype"]=="rock"])
cliff=np.asarray(cliffimg)>0;rock=np.asarray(rockimg)>0
# ---- water
wa=pq.read_table(D+"/wa.parquet").to_pylist()
riv=[shapely.from_wkb(r["geometry"]) for r in wa if r["class"] in("river","canal")]
lak=[shapely.from_wkb(r["geometry"]) for r in wa if r["class"] in("water","lake","reservoir","river") and r["subtype"] in("water","lake","reservoir","river")]
strm=[shapely.from_wkb(r["geometry"]) for r in wa if r["class"]=="stream"]
water=np.asarray(raster_polys(lak,raster_lines(riv,width=2)))>0
stream=np.asarray(raster_lines(strm,width=1))>0
for r in wa:
  if r["class"] in("waterfall","spring"):
    g=shapely.from_wkb(r["geometry"]);c=g.representative_point();feat[r["class"]].append((c.x,c.y,(r.get("names") or {}).get("primary") if r.get("names") else None))
# riviernamen voor routenamen
rivnames=[]
for r in wa:
  nm=(r.get("names") or {}).get("primary") if r.get("names") else None
  if nm and r["class"] in("river","stream","canal","lake","reservoir"):
    g=shapely.from_wkb(r["geometry"]);
    co=shapely.get_coordinates(g)[::5]
    for c in co:rivnames.append((c[0],c[1],nm,r["class"]))
waterd=ndimage.distance_transform_edt(~water)*RES
streamd=ndimage.distance_transform_edt(~stream)*RES
print("water",time.time()-t0,flush=True)
# ---- infra POI's
inf=pq.read_table(D+"/inf.parquet").to_pylist()
for r in inf:
  if r["class"] in("viewpoint","drinking_water","fountain","parking","railway_station","railway_halt","toilets","mobile_phone_tower","information","camp_site","bus_stop"):
    g=shapely.from_wkb(r["geometry"]);c=g.representative_point() if g.geom_type!="Point" else g
    nm=(r.get("names") or {}).get("primary") if r.get("names") else None
    feat[r["class"]].append((c.x,c.y,nm))
pl=pq.read_table(D+"/pl.parquet").to_pylist()
for r in pl:
  if r["basic_category"] in("restaurant","cafe","bar","casual_eatery","food_and_beverage_store","bakery","grocery_store","supermarket","sporting_goods_store") and (r["confidence"] or 0)>0.6 and r.get("operating_status") in (None,"open"):
    g=shapely.from_wkb(r["geometry"]);feat["food" if r["basic_category"]!="sporting_goods_store" else "sportshop"].append((g.x,g.y,(r.get("names") or {}).get("primary")))
  elif r["basic_category"] in("campground","mountain_hut") and (r["confidence"] or 0)>0.5:
    # enkel echte berghutten en campings; een vakantiehuisje of appartement (lodging) is geen openbaar startpunt ("Flora Apartman")
    g=shapely.from_wkb(r["geometry"]);feat["hut" if r["basic_category"]=="mountain_hut" else "camp_site"].append((g.x,g.y,(r.get("names") or {}).get("primary")))
div=pq.read_table(D+"/div.parquet").to_pylist()
for r in div:
  if r["subtype"] in("locality","neighborhood","microhood","localadmin") :
    g=shapely.from_wkb(r["geometry"]);c=g if g.geom_type=="Point" else g.representative_point()
    feat["place_"+r["subtype"]].append((c.x,c.y,(r.get("names") or {}).get("primary"),r.get("population") or 0,r.get("class")))
print({k:len(v) for k,v in feat.items()},flush=True)
# ---- segmenten -> graaf
seg=pq.read_table(D+"/seg.parquet").to_pylist()
EXCL={"motorway","trunk"}
SMALLPAVED={"residential","unclassified","service","living_street","cycleway","pedestrian","unknown"}
nid={};nodes=[];E=[]
def node(cid,lon,lat):
  if cid not in nid:nid[cid]=len(nodes);nodes.append((lon,lat))
  return nid[cid]
skipped=collections.Counter()
WEGK={"motorway","trunk","primary","secondary","tertiary","unclassified","residential","living_street"}
MTBF=None
if os.path.exists(os.environ.get("MTB","/tmp/tt/mtb.npz")):
  _z=np.load(os.environ.get("MTB","/tmp/tt/mtb.npz"));MTBF=(_z["id"],_z["nofoot"],_z["mtbonly"])
for r in seg:
  if r["subtype"]!="road" or r["class"] in EXCL:continue
  ar=r["access_restrictions"] or []
  bad=False
  for a in ar:
    w=a.get("when") or {}
    if a.get("between"):continue
    if a["access_type"]=="denied" and not w.get("heading") and not w.get("mode") and not w.get("vehicle"):bad=True
    if a["access_type"]=="denied" and w.get("mode") and "foot" in w["mode"]:bad=True
    if a["access_type"]=="allowed" and (w.get("recognized") or [])==["as_private"] and r["class"] not in("track","path"):bad=True
  if bad:skipped["access"]+=1;continue
  # volledige OSM-tags (mtb_scan.py): verboden voor voetgangers (niet op gewone autowegen, daar ligt een pad naast) of enkel voor mtb = niet in de graaf
  if MTBF is not None and r["class"] not in WEGK:
    hit=False
    for s_ in r.get("sources") or []:
      rid=s_.get("record_id") or ""
      if s_.get("dataset")=="OpenStreetMap" and rid.startswith("w"):
        w_=int(rid[1:].split("@")[0]);k_=np.searchsorted(MTBF[0],w_)
        if k_<len(MTBF[0]) and MTBF[0][k_]==w_ and (MTBF[1][k_]==1 or MTBF[2][k_]):hit=True
    if hit:skipped["mtb/verboden"]+=1;continue
  g=shapely.from_wkb(r["geometry"]);co=np.asarray(g.coords)
  if len(co)<2:continue
  x,y=P(co[:,0],co[:,1]);d=np.r_[0,np.cumsum(np.hypot(np.diff(x),np.diff(y)))];L=d[-1]
  if L<=0:continue
  c=r["class"]
  # zelfde indeling als wayCls in de app, per stuk weg en met OSM-tracktype (zie recalc_surf.py)
  pcs=pieces(r)
  busy={"primary":3,"secondary":2,"tertiary":1}.get(c,0)
  flags=r["road_flags"] or []
  bridge=any("is_bridge" in (f.get("values") or []) for f in flags)
  cons=sorted(r["connectors"] or [],key=lambda q:q["at"])
  if len(cons)<2:continue
  nm=(r.get("names") or {}).get("primary") if r.get("names") else None
  for a,b in zip(cons[:-1],cons[1:]):
    fa,fb=a["at"]*L,b["at"]*L
    if fb-fa<0.5:continue
    m=(d>fa)&(d<fb)
    xs=np.r_[np.interp(fa,d,x),x[m],np.interp(fb,d,x)];ys=np.r_[np.interp(fa,d,y),y[m],np.interp(fb,d,y)]
    lon=xs/KX+LON0;lat=ys/KY+LAT0
    u=node(a["connector_id"],lon[0],lat[0]);v=node(b["connector_id"],lon[-1],lat[-1])
    if u==v:continue
    qa,qb=a["at"],b["at"];off=sum(max(0,min(qb,p[1])-max(qa,p[0]))*p[2] for p in pcs)/(qb-qa);single=sum(max(0,min(qb,p[1])-max(qa,p[0]))*p[3] for p in pcs)/(qb-qa)
    E.append((u,v,fb-fa,c,off,single,busy,bridge,np.c_[xs,ys].astype(np.float32),nm))
print("edges",len(E),"nodes",len(nodes),skipped,time.time()-t0,flush=True)
# ---- per-edge attributen uit rasters
def samp(arr,xs,ys):
  px,py=pix(xs,ys);px=np.clip(px.astype(int),0,W-1);py=np.clip(py.astype(int),0,H-1);return arr[py,px]
# remote: afstand tot verharde publieke weg of bebouwing
paved=Image.new("L",(W,H),0);dd=ImageDraw.Draw(paved)
for e in E:
  if (not e[4]) and e[3] in("residential","tertiary","secondary","primary","unclassified","living_street"):
    px,py=pix(e[8][:,0],e[8][:,1]);dd.line(list(zip(px.tolist(),py.tolist())),fill=255,width=1)
pav=(np.asarray(paved)>0)
roadd=ndimage.distance_transform_edt(~pav)*RES
remd=ndimage.distance_transform_edt(~(pav|urban))*RES
print("dist",time.time()-t0,flush=True)
ED=[]
for (u,v,L,c,off,single,busy,bridge,xy,nm) in E:
  # punten om de ~25 m
  seglen=np.r_[0,np.cumsum(np.hypot(np.diff(xy[:,0]),np.diff(xy[:,1])))]
  n=max(2,int(L/25)+1);ss=np.linspace(0,seglen[-1],n);sx=np.interp(ss,seglen,xy[:,0]);sy=np.interp(ss,seglen,xy[:,1])
  ED.append(dict(u=u,v=v,L=float(L),c=c,off=off,single=single,busy=busy,br=bridge,nm=nm,
    forest=float(samp(forest,sx,sy).mean()),water=float((samp(waterd,sx,sy)<120).mean()),stream=float((samp(streamd,sx,sy)<60).mean()),
    remote=float((samp(remd,sx,sy)>350).mean()),roadmax=float(samp(roadd,sx,sy).max()),cliff=float(samp(ndimage.binary_dilation(cliff,iterations=1) if False else cliff,sx,sy).mean()),rock=float(samp(rock,sx,sy).mean()),xy=xy))
pickle.dump(dict(nodes=np.array(nodes),E=ED,feat=dict(feat),rivnames=rivnames,P0=(LAT0,LON0,KX,KY)),open(D+"/graph.pkl","wb"))
np.savez_compressed(D+"/rasters.npz",roadd=roadd.astype(np.float32),remd=remd.astype(np.float32),grid=np.array([gx0,gy0,gx1,gy1,RES,W,H]))
print("done",time.time()-t0)
