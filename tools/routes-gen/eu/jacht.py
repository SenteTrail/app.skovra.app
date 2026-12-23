# Jachtdagen met afsluiting in Wallonië (SPW/DNF, de gegevens achter ChasseOnWeb.be) bij de Sente-suggesties.
# Bron: geoservices3.wallonie.be APP_DNFEXT/CHASSE_DATEFERM (territoria met toegekende sluiting per datum).
# Per route die door zo'n territorium loopt (minstens 50 m): veld jacht = {d: [datums JJJJ-MM-DD], upd: datum van ophalen}.
# De app toont de eerstvolgende datum als "Gesloten wegens jacht" en verbergt niets; dagelijks opnieuw draaien.
# Gebruik: python3 jacht.py <repo-root>
import json,os,sys,datetime,urllib.request,urllib.parse,math,numpy as np,shapely
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),".."))
from recalc_ele import dec
ROOT=sys.argv[1]
B="https://geoservices3.wallonie.be/arcgis/rest/services/APP_DNFEXT/CHASSE_DATEFERM/MapServer/0/query"
def get(off):
  q=dict(where="FERMETURE='Oui'",outFields="KEYG,LISTOFDATEBATTUECLOSE,LISTOFDATEAFFUTCLOSE,LISTOFDATEAUTRECLOSE",returnGeometry="true",
         outSR="4326",geometryPrecision="5",maxAllowableOffset="0.0002",resultOffset=str(off),resultRecordCount="2000",orderByFields="ROW_NUM",f="json")
  for t in range(4):
    try:return json.load(urllib.request.urlopen(B+"?"+urllib.parse.urlencode(q),timeout=120))
    except Exception as e:err=e
  raise err
T={};off=0
while True:
  d=get(off);F=d.get("features",[])
  for f in F:
    a=f["attributes"];k=a["KEYG"];g=f.get("geometry")
    if not g or not g.get("rings"):continue
    ds=set()
    for c in("LISTOFDATEBATTUECLOSE","LISTOFDATEAFFUTCLOSE","LISTOFDATEAUTRECLOSE"):
      for x in (a.get(c) or "").split(";"):
        x=x.strip()
        if len(x)==10:ds.add(f"{x[6:]}-{x[3:5]}-{x[:2]}")
    t=T.setdefault(k,{"d":set(),"g":g["rings"]});t["d"]|=ds
  if len(F)<2000 and not d.get("exceededTransferLimit"):break
  off+=len(F)
print("territoria met sluiting:",len(T))
la0=50.2;KX=111320*math.cos(math.radians(la0));KY=110574
keys=list(T);P=[]
for k in keys:
  rs=[np.array(r)*[KX,KY] for r in T[k]["g"]]
  try:P.append(shapely.make_valid(shapely.polygons(rs[0],holes=rs[1:]) if len(rs)>1 else shapely.polygons(rs[0])))
  except Exception:P.append(shapely.Polygon())
P=np.array(P,dtype=object);tree=shapely.STRtree(P)
today=datetime.date.today().isoformat();n=0;m=0
F=[f"{ROOT}/sug.json"]+sorted(f"{ROOT}/sug/{x}" for x in os.listdir(f"{ROOT}/sug") if x.endswith(".json") and x!="index.json")
for f in F:
  R=json.load(open(f));ch=False
  for r in R:
    t=np.array([q[:2] for q in dec(r["p"])],float)
    if not(49.4<t[:,0].mean()<50.9 and 2.8<t[:,1].mean()<6.5):continue
    l=shapely.linestrings(np.c_[t[:,1]*KX,t[:,0]*KY]);s=np.arange(0,l.length,25);p=shapely.line_interpolate_point(l,s)
    i,j=tree.query(p,predicate="within");ds=set()
    for k in np.unique(j):
      if (j==k).sum()*25>=50:ds|=T[keys[k]]["d"]
    old=r.pop("jacht",None)
    if ds:r["jacht"]={"d":sorted(ds),"upd":today};n+=1
    ch=ch or old!=r.get("jacht");m+=1
  if ch:json.dump(R,open(f,"w"),ensure_ascii=False,separators=(",",":"))
print("routes in Wallonië:",m,"met jachtsluiting:",n)
