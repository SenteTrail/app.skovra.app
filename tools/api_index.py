# Maakt sug-api.json: alle Sente-suggesties zonder spoor, zodat de partner-API (src/supabase/routes-api-function.ts) in één keer kan zoeken.
# Enkel sug.json en sug/<streek>.json, nooit routes.js (Jonahs eigen runs) of wedstrijden.json (GPX van organisatoren).
import os,json,glob
KEEP=('n','w','c','d','e','lvl','off','single','forest','unk','alp','glac','cl','jacht','fee','eu','hi','score')
def first(p):
    o=[];i=0
    for _ in range(2):
        sh=r=0
        while True:
            b=ord(p[i])-63;i+=1;r|=(b&31)<<sh;sh+=5
            if b<32:break
        o.append((~(r>>1) if r&1 else r>>1)/1e5)
    return o
def row(m,k):
    o={'id':m['id'],'r':k,**{f:m[f] for f in KEEP if f in m}}
    s=m['safe'];o['s']=first(m['p']);o['st']=m.get('start')
    o['safe']={f:s[f] for f in ('maxroad','exits','reach') if f in s};o['warn']=[w[1] if isinstance(w,list) else w for w in s['warn']]
    return o
def build(ROOT):
    out=[]
    for f in [os.path.join(ROOT,'sug.json')]+sorted(glob.glob(os.path.join(ROOT,'sug/*.json'))):
        k=os.path.basename(f)[:-5]
        if k=='index':continue
        k='ardennen' if k=='sug' else k
        out+=[row(m,k) for m in json.load(open(f)) if m.get('src')=='gen' and m.get('sug')==1]
    reg=[{'id':x['id'],'n':x['n'],'k':x.get('k',''),'c':x.get('c',[])} for x in json.load(open(os.path.join(ROOT,'sug/index.json')))]
    json.dump({'v':1,'regions':reg,'routes':out},open(os.path.join(ROOT,'sug-api.json'),'w'),ensure_ascii=False,separators=(',',':'))
    return len(out)
if __name__=='__main__':print(build(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),'routes')
