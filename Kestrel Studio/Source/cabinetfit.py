"""Record installed rack service clearance, cloth lofts, contacts with existing cabinet bodies.
Uses evaluated surfaces in local room coordinates for numerical stability."""
import bpy as b, numpy as np,sys,json,collections
from mathutils.bvhtree import BVHTree
from pathlib import Path
from functools import lru_cache
s=b.context.scene;home=Path(__file__).resolve().parents[1]
import os
short=os.getenv('K_FIRST','')
out=home/'01 Audit'/'Mechanisms';out.mkdir(parents=True,exist_ok=True)
report=dict(garment=[],intersections=[],panelDistance=[])
def geometry(m):
 v=np.empty(len(m.vertices)*3,'f');m.vertices.foreach_get('co',v)
 m.calc_loop_triangles();f=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('vertices',f)
 return v.reshape(-1,3).astype(np.float64),f.reshape(-1,3)
def tree(v,f):return BVHTree.FromPolygons(v,f,all_triangles=True)
def shells(o):
 v,F=geometry(o.data);start=0
 # Main shell, symmetric double band, lining, symmetric double band, fly, tag
 slices=[(84,160)]+[(9,135)]*4+[(84,160)]+[(9,135)]*4+[(8,169),(9,18)]
 checks=[]
 for i,(n,l) in enumerate(slices):
  end=start+2*(n+1)*(l+1)
  f=F[(F[:,0]>=start)&(F[:,0]<end)]-start
  assert len(f)==4*(n*l+n+l)
  tr=tree(v[start:end],f)
  pairs=np.array(tr.overlap(tr),dtype=np.int32).reshape(-1,2)
  pairs=pairs[pairs[:,0]<pairs[:,1]]
  viol=pairs[~(f[pairs[:,0],:,None]==f[pairs[:,1],None,:]).any(axis=(1,2))]
  checks.append(dict(index=i,self=len(viol),hits={j:len(x) for j,t in enumerate(trees) if (x:=t.overlap(tr))}))
  trees.append(tr);start=end
 assert end==len(v)
 print('Cloth checks',checks,flush=True);report['garment']=checks
def bounds(o):
 xyz=np.asarray(o.bound_box);M=np.asarray(o.matrix_world);v=xyz@M[:3,:3].T+M[:3,3]
 return v.min(0),v.max(0)
trees=[]
details=set()
for o in s.objects:
 if not short and o.name.startswith('Held for collection   /   Folded'):shells(o)
candidates=[o for o in s.objects if o.type in ('MESH','CURVE') and not o.hide_render and not o.get('bough_count') and not o.get('patch_count') and all(q not in o.name for q in ['Marine layer','Weather   /','Wind driven'])]
boxes=np.asarray([bounds(o) for o in candidates])
graph=b.context.evaluated_depsgraph_get()
@lru_cache(maxsize=48)
def build(o):
 e=o.evaluated_get(graph);m=e.to_mesh()
 if not m.polygons:e.to_mesh_clear();return None
 v,f=geometry(m);M=np.asarray(e.matrix_world)
 co=v@M[:3,:3].T+M[:3,3];tr=tree(co,f)
 idx=np.empty(len(f),'i');m.loop_triangles.foreach_get('material_index',idx)
 names=[u.name if u else 'none' for u in m.materials]
 e.to_mesh_clear()
 return (tr,co,f,idx,names)
prefix=('Cabinet   /   air slots','Cabinet   /   return edges','Rectifier   /','Stator   /   Bearing','Air inlet   /   task','Air inlet   /   sockets','Air inlet   /   circuit','Held for collection')
counts=collections.Counter();installs=collections.Counter();panels=[]
for i,o in enumerate(candidates):
 kind=next((p for p in prefix if o.name.startswith(p)),None)
 if not kind:continue
 key=(kind,round(o.dimensions.length,3))
 if short and key in details:continue
 details.add(key)
 tr=build(o);installs[kind]+=1
 for j in np.where(np.all((boxes[:,0,:]<boxes[i,1,:]) & (boxes[:,1,:]>boxes[i,0,:]),axis=1))[0]:
  target=candidates[j]
  if j==i or (o.parent and o.parent==target.parent):continue
  if target.name.startswith(prefix) and i>j:continue
  if o.name.startswith('Cabinet   /   ') and target.name.startswith('Cabinet   /   ') and np.linalg.norm(boxes[i].mean(0)-boxes[j].mean(0))<.006:continue
  if o.name.startswith('Rectifier   /') and target.name.startswith('Rectifier   /') and np.linalg.norm(np.asarray(o.matrix_world.translation)-np.asarray(target.matrix_world.translation))<.001:continue
  counts[kind]+=1
  dest=build(target)
  if tr is None or dest is None:continue
  x=tr[0].overlap(dest[0])
  if x and short:
   L=np.asarray(x)
   for data,ls,op in [(tr,L[:,0],'ADD'),(dest,L[:,1],'OLD')]:
    M=np.asarray(o.matrix_world.inverted())
    print(op,o.name,target.name,len(x),flush=True)
    for u in sorted(set(data[3][ls])):
     indices=ls[data[3][ls]==u]
     w=data[1][data[2][indices].ravel()]@M[:3,:3].T+M[:3,3]
     print(data[4][u][-36:],len(indices),(w.min(0)*1000).round(3),(w.max(0)*1000).round(3),flush=True)
  if x:report['intersections'].append([o.name,target.name,len(x),[round(float(y),5) for y in o.matrix_world.translation]])
 if o.name.startswith('Cabinet   /   air slots'):panels.append(i)
for i in panels:
 for j in panels:
  if i>=j:continue
  sep=np.maximum(boxes[i,0]-boxes[j,1],boxes[j,0]-boxes[i,1])
  if sep.max()<.044:report['panelDistance'].append([candidates[i].name,candidates[j].name,float(sep.max())])
print('Counts',installs,'Teams',sum(counts.values()),'contacts',len(report['intersections']),flush=True)
report.update(installs=dict(installs),tests=dict(counts))
(out/(sys.argv[-1]+'-cabinet.json')).write_text(json.dumps(report,indent=1,ensure_ascii=False))

