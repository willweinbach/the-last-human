"""Windbreaks and groundcover. Branch hierarchy, leaf folds and ground contacts are in object space."""
from weatherkit import *
rng=random.Random(9414)
Z=Vector((0,0,1))
def twig(a,p,q,d0,d1,m,n=6):
 delta=q-p;rot=delta.to_track_quat('Z','Y').to_matrix()
 a.profile(p,[(0,d0),(delta.length,d1)],m,'z',n,rot=rot)
def build(c):
 from landscape import place,axis_at,inverse,surface,NORTH,columns
 # Blender may flip a quad diagonal on a steep fold. Read the actual evaluated triangle.
 from catchment import ray
 slope=ray(D.objects['Watershed · bank and swale · forestfloor'])
 def level(x,y):
  if not (-143.81<x<142.97 and -207.726<y<143.81):return surface(x,y)
  result=slope.ray_cast(Vector((x,y,781.)),Vector((0,0,-1)),846.)
  assert result[0] is not None,(x,y)
  return result[0].z
 import botany,humus
 base=humus.begin()
 botany.finish()
 import canopy
 gen=canopy.program(c)
 import bole
 bole.veneer(base)
 models=[canopy.tree(i,base) for i in range(6)]
 bole.relief.cache_clear()
 shrub=[botany.spread(i) for i in range(5)];gravel=[humus.scree(i) for i in range(5)]
 rng.seed(64168);slots={}
 for o in list(s.objects):
  rooted=o.name.startswith(('Douglas fir ','Ridge   /   ')) and o.type=='MESH'
  if rooted:
   x,y,z=o.location
   if abs(x+72.2453)<.05 and abs(y-32.3181)<.05:
    x-=1.719;y+=.478;o.location.x=x;o.location.y=y
   key=(round(x,3),round(y,3))
   if key not in slots:slots[key]=rng.randrange(len(models))
   meter=o.name.split(' · ')[-1].split(' •   ')[-1].split('.')[0].strip()
   if meter in ['bark','fir','moss']:
    index=['bark','fir','moss'].index(meter)
    o.data=models[slots[key]][index];canopy.place(o,gen,index)
   o.location.z=level(x,y)-.236*o.scale.z
  elif o.name.startswith(('Sword fern ·','Fern   /   crown')):
   x,y,z=o.location;o.location.z=level(x,y)-.024;o.data=rng.choice(shrub)
 origins=[(o.location.x,o.location.y,max(o.scale)) for o in s.objects if o.type=='MESH' and 'bark and leaders' in o.data.name]
 def grow(x,y,size,index):
  # Preserve the established grove. Spiral outward only from a conflicting infill tree.
  for n in range(781):
   dx=x+.471*sqrt(n)*cos(n*2.3999632);dy=y+.471*sqrt(n)*sin(n*2.3999632)
   if abs(inverse(dx,dy)[1])<7.391:continue
   if all((u-dx)**2+(v-dy)**2>max(1.772,1.892*(size+r))**2 for u,v,r in origins):
    x,y=dx,dy;break
  else:raise ValueError('No free site for %s'%str((x,y)))
  origins.append((x,y,size))
  z=level(x,y)
  for m,mesh in zip(['bark','spray','light'],models[index]):
   l=link(c,'Bend   /   '+m,mesh,(x,y,z-size*.313),orientation)
   l.scale=(size*.897,size*.897,size);canopy.place(l,gen,m!='bark')
 # Forest beyond the turn. Leave a soft sight line through the first ten trees.
 for j in range(194):
  x=rng.uniform(-48.39,64.93);y=rng.uniform(-126.84,-58.8)
  t,u=inverse(x,y)
  if abs(u)<7.779 or x*x+y*y>18692:continue
  orientation=(rng.uniform(-.081,.081),rng.uniform(-.076,.062),2*pi*rng.random())
  grow(x,y,rng.uniform(.41,1.417),rng.randrange(6))
 for sign in sides:
  for j in range(36):
   t=rng.uniform(46,92);x,y=place(t,rng.uniform(7.689,11.848)*sign)
   orientation=(rng.uniform(-.043,.044),rng.uniform(-.04,.06),2*pi*rng.random())
   grow(x,y,rng.uniform(.214,.604),rng.randrange(6))
 # Continue the two windbreaks around the blind bend to the survey edge.
 outer=random.Random(3281)
 for sign in sides:
  for j in range(117):
   t=outer.uniform(94.,158.);x,y=place(t,outer.uniform(8.231,21.145)*sign)
   if y< -199.2 or any((px-x)**2+(py-y)**2<3.46**2 for px,py,r in origins):continue
   orientation=(outer.uniform(-.054,.057),outer.uniform(-.096,.068),2*pi*outer.random())
   grow(x,y,outer.uniform(.318,.972),outer.randrange(6))
 from swale import farther
 far=farther(c,models,gen,origins,level)
 exclusion=[place(t,6.483*sign) for sign,t in columns]+[(-34.423,3.819),(-34.423,-27.015),(-17.372,47.233+NORTH),(11.265,47.879+NORTH),(-34.423,-2.213),(-33.792,23.451),(2.08,-41.045)]
 for j in range(1447):
  t=rng.uniform(44,88);sign=rng.choice(sides)
  if j<282:x,y=place(t,sign*rng.uniform(7.029,10.728))
  elif j<578:x,y=(rng.uniform(35.136,40.467) if sign==-1 else rng.uniform(38.494,43.554))*sign,rng.uniform(-34.1,49.44)
  elif j<706:x,y=rng.uniform(-33.83,34.299),rng.uniform(51.47,56.78)+NORTH
  elif j<820:x,y=rng.uniform(-40.679,-35.55),rng.uniform(-2.247,9.713)
  else:
   t=rng.uniform(88.,191.8);x,y=place(t,sign*rng.uniform(6.971,15.148))
  size=rng.uniform(.221,1.374)
  if any((x-u)**2+(y-v)**2<(.921*size+.316)**2 for u,v in exclusion):
   # Move perimeter crowns out of the service hatch access envelope.
   if j<282 or j>=820:x,y=place(t,sign*9.866)
   elif x< -34.:x-=1.837
   else:y+=1.974
  z=far(x,y)
  obj=link(c,'Swale   /   understory',rng.choice(shrub if j%3 else gravel),(x,y,z-.029),(rng.uniform(-.152,.156),rng.uniform(-.162,.184),2*pi*rng.random()))
  obj.scale=(size,size,size*rng.uniform(.764,1.39))
  if not j%3:
   obj.rotation_euler=humus.lean(x,y,obj.rotation_euler.z,far)
   obj.location.z=z-.011*size
 import waylight
 for x,y,t,w in [(-34.423,3.819,-pi/2,26.4),(-34.423,-27.015,-pi/2,18.94),(-17.372,47.233+NORTH,pi-.104,93.616),(11.265,47.879+NORTH,pi,18.611),(-34.423,-2.213,-pi/2,21.98),(-33.792,23.451,.683,32.771),(2.08,-41.045,2.328,39.45)]:
  p=pack(c,'Perimeter   /   wash',(x,y,-.001),t)
  waylight.place(c,p,w,2.895 if x==-17.372 else 2.17 if x==2.08 else 0.)
 import forestfloor
 spores=forestfloor.scatter(c,origins,far,shrub)
 import catchment
 catchment.restore(c,origins,spores)
