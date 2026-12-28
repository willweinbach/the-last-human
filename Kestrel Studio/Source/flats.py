"""Track broad panes for warped normals introduced by post-import solids."""
from pathlib import Path
import sys,bpy as b,numpy as np,json
base=Path(__file__).resolve().parents[1]
s=b.context.scene
b.context.view_layer.update()
dep=b.context.evaluated_depsgraph_get()
report={}
for o in s.objects:
 if o.get('domain')!='glass':continue
 e=o.evaluated_get(dep);m=e.data
 result=[]
 for f in m.polygons:
  if f.area<.004:continue
  l=[m.corner_normals[i].vector.dot(f.normal) for i in f.loop_indices]
  result.append([f.area,min(l),f.use_smooth])
 if not result:continue
 A=np.array(result);p=A[:,1].min();ang=np.rad2deg(np.arccos(np.clip(p,-1,1)));ix=o['batch']
 report[ix]=dict(name=o.name,raw=len(o.data.vertices),largest=float(A[:,0].max()),panels=len(A),bad=int((A[:,1]<.999).sum()),max_deviation=round(float(ang),4),area=float(A[:,0].sum()),material=[m.name for m in o.data.materials])
 if ang>5 or ix in [35,36,37,47]:print(ix,report[ix]['name'],round(float(ang),1),'°',report[ix]['bad'],'of',len(A),report[ix]['material'][:2])
(base/'01 Audit'/(sys.argv[-1]+' glazing.json')).write_text(json.dumps(report,ensure_ascii=False,indent=1))
