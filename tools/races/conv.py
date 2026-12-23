import json,glob,re,math,sys,xml.etree.ElementTree as ET,hashlib
meta=[r for f in glob.glob("/tmp/races/meta-*.json") for r in json.load(open(f))]
CN={"montblanc":"Frankrijk","lavaredo":"Italië","zugspitz":"Duitsland","eiger":"Zwitserland","mozart":"Oostenrijk","andorra":"Andorra","valdaran":"Spanje","istria":"Kroatië","tenerife":"Spanje","ventoux":"Frankrijk","alsace":"Frankrijk","eryri":"Verenigd Koninkrijk","julianalps":"Slovenië","restonica":"Frankrijk","transgrancanaria":"Spanje","trb":"België","stubai":"Oostenrijk","kat":"Oostenrijk","pieniny":"Polen","saint-jacques":"Frankrijk","piut":"Italië","mrww":"Italië","bucovina":"Roemenië","gauja":"Letland","wildstrubel":"Zwitserland","skylinescotland":"Verenigd Koninkrijk","montsaintmichel":"Frankrijk","kullamannen":"Zweden","arcofattrition":"Verenigd Koninkrijk","mallorca":"Spanje","nice":"Frankrijk"}
def hav(a,b):
  R=6371000;p1,p2=math.radians(a[0]),math.radians(b[0]);dl=math.radians(b[1]-a[1]);dp=p2-p1
  return 2*R*math.asin(math.sqrt(math.sin(dp/2)**2+math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2))
def dp(pts,eps):
  import numpy as np
  if len(pts)<3:return pts
  A=np.array([(p[1]*math.cos(math.radians(pts[0][0]))*111320,p[0]*110540) for p in pts])
  keep=np.zeros(len(A),bool);keep[0]=keep[-1]=True;st=[(0,len(A)-1)]
  while st:
    i,j=st.pop()
    if j<=i+1:continue
    a,b=A[i],A[j];ab=b-a;L=(ab**2).sum()
    seg=A[i+1:j]-a
    if L==0:d=np.hypot(seg[:,0],seg[:,1])
    else:d=np.abs(ab[0]*seg[:,1]-ab[1]*seg[:,0])/math.sqrt(L)
    k=int(d.argmax())
    if d[k]>eps:m=i+1+k;keep[m]=True;st+=[(i,m),(m,j)]
  return [p for p,k in zip(pts,keep) if k]
def enc(pts):
  o=[];prev=[0,0,0]
  for p in pts:
    v=[round(p[0]*1e5),round(p[1]*1e5),round(p[2] if p[2] is not None else 0)]
    for k in range(3):
      d=v[k]-prev[k];d=~(d<<1) if d<0 else d<<1
      while d>=0x20:o.append(chr((0x20|(d&0x1f))+63));d>>=5
      o.append(chr(d+63))
    prev=v
  return "".join(o)
def level(d,e):
  kme=d+e/100;h=e/max(d,.1)
  if kme>=60 or (h>=45 and d>=18):return 3
  if kme>=32 or (h>=35 and d>=12):return 2
  if kme<14 and h<28:return 0
  return 1
OUT=[];SEEN=set()
for r in meta:
  f=r.get("file")
  if not f or (r["dist"] is not None and r["dist"]<3000):continue
  try:root=ET.parse(f).getroot()
  except Exception as e:print("bad",f,e);continue
  ns=lambda t:t.split("}")[-1]
  pts=[]
  for el in root.iter():
    if ns(el.tag) in("trkpt","rtept"):
      z=None
      for c in el:
        if ns(c.tag)=="ele":
          try:z=float(c.text)
          except:pass
      pts.append([float(el.get("lat")),float(el.get("lon")),z])
  if len(pts)<10:print("leeg",f);continue
  # gaten in hoogte opvullen
  last=next((p[2] for p in pts if p[2] is not None),0)
  for p in pts:
    if p[2] is None:p[2]=last
    last=p[2]
  d=sum(hav(a,b) for a,b in zip(pts,pts[1:]))/1000
  up=0;ref=pts[0][2];hy=3 if r["gain"] else 10
  for p in pts:
    if p[2]-ref>hy:up+=p[2]-ref;ref=p[2]
    elif ref-p[2]>hy:ref=p[2]
  s=dp(pts,4 if d<60 else 7)
  ev=re.sub(r"^(HOKA|The North Face|TNF)\s+","",(r["event"] or "").replace("®","")).strip()
  t=re.sub(r"\s+"," ",(r["title"] or r["code"]).replace("®","")).strip()
  if r.get("org")=="Trailrun.be":
    t=re.sub(r"^(Route|Course) Of ","",t);t=re.sub(r"\s*(Route|Course)$","",t);t=re.sub(r"(\d)Route$",r"\1",t)
    ev=re.sub(r"\b(Des|De|Du|La|Le|Of)\b",lambda m:m.group(1).lower(),ev)
  if t.isupper() and " " in t and len(t)>5:t=t.title().replace("Km","km").replace("K ","K ")
  loop=hav(pts[0],pts[-1])<500
  ok=round((r["dist"] or 0)/1000,1);dd=ok if ok and abs(ok-d)/d<.1 else round(d,1);ee=round(r["gain"] or up)
  pe=enc(s)
  if pe in SEEN:continue
  SEEN.add(pe)
  n=f"{t} · {ev}" if ev.lower().split(" by")[0] not in t.lower() else t
  OUT.append(dict(id="w"+hashlib.md5((r["tenant"]+r["code"]).encode()).hexdigest()[:10],n=f"{n} {round(dd)} km",w=ev,c=CN.get(r["tenant"],""),d=dd,e=ee,
    date=(r["date"] or "")[:10],race=dict(ev=r["event"],t=t,u=r["url"],org=r.get("org","UTMB"),loop=loop,date=(r["date"] or "")[:10],km=round((r["dist"] or 0)/1000,1)),
    src="race",lvl=level(dd,ee),p=pe))
  print(f"{OUT[-1]['n'][:55]:56s} {dd:6.1f} km off {(r['dist'] or 0)/1000:6.1f} {ee} hm pts {len(pts)}->{len(s)} loop {loop}")
json.dump(OUT,open(sys.argv[1],"w"),ensure_ascii=False,separators=(",",":"))
print(len(OUT),"routes")
