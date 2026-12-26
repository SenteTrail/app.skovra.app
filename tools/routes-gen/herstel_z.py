# Herstelt gaten in het hoogteprofiel van suggesties. Een ontbrekende hoogtetegel telde vroeger als 0 m (dem.py), zodat het profiel midden in de
# bergen naar zeeniveau viel ("Steile afdaling tot 1800%"). De hoogtemeters (e) komen uit recalc_ele.py en waren wel juist.
# Zoekt sporen met een onmogelijke sprong, vergelijkt ze met AWS Terrain Tiles (zoom 13) en vervangt enkel de punten die ver af wijken.
# Gebruik: python3 tools/routes-gen/herstel_z.py [--dry]
# Met --fijn: routes waarvan het profiel zelf veel meer klimt dan de hoogtemeters (AWS springt daar op en neer, bv. bij de Zweeds-Noorse grens en in de
# kloof van Ordesa) krijgen het profiel van Mapterhorn, dezelfde kaart als de hoogtemeters, en enkel als dat beter past.
import json,glob,os,sys,math,urllib.request,numpy as np
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from recalc_ele import dec,ROOT
from dem import DEM,Z
os.makedirs('/tmp/dem',exist_ok=True)
def hv(a,b):
  r=math.pi/180;x=math.sin((b[0]-a[0])*r/2)**2+math.cos(a[0]*r)*math.cos(b[0]*r)*math.sin((b[1]-a[1])*r/2)**2;return 12742000*math.asin(math.sqrt(x))
def enc(t):
  o=[];v=[0,0,0]
  for q in t:
    for k,n in enumerate((round(q[0]*1e5),round(q[1]*1e5),int(q[2]))):
      d=n-v[k];v[k]=n;r=~(d<<1) if d<0 else d<<1
      while r>=32:o.append(chr((32|r&31)+63));r>>=5
      o.append(chr(r+63))
  return ''.join(o)
def sprong(t):return sum(abs(a[2]-b[2])>35 and abs(a[2]-b[2])>hv(a,b) for a,b in zip(t,t[1:]))
def pix(q):
  n=2**Z;r=math.radians(q[0]);return (q[1]+180)/360*n*256,(1-math.log(math.tan(r)+1/math.cos(r))/math.pi)/2*n*256
def haal(k):
  f=f'/tmp/dem/{Z}_{k[0]}_{k[1]}.png'
  if os.path.exists(f):return
  for i in range(4):
    try:urllib.request.urlretrieve(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{k[0]}/{k[1]}.png',f+'.t%d_%d'%k);os.replace(f+'.t%d_%d'%k,f);return
    except Exception as e:err=e
  raise err
def main():
  dry='--dry' in sys.argv;F={f:open(f,encoding='utf8').read() for f in glob.glob(ROOT+'/sug/*.json')};W={}
  for s in F.values():
    j=json.loads(s)
    if isinstance(j,list):
      for m in j:
        if m.get('p') and m['p'] not in W:
          t=dec(m['p'])
          if sprong(t):W[m['p']]=(m,t)
  T={(int((x+a)//256),int((y+b)//256)) for m,t in W.values() for x,y in map(pix,t) for a in(-.5,.5) for b in(-.5,.5)}
  with ThreadPoolExecutor(16) as ex:list(ex.map(haal,T))
  D=DEM();n=0
  for p,(m,t) in W.items():
    assert enc(t)==p,m['id']
    z=D([q[0] for q in t],[q[1] for q in t]);d=np.abs(z-np.array([q[2] for q in t]))
    if d.max()<=100:continue
    if min(q[2] for q in t)>5 and .8<klim(t)/m['e']<1.2:continue # past al bij de hoogtemeters: dan zit AWS fout (kloof van Ordesa: Pradera 1320 m, AWS 1450)
    u=[(a,b,round(float(h)) if x>15 else c) for (a,b,c),h,x in zip(t,z,d)];n+=1;print(m['id'],m['w'],int(d.max()),'m,',sum(1 for x,y in zip(t,u) if x[2]!=y[2]),'punten, nog een sprong' if sprong(u) else 'punten')
    a,b=json.dumps(p,ensure_ascii=False),json.dumps(enc(u),ensure_ascii=False);a2=json.dumps(p);b2=json.dumps(enc(u));hit=0
    for f,s in F.items():
      for x,y in((a,b),(a2,b2)):
        if x in s:s=s.replace(x,y);hit+=1
      F[f]=s
    assert hit,m['id']
  print(n,'routes hersteld')
  if not dry:
    for f,s in F.items():
      if s!=open(f,encoding='utf8').read():json.loads(s);open(f,'w',encoding='utf8').write(s)
def klim(t):
  u=0;r=t[0][2]
  for q in t:
    if q[2]-r>5:u+=q[2]-r;r=q[2]
    elif r-q[2]>5:r=q[2]
  return u
def fijn():
  import recalc_ele as R
  F={f:open(f,encoding='utf8').read() for f in glob.glob(ROOT+'/sug/*.json')};W={}
  for s in F.values():
    j=json.loads(s)
    for m in j if isinstance(j,list) else []:
      if m.get('p') and m['e']>150 and m['p'] not in W:
        t=dec(m['p']);v=klim(t)/m['e']
        if v>1.3:W[m['p']]=(m,t,v)
  for p,(m,t,v) in W.items():
    X,Y=R.xy(np.array([q[0] for q in t]),np.array([q[1] for q in t]));T=R.tiles(X,Y)
    with ThreadPoolExecutor(16) as ex:list(ex.map(R.get,T));ok=all(ex.map(R.fine,R.fkeys(X,Y)))
    if not ok:print(m['id'],m['w'],'%.2f'%v,'geen fijne kaart, blijft');continue
    u=[(a,b,int(round(float(h)))) for (a,b,c),h in zip(t,R.sample(X,Y,{k:R.load(k) for k in T}))];n=klim(u)/m['e'];goed=abs(n-1)<abs(v-1) and sprong(u)<=sprong(t)
    print(m['id'],m['w'],'%.2f naar %.2f'%(v,n),'' if goed else 'niet beter, blijft')
    if goed:
      for f in F:
        for k in(False,True):F[f]=F[f].replace(json.dumps(p,ensure_ascii=k),json.dumps(enc(u),ensure_ascii=k))
  if '--dry' not in sys.argv:
    for f,s in F.items():
      if s!=open(f,encoding='utf8').read():json.loads(s);open(f,'w',encoding='utf8').write(s)
if __name__=='__main__':fijn() if '--fijn' in sys.argv else main()
