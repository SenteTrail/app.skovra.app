import pickle,json,numpy as np,math,collections,sys,base64,io
from PIL import Image,ImageDraw,ImageFont
G=pickle.load(open("/tmp/gen/graph.pkl","rb"));LAT0,LON0,KX,KY=G["P0"];E=G["E"]
C=500.0;cells=collections.defaultdict(list)
for i,e in enumerate(E):
  xy=e["xy"];
  for cx,cy in set(zip((xy[::4,0]//C).astype(int),(xy[::4,1]//C).astype(int))):cells[(cx,cy)].append(i)
R=json.load(open(sys.argv[1]));out=sys.argv[2];S=2*300
def draw(r):
  t=np.array(r["trk"]);x=(t[:,1]-LON0)*KX;y=(t[:,0]-LAT0)*KY
  x0,x1,y0,y1=x.min(),x.max(),y.min(),y.max();span=max(x1-x0,y1-y0)*1.15+400;cx,cy=(x0+x1)/2,(y0+y1)/2
  sc=S/span;f=lambda X,Y:list(zip(((X-cx)*sc+S/2).tolist(),(S/2-(Y-cy)*sc).tolist()))
  im=Image.new("RGB",(S,S),(14,24,19));d=ImageDraw.Draw(im)
  seen=set()
  for gx in range(int((cx-span/2)//C)-1,int((cx+span/2)//C)+2):
    for gy in range(int((cy-span/2)//C)-1,int((cy+span/2)//C)+2):
      for i in cells.get((gx,gy),[]):
        if i in seen:continue
        seen.add(i);e=E[i];xy=e["xy"]
        col=(36,70,52) if e["forest"]>.5 else (30,44,36)
        if e["water"]>.5:pass
        if e["off"]:col2=(120,150,110) if e["single"] else (95,120,95);w=2
        else:col2=(85,85,85) if e["busy"]==0 else (150,140,110);w=3 if e["busy"] else 2
        d.line(f(xy[:,0],xy[:,1]),fill=col2,width=w)
  P=f(x,y);d.line(P,fill=(255,255,255),width=9,joint="curve");d.line(P,fill=(232,116,59),width=6,joint="curve")
  d.ellipse([P[0][0]-9,P[0][1]-9,P[0][0]+9,P[0][1]+9],fill=(255,255,255),outline=(31,58,46),width=3)
  im=im.resize((300,300),Image.LANCZOS)
  b=io.BytesIO();im.save(b,"JPEG",quality=78);return base64.b64encode(b.getvalue()).decode()
res={r["id"]:draw(r) for r in R}
json.dump(res,open(out,"w"))
print(len(res))
