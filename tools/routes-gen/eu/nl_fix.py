# Zet bestaande teksten in de suggesties om naar gewoon Nederlands (zie nl_text.py). Idempotent.
# Gebruik: python3 nl_fix.py <repo-root>
import json,os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from nl_text import woorden,voorwaarde
ROOT=sys.argv[1];n=0
F=[f"{ROOT}/sug.json"]+sorted(f"{ROOT}/sug/{x}" for x in os.listdir(f"{ROOT}/sug") if x.endswith(".json") and x!="index.json")
P="Afsluiting volgens OpenStreetMap: "
for f in F:
  R=json.load(open(f));ch=False
  for r in R:
    s=r.get("safe") if isinstance(r.get("safe"),dict) else None
    if s:
      for w in s.get("warn",[]):
        t=str(w[1]);u=woorden(t)
        if u.startswith(P) and ("@" in u):u=P+voorwaarde(u[len(P):])
        if u!=t:w[1]=u;ch=True
    for c in r.get("cl",[]):
      if str(c.get("id","")).startswith("osm") and "@" in c.get("why",""):c["tag"]=c["why"];c["why"]=voorwaarde(c["why"]);ch=True
  if ch:json.dump(R,open(f,"w"),ensure_ascii=False,separators=(",",":"));n+=1
print("bestanden aangepast:",n)
