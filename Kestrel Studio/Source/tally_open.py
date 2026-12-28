"""Boundaries of the existing local surface pieces, grouped by construction."""
import bpy as b,sys,json,numpy as np,collections
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from manifold import *
src='Meet37 Approach'
d=home/'01 Audit'/'Surface reports'
r=json.loads((d/(src+' boundary.json')).read_text())
keys=[q['mesh'] for q in r['meshes'] if q['kind']=='boundary' and not q['mesh'].startswith('Rain')]
with b.data.libraries.load(str(home/'02 Stages/Approach v037.blend'),link=False) as (f,g):
 g.meshes=[m for m in f.meshes if m in keys]
totals={}
for m in g.meshes:
 counter=totals.setdefault(m.name.split('.0')[0],collections.Counter())
 fpart,lab,epart,bad,wrong,free,rev,vol=shape(m)[1]
 xyz=attr(m.vertices,'co',3,np.float32)
 deg=np.bincount(attr(m.loops,'edge_index'))
 edges=attr(m.edges,'vertices',2)
 for a in np.where(free)[0]:
  sel=lab==a;v=xyz[sel];q=edges[(epart==a)&(deg==1)]
  remap=islands(len(m.vertices),q)
  n=len(np.unique(remap[q[:,0]]))
  counter[(len(v),int((fpart==a).sum()),len(q),n,m.has_custom_normals)]+=1
for name,count in totals.items():print(name,dict(count),flush=True)

