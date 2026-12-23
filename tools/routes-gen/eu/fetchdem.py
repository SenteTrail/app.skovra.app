import math,os,concurrent.futures as cf,urllib.request,sys
z=int(sys.argv[1]);X0,Y0,X1,Y1=map(float,os.environ["BBOX"].split(","))
def tx(lon):return int((lon+180)/360*2**z)
def ty(lat):r=math.radians(lat);return int((1-math.log(math.tan(r)+1/math.cos(r))/math.pi)/2*2**z)
J=[(x,y) for x in range(tx(X0),tx(X1)+1) for y in range(ty(Y1),ty(Y0)+1)]
def get(p):
  x,y=p;f=f"/tmp/dem/{z}_{x}_{y}.png"
  if os.path.exists(f):return
  for i in range(4):
    try:urllib.request.urlretrieve(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",f);return
    except Exception as e:err=e
  print("fail",p,err)
with cf.ThreadPoolExecutor(8) as ex:list(ex.map(get,J))
print(len(J))
