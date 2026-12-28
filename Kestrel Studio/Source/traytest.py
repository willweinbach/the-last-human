"""Check the leaning rain gear against actual evaluated surfaces and the adjacent crooks."""
import sys,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
os.environ['K_REVISIT']='1'
from mill import *
from mathutils.bvhtree import BVHTree
def solid(o,graph):
 e=o.evaluated_get(graph);m=e.to_mesh()
 pts=np.empty(len(m.vertices)*3,'f');m.vertices.foreach_get('co',pts)
 v=pts.reshape((-1,3))@np.array(o.matrix_world.to_3x3()).T+np.array(o.matrix_world.translation)
 f=[p.vertices[:] for p in m.polygons]
 e.to_mesh_clear()
 return v,f,BVHTree.FromPolygons(v,f)
def evaluate():
 from stormwear import orig,base
 b.context.view_layer.update()
 g=b.context.evaluated_depsgraph_get()
 groups=[];cross=0
 for o in sorted(s.objects,key=lambda o:o.name):
  if o.name.startswith('Stand   /   cane'):
   main=[]
   for child in sorted(o.children,key=lambda o:o.name):
    v,f,t=solid(child,g);main.append((child.name,v,t))
    if child.get('tailoring'):
     # Non-neighbouring triangles should never intersect on a sewn surface.
     clash=[(i,j) for i,j in t.overlap(t) if i<j and not set(f[i]).intersection(f[j])]
     def ij(p):return (p//216,p%216)
     if clash:
      from collections import Counter
      print(Counter(j//216 for i,j in clash).most_common(15))
     print('Panel self-test',o.name,len(clash),'hits',[(ij(i),ij(j)) for i,j in clash[:4]])
     cross+=len(clash)
   groups.append(main)
 assert len(groups)==3
 check=['dry_iron.001','dry_rubber.001','dry_graphite.004','dry_alum.002']+[o.name for o in s.objects if o.name in ('Stand   /   rubber wells','Stand   /   flanges')]
 for k in check:
  _,_,t=solid(D.objects[k] if 'Stand' in k else orig(k),g)
  for j,main in enumerate(groups):
   print(j+1,k,*[(name,len(h)) for name,v,a in main if (h:=a.overlap(t))])
 for j,main in enumerate(groups):
  for p in groups[:j]:
   for name,v,t in main:
    for nn,vv,tt in p:
     hits=t.overlap(tt)
     if hits:print('Cross contact',j+1,name,nn,len(hits))
     cross+=len(hits)
  points=np.concatenate([q[1] for q in main])-np.array(base)
  print('Cane',j+1,'nadir',round(points[:,2].min(),6),'extents',points.min(0).round(4),points.max(0).round(4))
 print('Intra- and inter-panel crossings',cross,flush=True)
 return cross
if __name__=='__main__':assert not evaluate()

