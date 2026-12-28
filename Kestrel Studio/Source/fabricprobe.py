"""Isolated test of the garment surfaces, with original fabrication equations and topology."""
from pathlib import Path
import bpy as b, numpy as np,math,sys
from math import sin,cos,exp,pi
from mathutils import Vector
from mathutils.bvhtree import BVHTree
code=(Path(__file__).parent/'vest.py').read_text()
code=code[code.index('def fabric('):code.index('def make(')]
exec(code)
class Canvas:
 def __init__(self):
  self.V=[];self.F=[]
 def face(self,face,*args,**kwargs):self.F.append(face)
trees=[]
for f in range(2):
 a=Canvas()
 bind(a,84,160,lambda x,t,v:fabric(f,x*2.-1.,t,v),None)
 d=b.data.meshes.new('Panel');d.from_pydata(a.V,[],a.F)
 d.calc_loop_triangles();F=np.empty(len(d.loop_triangles)*3,'i');d.loop_triangles.foreach_get('vertices',F)
 F=F.reshape(-1,3);tr=BVHTree.FromPolygons(a.V,F,all_triangles=True)
 pairs=np.array(tr.overlap(tr),dtype=np.int32).reshape(-1,2)
 pairs=pairs[pairs[:,0]<pairs[:,1]]
 viol=pairs[~(F[pairs[:,0],:,None]==F[pairs[:,1],None,:]).any(axis=(1,2))]
 print('Loft',f,len(viol),'traversals',len(trees[0].overlap(tr)) if f else 0)
 if len(viol):
  ix=F[viol].ravel()
  print('Lining',np.mean(ix<85*161),'forward vertices',(ix%85).min(),(ix%85).max(),'fold',(ix//85%161).min(),(ix//85%161).max())
 trees.append(tr)

