"""Close the measured lost seat between the upper blade and the post on both landings.

The upper hinge plate is 17 mm higher than the crown. Raise the two top rings as
a unit to retain their real chamfer and the full reach of the untouched pintle.
"""
from pathlib import Path
import numpy as np
import re,sys
import bpy as b
def apply(scene):
 out={}
 for o in scene.objects:
  tt=re.fullmatch(r'Landing ([EW])   /   Guard rails(?:\.\d+)?',o.name)
  if not tt:continue
  hand=tt[1]; s=1 if hand=='E' else -1
  base={'E':10.071,'W':13.764}[hand]
  posts=o.data
  a=np.empty((len(posts.vertices),3),'f');posts.vertices.foreach_get('co',a.ravel())
  x,y,z=a.astype(float).T
  r=np.hypot(x-s*.404,y-.341)
  pick=lambda u,v:(abs(r-u)<.000006)&(abs(z-base-v)<.000006)
  cap=pick(.0224,1.0795)
  seat=pick(.0256,1.0763)
  if cap.sum()==0:
   assert pick(.0224,1.0965).sum()==18 and pick(.0256,1.0933).sum()==18, (o.name,base,o.parent.name,len(a),np.unique(np.round(z[r<.026],4)))
   out[o.name]=0
   continue
  assert cap.sum()==18 and seat.sum()==18,(o.name,cap.sum(),seat.sum())
  plate,=[x for x in o.parent.children if x.name.startswith('Landing '+hand+'   /   Jamb stops')]
  verts=np.array([v.co[:] for v in plate.data.vertices])
  target=base+1.048+.057-.017/2
  plane=(abs(verts[:,2]-target)<.000006)&(abs(verts[:,0]-.374*s)<.046)&(abs(verts[:,1]-.341)<.016)
  assert plane.sum()>=4, (plate.name,plane.sum())
  dest=float(np.median(verts[plane,2]))
  assert abs(dest-z[cap].mean()-.017)<.000006
  a[cap|seat,2]+=np.float32(dest-z[cap].mean())
  a[cap,2]=dest
  assert np.all(abs(a[cap,2]-dest)<.000003)
  posts.vertices.foreach_set('co',a.ravel());posts.update()
  o['hinge_plate_seat_mm']=17.
  out[o.name]=int((cap|seat).sum())
 assert len(out)==2, (scene.name,out)
 print('POST SEATS',scene.name,out,flush=True)
 return out
if __name__=='__main__':
 sys.path.insert(0,str(Path(__file__).resolve().parent))
 scene=b.context.scene
 apply(scene);assert sum(apply(scene).values())==0
 b.context.view_layer.update()
 import stilecheck
