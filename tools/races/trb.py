# Trailrun.be: elke afstand-pagina heeft een gpxFile van de organisator
import re,json,urllib.request,os,time
def get(u):return urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0 (Sente)"}),timeout=40).read().decode("utf-8","replace")
sm=get("https://trailrun.be/sitemap.xml")
urls=sorted(set(re.findall(r'<loc>(https://trailrun\.be/trailrunbe/[^/<]+/[^/<]+/en)</loc>',sm)))
out=[]
for u in urls:
  ev,code=u.split("/")[4:6]
  try:h=get(u)
  except Exception as e:print("fail",u,e);continue
  g=re.search(r'\\"gpxFile\\":\\"([^"\\]+\.gpx)\\"',h);t=re.search(r'\\"mainTitle\\":\\"([^"\\]+)\\"',h)
  evn=re.search(r'<title>([^<]+)</title>',h)
  if not g:print("geen gpx",u);continue
  fn=f"/tmp/races/gpx/trb-{ev}-{code}.gpx"
  if not os.path.exists(fn):
    try:b=urllib.request.urlopen(urllib.request.Request("https://trailrun.be"+g.group(1),headers={"User-Agent":"Mozilla/5.0"}),timeout=60).read();open(fn,"wb").write(b)
    except Exception as e:print("gpxfail",u,e);continue
  title=(t.group(1) if t else code).replace("THE ","").replace(" ROUTE","").strip().title()
  out.append(dict(tenant="trb",code=ev+"-"+code,title=title,event=ev.replace("-"," ").title(),evslug=ev,date=None,dist=None,gain=None,gpx=g.group(1),url=u,file=fn,org="Trailrun.be",pt=evn.group(1) if evn else ""))
  print(ev,code,title,flush=True)
json.dump(out,open("/tmp/races/meta-trb.json","w"),indent=1);print(len(out))
