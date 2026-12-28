"""Validate every upper stand reference after native reload. Use evaluated transforms in both survey frames."""
from pathlib import Path
import numpy as np,bpy as b,sys,os,math,json,random
from mathutils import Vector,Euler,Matrix
from math import sin,cos,sqrt
from mathutils.bvhtree import BVHTree
from collections import Counter
from functools import lru_cache
here=Path(__file__).parent.resolve();sys.path.insert(0,str(here))
s=b.context.scene
if s.get('campus'):os.environ['K_STAGE']='1'
lt=(here/'landscape.py').read_text()
exec(lt[lt.index('NORTH='):lt.index('def field(c):')])
ridge=next(o for o in s.objects if o.name.startswith('Mountain saddle · horizon'))
bank=next(o for o in s.objects if o.name.startswith('Watershed · bank and swale · forestfloor'))
world=ridge.matrix_world.inverted()
def verts(d):
 v=np.empty(len(d.vertices)*3,'f');d.vertices.foreach_get('co',v)
 return v.reshape(-1,3)
def triangles(d):
 d.calc_loop_triangles();f=np.empty(len(d.loop_triangles)*3,'i');d.loop_triangles.foreach_get('vertices',f)
 return BVHTree.FromPolygons(verts(d),f.reshape(-1,3),all_triangles=True)
high=triangles(ridge.data);low=triangles(bank.data);Z=Vector((0,0,-1))
clumps=[o for o in s.objects if o.get('alpine')];lib=sorted((o for o in s.objects if o.get('highcountry')),key=lambda q:q.name)
print('Upper slope',len(clumps),len(lib),flush=True)
assert len(lib)==18 and clumps
trees=[verts(o.data) for o in lib]
# Ground-origin points. Test signed distance at a second sample just above the interpolated contact.
totals=Counter();faults=[];margin=2000.;worst=None;root_max=-500;rock_error=-500
bounds=[np.array(o.bound_box,dtype='d') for o in lib]
for o in clumps:
 m=world@o.matrix_world
 for i,v in enumerate(o.data.vertices):
  idx=o.data.attributes['specimen'].data[i].value
  p=m@v.co;x,y,z=p;totals['tree' if idx<11 else 'rock']+=1
  terrain=low if -143.81<x<142.97 and -207.726<y<143.81 else high
  point,n,_,_=terrain.ray_cast(Vector((x,y,781)),Z,846)
  if point is None:faults.append((o.name,i,'missing ground'));continue
  a=o.data.attributes['growth'].data[i].vector
  diff=(p-point).dot(n)
  if idx<11:
   root_max=max(root_max,diff)
   if diff>-.003:faults.append((o.name,i,'root',diff))
  else:
   # A buried centre plus an exposed cap verifies true contact with the surface.
   rock_error=max(rock_error,diff)
   if diff>.001:
    d=terrain.find_nearest(p)
    if d[3]>.05*max(a):faults.append((o.name,i,'stone',diff,d[3]))
  if y < -31:
   t,u=inverse(x,y)
   if 29<t<585 and abs(u)<18:
    rot=Euler(o.data.attributes['bearing'].data[i].vector)
    T=np.asarray(rot.to_matrix())*np.asarray(a)[None,:]
    Q=axis_at(t);axis=np.array((cos(Q),sin(Q),0))
    support=bounds[idx]@T.T
    near=float(np.min(np.abs(u+support@axis)))
    totals['in verge']+=1
    if near<7.:
     v1=trees[idx]@T.T
     delta=np.abs(u+v1@axis)
     near=float(delta.min())
     if near<6.37:
      f=np.where(delta<6.37)[0];minp=min(abs(inverse(x+v1[ix,0],y+v1[ix,1])[1]) for ix in f)
      near=minp
    if near<margin:margin=near;worst=(o.name,i,idx,t,u)
    if near<6.119:faults.append((o.name,i,'verge',near,t,u))
print('Count',totals,'plant',root_max,'rocks',rock_error,'clearance',margin-6.089,worst,'events',len(faults),faults[:3],flush=True)
(here.parent/'01 Audit'/'Branch study'/(sys.argv[-1]+'-high.json')).write_text(json.dumps(dict(counts=totals,root_max=root_max,rock_max=rock_error,closest_plan_m=margin-6.089,nearest=worst,events=faults),indent=1))
assert len(faults)==0

# Independently reload the full understorey and upper ditch library, including the cheaper viewport set.
lowlib=sorted([o for o in s.objects if o.get('provenance')=='Ground library' and not o.get('highcountry')],key=lambda q:q.name)
floor=[o for o in s.objects if o.get('patch_count') and not o.get('alpine')]
meshes=[verts(o.data) for o in lowlib];bb=[np.array(o.bound_box,dtype='d') for o in lowlib]
print('Ground survey',len(floor),len(lowlib),flush=True)
assert len(lowlib)==24
yields=Counter();issues=[];worst=-10.;extreme=100.;wpoint=None
for o in floor:
 m=world@o.matrix_world
 d=o.data;model=d.attributes['specimen'].data;growth=d.attributes['growth'].data;bearing=d.attributes['bearing'].data
 for i,v in enumerate(d.vertices):
  p=m@v.co;x,y,z=p;j=model[i].value
  upper=bool(o.get('verge'))
  yields['cutting' if upper else 'old stand']+=1
  terrain=low if -143.811<x<142.97 and -207.727<y<143.811 else high
  point,n,_,_=terrain.ray_cast(Vector((x,y,781)),Z,846)
  if point is None:issues.append([o.name,i,'ground absent']);continue
  f=(p-point).dot(n);worst=max(worst,f)
  if f>.001:issues.append([o.name,i,'positive offset',f,tuple(p)])
  if y>-31:continue
  t,u=inverse(x,y)
  if t<29 or t>585 or abs(u)>12.1:continue
  yields['by road']+=1
  rot=Euler(bearing[i].vector)
  T=np.asarray(rot.to_matrix())*np.asarray(growth[i].vector)[None,:]
  a=axis_at(t);axis=np.array((cos(a),sin(a),0))
  nearest=min(abs(u+bb[j]@T.T@axis))
  if nearest<6.51:
   pro=meshes[j]@T.T
   test=np.abs(u+pro@axis)
   nearest=min(test)
   if nearest<6.272:
    ids=np.nonzero(test<6.272)[0]
    nearest=min(abs(inverse(x+pro[h,0],y+pro[h,1])[1]) for h in ids)
  if nearest<6.119:issues.append([o.name,i,'in lane',nearest,t,u])
  if nearest<extreme:extreme=float(nearest);wpoint=(o.name,i,j,t,u)
print('Ditch',dict(yields),'issues',len(issues),issues[:3],'top',worst,'margin',extreme-6.089,wpoint,flush=True)
(here.parent/'01 Audit'/'Branch study'/(sys.argv[-1]+'-verge.json')).write_text(json.dumps(dict(counts=yields,most_proud=worst,closest_m=extreme-6.089,nearest=wpoint,events=issues),indent=1))
assert not issues

