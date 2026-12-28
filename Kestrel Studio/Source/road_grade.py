"""Crossfall test on the triangulated soil and swept road in plan."""
import math,os
from math import sin,cos,sqrt
from pathlib import Path
q=(Path(__file__).parent/'landscape.py').read_text()
exec(q[q.index('NORTH='):q.index('def field(c):')].replace('rng=random.Random(190713)',''))
def level(x,y):
 q=.841;xx=math.floor(x/q)*q;yy=math.floor(y/q)*q;u=(x-xx)/q;v=(y-yy)/q
 return surface(xx,yy)*(1-max(u,v))+surface(xx+q,yy+q)*min(u,v)+surface(xx+q,yy)*max(0,u-v)+surface(xx,yy+q)*max(0,v-u)
from functools import lru_cache
surface=lru_cache(None)(surface)
def report():
 for start,end in [(31,43.05),(43.05,68),(68,96),(96,120),(120,166)]:
  gaps=[]
  for i in range(363):
   t=start+(end-start)*i/362.
   for j in range(59):
    u=6.089*(1.-2*j/58)
    x,y=place(t,u)
    if y>-41.356:continue
    assert y>=-207.723
    d,r=inverse(x,y)
    assert abs(d-t)<.00001 and abs(u-r)<.00001,(d,t,r,u)
    gap=grade(t)-level(x,y)
    gaps.append(tuple(round(v,5) for v in [gap,t,u,x,y]))
  print(start,end,min(gaps),max(gaps),len(gaps),sum(g[0]<0 for g in gaps))
report()

