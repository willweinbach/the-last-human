from pathlib import Path
import bpy as b,sys
import numpy as np
from mathutils import Vector
base=Path(__file__).resolve().parents[1]
s=b.context.scene
for key in ('bark','forestfloor','fir','moss','fern'):
 m=b.data.materials['EXT · '+key];tree=m.node_tree
 print(key,[(n.type,n.image.name if n.type=='TEX_IMAGE' else n.label) for n in tree.nodes if n.type in ('TEX_IMAGE','TEX_NOISE','BSDF_PRINCIPLED','TEX_COORD')])
firs=[]
for ob in s.objects:
 if ob.type=='MESH' and ('leaders' in ob.data.name or ob.get('bough_count')):
  if not ob.get('bough_count'):firs.append([ob.name,*[round(k,4) for k in ob.matrix_world.translation],round(ob.scale.z,4)])
print('Actual trunks',len(firs))
import json
(base/'Work/trees.json').write_text(json.dumps(firs))
for x,y in [(-40.19,7.873),(-35.841,57.7),(-17.58,51.428)]:
 print('At',x,y,sorted(firs,key=lambda t:(t[1]-x)**2+(t[2]-y)**2)[:2])
ctl=[o for o in s.objects if o.get('bough_count')]
def verify(full):
 for o in ctl:
  m=o.modifiers[0];sw=next(i for i in m.node_group.interface.items_tree if i.name=='Needles in viewport');getattr(m.properties.inputs,sw.identifier).value=full
  o.update_tag()
 b.context.view_layer.update()
 dep=b.context.evaluated_depsgraph_get()
 from collections import Counter
 branches=Counter()
 for d in dep.object_instances:
  if d.is_instance and d.object and d.object.get('nursery'):branches[d.object['nursery']]+=1
 print('Choice',full,dict(branches),flush=True)
 assert branches['Full' if full else 'Guide']==sum(o['bough_count'] for o in ctl)
verify(False)
verify(True)
