# Herrekent de hoogtemeters (e) van alle Sente-suggesties met dezelfde methode als de app (demSet + eleCalc in src/src.html):
# hoogtekaart Mapterhorn zoom 12 (precieze metingen van de landen zelf), punt om de 20 m, gemiddelde over 60 m, klim telt vanaf 1 m.
# Heeft Mapterhorn ergens geen zoom 13, dan is er alleen Copernicus (telt boomtoppen mee) en nemen we AWS Terrain Tiles. Gebruik: python3 tools/routes-gen/recalc_ele.py [regio ...]
# "wedstrijden" als regio: ook de parcoursen zonder hoogtemeters van de organisator zelf (alles behalve UTMB) in wedstrijden.json.
import json,math,os,sys,glob,io,urllib.request,numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));CACHE=os.environ.get("DEMCACHE","/tmp/dem_mt");Z=12;PX=512;N=2**Z*PX;UA={"User-Agent":"Mozilla/5.0"};URL="https://tiles.mapterhorn.com/{}/{}/{}.webp"
os.makedirs(CACHE,exist_ok=True)
def dec(p):
  o=[];v=[0,0,0];i=0
  while i<len(p):
    for k in range(3):
      r=s=0
      while True:
        b=ord(p[i])-63;i+=1;r|=(b&31)<<s;s+=5
        if b<32:break
      v[k]+=~(r>>1) if r&1 else r>>1
    o.append((v[0]/1e5,v[1]/1e5,v[2]))
  return o
def grid(t,step=20):
  P=np.array([q[:2] for q in t],float);r=np.radians(P);h=np.sin(np.diff(r[:,0])/2)**2+np.cos(r[:-1,0])*np.cos(r[1:,0])*np.sin(np.diff(r[:,1])/2)**2
  c=np.r_[0,np.cumsum(12742000*np.arcsin(np.sqrt(h)))];S=np.linspace(0,c[-1],max(2,int(c[-1]/step)+1));return np.interp(S,c,P[:,0]),np.interp(S,c,P[:,1])
def xy(la,lo):
  r=np.radians(la);return (lo+180)/360*N-.5,(1-np.log(np.tan(r)+1/np.cos(r))/math.pi)/2*N-.5
def get(k):
  f=f"{CACHE}/{k[0]}_{k[1]}.webp"
  if os.path.exists(f):return
  for a in range(4):
    try:
      d=urllib.request.urlopen(urllib.request.Request(URL.format(Z,*k),headers=UA),timeout=40).read();open(f+".t","wb").write(d);os.replace(f+".t",f);return
    except Exception as e:err=e
  raise err
# Vakken waar Mapterhorn niet klopt (gemeten 22/12/2026), daar AWS. 1: Nederland boven de Rijn en oost van Utrecht heeft wel zoom 13, maar met Copernicus erin
# (Leersum 196 m klim tegen 47 m in de lasermeting AHN). 2: Apuaanse Alpen en noorden van Toscane
# (bron wijkt mediaan 13 m af van beide andere modellen en geeft 18% te veel klim). Zelfde als DEMGAP in src/src.html: [zuid, west, noord, oost].
GAP=((51.9,5.3,53.6,7.05),(43.9,9.6,44.5,10.6))
# Letland: de officiële lasermeting (20 m) zit er wel in, maar te grof voor zoom 13. Zelfde als DEMOK in src/src.html.
OKBOX=((56.45,20.9,57.6,27.4),)
def fine(k):
  n=2**(Z+1);la=math.degrees(math.atan(math.sinh(math.pi*(1-2*(k[1]+.5)/n))));lo=(k[0]+.5)/n*360-180
  if any(g[0]<la<g[2] and g[1]<lo<g[3] for g in GAP):return False
  if any(g[0]<la<g[2] and g[1]<lo<g[3] for g in OKBOX):return True
  # bestaat er een tegel op zoom 13? dan is de bron daar een precieze nationale meting
  f=f"{CACHE}/f_{k[0]}_{k[1]}"
  if os.path.exists(f):return open(f).read()=="1"
  for a in range(5):
    try:
      try:urllib.request.urlopen(urllib.request.Request(URL.format(Z+1,*k),headers=UA,method="HEAD"),timeout=30);v="1"
      except urllib.error.HTTPError as e:
        if e.code!=404:raise
        v="0"
      open(f,"w").write(v);return v=="1"
    except Exception as e:err=e
  raise err
def load(k):
  a=np.asarray(Image.open(f"{CACHE}/{k[0]}_{k[1]}.webp").convert("RGB")).astype(np.float32);return a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
def tiles(X,Y):
  x=np.floor(X).astype(int);y=np.floor(Y).astype(int);return set((int(a),int(b)) for i in(0,1) for j in(0,1) for a,b in zip((x+i)//PX,(y+j)//PX))
def sample(X,Y,C):
  x=np.floor(X).astype(int);y=np.floor(Y).astype(int);a=X-x;b=Y-y;o=np.zeros(len(X))
  for i,j,w in((0,0,(1-a)*(1-b)),(1,0,a*(1-b)),(0,1,(1-a)*b),(1,1,a*b)):o+=w*np.array([C[p//PX,q//PX][q%PX,p%PX] for p,q in zip(x+i,y+j)])
  return o
TD=os.environ.get("TERRCACHE","/tmp/dem12");os.makedirs(TD,exist_ok=True)
def tget(k):
  f=f"{TD}/{k[0]}_{k[1]}.png"
  if os.path.exists(f):return
  for a in range(4):
    try:urllib.request.urlretrieve(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/{k[0]}/{k[1]}.png",f+".t%d"%os.getpid());os.replace(f+".t%d"%os.getpid(),f);return
    except Exception as e:err=e
  raise err
def terr(la,lo):
  X,Y=(v/2-.25 for v in xy(la,lo));x=np.floor(X).astype(int);y=np.floor(Y).astype(int);a=X-x;b=Y-y;o=np.zeros(len(X));C={}
  for i,j,w in((0,0,(1-a)*(1-b)),(1,0,a*(1-b)),(0,1,(1-a)*b),(1,1,a*b)):
    p=x+i;q=y+j
    for k in set(zip((p>>8).tolist(),(q>>8).tolist()))-set(C):tget(k);t=np.asarray(Image.open(f"{TD}/{k[0]}_{k[1]}.png").convert("RGB")).astype(float);C[k]=t[:,:,0]*256+t[:,:,1]+t[:,:,2]/256-32768
    o+=w*np.array([C[u>>8,v>>8][v&255,u&255] for u,v in zip(p,q)])
  return o
# Nederlands gat: de officiële lasermeting AHN zelf (PDOK, open data), om de 5 m langs de route. None als de route deels buiten Nederland ligt.
AHN="https://service.pdok.nl/rws/ahn/wcs/v1_0?service=WCS&version=1.0.0&request=GetCoverage&coverage=dtm_05m&crs=EPSG:28992&bbox={},{},{},{}&width=200&height=200&format=image/tiff"
def ahn(t):
  from pyproj import Transformer
  la,lo=grid(t,5)
  if not all(GAP[0][0]<v<GAP[0][2] for v in(la.min(),la.max())) or not all(GAP[0][1]-.1<v<GAP[0][3] for v in(lo.min(),lo.max())):return None
  X,Y=map(np.asarray,Transformer.from_crs(4326,28992,always_xy=True).transform(lo,la));K=list(zip((X//1000).astype(int).tolist(),(Y//1000).astype(int).tolist()))
  def g(k):
    f=f"{CACHE}/ahn_{k[0]}_{k[1]}.tif"
    for a in range(4):
      try:
        if not os.path.exists(f):
          d=urllib.request.urlopen(urllib.request.Request(AHN.format(k[0]*1000,k[1]*1000,k[0]*1000+1000,k[1]*1000+1000),headers=UA),timeout=60).read();Image.open(io.BytesIO(d)).load();open(f+".t","wb").write(d);os.replace(f+".t",f)
        return k,np.array(Image.open(f)).astype(float)
      except Exception:pass
    return k,None
  with ThreadPoolExecutor(6) as ex:B=dict(ex.map(g,set(K)))
  if any(v is None for v in B.values()):return None
  z=np.array([B[k][min(199,int(((k[1]+1)*1000-y)/5)),min(199,int((x-k[0]*1000)/5))] for k,x,y in zip(K,X,Y)]);ok=(z>-20)&(z<400)
  if ok.mean()<.95:return None
  return gain(np.interp(np.arange(len(z)),np.flatnonzero(ok),z[ok]),13)
def enc(t):
  o=[];v=[0,0,0]
  for q in t:
    for k,n in enumerate((round(q[0]*1e5),round(q[1]*1e5),int(round(q[2])))):
      d=n-v[k];v[k]=n;r=~(d<<1) if d<0 else d<<1
      while r>=32:o.append(chr((32|r&31)+63));r>>=5
      o.append(chr(r+63))
  return ''.join(o)
# Profiel (z in het spoor p) ook van Mapterhorn waar die fijn genoeg is: dan spreken tekening en hoogtemeters elkaar niet tegen.
# Steile afdalingen en de hoogste plek (waarschuwingen) volgen het nieuwe profiel, met dezelfde regel als pipeline.py (per 100 m, >20%, om de 100 m).
def profiel(r,tr,z20):
  z20=np.convolve(np.pad(z20,1,mode="edge"),np.ones(3)/3,mode="valid")# zelfde 60 m-gemiddelde als de hoogtemeters (gain): geen sprongen aan rotswanden
  t=np.array([q[:2] for q in tr],float);rr=np.radians(t);h=np.sin(np.diff(rr[:,0])/2)**2+np.cos(rr[:-1,0])*np.cos(rr[1:,0])*np.sin(np.diff(rr[:,1])/2)**2
  c=np.r_[0,np.cumsum(12742000*np.arcsin(np.sqrt(h)))];S=np.linspace(0,c[-1],len(z20));z=np.interp(c,S,z20)
  r["p"]=enc([(a,b,v) for (a,b),v in zip(t.tolist(),z.tolist())])
  sf=r.get("safe")
  if not isinstance(sf,dict) or not sf.get("warn"):return
  g=(z20[5:]-z20[:-5])/100.0;km=S/1000;dn=[round(float(km[i]),1) for i in range(0,len(g),5) if g[i]<-0.2]
  W=[w for w in sf["warn"] if not str(w[1]).startswith("Steile afdalingen (>20%)")]
  if len(dn)>=2:W.append([dn[0],f"Steile afdalingen (>20%): {len(dn)}x"])
  for w in W:
    if str(w[1]).startswith("Hooggebergte tot "):w[0]=round(float(km[int(np.argmax(z20))]),1);w[1]=f"Hooggebergte tot {int(z20.max())} m"+w[1][w[1].index(" m")+2:]
  sf["warn"]=W
def fkeys(X,Y):return set(zip((np.floor(X)//(PX//2)).astype(int).tolist(),(np.floor(Y)//(PX//2)).astype(int).tolist()))
def gain(z,k=3,th=1):
  s=np.convolve(np.pad(z,k//2,mode="edge"),np.ones(k)/k,mode="valid");u=0;r=s[0]
  for v in s:
    if v-r>th:u+=v-r;r=v
    elif r-v>th:r=v
  return int(round(u))
def one(f):
  R=json.load(open(f));L=[grid(dec(r["p"]) if "p" in r else r["trk"]) for r in R];G=[xy(*l) for l in L];T=set().union(*[tiles(*g) for g in G]) if G else set();K=[fkeys(*g) for g in G]
  with ThreadPoolExecutor(16) as ex:list(ex.map(get,T));U=sorted(set().union(*K)) if K else [];FN=dict(zip(U,ex.map(fine,U)))
  q=[];C={};co=0;own=lambda r:"race" not in r or "utmb.world" not in r["race"]["u"]
  for r,g,ks,ll in sorted(zip(R,G,K,L),key=lambda x:(x[1][0][0]//PX,x[1][1][0]//PX)):
    t=tiles(*g)
    if len(C)>60:C={k:v for k,v in C.items() if k in t}
    for k in t-set(C):C[k]=load(k)
    ok=all(FN[k] for k in ks);co+=not ok;z20=sample(*g,C) if ok else None;n=gain(z20) if ok else None;tr=dec(r["p"]) if "p" in r else r["trk"]
    if ok and "p" in r and os.environ.get("PROFIEL","1")=="1" and len(z20)>=2:profiel(r,tr,z20)
    if n is None and GAP[0][0]<tr[0][0]<GAP[0][2] and GAP[0][1]-.1<tr[0][1]<GAP[0][3]:n=ahn(tr)
    if n is None:n=gain(terr(*ll))
    if own(r):q.append(n/max(1,r["e"]));r["e"]=n
  json.dump(R,open(f,"w"),ensure_ascii=False,separators=(",",":"));return os.path.basename(f),len(R),q,co
if __name__=="__main__":
  a=sys.argv[1:];F=[f"{ROOT}/sug.json"]+sorted(glob.glob(f"{ROOT}/sug/*.json"))+[f"{ROOT}/wedstrijden.json"];F=[f for f in F if not f.endswith("index.json") and (not a or os.path.basename(f)[:-5] in a or (f.endswith("/sug.json") and "ardennen" in a))]
  allq=[]
  for f in F:
    n,k,q,co=one(f);allq+=q;print(n,k,"grof",co,"mediaan nieuw/oud %.2f"%np.median(q),flush=True)
  print("totaal",len(allq),"routes, mediaan %.3f, 5%%-95%% %.2f-%.2f"%(np.median(allq),*np.percentile(allq,[5,95])))
