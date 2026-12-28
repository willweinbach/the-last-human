"""Add wire boots around the native relief mouldings and retainer hardware around the original grilles."""
from devicefit import *
from plenum import ring
from relief import store,points
from functools import lru_cache
@lru_cache(None)
def hood(duo):
 a=Batch();t=Batch()
 for x,r in [(-.176,.0064),(.132,.0045)]+([(.1766,.0045)] if duo else []):
  power=x<0
  if power:
   for sd in sides:
    a.plate(x+sd*.024,-.013,0,.009,.0142,.036,cold,.0021,.00041)
    t.screw(x+sd*.024,-.02016,0,.00285,zn,key,phase=.719,washer=True)
  else:
   for k in [-1,0,1]:
    a.plate(x,-.0338,.0014+k*.0042,.025,.0032,.0024,lap,.00094,.00019)
  u=r+.0004
  # Contact starts just behind the original rubber collar. Leave the clip visible at the crown.
  t.profile((x,-.03415,0),[(0,u*1.338),(.001,u*1.638),(.004,u*1.632),(.005,u*1.459),(.009,u*1.349),(.011,u*1.416),(.014,u*1.318),(.015,u*1.315),(.022,u*1.054)],wire if power else sand,'y',28)
  for j,z in enumerate([.042,.045,.048,.051]):
   ring(t,x,-z,0,u*(1.337-.054*j),.00064,wire if power else ivory,28,7)
  for j in range(3):
   x1=x+.012
   a.box(x1,-.029,(-1+j)*.004,.002,.01,.0021,iron)
  t.cyl(x,-.0559,0,r+.00084,.0022,cyan if not power else label,'y',26,.00036)
 # Light pipes carry the original two blink indicators up to the outer surface.
 for sd in sides:
  t.cyl(.103*sd,-.00237,0,.00531,.0017,tin,'y',20,.00033)
  t.cyl(.103*sd,-.00312,0,.00355,.00151,glints[4 if sd>0 else 1],'y',20,.00041)
 return prefab('Rear harness   /   '+('triple' if duo else 'pair'),(a,.00019),(t,0))
@lru_cache(None)
def vertices(i):
 v,_=use(doc['batches'][i]);return v['p'].astype('d')
@lru_cache(None)
def bay_door():
 a=Batch();t=Batch()
 # Retain the original punched comb. Add the working extraction tabs, catches and ribs.
 for k in range(3):
  h=(k-1)*.062
  for i in range(12):
   u=(i-5.5)*.026
   a.plate(u,-.0287,h,.0162,.0039,.0328,lap,.0021,.00049,3)
   for j in range(4):a.box(u,-.031,h-.0066+j*.0041,.0124,.0022,.0014,iron,(-.321,0,0))
   a.plate(u,-.03061,h+.011,.0117,.00183,.00443,tin,.0013,.00022)
   a.box(u,-.03097,h-.012,.0038,.00084,.00168,white)
  for side in sides:t.screw(side*.161,-.0261,h,.0044,nick,key,phase=h+side*.126)
 return prefab('Data   /   fibre tray',(a,.00027),(t,0))
def dispatch(c):
 # Channel is inside the small well, fixed to its stationary header.
 a=Batch();t=Batch()
 for j in range(3):
  y=-1.746-j*.354
  a.plate(1.467,y,1.369,.052,.279,.023,cold,.009,.0011,4,'z')
  a.plate(1.462,y,1.356,.033,.236,.008,al,.007,.0018,4,'z')
  a.plate(1.458,y,1.351,.023,.211,.006,live,.006,.00086,4,'z')
  for sd in sides:
   a.box(1.513,y+sd*.118,1.37,.057,.021,.019,zn)
   t.screw(1.492,y+sd*.118,1.37,.0039,tin,black,ax='x',washer=True)
  practical(c,None,'Dispatch   /   transfer light',(1.447,y,1.343),(1.543,y,.794),.591,(.789,.921,1),.199,.017,117)
 a.emit(c,'Dispatch   /   opal transoms',bevel=.00058);t.emit(c,'Dispatch   /   hardware')
def build(s,reg,lights,batches,C):
 reaches=Counter()
 originals={}
 for o in list(s.objects):
  if o.get('allocation')=='vaultBack':
   originals[o['source_batch'],o['register']]=o
 for it in read():
  if it['surface']!='vaultBack':continue
  owner=originals[it['batch'],it['first']]
  v=vertices(it['batch'])
  delta=v-np.array(it['center'])
  use=delta[np.max(np.abs(delta),axis=1)<.216]
  pt=use@np.array([it[k] for k in ['right','fwd','up']]).T
  n=((pt[:,0]>.166)&(pt[:,0]<.188)&(pt[:,1]>.035)&(pt[:,1]<.054)&(abs(pt[:,2])<.009)).sum()
  assert n in (0,44)
  reaches[int(n>0)]+=1
  fit(C[it['room']],owner,hood(bool(n)))
 assert reaches[0]==160 and reaches[1]==140
 print('Rear receptacles',dict(reaches),flush=True)
 for i,it in enumerate(json.load(open(home/'Source/switchboards.json'))[:6]):
  p=D.objects['Data   /   %02d'%(i+1)]
  for h in [.311664,-.307887]:fit(C[it['room']],p,bay_door(),z=h)
 # Transfer cabinet ID stock rejects diffuse glare even when the bearing plate is edge-on.
 for d in D.meshes:
  if d.name.startswith('Vault   /   Louvered cover   /   Connections'):
   if tin.name in d.materials:d.materials[d.materials.find(tin.name)]=label
 dispatch(C['spine'])

