"""Waxed linen stitches sunk into the saddle leather on the visitor's holdall."""
from devicefit import *
from relief import which,points
from mathutils import geometry
import bmesh
thread=mat('25  |  Baggage   •   flax',(.417,.321,.216),.716,0,.02,stock='clothTape',span=.0211,bump=.000016,amp=.183,polish=.036,fine=True)
cross=mat('25  |  Baggage   •   twist',(.314,.241,.165),.648,.0,.012,stock='clothTape',span=.0139,bump=.000012,amp=.131,fine=True)
seam=mat('25  |  Baggage   •   welt',(.041,.016,.008),.568,0.,.012,stock='rubber',span=.218,bump=.000066,amp=.135)
def tube(a,path,d,mt,n=7):
 start=len(a.V);Y=Vector((0,1,0));X0=Vector((1,0,0))
 for j,p in enumerate(path):
  t=(path[min(j+1,len(path)-1)]-path[max(j-1,0)]).normalized()
  y=t.cross(X0).normalized();x=y.cross(t)
  for k in range(n):
   ang=2*pi*k/n
   a.V.append(tuple(p+d*(cos(ang)*x+sin(ang)*y)))
  if j==0:a.face(tuple(reversed(range(start,start+n))),mt)
  else:
   k=start+(j-1)*n
   for i in range(n):
    q=k+(i+1)%n
    a.face((k+i,q,q+n,k+n+i),mt,smooth=True)
 a.face(tuple(range(len(a.V)-n,len(a.V))),mt)
def restitch(c,it,o,reg):
 from math import pi
 # Replace the original 50 pale bars. Identify only the two isolated rows on the tag.
 d=o.data;xyz=(points(d)-np.asarray(local(it['center'])))@np.array(basis(it))
 sel=which(d,'abs')&(abs(abs(xyz[:,0])-.034)<.00034)&(abs(xyz[:,1]+.00044)<.000055)&(abs(xyz[:,2])<.07)
 print('Canvas painted seam vertices',sel.sum(),flush=True)
 assert sel.sum()==200
 bm=bmesh.new();bm.from_mesh(d);bm.verts.ensure_lookup_table()
 verts=[bm.verts[int(j)] for j in np.nonzero(sel)[0]]
 assert all(len(v.link_faces)<=2 for v in verts)
 bmesh.ops.delete(bm,geom=verts,context='VERTS');bm.to_mesh(d);bm.free();d.update()
 a=Batch();r=random.Random(9187)
 for row,x0,y,base,count,step in [(0,.03121,-.0022,-.047,23,.00411),(1,.03541,.0002,-.0511,25,.00454)]:
  for sg in sides:
   x=sg*x0
   for j in range(count):
    z=base+step*j
    a.cyl(x,y-.000011,z,.000521,.000086,seam,'y',18,.000021)
   for j in range(count-1):
    off=r.uniform(-.00009,.00013);phi=r.uniform(-pi,pi)
    ps1=[];ps2=[]
    for k in range(47):
     t=k/46;u=t*t*(3-2*t)
     ang=phi+t*pi*6.17
     hang=.000091+.000059*sin(t*pi)-.00049*(abs(2*t-1)**6)
     xx=x+sg*(t-.5)*.000221+off*math.sin(t*pi)
     p=Vector((xx,y-hang,base+(j+u)*step))
     v=.000118*Vector((cos(ang),sin(ang),-.266*cos(ang)))
     ps1.append(p+v);ps2.append(p-v)
    tube(a,ps1,.000152,thread)
    tube(a,ps2,.000133,cross)
 mount_part(c,it,a.make('Baggage   /   waxed through-stitch'),reg)

