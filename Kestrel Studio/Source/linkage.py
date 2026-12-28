"""Evaluate the closer arms in the live dependency graph. The strike case, casing and door are real meshes."""
import bpy as b,sys,os,json,numpy as np
from pathlib import Path
from mathutils import Matrix,Vector
from math import radians
from mathutils.bvhtree import BVHTree
home=Path(__file__).resolve().parents[1]
s=next(q for q in b.data.scenes if any(o.get('fire_door') for o in q.objects))
b.context.window.scene=s
D=s.objects
level=os.getenv('K_LANDING','Upper')
leaf=next(o for o in D if o.get('fire_door') and o.get('landing','Upper')==level);root=leaf.parent
def relative(name):
 def reach(o):
  while o:
   if o.name.startswith('Port   /   '):return o
   o=o.parent
 return next(x for x in root.children_recursive if x.name.split('.')[0]==name and reach(x)==leaf.parent)
p=relative('Closer   /   moving spindle');joint=relative('Closer   /   knee');fixed=relative('Closer   /   shoe');holders=[relative('Closer   /   bearing 1'),relative('Closer   /   bearing 2')]
def geo(o):
 return o.type in ['MESH','CURVE','FONT'] and not o.hide_render
def geom(o,g):
 e=o.evaluated_get(g)
 a=e.to_mesh();v=np.empty(len(a.vertices)*3,'f');a.vertices.foreach_get('co',v)
 a.calc_loop_triangles();t=np.empty(len(a.loop_triangles)*3,'i');a.loop_triangles.foreach_get('vertices',t)
 e.to_mesh_clear()
 return v.reshape(-1,3).astype('d'),t.reshape(-1,3)
def mat(o):return np.asarray(o.matrix_world)
def transform(v,m):return v@m[:3,:3].T+m[:3,3]
def form(o,v,t):return BVHTree.FromPolygons(transform(v,mat(o)),t,all_triangles=True)
g=b.context.evaluated_depsgraph_get()
moving={o:parent for parent in (leaf,holders[0],holders[1],joint) for o in parent.children_recursive if geo(o)}
points={o:geom(o,g) for o in moving}
ext={}
for o in D:
 if o in moving or not geo(o):continue
 v=transform(np.asarray(o.bound_box),mat(o))
 bounds=np.array([root.matrix_world@Vector((x,y,z)) for x in [-.736,.759] for y in [-.661,1.284] for z in [-.05,2.526]])
 lo=bounds.min(0);hi=bounds.max(0)
 if np.any(v.max(0)<lo) or np.any(v.min(0)>hi):continue
 a,t=geom(o,g);world=transform(a,mat(o))
 tri=world[t];use=np.all((tri.max(1)>=lo)&(tri.min(1)<=hi),1)
 if np.any(use):ext[o]=BVHTree.FromPolygons(world,t[use],all_triangles=True)
print('FIXED',len(ext),[o.name for o in ext],flush=True)
bad={};error=[];poses=[]
N=94;keypins=('Closer   /   main arm','Closer   /   forearm','Closer   /   centre pin')
for i in range(N+1):
 leaf.rotation_euler.z=radians(leaf['max_angle']*i/N);b.context.view_layer.update()
 bone=[(obj.matrix_world@Vector((.34,0,0))-joint.matrix_world.translation).length for obj in holders]
 design=((leaf.matrix_world@Vector((-.193,-.186,2.217)))-p.matrix_world.translation).length
 error.extend(bone+[design])
 poses.append(dict(angle=round(leaf['max_angle']*i/N,2),pin=list(p.matrix_world.translation),knee=list(joint.matrix_world.translation),axis_error_m=design,difference_m=bone))
 comparing=ext.copy()
 for o,origin in moving.items():
  ov,ot=points[o];t=form(o,ov,ot)
  for w,q in comparing.items():
   if moving.get(w)==origin:continue
   contacts=t.overlap(q)
   if not contacts:continue
   key=o.name+' > '+w.name
   data=bad.setdefault(key,dict(angles=[],peak=0))
   data['angles'].append(i)
   if len(contacts)>data['peak']:
    data['peak']=len(contacts)
    idx=np.array(contacts)
    first=transform(ov,mat(o))[ot[idx[:,0]]]
    v=np.median(first.reshape((-1,3)),axis=0);data['local']=np.around(np.asarray(root.matrix_world.inverted()@Vector(v)),5).tolist()
  comparing[o]=t
print('MAXIMUM LINKAGE ERROR AT PINS',max(error),'m')
for k,d in bad.items():print(k,len(d['angles']),d['angles'][:2],d['angles'][-2:],d['local'])
summary=dict(version=b.data.filepath,fixed=[o.name for o in ext],moving=[o.name for o in moving],max_error_m=max(error),contact=bad,poses=poses)
(home/'01 Audit'/'Mechanisms'/(sys.argv[-1]+(' lower' if level=='Lower' else '')+' linkage.json')).write_text(json.dumps(summary,indent=1,ensure_ascii=False))
