# Toegangsregels in Nederland en België (coördinator 22/12: opengestelde natuurgebieden, zonsopgang-zonsondergang,
# rustgebieden, betalende duingebieden vermelden). Bron: Overture land_use (subtype protected, met namen uit OSM).
# - betalend gebied (lijst BETAALD) over minstens 200 m: waarschuwing met wat je nodig hebt, veld fee = naam
# - minstens 30% van de route in natuurgebied: algemene waarschuwing (blijf op de paden, vaak enkel overdag open)
# Rustgebieden en sluitingen per seizoen of uur komen uit OSM via qc_osm.py (veld cl en waarschuwingen).
# Gebruik: python3 toegang_nlbe.py <repo-root> [regio ...]   (zonder regio: alle gebieden in NL of BE volgens sug/index.json)
import json,os,sys,math,subprocess,numpy as np,pyarrow.parquet as pq,shapely
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,os.path.join(HERE,".."))
from recalc_ele import dec
ROOT=sys.argv[1];C="/tmp/toegang";os.makedirs(C,exist_ok=True)
BETAALD={"Amsterdamse Waterleidingduinen":"Betalend duingebied (Amsterdamse Waterleidingduinen): toegangskaart van Waternet nodig, enkel overdag open",
  "Noordhollands Duinreservaat":"Betalend duingebied (Noordhollands Duinreservaat): Duinkaart van PWN nodig",
  "De Hoge Veluwe":"Nationaal Park De Hoge Veluwe: betalende toegang en vaste openingstijden"}
NAT="Door natuurgebied: blijf op de paden en volg de borden ter plaatse; veel natuurgebieden zijn enkel overdag open"
I={x["id"]:x for x in json.load(open(f"{ROOT}/sug/index.json"))}
REG=sys.argv[2:] or [k for k,x in I.items() if set(x.get("c") or [])&{"Nederland","België"}]
for reg in REG:
  f=f"{ROOT}/sug.json" if reg=="ardennen" else f"{ROOT}/sug/{reg}.json"
  if not os.path.exists(f):continue
  R=json.load(open(f));T=[np.array([q[:2] for q in dec(r["p"])],float) for r in R]
  A=np.concatenate(T);bb=(A[:,1].min()-.01,A[:,0].min()-.01,A[:,1].max()+.01,A[:,0].max()+.01);o=f"{C}/{reg}.parquet"
  if not os.path.exists(o):subprocess.run([sys.executable,f"{HERE}/ovx.py","base","land_use","subtype,class,names,geometry",o],env={**os.environ,"BBOX":",".join(map(str,bb))},check=True,capture_output=True)
  L=[r for r in pq.read_table(o).to_pylist() if r["subtype"]=="protected"]
  la0=A[:,0].mean();KX=111320*math.cos(math.radians(la0));KY=110574
  G=[];N=[]
  for r in L:
    g=shapely.from_wkb(r["geometry"])
    if g.geom_type in("Polygon","MultiPolygon") and g.area<1:G.append(shapely.transform(g,lambda c:c*[KX,KY]));N.append((r.get("names") or {}).get("primary") or "")
  tree=shapely.STRtree(G) if G else None;nf=nn=0
  for r,t in zip(R,T):
    sf=r.get("safe") if isinstance(r.get("safe"),dict) else {};wl=[w for w in sf.get("warn",[]) if not str(w[1]).startswith(("Betalend duingebied","Nationaal Park De Hoge Veluwe","Door natuurgebied"))]
    r.pop("fee",None)
    if tree is not None:
      l=shapely.linestrings(np.c_[t[:,1]*KX,t[:,0]*KY]);s=np.arange(0,l.length,25);p=shapely.line_interpolate_point(l,s)
      i,j=tree.query(p,predicate="within");inside=len(np.unique(i))/max(len(s),1)
      for nm,txt in BETAALD.items():
        k=[x for x in range(len(N)) if nm.lower() in N[x].lower()]
        if k and np.isin(j,k).sum()*25>=200:
          km=float(s[i[np.isin(j,k)].min()])/1000*(r["d"]/max(l.length/1000,.1));wl.append([round(km,1),txt]);r["fee"]=nm;nf+=1
      if inside>=0.3:wl.append([0,NAT]);nn+=1
    if wl or sf.get("warn"):sf["warn"]=wl;r["safe"]=sf
  json.dump(R,open(f,"w"),ensure_ascii=False,separators=(",",":"))
  print(reg,len(R),"betalend:",nf,"natuurgebied:",nn,flush=True)
