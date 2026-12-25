#!/bin/bash
# Namen voor routes die er nog geen hebben (of alle routes met --alles). Vanuit de repo-root: tools/routes-gen/eu/namen.sh [--alles]
# Haalt per gebied de plekken met een naam uit Overture en kiest dan de namen. python3 src/build.py zet ze in de routes.
set -e
F=${NAAMDIR:-/tmp/naamfeat}; mkdir -p $F
python3 - "$1" <<'P' | python3 tools/routes-gen/eu/naam_feat.py | grep FOUT || true
import json,os,sys
alles=len(sys.argv)>1 and sys.argv[1]=='--alles';F=os.environ.get('NAAMDIR','/tmp/naamfeat')
u='tools/routes-gen/eu/namen.json';N={} if alles or not os.path.exists(u) else json.load(open(u))
for g in json.load(open('sug/index.json')):
    f='sug.json' if g['id']=='ardennen' else f"sug/{g['id']}.json"
    if os.path.exists(f) and any(r['id'] not in N for r in json.load(open(f))):
        b=g['b'];print(','.join(str(round(v+d,3)) for v,d in zip(b,(-.03,-.03,.03,.03))),f"{F}/{g['id']}.json")
s=open('src/routes.js').read();i=s.index('const ROUTES=')+13
for r in json.loads(s[i:s.index('\n',i)].rstrip(';')):
    if r['id'] in N:continue
    la=[p[0] for p in r['trk']];lo=[p[1] for p in r['trk']];print(f"{min(lo)-.03:.3f},{min(la)-.03:.3f},{max(lo)+.03:.3f},{max(la)+.03:.3f}",f"{F}/vast-{r['id']}.json")
P
node tools/routes-gen/eu/naam_sug.js $F $1
