# Zet de uitkomst van water_scan.py in de suggesties: veld wat = [[km, lat, lon, naam, brug, doorwaadplaats, soms droog], ...], leeg = nagekeken en niets gevonden.
# brug: 0 = geen, 1 = vlak ernaast, 2 = stapstenen. doorwaadplaats: 1 = staat als doorwaadplaats of stapstenen op de kaart (meestal een beek), 0 of weg bij een rivier. soms droog: 1 = de rivier staat een deel van het jaar droog.
# Een route zonder dit veld (nieuw, of een ander spoor) rekent de app zelf na op het toestel. Kopieert ook gev/ (gevaarlijke paden voor de planner), enkel gewijzigde blokken.
# Gebruik: python3 qc_water.py <repo-map> <uitvoermap van water_scan.py>
import json,os,sys,glob,math,numpy as np,shapely
from functools import lru_cache
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),".."))
from recalc_ele import dec
# Waar loopt een route over een moeilijk pad (gev/)? veld gv = [[van km, tot km], ...], zelfde regel als gevaar() in src/pad.js: binnen 12 m, in dezelfde richting, minstens 40 m
def dec5(p):
  o=[];v=[0,0];i=0
  while i<len(p):
    for k in (0,1):
      s=r=0
      while True:
        b=ord(p[i])-63;i+=1;r|=(b&31)<<s;s+=5
        if b<32:break
      v[k]+=~(r>>1) if r&1 else r>>1
    o.append((v[0]/1e5,v[1]/1e5))
  return o
@lru_cache(400)
def blok(x,y):
  try:J=json.load(open(f"{OUT}/gev/{x}_{y}.json"))
  except FileNotFoundError:return []
  return [dec5(z) for t in J.values() for z in t.get("g",[])]
def gv(T):
  Z=2**10;t=lambda la,lo:(int((lo+180)/360*Z),int((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*Z))
  L=[z for b in sorted({t(q[0]+a,q[1]+c) for q in T[::5]+T[-1:] for a in (-.001,.001) for c in (-.001,.001)}) for z in blok(*b)]
  if not L:return []
  kx=111320*math.cos(math.radians(T[0][0]));ky=110570;S=np.array([[p[1]*kx,p[0]*ky,q[1]*kx,q[0]*ky] for z in L for p,q in zip(z,z[1:]) if p!=q])
  if not len(S):return []
  tr=shapely.STRtree(shapely.linestrings(S.reshape(-1,2,2)));P=np.array([[q[1]*kx,q[0]*ky] for q in T]);V=np.diff(P,axis=0);l=np.hypot(*V.T);O=[];km=0;X=[];M=[]
  for i,d in enumerate(l):
    if d>0:
      n=max(1,math.ceil(d/10))
      for j in range(n):X.append(P[i]+V[i]*(j+.5)/n);M.append((km+d*j/n,km+d*(j+1)/n,V[i][0]/d,V[i][1]/d))
    km+=d
  a,b=tr.query(shapely.points(np.array(X)),predicate="dwithin",distance=12);M=np.array(M);U=S[b,2:]-S[b,:2];ok=np.abs((U*M[a,2:]).sum(1))/np.hypot(*U.T)>=.8
  for i in np.unique(a[ok]):
    x,y=M[i,0]/1000,M[i,1]/1000
    if O and x-O[-1][1]<.12:O[-1][1]=y
    else:O.append([x,y])
  return [[round(x,2),round(y,2)] for x,y in O if y-x>=.04]
ROOT,OUT=sys.argv[1:3];W=json.load(open(OUT+"/wat.json"));SCAN=set(json.load(open(OUT+"/ids.json")));n=z=ng=0
for f in [ROOT+"/sug.json"]+sorted(glob.glob(ROOT+"/sug/*.json")):
  if f.endswith("index.json"):continue
  R=json.load(open(f));ch=0
  for r in R:
    if r["id"] in SCAN:
      w=W.get(r["id"],[]);n+=1;z+=bool(w)
      g=gv([(q[0],q[1]) for q in dec(r["p"])]);ng+=bool(g)
      if r.get("wat")!=w or r.get("gv",[])!=g:
        r["wat"]=w;ch=1
        if g:r["gv"]=g
        else:r.pop("gv",0)
  if ch:json.dump(R,open(f,"w"),ensure_ascii=False,separators=(",",":"))
print("nagekeken",n,"met oversteek",z,"met moeilijk pad",ng)
if os.path.isdir(OUT+"/gev"):
  os.makedirs(ROOT+"/gev",exist_ok=True);N=set(os.listdir(OUT+"/gev"));O=set(os.listdir(ROOT+"/gev"));c=0
  if len(N)<.8*len(O):sys.exit("✗ veel minder gev-blokken dan voorheen: niet overgenomen")
  for x in N:
    b=open(f"{OUT}/gev/{x}","rb").read();p=f"{ROOT}/gev/{x}"
    if x not in O or open(p,"rb").read()!=b:open(p,"wb").write(b);c+=1
  for x in O-N:os.remove(f"{ROOT}/gev/{x}")
  print("gev-blokken",len(N),"gewijzigd",c,"weg",len(O-N))
