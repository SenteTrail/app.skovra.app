import pyarrow.parquet as pq,json,math
from shapely import wkb,STRtree
from shapely.geometry import Point,LineString
R=json.loads(open('/home/user/trail/routes.js').read()[len('const ROUTES='):].rstrip().rstrip(';'))
def hav(a,b):
    R_=6371;dl=math.radians(b[0]-a[0]);dn=math.radians(b[1]-a[1])
    x=math.sin(dl/2)**2+math.cos(math.radians(a[0]))*math.cos(math.radians(b[0]))*math.sin(dn/2)**2
    return 2*R_*math.asin(math.sqrt(x))
seg=pq.read_table('/home/user/ov/segment.parquet').to_pylist()
inf=pq.read_table('/home/user/ov/infrastructure.parquet').to_pylist()
wat=pq.read_table('/home/user/ov/water.parquet').to_pylist()
pl=pq.read_table('/home/user/ov/place.parquet').to_pylist()
def nm(r):
    n=r.get('names');return (n or {}).get('primary') or ''
def tags(r):return dict(r.get('source_tags') or [])
PAVED={'paved','asphalt','concrete','paving_stones','sett','cobblestone','metal','chipseal'}
GRAV={'gravel','fine_gravel','compacted','pebblestone'}
def surf(r):
    v=[x['value'] for x in (r.get('road_surface') or []) if x.get('value')]
    return v[0] if v else ''
def classify(c,s):
    if s in PAVED:return 'verhard'
    if s in GRAV:return 'single' if c in('path','footway') else 'grind'
    if s in ('unpaved','dirt','ground','earth','grass','mud','sand','rock','wood'):return 'bos' if c=='track' else 'single'
    if c in('path','bridleway','footway','steps'):return 'single'
    if c=='track':return 'bos'
    if c in('residential','tertiary','secondary','primary','unclassified','living_street','trunk','service','cycleway','pedestrian','motorway'):return 'verhard'
    return None
SEG=[]
for r in seg:
    if r['subtype']!='road':continue
    k=classify(r['class'],surf(r))
    if k:SEG.append((wkb.loads(r['geometry']),k))
segtree=STRtree([g for g,_ in SEG])
POI=[]
for r in inf:
    t=tags(r);c=r['class']
    if c=='drinking_water' or (c=='fountain' and t.get('drinking_water')=='yes'):POI.append(('water',r))
    elif c=='parking' and t.get('access') not in('private','no'):POI.append(('park',r))
for r in wat:
    t=tags(r)
    if r['class']=='spring' and t.get('drinking_water')!='no':POI.append(('spring',r))
FOOD={'restaurant','bar','cafe','casual_eatery','fast_food_restaurant','pub','coffee_shop','bakery'}
SHOP={'bakery','supermarket','grocery_store','convenience_store','food_and_beverage_store'}
for r in pl:
    if (r.get('confidence') or 0)<.6 or r.get('operating_status') in('permanently_closed','closed'):continue
    bc=r.get('basic_category') or '';pr=((r.get('taxonomy') or {}).get('primary') or '')
    if pr in('bakery','supermarket','grocery_store','convenience_store'):POI.append(('shop',r))
    elif bc in FOOD:POI.append(('food',r))
PG=[wkb.loads(r['geometry']) for _,r in POI]
pts=[g if g.geom_type=='Point' else g.centroid for g in PG]
poitree=STRtree(pts)
out={}
for r in R:
    t=r['trk'];km=[0]
    for i in range(1,len(t)):km.append(km[-1]+hav(t[i-1],t[i]))
    lat0=t[0][0];cl=math.cos(math.radians(lat0))
    d2=lambda la,lo,la2,lo2:math.hypot((lo-lo2)*cl*111.32,(la-la2)*110.57)
    cls=[]
    for p in t:
        P=Point(p[1],p[0]);best=0.025;bc='onb'
        for gi in segtree.query(P.buffer(.0005)):
            g,k=SEG[gi]
            q=g.interpolate(g.project(P));d=d2(p[0],p[1],q.y,q.x)
            if d<best:best=d;bc=k
        cls.append(bc)
    s={};sg=[]
    for i in range(len(cls)-1):
        c=cls[i] if cls[i]==cls[i+1] else (cls[i+1] if cls[i]=='onb' else cls[i])
        s[c]=s.get(c,0)+(km[i+1]-km[i])
        if sg and sg[-1][2]==c:sg[-1][1]=i+1
        else:sg.append([i,i+1,c])
    la=[p[0] for p in t];lo=[p[1] for p in t]
    box=LineString([(p[1],p[0]) for p in t]).envelope.buffer(.012)
    parks=[];pois=[]
    for pi in poitree.query(box):
        k,rr=POI[pi];g=pts[pi]
        if k=='park':
            d=d2(t[0][0],t[0][1],g.y,g.x)
            if d<=.8:parks.append({'lat':round(g.y,6),'lon':round(g.x,6),'name':nm(rr),'dist':round(d*1000)})
            continue
        bi=min(range(len(t)),key=lambda i:d2(t[i][0],t[i][1],g.y,g.x));bd=d2(t[bi][0],t[bi][1],g.y,g.x)
        mx=.2 if k in('water','spring') else .3
        if bd<=mx:pois.append({'k':k,'lat':round(g.y,6),'lon':round(g.x,6),'name':nm(rr),'km':round(km[bi],2),'off':round(bd*1000)})
    pois.sort(key=lambda q:q['km']);res=[]
    for q in pois:
        prev=next((x for x in reversed(res) if x['k']==q['k'] and q['k'] in('food','shop') and abs(x['km']-q['km'])<.6),None)
        if prev:prev['n']=prev.get('n',1)+1;prev['name']=prev['name'] or q['name'];continue
        res.append(q)
    parks.sort(key=lambda x:x['dist'])
    out[r['id']]={'s':{k:round(v,3) for k,v in s.items()},'seg':sg,'park':parks[0] if parks else None,'poi':res}
    tot=sum(s.values()) or 1
    print(r['n'][:28].ljust(28),'onb%',round(s.get('onb',0)/tot*100),'water',sum(q['k'] in('water','spring') for q in res),'food',sum(q['k'] in('food','shop') for q in res),'park',bool(parks))
json.dump(out,open('/home/user/sente/osm.json','w'),separators=(',',':'),ensure_ascii=False)
