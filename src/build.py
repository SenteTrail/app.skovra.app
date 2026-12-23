# Bouwt index.html uit src/src.html + src/routes.js. Gebruik: python3 src/build.py [--test]
import os,sys,json
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0,os.path.join(ROOT,'src'));import merk
def af(t):return merk.woordmerk(merk.zet(t)).replace('/*OUDE_DOMEINEN*/[]',json.dumps(merk.C['oude_domeinen']))  # naam en adressen uit src/merk.json
s=open(os.path.join(ROOT,'src/src.html')).read();d=open(os.path.join(ROOT,'src/routes.js')).read()
out=s.replace('/*ROUTES*/',d).replace('/*I18N*/',open(os.path.join(ROOT,'src/i18n.js')).read()).replace('/*PAD*/',open(os.path.join(ROOT,'src/pad.js')).read()).replace('/*PARTNER*/',open(os.path.join(ROOT,'src/partner.js')).read()).replace('/*SOS*/',open(os.path.join(ROOT,'src/sos.js')).read()).replace('/*SWIPE*/',open(os.path.join(ROOT,'src/swipe.js')).read()).replace('/*STORE*/',open(os.path.join(ROOT,'src/store.js')).read())
if '--test' in sys.argv:
    open(os.path.join(ROOT,'test.html'),'w').write(af(out).replace('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css','lf/leaflet.css').replace('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js','lf/leaflet.js'))
site=out.replace('<title>Sente</title>','<title>Sente</title>\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<link rel="icon" href="icon-192.png">\n<meta name="theme-color" content="#0b1210">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n<meta name="apple-mobile-web-app-title" content="Sente">')
site=site.replace('Proefversie: werkt voor mensen met wie je de app deelt in Claude. Je naam komt uit je Claude-account.','Proefversie.').replace('Lopers volgen werkt als je aangemeld bent in Claude en de app online open hebt.','Lopers volgen komt in een volgende versie, met eigen accounts.')
open(os.path.join(ROOT,'index.html'),'w').write(af(site))
# in welk gebied zit elke suggestie: voor gedeelde links en bewaarde routes uit andere streken (sug-ids.json)
import json,glob
def ids(f):return ','.join(m['id'] for m in json.load(open(f)))
idx={'ardennen':ids(os.path.join(ROOT,'sug.json'))}
for f in sorted(glob.glob(os.path.join(ROOT,'sug/*.json'))):
    k=os.path.basename(f)[:-5]
    if k!='index':idx[k]=ids(f)
json.dump(idx,open(os.path.join(ROOT,'sug-ids.json'),'w'),ensure_ascii=False,separators=(',',':'))
# zoekbestand voor de partner-API (zonder sporen)
sys.path.insert(0,os.path.join(ROOT,'tools'));import api_index;api_index.build(ROOT)
import shutil;shutil.copy(os.path.join(ROOT,'src/sw.js'),os.path.join(ROOT,'sw.js'))
print('gebouwd')
