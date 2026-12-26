# Maakt sug-api.json: alle Sente-suggesties zonder spoor, zodat de partner-API (src/supabase/routes-api-function.ts) in één keer kan zoeken.
# Enkel sug.json en sug/<streek>.json, nooit routes.js (Jonahs eigen runs) of wedstrijden.json (GPX van organisatoren).
import os,json,glob,re
KEEP=('n','w','c','d','e','lvl','off','single','forest','unk','alp','glac','cl','jacht','fee','eu','score','nn','ro')
# Velden die de API bewust niet of langs een andere weg gebruikt (sug/<streek>.json, wt/gk hieronder). Een veld dat nergens staat, houdt de release tegen (tools/check.py):
# beslis dan of een winkel het moet weten (dan ook in routes-api-function.ts en de handleiding) en zet het in KEEP, of hier met de reden.
BEKEND={'id':'altijd','safe':'per deel hieronder','p':'de lijn: geojson, gpx en winkelblok','wat':'water_crossings','gv':'difficult_sections','mtb':'waarschuwing en mountain_bike_route_km','prive':'waarschuwing',
 'pav':'langste stuk asfalt: enkel eigen controle, het percentage onverhard zegt genoeg','date':'dag van berekenen, zegt een winkel niets','sug':'intern','src':'intern','water':'oude telling, safe.water is de juiste','start':'startpunt gaat mee als lat en lon','hi':'hoogste punt zit in de waarschuwing hooggebergte','no':'naam in het oorspronkelijke schrift, enkel voor het zoeken in de app'}
SAFE=('maxroad','exits','water','food','reach','warn','vol')
def onbekend(R):return sorted({k for m in R for k in m if k not in KEEP and k not in BEKEND}|{'safe.'+k for m in R for k in m.get('safe',{}) if k not in SAFE})
def first(p):
    o=[];i=0
    for _ in range(2):
        sh=r=0
        while True:
            b=ord(p[i])-63;i+=1;r|=(b&31)<<sh;sh+=5
            if b<32:break
        o.append((~(r>>1) if r&1 else r>>1)/1e5)
    return o
# Water en moeilijke stukken: enkel de aantallen, de plekken zelf haalt de API uit sug/<streek>.json. Zelfde telling als htRijen in src/rivier.js.
# wt = [rivieren zonder brug, doorwaadplaatsen, kleine beekjes], rn = namen van die rivieren. Ontbreekt wt of gk, dan is de route niet nagekeken en zegt de API dat.
def water(m):
    o={}
    if isinstance(m.get('wat'),list):
        W=[(w+[0,0])[:7] for w in m['wat'] if not w[4]];R=[w for w in W if not w[5]]
        o['wt']=[len(R),sum(w[5]==1 for w in W),sum(w[5]==2 for w in W)]
        n=list(dict.fromkeys(w[3] for w in R if w[3]))
        if n:o['rn']=n
    if isinstance(m.get('gv',[] if 'wt' in o else None),list):o['gk']=len(m.get('gv') or [])
    return o
def row(m,k):
    o={'id':m['id'],'r':k,**{f:m[f] for f in KEEP if f in m},**water(m)}
    s=m['safe'];o['s']=first(m['p'])
    o['safe']={f:s[f] for f in ('maxroad','exits') if f in s};o['warn']=[w[1] if isinstance(w,list) else w for w in s['warn']]
    return o
# Vertaalde streeknamen [fr,en,de] uit src/i18n.js; de andere namen zijn overal gelijk, op het voegwoord na
def streek(n,s):
    m=re.search(re.escape(json.dumps(n,ensure_ascii=False))+r'\s*:\s*(\[(?:"[^"]*",?\s*){3}\])',s)
    return json.loads(m[1]) if m else [n.replace(' en ',x) for x in (' et ',' and ',' und ')] if ' en ' in n else None
def build(ROOT):
    I=open(os.path.join(ROOT,'src/i18n.js')).read()
    out=[]
    for f in [os.path.join(ROOT,'sug.json')]+sorted(glob.glob(os.path.join(ROOT,'sug/*.json'))):
        k=os.path.basename(f)[:-5]
        if k=='index':continue
        k='ardennen' if k=='sug' else k
        out+=[row(m,k) for m in json.load(open(f)) if m.get('src')=='gen' and m.get('sug')==1]
    reg=[{'id':x['id'],'n':x['n'],'k':x.get('k',''),'c':x.get('c',[]),**({'t':streek(x['n'],I)} if streek(x['n'],I) else {})} for x in json.load(open(os.path.join(ROOT,'sug/index.json')))]
    json.dump({'v':2,'regions':reg,'routes':out},open(os.path.join(ROOT,'sug-api.json'),'w'),ensure_ascii=False,separators=(',',':'))
    # streken voor de keuzepagina van winkels (site/embed/index.html)
    heeft={r['r'] for r in out};json.dump([{k:v for k,v in r.items() if k in('id','n','t')} for r in reg if r['id'] in heeft],open(os.path.join(ROOT,'site/embed/streken.json'),'w'),ensure_ascii=False,separators=(',',':'))
    return len(out)
if __name__=='__main__':print(build(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),'routes')
