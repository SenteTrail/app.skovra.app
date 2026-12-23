#!/usr/bin/env python3
"""Naam, adres en kanalen op één plek: src/merk.json.

In de bronnen (src/*.html, src/*.js, site/tools/*) staat overal "Sente" en "sentetrail.com". Dat is een vaste
plaatshouder: bij het bouwen maakt zet() er de gekozen naam van. Zo blijven ook branches kloppen die nog "Sente" schrijven.
Bestanden die niet gebouwd worden (native/, installeer/, privacy, Edge Functions) herschrijft dit script ter plaatse:

  python3 src/merk.py            schrijft die bestanden in het actieve merk (mag altijd opnieuw, ook terug naar een ander merk)
  python3 src/merk.py --check    faalt als ergens nog een ander merk staat dan het actieve

"naam", "adres" en "kanalen" in merk.json kiezen elk apart een merk, zodat bv. de naam kan wisselen voor het domein er is.
Wat NIET meegaat, want dan verliezen lopers gegevens of breken koppelingen: opslagsleutels en caches (trail.sente.recs,
sente-base, IndexedDB "sente"), database- en cronnamen, data-sente-* van het partnerblok, Strava external_id "sente-",
de namen van de eigen plugins (SenteHealth, SenteApple) en de GitHub-repo's. Een regel met "merk:vast" blijft altijd staan.
"""
import json,os,re,sys
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C=json.load(open(os.path.join(ROOT,'src/merk.json')))
for k in('naam','adres','kanalen'):C[k]=os.environ.get('MERK',C[k])
M=C['merken'];VAN={'naam':'naam','bundel':'naam','uitleg':'naam','app':'adres','site':'adres','instagram':'kanalen','facebook':'kanalen','linkedin':'kanalen'}
NU={v:M[C[s]][v] for v,s in VAN.items()}
# hoe elk veld in een tekst staat; de volgorde telt: het langste eerst (com.skovra.app bevat skovra.app)
VORM=[('bundel','{}'),('instagram','instagram.com/{}'),('instagram','@{}'),('linkedin','linkedin.com/company/{}'),
      ('facebook','facebook.com/{}'),('uitleg','{}'),('app','{}'),('site','{}'),('naam','#{}'),('naam','{}')]
def _w(veld,vorm,m):
    w=m[veld].lower() if vorm=='#{}' else m[veld]
    return vorm.format(w)
def _re(veld,vorm,w):
    e=re.escape(w)
    if vorm=='#{}':return e+r'(?![\w-])'
    if veld=='naam':return e+r'(?![A-Za-z])'            # niet SenteHealth of SenteTrail
    if veld in('app','site'):return r'(?<![\w.-])(?<!SenteTrail/)'+e+r'(?![\w-])'
    if vorm=='@{}':return r'(?<![\w.])'+e+r'(?![\w-])'
    return e+r'(?![\w-])' if veld!='uitleg' else e
_alt,_naar=[],[]
for veld,vorm in VORM:
    for k in M:
        w=_w(veld,vorm,M[k])
        if veld=='naam' or w!=_w(veld,vorm,NU):_alt.append('('+_re(veld,vorm,w)+')');_naar.append(_w(veld,vorm,NU))
RX=re.compile('|'.join(_alt))
def zet(t):
    """Vervangt elk bekend merk door het actieve, behalve op regels met merk:vast."""
    f=lambda m:_naar[m.lastindex-1]
    return '\n'.join(r if 'merk:vast' in r else RX.sub(f,r) for r in t.split('\n'))
# ---------- woordmerk ----------
WM=lambda:open(os.path.join(ROOT,f"src/merk/{C['naam']}.svg")).read().strip()
def vormen():
    """Het woordmerk als [pad, kleur, y, hoogte] voor de deelkaart (canvas). y en hoogte zijn de uitsnede, 0 = geen."""
    s=WM();knip={i:(float(y),float(h)) for i,y,h in re.findall(r'clipPath id="(\w+)"><rect[^>]*? y="([^"]+)"[^>]*? height="([^"]+)"',s)};uit=[]
    for p in re.findall(r'<path[^>]*>',s):
        a=dict(re.findall(r'([\w-]+)="([^"]*)"',p));k=re.search(r'#(\w+)',a.get('clip-path',''));y,h=knip[k[1]] if k else (0,0)
        uit.append([a['d'],a.get('fill','#F4EFE6'),y,h])
    return json.dumps(uit)
def woordmerk(t):
    """Zet het woordmerk van het actieve merk in elke <svg class="wm">, met eigen id's per plek."""
    def f(m):
        oud=m.group(0);p=(re.search(r'clipPath id="(\w+)"',oud) or [0,'wm'])[1];s=WM()
        box=re.search(r'viewBox="[^"]*"',s).group(0);inh=s[s.index('>')+1:s.rindex('</svg>')]
        for i,x in enumerate(dict.fromkeys(re.findall(r'\bid="([^"]+)"',inh))):
            n=p if i==0 else p+str(i+1);inh=inh.replace(f'id="{x}"',f'id="{n}"').replace(f'url(#{x})',f'url(#{n})')
        return f'<svg class="wm" {box} role="img" aria-label="{NU["naam"]}">{inh}</svg>'
    t=re.sub(r'<svg class="wm".*?</svg>',f,t,flags=re.S).replace('/*WOORDMERK*/[]',vormen())
    # QR-code op de installeerpagina (https://<app>/installeer/), één bestand per adres
    return re.sub(r'(<div class="qr">)<svg.*?</svg>',lambda m:m.group(1)+open(os.path.join(ROOT,f"src/merk/qr-{C['adres']}.svg")).read(),t,flags=re.S)
# ---------- bestanden die ter plaatse omgaan ----------
PLAATS='''installeer/index.html manifest.webmanifest site/privacy.html site/privacy-fr.html site/privacy-en.html site/privacy-de.html
site/embed/v1.js site/site.js native/README.md native/package.json native/capacitor.config.json native/www/index.html native/www/offline.html
native/android/app/build.gradle native/android/app/src/main/res/values/strings.xml
native/plugins/sente-health/android/src/main/java/com/sentetrail/health/PrivacyActivity.kt
native/ios/App/App/Info.plist native/ios/App/App.xcodeproj/project.pbxproj
native/ios/App/App/nl.lproj/InfoPlist.strings native/ios/App/App/fr.lproj/InfoPlist.strings
native/ios/App/App/en.lproj/InfoPlist.strings native/ios/App/App/de.lproj/InfoPlist.strings
src/supabase/support-function.ts src/supabase/strava-function.ts src/supabase/safety-function.ts src/supabase/routes-api-function.ts'''.split()
def main(check):
    fout=[]
    for f in PLAATS:
        p=os.path.join(ROOT,f);t=open(p,encoding='utf8').read();n=woordmerk(zet(t))
        if n!=t:
            if check:fout.append(f)
            else:open(p,'w',encoding='utf8').write(n);print('  bijgewerkt:',f)
    for a,b in(('.svg','site/woordmerk.svg'),('-logo.svg','site/logo.svg')):
        n=open(os.path.join(ROOT,'src/merk/'+C['naam']+a)).read();p=os.path.join(ROOT,b)
        if open(p).read()!=n:
            if check:fout.append(b)
            else:open(p,'w').write(n);print('  bijgewerkt:',b)
    if check:
        # wat gebouwd is: index.html en de hele website
        for d,_,fs in list(os.walk(os.path.join(ROOT,'site')))+[(ROOT,0,['index.html'])]:
            if os.sep+'tools' in d:continue
            for f in fs:
                if f.endswith(('.html','.txt','.xml')):
                    t=open(os.path.join(d,f),encoding='utf8').read()
                    if zet(t)!=t:fout.append(os.path.relpath(os.path.join(d,f),ROOT))
    return fout
if __name__=='__main__':
    if '--json' in sys.argv:print(json.dumps({**NU,'merk':C['naam'],'rx':RX.pattern,'naar':_naar}));sys.exit()
    ck='--check' in sys.argv;f=main(ck)
    if f:print('✗ staat nog op een ander merk (draai python3 src/merk.py en bouw opnieuw):\n  '+'\n  '.join(f[:20]));sys.exit(1)
    print(f"✓ merk: {NU['naam']} · {NU['site']} · {NU['app']}")
