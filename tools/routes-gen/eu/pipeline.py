# Sente-suggesties: offroad-lussen uit OSM-data (via Overture), gescoord op trailgevoel.
import sys,json,math,random,time,hashlib,collections,pickle
sys.path.insert(0,"/tmp/eu")
from poi_lists import water_list,food_list
exec(open("/tmp/eu/loops.py").read())
exec(open("/tmp/eu/dem.py").read())
import pyarrow.parquet as pq, shapely
from shapely.prepared import prep
from multiprocessing import Pool
dem=DEM()
R=np.load(D+"/rasters.npz");ROADD=R["roadd"];gx0,gy0,gx1,gy1,RES,GW,GH=R["grid"];GW=int(GW);GH=int(GH)
def rsamp(arr,x,y):
  px=np.clip(((np.asarray(x)-gx0)/RES).astype(int),0,GW-1);py=np.clip(((gy1-np.asarray(y))/RES).astype(int),0,GH-1);return arr[py,px]
feat=G["feat"]
def pts(k):
  a=feat.get(k,[]);
  if not a:return np.zeros((0,2)),[]
  A=np.array([(p[0],p[1]) for p in a]);return np.c_[(A[:,0]-LON0)*KX,(A[:,1]-LAT0)*KY],a
FP={k:pts(k) for k in feat};FT={k:cKDTree(v[0]) for k,v in FP.items() if len(v[0])}
# --- Ardennen-masker
def ardennes(lon,lat):
  m=0.04
  return BB[0]+m*1.5<lon<BB[2]-m*1.5 and BB[1]+m<lat<BB[3]-m
# --- startpunten
def startcands():
  C=[]
  for k,w in(("parking",1.0),("railway_station",1.3),("railway_halt",1.2)):
    if k not in FP:continue
    X,raw=FP[k]
    for (x,y),p in zip(X,raw):
      lon,lat=p[0],p[1]
      C.append((x,y,lon,lat,k,p[2],w))
  # dunbevolkte gebieden (Scandinavië, Baltische landen): weinig parkings in de data, dus ook dorpskernen en hutten als start
  if len(C)<int(os.environ.get("MINSTART","400")):
    for k,w in(("place_locality",0.85),("place_neighborhood",0.7),("hut",0.9),("information",0.8),("camp_site",0.8),("bus_stop",0.7)):
      if k not in FP:continue
      X,raw=FP[k]
      for (x,y),p in zip(X,raw):C.append((x,y,p[0],p[1],k,p[2],w))
  return C
def trailiness(x,y,R=2500):
  ii=gtree.query_ball_point([x,y],R)
  if len(ii)<30:return 0
  c=gidx[ii];es=set(ei for n in c[::3] for _,ei in adj[n])
  es=np.fromiter(es,int);L=EL[es]
  return float((L*OFF[es]*(0.5+FOR[es]+0.5*SING[es]+0.3*WAT[es])).sum()/max(L.sum(),1))
# --- naam
_dv=pq.read_table(D+"/div2.parquet").to_pylist()
locs=[]
for r in _dv:
  if r["subtype"]=="locality" and r["names"]:
    g=shapely.from_wkb(r["geometry"]);locs.append((g.x,g.y,r["names"]["primary"],r.get("population") or 0,r.get("class"),r.get("country")))
# dunbevolkte gebieden (IJsland, Lapland): ook andere bestuurlijke namen, hutten en toppen als plaatsnaam
_cc=collections.Counter(r.get("country") for r in _dv if r.get("country")).most_common(1);_C0=_cc[0][0] if _cc else None
if len(locs)<12:
  for r in _dv:
    if r["subtype"] in("localadmin","neighborhood","microhood","county","macrohood") and r["names"]:
      g=shapely.from_wkb(r["geometry"]);c=g if g.geom_type=="Point" else g.representative_point();locs.append((c.x,c.y,r["names"]["primary"],0,"poi",r.get("country") or _C0))
if len(locs)<12:
  for k in("hut","peak","saddle","camp_site"):
    for p in G["feat"].get(k,[]):
      if p[2]:locs.append((p[0],p[1],p[2],0,"poi",_C0))
if not locs:locs=[(LON0,LAT0,os.environ.get("REG","").replace("-"," ").title(),0,"poi",_C0)]
LX=np.array([((l[0]-LON0)*KX,(l[1]-LAT0)*KY) for l in locs]).reshape(-1,2);LT=cKDTree(LX)
RN=G["rivnames"] or [(LON0,LAT0,"",None)];RX=np.array([((r[0]-LON0)*KX,(r[1]-LAT0)*KY) for r in RN]).reshape(-1,2);RT=cKDTree(RX)
def place_name(x,y):
  d,i=LT.query([x,y],k=min(12,len(locs)));best=None
  d=np.atleast_1d(d);i=np.atleast_1d(i)
  vi=[(dd,ii) for dd,ii in zip(d,i) if locs[ii][4] in("village","town","city") and dd<5000]
  if vi:d,i=zip(*vi)
  for dd,ii in zip(d,i):
    pop=locs[ii][3] or 0;sc=dd-(1500 if pop>0 or locs[ii][4] in("town","city") else 0)-min(pop,20000)*0.05-(800 if locs[ii][4]=="village" else 0)
    if best is None or sc<best[0]:best=(sc,locs[ii][2],locs[ii][5])
  return best[1].split(' - ')[0].split(' / ')[0].strip(),best[2]
def area_name(xy):
  c=collections.Counter()
  for i in range(0,len(xy),8):
    for j in RT.query_ball_point(xy[i],150):
      nm=RN[j][2]
      if not nm:continue
      w={"river":3,"lake":2,"reservoir":2,"canal":1}.get(RN[j][3],1);c[nm]+=w
  if c:
    nm,_=c.most_common(1)[0]
    return nm
  return None
def clean(nm):
  nm=nm.split(" / ")[0].split(" - ")[0]

  nm=nm.replace("Ruisseau de ","").replace("Ruisseau d'","").replace("Ruisseau du ","").replace("Ruisseau des ","").replace("Ruisseau ","").strip()
  for a in("La ","Le ","Les ","L'","la ","le ","les ","l'","L’","l’"):
    if nm.startswith(a) and len(nm)>len(a)+2:nm=nm[len(a):];break
  return nm[0].upper()+nm[1:]
# --- volledige routeanalyse
def track(edges,s):
  xy=[];n=s
  for ei in edges:
    g=E[ei]["xy"]
    if EU[ei]==n:seg=g;n=EV[ei]
    else:seg=g[::-1];n=EU[ei]
    xy.extend(seg.tolist() if not xy else seg[1:].tolist())
  xy=np.array(xy);d=np.r_[0,np.cumsum(np.hypot(np.diff(xy[:,0]),np.diff(xy[:,1])))]
  return xy,d
def resample(xy,d,step):
  n=max(2,int(d[-1]/step)+1);s=np.linspace(0,d[-1],n)
  return np.c_[np.interp(s,d,xy[:,0]),np.interp(s,d,xy[:,1])],s
def elev(xy):
  lon=xy[:,0]/KX+LON0;lat=xy[:,1]/KY+LAT0;z=dem(lat,lon)
  # voorlopige hoogtemeters voor de keuze van lussen; recalc_ele.py zet daarna het definitieve getal (methode van de app)
  k=7;zs=np.convolve(np.r_[[z[0]]*(k//2),z,[z[-1]]*(k//2)],np.ones(k)/k,mode="valid")
  up=0;ref=zs[0]
  for v in zs[1:]:
    if v>ref+2:up+=v-ref;ref=v
    elif v<ref-2:ref=v
  return lat,lon,zs,up
def near(kind,xy,R):
  if kind not in FT:return []
  hits={}
  for i in range(0,len(xy),2):
    for j in FT[kind].query_ball_point(xy[i],R):
      if j not in hits:hits[j]=i
  return [(i,FP[kind][1][j]) for j,i in hits.items()]
def level(d,e,single,tech):
  kme=d+e/100;h=e/max(d,.1)
  if kme>=60 or (h>=45 and d>=18) or (tech>=3 and kme>=30):return 3
  if kme>=32 or (h>=35 and d>=12):return 2
  if kme<14 and h<28 and tech==0:return 0
  return 1
def analyse(edges,s,st):
  xy,d=track(edges,s);sx,ss=resample(xy,d,20)
  lat,lon,zs,up=elev(sx);D=d[-1]/1000;km=ss/1000
  # steile afdalingen/klimmen per 100 m
  g=(zs[5:]-zs[:-5])/100.0
  steepdn=[float(km[i]) for i in range(0,len(g),5) if g[i]<-0.2];steepup=[float(km[i]) for i in range(0,len(g),5) if g[i]>0.2]
  views=near("viewpoint",sx,120);peaks=near("peak",sx,150);rocks=near("bare_rock",sx,80)+near("cliff",sx,40);wf=near("waterfall",sx,150)
  water=near("drinking_water",sx,150)+near("fountain",sx,100);food=near("food",sx,120);spring=near("spring",sx,80)
  rd=rsamp(ROADD,sx[:,0],sx[:,1])
  # verharde wegen gekruist = uitstapmogelijkheden
  exits=0;inroad=False
  for v in rd:
    if v<30 and not inroad:exits+=1;inroad=True
    elif v>80:inroad=False
  tw=None
  if "mobile_phone_tower" in FT:tw=float(FT["mobile_phone_tower"].query(sx[::10])[0].max())
  cliffs=sorted(set(round(float(km[i]),1) for i,_ in near("cliff",sx,25)))
  busyx=[]
  n=s;acc=0
  for ei in edges:
    if BUSY[ei]>=2 and EL[ei]<150:busyx.append(round(acc/1000,1))
    acc+=EL[ei]
  tech=(len(cliffs)>0)+(len(steepdn)>3)+(st["single"]>0.35)+(len(rocks)>2)
  lv=level(D,up,st["single"],tech)
  h=up/max(D,.1)
  score=(32*st["single"]+18*st["forest"]+14*st["water"]+10*st["remote"]+22*min(h/45,1.0)+4*min(len(views),4)+3*min(len(rocks),3)+3*min(len(wf)+len(peaks),2)+8*(st["off"]-0.7)/0.3-0.02*st["tert"]/10)
  wpts=water_list([(float(km[i]),p[2]) for i,p in water],[(float(km[i]),p[2]) for i,p in spring],D)
  fpts=food_list([(float(km[i]),p[2]) for i,p in food],D)
  warn=[]
  if cliffs:warn.append([cliffs[0],"Rotsranden of steile wanden langs het pad"+(f" ({len(cliffs)} plekken)" if len(cliffs)>1 else "")])
  if float(zs.max())>2000:warn.append([float(km[int(np.argmax(zs))]),f"Hooggebergte tot {int(zs.max())} m: weer slaat snel om, sneeuw tot laat in het seizoen"])
  if len(steepdn)>=2:warn.append([steepdn[0],f"Steile afdalingen (>20%): {len(steepdn)}x"])
  if busyx:warn.append([busyx[0],"Oversteek drukke weg"+(f" ({len(busyx)}x)" if len(busyx)>1 else "")])
  if st["remote"]>0.4 and D>15:warn.append([0,"Lange afgelegen stukken: neem water en een telefoon mee"])
  bez=[]
  if views:bez.append(f"{len(views)} uitzichtpunt"+("en" if len(views)>1 else ""))
  if wf:bez.append("waterval")
  if rocks:bez.append("rotsen")
  if st["water"]>0.25:bez.append("langs het water")
  return dict(xy=sx,lat=lat,lon=lon,z=zs,km=km,D=D,up=up,lv=lv,score=score,
    safe=dict(vol=1,maxroad=int(rd.max()),exits=exits,water=wpts,food=fpts,reach=("mogelijk zwak bereik" if tw and tw>6000 else "bereik waarschijnlijk ok") if tw else "onbekend",warn=warn),
    hi=bez,nviews=len(views),zmax=float(zs.max()))
