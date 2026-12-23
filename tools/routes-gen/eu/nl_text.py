# Zet OSM-voorwaarden (access/foot:conditional) en Duitse vaktermen om naar gewoon Nederlands voor de app.
import re
MON="jan feb mar apr may jun jul aug sep oct nov dec".split()
NLM="januari februari maart april mei juni juli augustus september oktober november december".split()
WOORD=[("alpiene ervaring en trittvastheid nodig","alpiene ervaring nodig en vast ter been zijn"),("alpiene ervaring en vast ter beenheid nodig","alpiene ervaring nodig en vast ter been zijn"),("trittvast","vast ter been"),("Trittvast","Vast ter been"),("klettersteigset","via-ferrataset")]
def woorden(s):
  for a,b in WOORD:s=s.replace(a,b)
  return s
def _d(dag,m):
  m=NLM[MON.index(m.lower()[:3])];return f"{int(dag)} {m}" if dag else m
WEER=[("snow","bij sneeuw"),("winter","in de winter"),("wet","bij nat weer"),("flood","bij overstroming"),("hunting","tijdens de jacht"),("breeding","tijdens het broedseizoen"),("nesting","tijdens het broedseizoen")]
def voorwaarde(t):
  """'access:conditional=no @ (Nov 01-May 31); foot:...' -> 'afgesloten van 1 november tot 31 mei'"""
  uit=[]
  for x in [x.strip() for x in t.split(";") if "@" in x]:
    c=x.split("@",1)[1].strip(" ()")
    m=re.search(r"(?:(\d{1,2})\s*)?([A-Za-z]{3})[a-z]*\s*(\d{1,2})?\s*-\s*(?:(\d{1,2})\s*)?([A-Za-z]{3})[a-z]*\s*(\d{1,2})?",c)
    if m and m.group(2).lower() in MON and m.group(5).lower() in MON:
      uit.append(f"afgesloten van {_d(m.group(1) or m.group(3),m.group(2))} tot {_d(m.group(4) or m.group(6),m.group(5))}");continue
    if "sunset" in c.lower() or "sunrise" in c.lower():uit.append("enkel open van zonsopgang tot zonsondergang");continue
    u=re.search(r"(\d{1,2}:\d\d)\s*-\s*(\d{1,2}:\d\d)",c)
    if u:uit.append(f"afgesloten van {u.group(1)} tot {u.group(2)}");continue
    w=next((nl for k,nl in WEER if k in c.lower()),None)
    if w:uit.append("afgesloten "+w)
  uit=list(dict.fromkeys(uit))
  return ("; ".join(uit)[:1].upper()+"; ".join(uit)[1:]) if uit else "Tijdelijk afgesloten (voorwaarde in OpenStreetMap)"
