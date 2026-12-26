# Bouwt index.html uit src/src.html + src/routes.js. Gebruik: python3 src/build.py [--test]
import os,re,sys,json
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0,os.path.join(ROOT,'src'));import merk
def af(t):return merk.woordmerk(merk.zet(t)).replace('/*OUDE_DOMEINEN*/[]',json.dumps(merk.C['oude_domeinen']))  # naam en adressen uit src/merk.json
s=open(os.path.join(ROOT,'src/src.html')).read();d=open(os.path.join(ROOT,'src/routes.js')).read()
# Sporen van de vaste routes compact meesturen (zelfde cijfers, 5x kleiner): op zwakke 4G scheelt dat seconden bij elke start.
# Elk punt [lat,lon,hoogte] wordt het verschil met het vorige punt (lat/lon op 6 decimalen, hoogte in hele meters), als tekst zoals bij sug.json.
# namen van de routes (tools/routes-gen/eu/namen.json, gemaakt door namen.sh): plekken die op de route liggen. nn = de plekken los, zodat elke taal haar eigen "en" krijgt; ro = "Rond <plaats>"
NAMEN=json.load(open(os.path.join(ROOT,'tools/routes-gen/eu/namen.json')))
LAND={'HU':'Hongarije','RS':'Servië','MK':'Noord-Macedonië','AL':'Albanië','XK':'Kosovo','IS':'IJsland'}
# plaatsen die geen dorp zijn (hut, berg, camping) of verkeerd omgezet uit het Cyrillisch: het dichtste echte dorp of de juiste spelling
PLAATS=json.load(open(os.path.join(ROOT,'tools/routes-gen/eu/plaatsen.json')))
def dorp(p,l):
    # "Le Pâquier NE" wordt "Le Pâquier", "Eru küla" wordt "Eru"; "Orgòsolo/Orgosolo" wordt de Italiaanse naam, elders de eerste
    p=PLAATS.get(p,p)
    if l=='Zwitserland':p=re.sub(r' (NE|VD|VS|BE|FR|JU|TI|GR|UR|SZ|OW|NW|GL|ZH|SG|AI|AR|LU|BL|SO)$','',p)
    if l=='Estland':p=re.sub(r' (küla|alevik|alev|linn)$','',p)
    if '/' in p:p=p.split('/')[-1 if l=='Italië' else 0].strip()
    return p
def plaats(r):
    # "Nógrád, HU" wordt "Nógrád, Hongarije"
    p,_,l=(r.get('w') or '').rpartition(', ')
    if not p:return False
    l=LAND.get(l,l) or (r.get('c') or '');n=dorp(p,l)+', '+l
    if n==r['w']:return False
    r['w']=n;return True
def noem(r):
    v=NAMEN.get(r['id'])
    if not v:return False
    if isinstance(v,str):v=dorp(v,(r.get('w') or '').rpartition(', ')[2])
    n=' en '.join(v) if isinstance(v,list) else 'Rond '+v
    if r.get('n')==n and (r.get('nn')==v or r.get('ro')==v):return False
    r.pop('nn',None);r.pop('ro',None);r['n']=n;r['nn' if isinstance(v,list) else 'ro']=v;return True
def noem_sug():
    import glob
    for f in [os.path.join(ROOT,'sug.json')]+sorted(glob.glob(os.path.join(ROOT,'sug/*.json'))):
        if f.endswith('index.json'):continue
        t=open(f).read();A=json.loads(t)
        if sum([noem(r)+plaats(r) for r in A]):open(f,'w').write(json.dumps(A,ensure_ascii=False,separators=(',',':'))+('\n' if t.endswith('\n') else ''))
noem_sug()
def pak(d):
    i=d.index('const ROUTES=')+13;j=d.index('\n',i);A=json.loads(d[i:j].rstrip(';'))
    def enc(t):
        o=[];pv=[0,0,0]
        for q in t:
            v=[round(q[0]*1e6),round(q[1]*1e6),q[2]]
            assert len(q)==3 and q[2]==int(q[2]) and abs(v[0]-q[0]*1e6)<1e-3 and abs(v[1]-q[1]*1e6)<1e-3,'spoor past niet in het compacte formaat'
            for k in range(3):
                x=int(v[k])-pv[k];x=~(x<<1) if x<0 else x<<1
                while x>=32:o.append(chr((32|(x&31))+63));x>>=5
                o.append(chr(x+63))
            pv=[int(v[0]),int(v[1]),int(v[2])]
        return ''.join(o)
    for r in A:noem(r);plaats(r);r['p6']=enc(r.pop('trk'))
    js=json.dumps(A,ensure_ascii=False,separators=(',',':'))
    dec='(r=>{const s=r.p6,o=[],v=[0,0,0];let i=0;while(i<s.length){for(let k=0;k<3;k++){let b,h=0,x=0;do{b=s.charCodeAt(i++)-63;x+=(b&31)*2**h;h+=5}while(b>=32);v[k]+=x%2?-(x+1)/2:x/2}o.push([v[0]/1e6,v[1]/1e6,v[2]])}r.trk=o;delete r.p6;return r})'
    return d[:i]+js+'.map('+dec+');'+d[j:]
d=pak(d)
out=s.replace('/*ROUTES*/',d).replace('/*DUBBELTIK*/',open(os.path.join(ROOT,'src/dubbeltik.js')).read()).replace('/*KLEUREN*/',open(os.path.join(ROOT,'src/kleuren.js')).read()).replace('/*I18N*/',open(os.path.join(ROOT,'src/i18n.js')).read()).replace('/*INSTEL*/',open(os.path.join(ROOT,'src/instel.js')).read()).replace('/*KAARTROUTES*/',open(os.path.join(ROOT,'src/kaartroutes.js')).read()).replace('/*ZOEK*/',open(os.path.join(ROOT,'src/zoek.js')).read()).replace('/*NAAM*/',open(os.path.join(ROOT,'src/naam.js')).read()+open(os.path.join(ROOT,'src/naamapp.js')).read()).replace('/*PAD*/',open(os.path.join(ROOT,'src/pad.js')).read()).replace('/*RIVIER*/',open(os.path.join(ROOT,'src/rivier.js')).read()).replace('/*NAVKAART*/',open(os.path.join(ROOT,'src/navkaart.js')).read()).replace('/*DEEL*/',open(os.path.join(ROOT,'src/berg.js')).read()+open(os.path.join(ROOT,'src/film.js')).read()+open(os.path.join(ROOT,'src/deel.js')).read()).replace('/*PARTNER*/',open(os.path.join(ROOT,'src/partner.js')).read()).replace('/*SOS*/',open(os.path.join(ROOT,'src/sos.js')).read()).replace('/*LOPERS*/',open(os.path.join(ROOT,'src/lopers.js')).read()).replace('/*BEWERK*/',open(os.path.join(ROOT,'src/bewerk.js')).read()).replace('/*SWIPE*/',open(os.path.join(ROOT,'src/swipe.js')).read()).replace('/*MELD*/',open(os.path.join(ROOT,'src/meld.js')).read()).replace('/*STORE*/',open(os.path.join(ROOT,'src/store.js')).read())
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
