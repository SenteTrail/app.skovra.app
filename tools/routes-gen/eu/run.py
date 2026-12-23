exec(open("/tmp/eu/pipeline.py").read())
import sys
NSTART=int(sys.argv[1]) if len(sys.argv)>1 else 60
t0=time.time()
C=startcands();print("cands",len(C),flush=True)
C=[c for c in C if ardennes(c[2],c[3])];print("ardennes",len(C),flush=True)
# score startpunten; parking moet dicht bij een goed pad liggen
sc=[]
for c in C:
  d,i=gtree.query([c[0],c[1]])
  if d>250:continue
  t=trailiness(c[0],c[1])*c[6]
  nf=len(FT['food'].query_ball_point([c[0],c[1]],1500)) if 'food' in FT else 0
  t*=1+0.4*min(nf,8)/8
  sc.append((t,c))
sc.sort(key=lambda q:-q[0]);print("scored",len(sc),time.time()-t0,flush=True)
chosen=[]
for t,c in sc:
  if all(math.hypot(c[0]-o[0],c[1]-o[1])>float(os.environ.get("SPACING","3500")) for _,o in chosen):chosen.append((t,c))
  if len(chosen)>=NSTART:break
print("starts",len(chosen),flush=True)
pickle.dump(chosen,open(D+"/starts.pkl","wb"))
DISTS=[8,10,13,16,21,26,32,42,55,75,100]
def work(arg):
  j,(t,c)=arg;s=snap(c[0],c[1],300) or int(gidx[gtree.query([c[0],c[1]])[1]])
  out=[]
  rnd=random.Random(j)
  ds=DISTS[:]
  for D in ds:
    for e,st in gen(s,D*1000,tries=int(os.environ.get("TRIES","9")),seed=j):
      try:a=analyse(e,s,st)
      except Exception as ex:print("err",ex,flush=True);continue
      out.append(dict(j=j,s=s,c=c,edges=e,st=st,a=a,D=D))
  return out
with Pool(4) as p:
  res=[]
  for k,r in enumerate(p.imap_unordered(work,list(enumerate(chosen)))):
    res.extend(r);print(k,len(res),round(time.time()-t0),flush=True)
pickle.dump(res,open(D+"/cands.pkl","wb"))
print("done",len(res),time.time()-t0)
