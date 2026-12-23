import re,json,sys,urllib.request,os,time
def get(u):
  r=urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0 (Sente)"})
  return urllib.request.urlopen(r,timeout=40).read().decode("utf-8","replace")
def nd(h):
  m=re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>',h,re.S);return json.loads(m.group(1))["props"]["pageProps"] if m else {}
out=[]
for t in sys.argv[1:]:
  base=f"https://{t}.utmb.world"
  try:h=get(base+"/races")
  except Exception as e:print("FAIL",t,e);continue
  codes=sorted(set(re.findall(r'href="/races/([a-zA-Z0-9-]+)"',h)))
  print(t,codes,flush=True)
  for c in codes:
    try:pp=nd(get(f"{base}/races/{c}"))
    except Exception as e:print(" fail",c,e);continue
    g=pp.get("gpxUrl");tr=pp.get("track") or {}
    ev=(pp.get("event") or {});ph=pp.get("pageHeader") or {}
    rec=dict(tenant=t,code=c,title=ph.get("title"),event=ev.get("name"),date=ph.get("startDateIso"),dist=tr.get("distance"),gain=tr.get("gainElevation"),gpx=g,url=f"{base}/races/{c}",cat=[s.get("value") for s in pp.get("mainStats") or [] if s.get("name")=="categoryWorldSeries"])
    if g:
      fn=f"/tmp/races/gpx/{t}-{c}.gpx"
      if not os.path.exists(fn):
        u=g.replace("https://pdf.utmb.world/","https://res.cloudinary.com/utmb-world/")
        try:open(fn,"wb").write(urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0"}),timeout=60).read())
        except Exception as e:print(" gpxfail",c,e);fn=None
      rec["file"]=fn
    print(" ",c,rec["title"],rec["dist"],rec["gain"],bool(g),flush=True);out.append(rec)
json.dump(out,open(f"/tmp/races/meta-{'_'.join(sys.argv[1:])[:40]}.json","w"),indent=1)
