# Lijsten drinkwater en bevoorrading langs een route: gesorteerd op km, dubbels weg, grens groeit met de afstand
# (1 punt per 3 km, minstens 12) en wordt gelijk over de hele route verdeeld als er meer punten zijn.
import math
def cap(D):return max(12,math.ceil(D/3))
def spread(P,D):
  P=sorted(P,key=lambda q:q[0]);n=cap(D)
  if len(P)<=n:return P
  B={}
  for q in P:B.setdefault(min(n-1,int(q[0]/max(D,.1)*n)),q)
  out=list(B.values());rest=[q for q in P if q not in out]
  # lege vakken: vul aan met de punten die het verst van een gekozen punt liggen
  while len(out)<n and rest:
    q=max(rest,key=lambda q:min(abs(q[0]-o[0]) for o in out));out.append(q);rest.remove(q)
  return sorted(out,key=lambda q:q[0])
def water_list(water,spring,D):
  P=[[round(k,1),nm or "Drinkwater"] for k,nm in water]+[[round(k,1),"Bron (niet gegarandeerd drinkbaar)"] for k,nm in spring]
  P.sort(key=lambda q:q[0]);o=[]
  for q in P:
    if o and any(abs(q[0]-x[0])<0.3 and q[1]==x[1] for x in o[-3:]):continue
    o.append(q)
  return spread(o,D)
def food_list(food,D):
  f={}
  for k,nm in sorted(food,key=lambda q:q[0]):
    if nm and round(k) not in f:f[round(k)]=nm
  return spread([[k,v] for k,v in f.items()],D)
