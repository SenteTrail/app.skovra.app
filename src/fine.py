import json,glob,math,sys
EPS=float(sys.argv[1]) if len(sys.argv)>1 else 4
D='/tmp/claude-tool-results/f48e2add-4392-5009-8499-be6d08c6b76c/'
R=json.loads(open('/home/user/trail/routes.js').read()[len('const ROUTES='):].rstrip().rstrip(';'))
def hav(a,b):
    dl=math.radians(b[0]-a[0]);dn=math.radians(b[1]-a[1])
    x=math.sin(dl/2)**2+math.cos(math.radians(a[0]))*math.cos(math.radians(b[0]))*math.sin(dn/2)**2
    return 12742000*math.asin(math.sqrt(x))
S=[]
for f in glob.glob(D+'*'):
    try:
        t=open(f).read();j=json.loads(t)
        if isinstance(j,list):j=json.loads(j[0]['text'])
        if 'location' in j and 'altitude' in j:S.append((f,j))
    except Exception as e:pass
print(len(S),'streams')
def dp(pts,eps):
    # Douglas-Peucker in meters (local equirect)
    if len(pts)<3:return pts
    la0=pts[0][0];c=math.cos(math.radians(la0))
    P=[((p[1])*c*111320,p[0]*110570) for p in pts]
    keep=[False]*len(pts);keep[0]=keep[-1]=True;st=[(0,len(pts)-1)]
    while st:
        a,b=st.pop();ax,ay=P[a];bx,by=P[b];dx,dy=bx-ax,by-ay;L=dx*dx+dy*dy or 1e-9;md=0;mi=-1
        for i in range(a+1,b):
            px,py=P[i];t=max(0,min(1,((px-ax)*dx+(py-ay)*dy)/L));d=math.hypot(ax+t*dx-px,ay+t*dy-py)
            if d>md:md=d;mi=i
        if md>eps:keep[mi]=True;st+=[(a,mi),(mi,b)]
    return [p for p,k in zip(pts,keep) if k]
out={};miss=[]
for r in R:
    s0=r['trk'][0];best=None
    for f,j in S:
        d=hav(s0,j['location'][0])
        # also compare end and length
        if d<60 and hav(r['trk'][-1],j['location'][-1])<300:
            L=sum(hav(a,b) for a,b in zip(j['location'],j['location'][1:]))/1000
            sc=abs(L-r['d'])
            if best is None or sc<best[2]:best=(f,j,sc)
    if not best:miss.append((r['id'],r['n']));continue
    if best[2]>1.5:print('len mismatch',r['id'],r['n'],r['d'],best[2])
    j=best[1];pts=[[a[0],a[1],round(h,1)] for a,h in zip(j['location'],j['altitude'])]
    s=dp(pts,EPS)
    out[r['id']]=[[round(p[0],6),round(p[1],6),round(p[2])] for p in s]
print('matched',len(out),'missing',miss)
json.dump(out,open('/home/user/trail/fine/all.json','w'),separators=(',',':'))
import os;print(os.path.getsize('/home/user/trail/fine/all.json')//1024,'KB', sum(len(v) for v in out.values()),'pts')
