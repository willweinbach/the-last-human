"""Grown-on sealing flange for each lamp and the moulded data band above the tyre bead."""
from weatherkit import *
from mathutils.bvhtree import BVHTree
def index(cap):
 return BVHTree.FromPolygons(cap.V,cap.F)
def apron(batch,loc,body):
 v=(loc(0,-1)-loc()).normalized()
 def contour(w,h,r):
  n=31
  for j,(sx,sz) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
   for k in range(n+1):
    a=(j+k/n)*pi/2
    yield sx*(w/2-r)+r*cos(a),sz*(h/2-r)+r*sin(a)
   for k in range(1,34):
    a0=(j+1)*pi/2
    x0=sx*(w/2-r)+r*cos(a0);z0=sz*(h/2-r)+r*sin(a0)
    x1=-sx*(w/2-r)+r*cos(a0) if not j%2 else x0
    z1=-sz*(h/2-r)+r*sin(a0) if j%2 else z0
    yield x0+(x1-x0)*k/34,z0+(z1-z0)*k/34
 def contact(u,w):
  q=loc(u,.132,w)
  search=Vector((0,-1,0))
  p=q-.235*search
  pt,_,_,d=carrier.ray_cast(p,search,1.5)
  if pt is None:raise RuntimeError(('Out of wing',p,u,w))
  return pt
 profile=[(.468,.383,.105,-.006,0),(.468,.383,.105,.0011,0),(.466,.381,.105,.0032,0),
          (.462,.377,.102,.0047,.011),(.456,.371,.097,.0051,.062),(.451,.366,.095,.001,.928),
          (.447,.363,.094,.002,1),(.434,.352,.094,.002,1),(.425,.341,.092,.001,.935),(.419,.336,.09,0,.05),(.418,.334,.089,-.005,0)]
 start=len(batch.V)
 for k,(width,height,r,d,weight) in enumerate(profile):
  xs=list(contour(width,height,r));n=len(xs)
  for u,w in xs:
   point=contact(u,w).lerp(loc(u,.132,w),weight)-d*v
   batch.V.append(tuple(point))
  a=start+k*n;b=start+(k+1)%len(profile)*n
  for m in range(n):
   j=(m+1)%n
   batch.face((a+m,b+m,b+j,a+j),gasket if k<=2 or k>=5 else body,smooth=True)
def sidewall(c,base):
 import bmesh
 # The flanks are 96-sided, with an annular moulding seat on a 3:8 draft near the bead.
 # Each character is solid, bent into the tyre and tilted to follow that draft.
 labels=[
  ('D I S T R I C T   /   C V   4 2',1.5708,.239,.0252,1,2),
  ('235/75 R16C    121/119 R',-1.5708,.238,.0235,-1,0),
  ('M + S',.002,.238,.0227,1,2),('LT   16',3.139,.238,.0201,1,2),
  ('RADIAL   /   TUBELESS',1.571,.269,.0137,1,1),
  ('MAX.   LOAD   SINGLE   1450   kg',-1.569,.269,.0121,-1,1),
  ('4 PLIES  •  STEEL BELTED',.001,.27,.0128,1,0),
  ('MOULD   723   •   10366',pi,.269,.0108,1,0)]
 stamp=mat('16  |  Sidewall   •   mould relief',(.031,.032,.032),.485,.017,.187,stock='rubberWear',span=.119,bump=.000016,amp=.217,fine=True)
 a=Batch();marks=[]
 for text,angle,r,ht,read,k in labels:
  o=lettering(c,text,(0,0,0),ht,stamp,k,thick=.00187,rot=(0,0,0),spacing=1.033)
  marks.append((o,angle,r,read))
 graph=b.context.evaluated_depsgraph_get()
 for o,angle,r,read in marks:
  bm=bmesh.new();evaluated=o.evaluated_get(graph);bm.from_mesh(evaluated.to_mesh());evaluated.to_mesh_clear();bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=1.5e-6)
  bm.verts.index_update();off=len(a.V)
  for vert in bm.verts:
   u,v,w=vert.co
   theta=angle-read*u/r
   rad=r+read*v
   if rad<.256:x=.097+(rad-.224)*(.012/.032)
   else:x=.109+(rad-.256)*(.007/.032)
   x+=.000176+w
   a.V.append((x,rad*cos(theta),rad*sin(theta)))
  for face in bm.faces:a.face(tuple(off+k.index for k in face.verts),stamp)
  bm.free();b.data.objects.remove(o,do_unlink=True)
 for k in range(24):
  theta=k*2*pi/24
  if k%6 in [2,3,4]:
   for j in range(8):
    t=theta-.099+.024*j
    v=(.102,.24*cos(t),.24*sin(t))
    spin=Matrix.Rotation(t,3,'X')@Matrix.Rotation(-.348,3,'Z')
    a.box(*v,.0037,.018,.00092,stamp,spin)
 d=a.make('CV 42   /   information band')
 for s in sides:
  for j,y in enumerate((-1.678,1.675)):
   ang=((-1 if s>0 else 1)*(.149+1.19*j)+(.067 if s==1 else -.837))
   o=link(c,'CV 42   /   load, construction and pattern',d,(s*.92,y,.375),Matrix.Rotation(0 if s>0 else pi,3,'Z').to_euler(),base)
   o.rotation_euler.x=ang
