# Seizoenssluitingen en toegangsregels (closures.json) op Sente-suggesties zetten: veld "cl" per route
# cl = [{id,naam,open:[maand_van,maand_tot],why,km}]; de app waarschuwt en verbergt de route buiten het seizoen.
# Zet ook Griekse en Cyrillische namen om naar Latijns schrift (origineel blijft in veld "no" voor zoeken).
# Gebruik: python3 closures.py <repo-root>
import json,math,os,sys,re,unicodedata
from unidecode import unidecode
GR=[("ου","ou"),("αυ","av"),("ευ","ev"),("μπ","b"),("γκ","g"),("γγ","ng"),("ντ","nt"),("τσ","ts"),("τζ","tz")]
GM=dict(zip("αβγδεζηθικλμνξοπρστυφχψως",["a","v","g","d","e","z","i","th","i","k","l","m","n","x","o","p","r","s","t","y","f","ch","ps","o","s"]))
NL=re.compile(r"[\u0370-\u03ff\u1f00-\u1fff\u0400-\u04ff]")
def lat(t):
  if not NL.search(t):return t
  def word(w):
    if not NL.search(w):return w
    if not re.search(r"[\u0370-\u03ff\u1f00-\u1fff]",w):return unidecode(w.replace("ъ","а").replace("Ъ","А"))
    cap=w[:1].isupper();b="".join(c for c in unicodedata.normalize("NFD",w.lower()) if unicodedata.category(c)!="Mn")
    for a,r in GR:b=b.replace(a,r)
    b="".join(GM.get(c,c) for c in b)
    return b[:1].upper()+b[1:] if cap else b
  return re.sub(r"\S+",lambda m:word(m.group(0)),t)
ROOT=sys.argv[1] if len(sys.argv)>1 else "."
C=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"closures.json")))
def dec(p):
  o=[];v=[0,0,0];i=0
  while i<len(p):
    for k in range(3):
      sh=0;r=0
      while True:
        b=ord(p[i])-63;i+=1;r|=(b&31)<<sh;sh+=5
        if b<32:break
      v[k]+=~(r>>1) if r&1 else r>>1
    o.append((v[0]/1e5,v[1]/1e5))
  return o
def hav(a,b):
  p1,p2=math.radians(a[0]),math.radians(b[0]);dl=math.radians(b[1]-a[1])
  return 2*6371000*math.asin(math.sqrt(math.sin((p2-p1)/2)**2+math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2))
for c in C:
  pts=[];[pts.extend(l) for l in c["lines"]]
  # punten om de ~50 m langs de gesloten paden
  P=[]
  for l in c["lines"]:
    for a,b in zip(l,l[1:]):
      n=max(1,int(hav(a,b)/50))
      P+=[(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n) for k in range(n)]
  c["P"]=P;c["bb"]=(min(p[0] for p in P)-.01,min(p[1] for p in P)-.01,max(p[0] for p in P)+.01,max(p[1] for p in P)+.01)
files=["sug.json"]+["sug/"+f for f in os.listdir(os.path.join(ROOT,"sug")) if f.endswith(".json") and f!="index.json"]
tot=0
for f in files:
  fp=os.path.join(ROOT,f);x=json.load(open(fp));ch=False
  for r in x:
    if r.get("no"):
      if r["n"]!=lat(r["no"]):r["n"]=lat(r["no"]);ch=True
    for k in("n","w"):
      if NL.search(r.get(k) or ""):
        if k=="n":r["no"]=r["n"]
        r[k]=lat(r[k]);ch=True
    if "p" not in r:continue
    t=dec(r["p"]);old=r.pop("cl",None);cl=[c for c in (old or []) if str(c.get("id","")).startswith("osm")]
    for c in C:
      b=c["bb"]
      T=[p for p in t if b[0]<p[0]<b[2] and b[1]<p[1]<b[3]]
      if not T:continue
      step=r["d"]/max(len(t)-1,1)
      km=sum(step for p in T if min(hav(p,q) for q in c["P"])<60)
      if km>=c.get("min_km",.5):cl.append(dict(id=c["id"],naam=c["naam"],open=c["open"],why=c["why"],km=round(km,1)))
    if cl:r["cl"]=cl;tot+=1
    if cl!=(old or []) and (cl or old):ch=True
  if ch:json.dump(x,open(fp,"w"),ensure_ascii=False,separators=(",",":"))
print("routes met sluiting:",tot)
