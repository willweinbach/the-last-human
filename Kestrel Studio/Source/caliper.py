"""Bench check of the glazed queue dividers after bevel evaluation."""
from pathlib import Path
import sys,bpy as b,numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parent))
path=Path(__file__).resolve().parents[1]/'02 Stages/Campus v002.blend'
with b.data.libraries.load(str(path)) as (src,dst):dst.objects=[n for n in src.objects if n.startswith('052   Intake · lane') and 'glass' in n]
o=dst.objects[0];s=b.context.scene;s.collection.objects.link(o)
def examine():
 b.context.view_layer.update()
 g=b.context.evaluated_depsgraph_get();m=o.evaluated_get(g).data
 print('D',m.has_custom_normals,[(a.name,a.domain) for a in m.attributes])
 faces=[]
 for f in m.polygons:
  if f.area<.004:continue
  l=[m.corner_normals[i].vector.dot(f.normal) for i in f.loop_indices]
  faces.append((round(f.area,4),tuple(round(x,3) for x in f.normal),round(min(l),5),f.use_smooth))
 print('F',len(faces),len([f for f in faces if f[2]<.99995]),sorted(faces,reverse=True)[:2],min(f[2] for f in faces))
examine()
d=o.data
d.polygons.foreach_set('use_smooth',np.zeros(len(d.polygons),'?'))
if d.has_custom_normals:
 d.normals_split_custom_set(np.zeros((len(d.loops),3),'f'))
d.update();examine()
sh=d.attributes.get('custom_normal')
if sh:d.attributes.remove(sh)
d.edges.foreach_set('use_edge_sharp',np.ones(len(d.edges),'?'))
d.update();examine()
norms=np.empty((len(d.loops),3),'f')
for f in d.polygons:norms[f.loop_start:f.loop_start+f.loop_total]=tuple(f.normal)
d.normals_split_custom_set(norms)
d.update();examine()
