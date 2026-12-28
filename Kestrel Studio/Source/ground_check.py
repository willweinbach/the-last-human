"""Layer probes at public edge and grove. Existing below-grade overlaps matter only if visible above the open earth."""
import bpy as b
import numpy as np
import json,sys
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
s=b.context.scene;out=Path(__file__).resolve().parents[1]/'01 Audit'/'Branch study';tag=sys.argv[-1]
items=[]
for o in s.objects:
 if o.type!='MESH' or o.hide_render or any(c.hide_render for c in o.users_collection) or not o.data.polygons:continue
 low,high=np.array([o.matrix_world@Vector(t) for t in o.bound_box]).min(0),np.array([o.matrix_world@Vector(t) for t in o.bound_box]).max(0)
 if low[2]>1.5 or high[2]<-.29 or np.prod((high-low)[:2])<42.:continue
 if o.name.startswith(('Rain','Return air','Wind','Douglas','Marine','Mist','Bend','Notch','Ridge','Cooling','Slant','Storm')):continue
 items.append((o,low,high))
def probe(x,y,allmeshes,alt=1.501):
 hits=[]
 for u,o,low,high in allmeshes:
  if (low[0]-.01<=x<=high[0]+.01 and low[1]-.01<=y<=high[1]+.01):
   point=Vector((x,y,alt));result=u.ray_cast(point,Vector((0,0,-1)),4.)
   if result[0] is not None:
    pt,n,f,d=result;hits.append((round(pt.z,4),o.name,o.data.materials[o.data.polygons[f].material_index].name if o.data.materials else ''))
 return sorted(hits,reverse=True)
bodies=[(BVHTree.FromPolygons([o.matrix_world@v.co for v in o.data.vertices],[tuple(f.vertices) for f in o.data.polygons]),o,low,high) for o,low,high in items]
print('LAYERS',len(items),flush=True)
tops={}
for x,y in [(-41.18,7.17),(-41.53,7.38),(-34.16,3.81),(-34.98,4.1),(-34.8,4.3),(-35.3,5.8),(-36.08,6.69),(-17,49.17),(-17,50.52),(-32.77,-20.315),(36.64,-28.46),(37.44,-22),(38.94,-12)]:
 print(x,y,probe(x,y,bodies)[:3],flush=True)
for o in s.objects:
 if o.type!='MESH' or 'bark and leaders' not in o.data.name:continue
 x,y,z=o.matrix_world.translation;pv=probe(x,y,bodies,z+1.866)
 tops[o.name]=dict(origin=[x,y,z],surface=pv)
print('Other coverings',sum(1 for v in tops.values() if v['surface'] and 'forestfloor' not in v['surface'][0][-1] and 'Cascades' not in v['surface'][0][-1]))
(out/(tag+' ground.json')).write_text(json.dumps(dict(apron=[(o.name,low.tolist(),high.tolist()) for o,low,high in items],trees=tops),indent=1))

