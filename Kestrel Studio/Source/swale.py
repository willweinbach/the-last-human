"""Design the downhill tree line against the actual tessellated cut."""
from weatherkit import *
from mathutils.bvhtree import BVHTree
import canopy
def farther(c,models,gen,origins,level):
 from landscape import place,inverse
 d=D.objects['Mountain saddle · horizon'].data;d.calc_loop_triangles()
 v=np.empty(len(d.vertices)*3,'f');d.vertices.foreach_get('co',v)
 f=np.empty(len(d.loop_triangles)*3,'i');d.loop_triangles.foreach_get('vertices',f)
 ground=BVHTree.FromPolygons(v.reshape(-1,3),f.reshape(-1,3),all_triangles=True)
 def far(x,y):
  if -143.811<=x<=142.97 and -207.727<=y<=143.811:return level(x,y)
  hit=ground.ray_cast(Vector((x,y,588.05)),Vector((0,0,-1)),648)
  assert hit[0] is not None,(x,y)
  return hit[0].z
 r=random.Random(3278897)
 count=0
 for j in range(2058):
  sign=1 if j%2 else -1
  if j<599:t=r.uniform(156.,205.8);off=r.uniform(8.72,19.234)
  elif j<1831:t=r.uniform(204.,273.8);off=r.uniform(8.391,24.017)
  else:t=r.uniform(273.7,313.);off=r.uniform(8.617,26.117)
  x,y=place(t,sign*off)
  z=far(x,y);size=r.uniform(.307,.851)
  spacing=2.815 if j<599 else (3.728 if j<1831 else 4.818)
  if any((x-u)**2+(y-v)**2<max(spacing,2.3*(size+scale))**2 for u,v,scale in origins):continue
  slope=Vector((far(x+.33,y)-far(x-.33,y),far(x,y+.33)-far(x,y-.33))).length/.66
  if slope>1.586:continue
  orientation=(r.uniform(-.059,.056),r.uniform(-.048,.077),2*pi*r.random())
  origins.append((x,y,size))
  for m,mesh in zip(['bark','spray','light'],r.choice(models)):
   obj=link(c,'Notch   /   '+m,mesh,(x,y,z-size*(.276+slope*.172)),orientation)
   obj.scale=(size*.85,size*.85,size);canopy.place(obj,gen,m!='bark')
  count+=1
 print('Cut line   /   additional crowns',count,flush=True)
 return far
