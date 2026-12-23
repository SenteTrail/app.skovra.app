exec(open("/tmp/eu/pipeline.py").read())
CN={"BE":"België","NL":"Nederland","LU":"Luxemburg","DE":"Duitsland","FR":"Frankrijk","CH":"Zwitserland","AT":"Oostenrijk","IT":"Italië","ES":"Spanje","AD":"Andorra","SI":"Slovenië","PT":"Portugal","GB":"Verenigd Koninkrijk","CZ":"Tsjechië","PL":"Polen","NO":"Noorwegen","DK":"Denemarken","EE":"Estland","LV":"Letland","LT":"Litouwen","SE":"Zweden","HR":"Kroatië","LI":"Liechtenstein","MC":"Monaco","BG":"Bulgarije","RO":"Roemenië","ME":"Montenegro","BA":"Bosnië","GR":"Griekenland","SK":"Slowakije","FI":"Finland","IS":"IJsland","IE":"Ierland","HU":"Hongarije","RS":"Servië","MK":"Noord-Macedonië","AL":"Albanië","XK":"Kosovo","MT":"Malta","CY":"Cyprus","SM":"San Marino","VA":"Vaticaanstad","FO":"Faeröer"}
res=pickle.load(open(D+"/cands.pkl","rb"))
res=[r for r in res if r["a"].get("zmax",0)<3000]
N=int(sys.argv[1]) if len(sys.argv)>1 else 50
print("cands",len(res))
for r in res:r["es"]=set(r["edges"])
res.sort(key=lambda r:-r["a"]["score"])
keep=[]
for r in res:
  dup=False
  for k in keep:
    inter=sum(EL[e] for e in r["es"]&k["es"])
    if inter/ (r["st"]["L"]) >0.4 or inter/k["st"]["L"]>0.4:dup=True;break
  if not dup:keep.append(r)
print("uniek",len(keep))
# buckets
B=[("beg",lambda r:r["a"]["lv"]==0,8),("kort",lambda r:r["D"]<=15 and r["a"]["lv"]>0,7),("mid",lambda r:15<r["D"]<=30,13),("lang",lambda r:30<r["D"]<=50,10),("ultra",lambda r:50<r["D"]<=75,7),("100",lambda r:r["D"]>75,5)]
sel=[];perstart=collections.Counter()
LIM=1 if N<=60 else 3
B=[(a,b,int(round(c*N/50))) for a,b,c in B]
for name,f,n in B:
  got=0
  for r in keep:
    if r in sel or not f(r) or perstart[r["j"]]>=LIM:continue
    sel.append(r);perstart[r["j"]]+=1;got+=1
    if got>=n:break
  print(name,got)
def despur(e):
  e=list(e);ch=True
  while ch:
    ch=False
    for i in range(len(e)-1):
      if e[i]==e[i+1]:del e[i:i+2];ch=True;break
  return e
for r in keep:
  if len(sel)>=N:break
  if r not in sel and perstart[r['j']]<LIM+1:sel.append(r);perstart[r['j']]+=1
for r in sel:
  e2=despur(r["edges"])
  if len(e2)!=len(r["edges"]):
    st=stats(e2);r["edges"]=e2;r["st"]=st;r["a"]=analyse(e2,r["s"],st);print("despur",round(st["L"]))
names=collections.Counter();OUT=[]
for r in sel:
  a=r["a"];c=r["c"]
  pl,cc=place_name(a["xy"][0][0],a["xy"][0][1]);ar=area_name(a["xy"])
  ar=clean(ar) if ar else None
  km=round(a["D"])
  n=f"{pl} – {ar} {km} km" if ar and ar!=pl else f"{pl} – {'bergen' if a.get('zmax',0)>1200 else 'bossen'} {km} km"
  names[n]+=1
  if names[n]>1:n=n.replace(f" {km} km",f" {km} km ({names[n]})")
  step=max(1,int(round(40/20)))
  trk=[[round(float(la),5),round(float(lo),5),int(round(float(z)))] for la,lo,z in list(zip(a["lat"],a["lon"],a["z"]))[::step]]
  if trk[-1][:2]!=[round(float(a["lat"][-1]),5),round(float(a["lon"][-1]),5)]:trk.append([round(float(a["lat"][-1]),5),round(float(a["lon"][-1]),5),int(a["z"][-1])])
  st=r["st"]
  def enc(v):
    v=~(v<<1) if v<0 else v<<1;o=""
    while v>=0x20:o+=chr((0x20|(v&0x1f))+63);v>>=5
    return o+chr(v+63)
  pp=[0,0,0];P=""
  for la,lo,z in trk:
    q=[int(round(la*1e5)),int(round(lo*1e5)),int(z)]
    P+="".join(enc(q[k]-pp[k]) for k in range(3));pp=q
  sid="s"+hashlib.sha1(json.dumps(trk[::50]).encode()).hexdigest()[:10]
  startkind={"parking":"Parking","railway_station":"Station","railway_halt":"Station","place_locality":"Dorpskern","place_neighborhood":"Dorpskern","hut":"Hut","information":"Startpunt","camp_site":"Camping","bus_stop":"Bushalte"}.get(c[4],"Startpunt")
  OUT.append(dict(id=sid,n=n,w=pl+", "+CN.get(cc,cc or ""),c=CN.get(cc,cc or "Europa"),d=round(a["D"],1),e=int(round(a["up"])),date="2026-12-20",sug=1,src="gen",
    lvl=a["lv"],off=round(st["off"],2),single=round(st["single"],2),forest=round(st["forest"],2),water=round(st["water"],2),
    start=dict(kind=startkind,name=c[5]),hi=a["hi"],safe=a["safe"],score=round(a["score"],1),p=P))
OUT.sort(key=lambda o:(o["d"]))
json.dump(OUT,open(sys.argv[2] if len(sys.argv)>2 else "/tmp/gen/sug.json","w"),ensure_ascii=False,separators=(",",":"))
print(len(OUT),sum(len(json.dumps(o)) for o in OUT)/1e6,"MB")
for o in OUT:print(o["n"],"|",o["d"],o["e"],["Beginner","Trail","Expert","Extreem"][o["lvl"]],o["off"],o["single"],o["score"],o["hi"],o["safe"]["warn"][:2])
