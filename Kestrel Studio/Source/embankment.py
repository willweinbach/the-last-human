"""Probe evaluated triangle surfaces along the full 12.178 m pavement, including the far pass."""
import bpy as b, sys, math, os, json, random, numpy as np
from math import sin,cos,sqrt
from functools import lru_cache
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from pathlib import Path
here=Path(__file__).resolve().parent;home=here.parent
s=b.context.scene
if s.get('campus'):os.environ['K_STAGE']='1'
sys.path.insert(0,str(here))
lt=(here/'landscape.py').read_text()
exec(lt[lt.index('NORTH='):lt.index('def field(c):')])
exec(lt[lt.index('@lru_cache(None)\ndef exit_at'):lt.index('def drive(c):')])
def load(name):
 o=next(o for o in s.objects if o.name.startswith(name))
 d=o.data;d.calc_loop_triangles()
 a=np.empty(len(d.vertices)*3,'f');d.vertices.foreach_get('co',a)
 v=a.reshape(-1,3).astype('d');M=np.asarray(o.matrix_world);w=v@M[:3,:3].T+M[:3,3]
 a=np.empty(3*len(d.loop_triangles),'i');d.loop_triangles.foreach_get('vertices',a)
 return BVHTree.FromPolygons(w,a.reshape(-1,3),all_triangles=True),o.matrix_world
(pavement,to_world),(site,_),(mountain,_)=map(load,['Canyon road   /   Bitumen','Watershed · bank and swale · forestfloor','Mountain saddle · horizon'])
def z_at(tree,p):
 hit=tree.ray_cast(p,Vector((0,0,-1)),190.)
 return hit[0].z if hit[0] is not None else None
worst={};missing=[];climb=[];samples=0
for u in np.linspace(-6.083,6.083,43):
 edge=exit_at(u)-.014
 for t in np.linspace(43.125,edge,1149):
  x,y=place(t,u);p=to_world@Vector((x,y,140.))
  road_z=z_at(pavement,p);z=z_at(site,p)
  if z is None:z=z_at(mountain,p)
  samples+=1
  if road_z is None or z is None:
   missing.append([float(t),float(u),road_z,z]);continue
  delta=road_z-z
  k=int(t//10);hit=[delta,float(t),float(u),road_z,z]
  if k not in worst or worst[k][0]>delta:worst[k]=hit
  if delta<0:climb.append(hit)
print('TEST',samples,'misses',len(missing),missing[:3],'negative',len(climb),climb[:4],'minimum separation',min(worst.values()),flush=True)
(home/'01 Audit/Branch study'/(sys.argv[-1]+'-shoulders.json')).write_text(json.dumps(dict(samples=samples,minimum=worst,missing=missing,collisions=climb),indent=1))
