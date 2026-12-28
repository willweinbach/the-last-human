"""Check the installed lighting against the rest of the hard scenery and planted woody stems.
Does not treat roots embedded in soil, floor contact or the mist as a collision."""
import bpy as b, numpy as np,sys,json,collections
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
s=b.context.scene;home=Path(__file__).resolve().parents[1]
skip=('Watershed · bank','Apron · painted lanes and drainage · asphalt','Marine layer','Rain in','Wind driven','Return air ·','Cooling ·','Ground   /','Swale   /   planted','Watershed   /   headwalls','Basin   /   apron')
def measure(o):
 xyz=np.asarray(o.bound_box);M=np.asarray(o.matrix_world);v=xyz@M[:3,:3].T+M[:3,3]
 return v.min(0),v.max(0)
candidates=[o for o in s.objects if o.type in ('MESH','CURVE') and not o.hide_render and not o.name.startswith(skip) and not o.get('bough_count') and not o.get('patch_count')]
boxes=np.asarray([measure(o) for o in candidates])
graph=b.context.evaluated_depsgraph_get()
from functools import lru_cache
@lru_cache(maxsize=63)
def build(o):
 e=o.evaluated_get(graph);m=e.to_mesh()
 if not m.polygons:e.to_mesh_clear();return None
 v=np.empty(len(m.vertices)*3,'f');m.vertices.foreach_get('co',v);M=np.asarray(e.matrix_world)
 m.calc_loop_triangles();f=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('vertices',f)
 tr=BVHTree.FromPolygons(v.reshape(-1,3)@M[:3,:3].T+M[:3,3],f.reshape(-1,3),all_triangles=True);e.to_mesh_clear()
 return tr
tests=collections.Counter();out=[]
keys=('Approach   /   luminaire','Perimeter   /   wash','Flood   /','Safety   /','Track   /','Trunk   /   service lamp','Fan service   /')
if __import__('os').getenv('K_TASKLIGHT'):keys=keys[-2:]
for i,o in enumerate(candidates):
 if not o.parent or not o.parent.name.startswith(keys):continue
 tr=build(o)
 for j in np.where(np.all((boxes[:,0,:]<boxes[i,1,:]) & (boxes[:,1,:]>boxes[i,0,:]),axis=1))[0]:
  target=candidates[j]
  if o.parent==target.parent:continue
  tests[o.parent.name]+=1
  dest=build(target)
  if tr is None or dest is None:continue
  x=tr.overlap(dest)
  if x:
   row=[o.parent.name,o.name,target.name,len(x),[round(float(y),4) for y in o.parent.matrix_world.translation]]
   print(row,flush=True);out.append(row)
print(len(tests),'sites',sum(tests.values()),'tests',len(out),'positive')
(home/'01 Audit'/'Branch study'/(sys.argv[-1]+'-columns.json')).write_text(json.dumps([dict(tests),out],ensure_ascii=False,indent=1))

