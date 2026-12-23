# Wedstrijden buiten UTMB: officiële GPX rechtstreeks van de site van de organisator
import json,urllib.request,os
L=[("transgrancanaria","The North Face Transgrancanaria","2027-02-24","https://transgrancanaria.net/en/",[
 ("Classic","classic-126km","TGCC-2027-01102026.gpx"),("Advanced","advanced-84km","TGCA-2027-01102026.gpx"),("Marathon","marathon-46km","TGCM-2027-01102026.gpx"),
 ("Starter","starter-21-km","TGCH-2027-01102026.gpx"),("Open Agaldar","open-agaldar-21km","TGCO-2027-08052026-214-km-613-D-1368-D-1-1.gpx")],
 "https://transgrancanaria.net/wp-content/uploads/")]
out=[]
for ten,ev,date,base,races,gb in L:
  for t,slug,f in races:
    fn=f"/tmp/races/gpx/{ten}-{slug}.gpx"
    if not os.path.exists(fn):open(fn,"wb").write(urllib.request.urlopen(urllib.request.Request(gb+f,headers={"User-Agent":"Mozilla/5.0"}),timeout=60).read())
    out.append(dict(tenant=ten,code=slug,title=t,event=ev,date=date,dist=None,gain=None,gpx=gb+f,url=base+slug+"/",file=fn,org=ev))
json.dump(out,open("/tmp/races/meta-other.json","w"),indent=1)
print(len(out))
