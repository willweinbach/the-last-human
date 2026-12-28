"""Isolate manufactured parts of the seamless world-space export. Original UV loops retained."""
import bpy as b, bmesh, numpy as np
from mathutils import Vector
def locate(o,fn,remove=True):
 bm=bmesh.new();bm.from_mesh(o.data)
 for vert in bm.verts:vert.tag=False
 kill=[]
 for v in bm.verts:
  if v.tag:continue
  v.tag=True;q=[v]
  for start in q:
   for e in start.link_edges:
    p=e.other_vert(start)
    if not p.tag:q.append(p);p.tag=True
  pts=np.array([u.co for u in q]);mn=pts.min(0);mx=pts.max(0)
  if fn(.5*(mn+mx),mx-mn,q) and remove:kill.extend(q)
 if kill:
  bmesh.ops.delete(bm,geom=kill,context='VERTS')
  if len(bm.verts):bm.to_mesh(o.data)
  else:print('Reassign all geometry',o.name);o['reuse_shell']=True
 bm.free()
 return len(kill)
def absorb(c,meshes):
 # Give original scene IDs to the replacement assemblies if an old batch was entirely replaced.
 old=[o for o in b.data.objects if o.get('reuse_shell')]
 assert len(meshes)>=len(old),(len(old),len(meshes))
 from mill import move
 for o,new in zip(old,meshes):
  o.data=new.data;o.modifiers.clear();o.parent=new.parent;o.matrix_local=new.matrix_local.copy();o.location=new.location;o.rotation_euler=new.rotation_euler;o.scale=new.scale
  for m in new.modifiers:
   if m.type=='BEVEL':
    from mill import edge
    edge(o,m.width,m.segments)
  o['refit']=new.name;move(c,o);b.data.objects.remove(new,do_unlink=True);del o['reuse_shell']
if __name__=='__main__':
 import sys
 for o in list(b.context.scene.objects):
  if not o.type=='MESH' or not any(w in o.name for w in sys.argv[sys.argv.index('--')+1:]):continue
  def record(pt,d,q):
   if abs(pt[0])<2.2:print(o.name.split(' · ')[-1],tuple(round(float(x),4) for x in pt),tuple(round(float(x),4) for x in d),len(q))
  locate(o,record,False)
