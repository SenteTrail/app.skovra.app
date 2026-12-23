import pyarrow.parquet as pq,json,math
from shapely import wkb,STRtree
from shapely.geometry import Point
R=json.loads(open('/home/user/trail/routes.js').read()[len('const ROUTES='):].rstrip().rstrip(';'))
def kind(r):
    k=None;AR=r['access_restrictions'] or []
    foot=any(a.get('access_type') in('allowed','designated') and 'foot' in ((a.get('when') or {}).get('mode') or []) and not (a.get('when') or {}).get('recognized') and not (a.get('when') or {}).get('using') for a in AR)
    for a in AR:
        w=a.get('when') or {}
        if w.get('heading') or w.get('vehicle'):continue
        m=w.get('mode');t=a.get('access_type')
        if foot:continue
        if t=='denied' and (not m or 'foot' in m) and not w.get('using') and not w.get('during'):return 'dicht'
        if t=='denied' and w.get('during') and (not m or 'foot' in m):k='tijd'
        if t=='allowed' and 'as_private' in (w.get('recognized') or []) and not m:k=k or 'prive'
    if r['class']=='steps':k=k or 'trap'
    return k
S=[];X=[]
for r in pq.read_table('/home/user/ov/segment.parquet').to_pylist():
    if r['subtype']!='road':continue
    k=kind(r)
    if k:
        g=wkb.loads(r['geometry']);S.append((g,k))
        if k in('dicht','prive','tijd'):X.append([k,[[round(y,5),round(x,5)] for x,y in g.coords]] if g.geom_type=='LineString' else None)
tree=STRtree([g for g,_ in S])
NR=[wkb.loads(r['geometry']) for r in pq.read_table('/home/user/ov/land_use.parquet').to_pylist() if r['class'] in('nature_reserve','military','danger_area') or r['subtype']=='military']
NRn=[ (r['names'] or {}).get('primary') or '' for r in pq.read_table('/home/user/ov/land_use.parquet').to_pylist() if r['class'] in('nature_reserve','military','danger_area') or r['subtype']=='military']
NRc=[ r['class'] for r in pq.read_table('/home/user/ov/land_use.parquet').to_pylist() if r['class'] in('nature_reserve','military','danger_area') or r['subtype']=='military']
nrt=STRtree(NR)
def hav(a,b):
    dl=math.radians(b[0]-a[0]);dn=math.radians(b[1]-a[1])
    x=math.sin(dl/2)**2+math.cos(math.radians(a[0]))*math.cos(math.radians(b[0]))*math.sin(dn/2)**2
    return 12742*math.asin(math.sqrt(x))
out={}
for r in R:
    t=r['trk'];km=[0]
    for i in range(1,len(t)):km.append(km[-1]+hav(t[i-1],t[i]))
    c=math.cos(math.radians(t[0][0]));lab=[]
    for i,p in enumerate(t):
        P=Point(p[1],p[0]);bk=None;bd=6
        for gi in tree.query(P.buffer(6/80000)):
            g,k=S[gi];q=g.interpolate(g.project(P));d=math.hypot((q.x-p[1])*c*111320,(q.y-p[0])*110570)
            if d<bd:bd=d;bk=k
        lab.append(bk)
    ws=[]
    for i,k in enumerate(lab):
        if not k:continue
        if ws and ws[-1]['k']==k and km[i]-ws[-1]['b']<.05:ws[-1]['b']=km[i];ws[-1]['j']=i
        else:ws.append({'k':k,'a':km[i],'b':km[i],'i':i,'j':i})
    ws=[w for w in ws if w['b']-w['a']>=.03 or w['k']=='trap']
    for w in ws:w['a']=round(w['a'],2);w['b']=round(w['b'],2)
    zs=[]
    for i in range(0,len(t),10):
        P=Point(t[i][1],t[i][0])
        for gi in nrt.query(P):
            if NR[gi].contains(P) and not any(z['n']==NRn[gi] and z['c']==NRc[gi] for z in zs):zs.append({'n':NRn[gi],'c':NRc[gi],'km':round(km[i],1)})
    out[r['id']]={'w':ws,'z':zs}
    if ws or zs:print(r['n'][:30],[(w['k'],w['a'],w['b']) for w in ws][:6],[(z['c'],z['n']) for z in zs])
o=json.load(open('/home/user/sente/osm.json'))
for k,v in out.items():o[str(k)]={**o.get(str(k),{}),**v}
json.dump(o,open('/home/user/sente/osm.json','w'),separators=(',',':'),ensure_ascii=False)
