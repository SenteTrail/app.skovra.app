# Regressiecheck op de gebouwde app. Faalt (exit 1) als iets van een vorige versie verdwenen is.
import os,re,json,subprocess,sys,tempfile
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
h=open(os.path.join(ROOT,'index.html')).read();bad=[]
for l in open(os.path.join(ROOT,'tools/features.txt')):
    l=l.rstrip('\n')
    if not l or l.startswith('#'):continue
    m,_,why=l.partition('|')
    if m not in h:bad.append(f'ontbreekt: {why or m} ({m})')
av=re.search(r'const APPV="(\d+)"',h);sw=re.search(r'sente-v(\d+)',open(os.path.join(ROOT,'sw.js')).read())
if not av or not sw or av.group(1)!=sw.group(1):bad.append(f'APPV {av and av.group(1)} en sw.js {sw and sw.group(1)} verschillen')
mn=int(open(os.path.join(ROOT,'tools/min_routes.txt')).read().strip())
n=h.count('"trk":[[')+h.count('"p6":"');
if n<mn:bad.append(f'te weinig routes: {n} < {mn}')
# Sente-suggesties (sug.json) mogen niet krimpen zonder akkoord van Jonah
sp=os.path.join(ROOT,'sug.json');sm=os.path.join(ROOT,'tools/min_sug.txt')
if os.path.exists(sm):
    import json as _j
    ns=len(_j.load(open(sp))) if os.path.exists(sp) else 0;ms=int(open(sm).read().strip())
    if ns<ms:bad.append(f'te weinig Sente-suggesties: {ns} < {ms}')
# alle inline scripts moeten geldige JavaScript zijn
for i,sc in enumerate(re.findall(r'<script>(.*?)</script>',h,re.S)):
    f=tempfile.NamedTemporaryFile('w',suffix='.js',delete=False);f.write(sc);f.close()
    r=subprocess.run(['node','--check',f.name],capture_output=True,text=True)
    if r.returncode:bad.append(f'script {i} geeft een syntaxfout: {r.stderr.strip()[:300]}')
# geen dubbele functienamen: een tweede 'function x' overschrijft stilletjes de eerste (bug v80-86: watchSheet)
from collections import Counter
for sc in re.findall(r'<script>(.*?)</script>',h,re.S):
    for k,c in Counter(re.findall(r'(?:^|[;}\s])(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(',sc)).items():
        if c>1:bad.append(f'functie {k} is {c} keer gedeclareerd')
# website moet hetzelfde aantal suggesties tonen als de app heeft (review v91: site liep achter)
import glob as _g, json as _js
if os.path.exists('site/index.html'):
    tot=len(_js.load(open('sug.json'))) if os.path.exists('sug.json') else 0
    for fp in _g.glob('sug/*.json'):
        if not fp.endswith('index.json'):
            try:tot+=len(_js.load(open(fp)))
            except Exception:pass
    m=re.search(r'<b>(\d+)</b><span>Sente-suggesties',open('site/index.html').read())
    if tot and m and int(m.group(1))!=tot:bad.append(f'website toont {m.group(1)} Sente-suggesties, de app heeft er {tot}')
# sug-ids.json (gedeelde links naar routes uit andere streken) moet alle suggesties per streek kennen
_ids={k:set(v.split(',')) for k,v in json.load(open('sug-ids.json')).items()} if os.path.exists('sug-ids.json') else {}
for fp in _g.glob('sug/*.json'):
    k=os.path.basename(fp)[:-5]
    if k=='index':continue
    mis={r['id'] for r in _js.load(open(fp))}-_ids.get(k,set())
    if mis:bad.append(f'sug-ids.json mist {len(mis)} routes van {k}: draai python3 src/build.py')
# routes die om veiligheid geschrapt zijn (mijnenveld, militair, Wit-Rusland, onder water) mogen nooit terugkomen
_weg=set(json.load(open('tools/routes-gen/eu/streek.json'))['weg']);_terug=[r for v in _ids.values() for r in v if r in _weg]
if _terug:bad.append(f'geschrapte gevaarlijke routes staan er weer in: {_terug}')
# partner-API: sug-api.json heeft precies alle suggesties, en nooit eigen runs of wedstrijdparcoursen
if os.path.exists('sug-api.json'):
    _api={r['id'] for r in _js.load(open('sug-api.json'))['routes']};_sug={r['id'] for r in _js.load(open('sug.json'))}
    for fp in _g.glob('sug/*.json'):
        if not fp.endswith('index.json'):_sug|={r['id'] for r in _js.load(open(fp))}
    if _api!=_sug:bad.append(f'sug-api.json klopt niet met de suggesties ({len(_api)} / {len(_sug)}): draai python3 src/build.py')
    # kent de API elke soort waarschuwing, elk land en elk veld? Anders ziet een winkel Nederlandse tekst, geen land, of mist ze iets (Jonah 26/12: de API gaat mee met elke update).
    import hashlib;sys.path.insert(0,'tools');import api_index as _ai
    _ts=open('src/supabase/routes-api-function.ts').read();_pat=[re.compile(x) for x in re.findall(r'^  \[/(\^.*?)/, "',_ts,re.M)];_ar=_js.load(open('sug-api.json'))['routes']
    _onb=sorted({re.sub(r'[\d.]+','#',w) for r in _ar for w in r['warn'] if not any(q.search(w) for q in _pat)}|{r['c'] for r in _ar if f'"{r["c"]}": "' not in _ts})
    if _onb:bad.append(f'partner-API kent deze waarschuwing of dit land niet, vul src/supabase/routes-api-function.ts aan: {_onb}')
    _vld=_ai.onbekend([r for fp in ['sug.json']+_g.glob('sug/*.json') if not fp.endswith('index.json') for r in _js.load(open(fp))])
    if _vld:bad.append(f'nieuw veld in de suggesties dat de partner-API niet kent, zie BEKEND in tools/api_index.py: {_vld}')
    if hashlib.sha256(_ts.encode()).hexdigest()!=open('src/supabase/routes-api-live.txt').read().split()[0]:print('⚠ partner-API: routes-api-function.ts is anders dan wat op de server staat. Vraag Jonahs ja, zet ze online en werk src/supabase/routes-api-live.txt bij (RELEASE.md).')
else:bad.append('sug-api.json ontbreekt (partner-API)')
# Jonah (22/12): geen "loopje" in de app, het heet overal "run"
_lp=re.findall(r'.{0,30}[Ll]oopje.{0,20}',h)
if _lp:bad.append(f'"loopje" staat nog {len(_lp)} keer in de app, gebruik "run": {_lp[0]}')
if bad:print('\n'.join('✗ '+b for b in bad));sys.exit(1)
print(f'✓ regressiecheck ok: versie {av.group(1)}, {n} routes, alle functies aanwezig')
