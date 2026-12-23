import pyarrow.parquet as pq,json,os,shutil,math
from shapely import wkb
def rnd(c):return [[round(x[1],5),round(x[0],5)] for x in c]
C={}
def cell(g):
    p=g.representative_point() if g.geom_type!='Point' else g
    return f"{math.floor(p.x*10)}_{math.floor(p.y*10)}"
def put(g,k,v):
    C.setdefault(cell(g),{}).setdefault(k,[]).append(v)
def nm(r):return ((r.get('names') or {}).get('primary') or '')
W={'river':'r','stream':'s','canal':'c'}
for r in pq.read_table('water.parquet').to_pylist():
    g=wkb.loads(r['geometry']);c=r['class']
    if g.geom_type=='Point':
        if c=='waterfall':put(g,'poi',['fall',nm(r),round(g.y,5),round(g.x,5)])
        continue
    if g.geom_type in('LineString','MultiLineString'):
        k=W.get(c)
        if not k:continue
        g=g.simplify(.00004)
        for l in (g.geoms if hasattr(g,'geoms') else [g]):put(l,'wl',[k,nm(r) if k=='r' else '',rnd(l.coords)])
    elif g.geom_type in('Polygon','MultiPolygon') and r['subtype']!='human_made' and c!='wastewater':
        if g.area<2e-8:continue
        g=g.simplify(.00004)
        for p in (g.geoms if hasattr(g,'geoms') else [g]):put(p,'wa',rnd(p.exterior.coords))
for r in pq.read_table('segment.parquet').to_pylist():
    if r['subtype']!='road':continue
    c=r['class']
    k='p' if c in('path','footway','bridleway','steps') else 't' if c=='track' else None
    if not k:continue
    g=wkb.loads(r['geometry']).simplify(.00003)
    for l in (g.geoms if hasattr(g,'geoms') else [g]):put(l,k,rnd(l.coords))
P={'parking':'park','toilets':'wc','viewpoint':'view','observation':'view','bus_stop':'bus','railway_station':'trein','railway_halt':'trein','camp_site':'camp'}
for r in pq.read_table('infrastructure.parquet').to_pylist():
    k=P.get(r['class'])
    if not k:continue
    t=dict(r.get('source_tags') or [])
    if k=='park' and t.get('access') in('private','no','customers'):continue
    g=wkb.loads(r['geometry']);g=g if g.geom_type=='Point' else g.centroid
    put(g,'poi',[k,nm(r),round(g.y,5),round(g.x,5)])
d='/home/user/sente/l';shutil.rmtree(d,ignore_errors=True);os.makedirs(d)
tot=0
for k,v in C.items():
    s=json.dumps(v,separators=(',',':'),ensure_ascii=False);tot+=len(s)
    open(f'{d}/{k}.json','w').write(s)
json.dump(sorted(C),open(f'{d}/index.json','w'),separators=(',',':'))
print(len(C),'cells',tot//1024,'KB, max',max(len(json.dumps(v)) for v in C.values())//1024,'KB')
