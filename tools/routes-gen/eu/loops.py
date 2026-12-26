import pickle, numpy as np, math, heapq, random, sys, json, collections, time
from scipy.spatial import cKDTree
import os
D=os.environ["D"];BB=list(map(float,os.environ["BBOX"].split(",")))
G=pickle.load(open(D+"/graph.pkl","rb"))
LAT0,LON0,KX,KY=G["P0"]
NLL=G["nodes"];NX=(NLL[:,0]-LON0)*KX;NY=(NLL[:,1]-LAT0)*KY
E=G["E"];NE=len(E)
EU=np.array([e["u"] for e in E]);EV=np.array([e["v"] for e in E]);EL=np.array([e["L"] for e in E])
OFF=np.array([e["off"] for e in E]);SING=np.array([e["single"] for e in E]);BUSY=np.array([e["busy"] for e in E])
FOR=np.array([e["forest"] for e in E]);WAT=np.array([max(e["water"],e["stream"]*.6) for e in E]);REM=np.array([e["remote"] for e in E])
CLS=[e["c"] for e in E]
def factor():
  f=np.where(OFF>.5,np.where(SING>.5,1.0,1.12),2.6)
  f=np.where((OFF<=.5)&np.isin(CLS,["service","cycleway","footway","pedestrian"]),2.2,f)
  f=np.where(BUSY==1,4.5,f);f=np.where(BUSY==2,12,f);f=np.where(BUSY==3,30,f)
  f=np.where(np.array(CLS)=="steps",1.3,f)
  f=f*(1-.18*FOR)*(1-.10*WAT)*(1-.08*REM)
  return f
F=factor();FMIN=float(F.min())
adj=[[] for _ in range(len(NX))]
for i in range(NE):adj[EU[i]].append((EV[i],i));adj[EV[i]].append((EU[i],i))
# knopen aan goede paden
good=np.zeros(len(NX),bool);good[EU[OFF>.5]]=True;good[EV[OFF>.5]]=True
gidx=np.nonzero(good)[0];gtree=cKDTree(np.c_[NX[gidx],NY[gidx]])
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
_,COMP=connected_components(coo_matrix((np.ones(NE),(EU,EV)),shape=(len(NX),len(NX))),directed=False)
CUR=[-1]
def astar(s,t,pen):
  tx,ty=NX[t],NY[t];h=lambda n:math.hypot(NX[n]-tx,NY[n]-ty)*FMIN
  g={s:0.0};prev={};pq=[(h(s),s)];done=set()
  while pq:
    f,n=heapq.heappop(pq)
    if n==t:break
    if n in done:continue
    done.add(n)
    if len(done)>400000:return None
    gn=g[n]
    for m,ei in adj[n]:
      c=gn+EL[ei]*F[ei]*pen.get(ei,1.0)
      if c<g.get(m,1e18):g[m]=c;prev[m]=(n,ei);heapq.heappush(pq,(c+h(m),m))
  if t not in prev and s!=t:return None
  path=[];n=t
  while n!=s:n,ei=prev[n];path.append((ei,n))
  path.reverse();return path
def snap(x,y,R=1200):
  ii=gtree.query_ball_point([x,y],R)
  if not ii:return None
  c=gidx[ii]
  if CUR[0]>=0:
    c=c[COMP[c]==CUR[0]]
    if not len(c):return None
  d=np.hypot(NX[c]-x,NY[c]-y)
  # liefst bos/afgelegen knoop, niet te ver
  q=np.array([max(FOR[ei] for _,ei in adj[n]) for n in c])
  return int(c[np.argmin(d/R-0.5*q)])
def loop(s,D,theta,k,scale=1.0):
  r=D/(2*math.pi*1.25)*scale
  CUR[0]=COMP[s]
  cx=NX[s]+r*math.cos(theta);cy=NY[s]+r*math.sin(theta)
  wps=[s]
  for j in range(1,k+1):
    a=theta+math.pi+2*math.pi*j/(k+1)
    w=None
    for f,da in((1,0),(1,.35),(1,-.35),(.75,0),(.75,.5),(.75,-.5),(.5,0),(.5,.8),(.5,-.8),(.35,0)):
      w=snap(NX[s]+(cx-NX[s])*f+r*f*math.cos(a+da),NY[s]+(cy-NY[s])*f+r*f*math.sin(a+da),max(600,r*.35))
      if w is not None and w not in wps:break
      w=None
    if w is None:return None
    wps.append(w)
  wps.append(s);pen={};edges=[]
  for a,b in zip(wps[:-1],wps[1:]):
    p=astar(a,b,pen)
    if p is None:return None
    for ei,_ in p:pen[ei]=pen.get(ei,1.0)*8;edges.append(ei)
  return edges
def stats(edges):
  L=EL[edges];tot=L.sum();cnt=collections.Counter(edges)
  reuse=sum(EL[e]*(c-1) for e,c in cnt.items())/tot
  return dict(L=tot,off=(L*OFF[edges]).sum()/tot,single=(L*SING[edges]).sum()/tot,forest=(L*FOR[edges]).sum()/tot,water=(L*WAT[edges]).sum()/tot,remote=(L*REM[edges]).sum()/tot,
    busy=(L*(BUSY[edges]>=2)).sum(),tert=(L*(BUSY[edges]==1)).sum(),reuse=reuse,pav=pavrun(edges))
def pavrun(edges):
  # langste aaneengesloten verhard stuk (m): een lokale trailloper wil geen kilometers asfalt na elkaar
  best=cur=0.0
  for e in list(edges)+list(edges[:50]):
    if OFF[e]<.5:cur+=EL[e];best=max(best,cur)
    else:cur=0.0
  return best
def gen(s,D,tries=10,seed=0):
  rnd=random.Random(seed*7919+s);out=[]
  for t in range(tries):
    th=rnd.uniform(0,2*math.pi);k=3 if D<25000 else 4 if D<60000 else 5;sc=1.0
    for it in range(3):
      e=loop(s,D,th,k,sc)
      if e is None:break
      st=stats(e)
      if abs(st["L"]-D)/D<0.1:break
      sc*=D/st["L"]
    if e is None or abs(st["L"]-D)/D>0.12:continue
    if st["L"]<8000:continue# Jonah: lussen van 8 tot 100 km (4-8 km wacht op zijn keuze); de marge van 12% gaf lussen van 7,2 km
    Dk=D/1000
    if st["off"]<0.7 or st["reuse"]>0.04 or st["busy"]>100+2.5*Dk or st["tert"]>max(800,25*Dk) or st["pav"]>max(2000,40*Dk):continue
    out.append((e,st))
  return out
