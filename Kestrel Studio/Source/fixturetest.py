"""Look for actual clearance at spring wire and pin, inspect motor alongside a fittings stage."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from weatherkit import *
import bmesh,safetywire,airside
from mathutils.bvhtree import BVHTree
def part(func,key):
 a=Batch();func(a,0)
 d=a.make(key)
 obj=bmesh.new();obj.from_mesh(d);obj.normal_update()
 closed=all(e.is_manifold and e.is_contiguous for e in obj.edges)
 solid=obj.calc_volume(signed=True)
 obj.free()
 d.calc_loop_triangles()
 F=[list(t.vertices) for t in d.loop_triangles]
 tr=BVHTree.FromPolygons(a.V,F,all_triangles=True)
 hits=[(j,k) for j,k in tr.overlap(tr) if j<k and not set(F[j])&set(F[k])]
 print(key,'closed',closed,'volume',solid,'self',len(hits),flush=True)
 assert closed and solid>0 and len(hits)==0
 return tr
pin=part(lambda a,h:safetywire.drill(a,h,zn),'Cross bore')
key=part(safetywire.cotter,'Safety key')
print('Clearance',len(pin.overlap(key)),flush=True);assert not pin.overlap(key)
for group in [airside.plugfan(),airside.house()]:
 print('Air side',[(label,len(m.polygons)) for m,label,w in group],flush=True)

