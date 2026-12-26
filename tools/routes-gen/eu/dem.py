import numpy as np, math, os, urllib.request
from PIL import Image
Z=13
class DEM:
  def __init__(s):s.c={}
  def tile(s,x,y):
    k=(x,y)
    if k not in s.c:
      f=f"/tmp/dem/{Z}_{x}_{y}.png"
      if os.path.exists(f):
        a=np.asarray(Image.open(f).convert("RGB")).astype(np.float32);s.c[k]=a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
      else:s.c[k]=None
    return s.c[k]
  # ontbreekt een tegel, dan alsnog ophalen of stoppen: vroeger telde ze als 0 m, en viel het profiel van 30 routes midden in de bergen naar zeeniveau (26/12)
  def haal(s,x,y):
    os.makedirs("/tmp/dem",exist_ok=True);f=f"/tmp/dem/{Z}_{x}_{y}.png";urllib.request.urlretrieve(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png",f+".t");os.replace(f+".t",f);s.c.pop((x,y),None);return s.tile(x,y)
  def __call__(s,lat,lon):
    lat=np.atleast_1d(lat);lon=np.atleast_1d(lon);n=2**Z
    fx=(lon+180)/360*n*256;r=np.radians(lat);fy=(1-np.log(np.tan(r)+1/np.cos(r))/math.pi)/2*n*256
    out=np.zeros(len(lat),np.float32)
    for i,(X,Y) in enumerate(zip(fx,fy)):
      x0=int(math.floor(X-.5));y0=int(math.floor(Y-.5));ax=X-.5-x0;ay=Y-.5-y0;v=0
      for dx,dy,w in((0,0,(1-ax)*(1-ay)),(1,0,ax*(1-ay)),(0,1,(1-ax)*ay),(1,1,ax*ay)):
        px,py=x0+dx,y0+dy;t=s.tile(px//256,py//256)
        if t is None:t=s.haal(px//256,py//256)
        v+=w*t[py%256,px%256]
      out[i]=v
    return out
