# Past de kwaliteitsregels toe op alle suggestiebestanden (ook na een merge of herberekening):
# - routes die qc.py afkeurde (militair terrein, strikt natuurreservaat, gletsjer) blijven weg
# - routes onder 70% onverhard (veld off, herrekend met OSM-tracktype) gaan weg: "beter niet tonen dan fout" (Jonah 21/12)
# Gebruik: python3 qc_apply.py <repo-root>
import json,os,sys
ROOT=sys.argv[1];HERE=os.path.dirname(os.path.abspath(__file__))
rep=json.load(open(f"{HERE}/qc_report.json"))
drop={o["id"] for v in rep.values() for o in v["removed"]}
fs=["sug.json"]+["sug/"+f for f in os.listdir(f"{ROOT}/sug") if f.endswith(".json") and f!="index.json"]
tot=0;low=0
for f in fs:
  reg="ardennen" if f=="sug.json" else f[4:-5];fp=f"{ROOT}/{f}";R=json.load(open(fp))
  keep=[]
  for r in R:
    if r["id"] in drop:continue
    if r.get("off",1)<0.7:
      rep.setdefault(reg,dict(checked=len(R),removed=[]))["removed"].append(dict(id=r["id"],n=r["n"],why="minder dan 70% onverhard",m=round(r["off"]*100)));low+=1;continue
    keep.append(r)
  if len(keep)!=len(R):tot+=len(R)-len(keep);json.dump(keep,open(fp,"w"),ensure_ascii=False,separators=(",",":"))
json.dump(rep,open(f"{HERE}/qc_report.json","w"),ensure_ascii=False,indent=0)
print("verwijderd:",tot,"waarvan onder 70% onverhard:",low)
