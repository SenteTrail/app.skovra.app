# Bouwt sug/index.json opnieuw uit de bestanden in sug/ (repo). Namen/zoekwoorden uit de bestaande index of queue.txt.
import json,os,collections,statistics,shlex,sys
ROOT=sys.argv[1] if len(sys.argv)>1 else "."
old={x["id"]:x for x in json.load(open(f"{ROOT}/sug/index.json"))}
Q={}
for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"queue.txt")):
  if l.startswith("#") or not l.strip():continue
  p=shlex.split(l);Q[p[0]]=dict(b=[float(v) for v in p[1].split(",")],n=p[4],k=" ".join(p[5:]))
def first(r):
  if "trk" in r:return r["trk"][0][:2]
  p=r["p"];v=[];i=0
  for k in range(2):
    sh=0;res=0
    while True:
      b=ord(p[i])-63;i+=1;res|=(b&31)<<sh;sh+=5
      if b<32:break
    v.append((~(res>>1) if res&1 else res>>1)/1e5)
  return v
IX=[]
ids=["ardennen"]+sorted(f[:-5] for f in os.listdir(f"{ROOT}/sug") if f.endswith(".json") and f!="index.json")
for i in ids:
  f=f"{ROOT}/sug.json" if i=="ardennen" else f"{ROOT}/sug/{i}.json"
  R=json.load(open(f))
  if not R:continue
  o=old.get(i) or Q.get(i) or dict(n=i,k=i.replace("-"," "),b=None)
  P=[first(r) for r in R]
  b=o.get("b") or [min(p[1] for p in P),min(p[0] for p in P),max(p[1] for p in P),max(p[0] for p in P)]
  c=[k for k,_ in collections.Counter(r["c"] for r in R).most_common()]
  IX.append(dict(id=i,n=o["n"],k=o["k"],b=b,c=c,kc=len(R),ll=[round(statistics.median(p[0] for p in P),4),round(statistics.median(p[1] for p in P),4)]))
json.dump(IX,open(f"{ROOT}/sug/index.json","w"),ensure_ascii=False,separators=(",",":"))
print(len(IX),sum(x["kc"] for x in IX))
