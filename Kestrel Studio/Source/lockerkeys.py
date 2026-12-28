"""A bent coat hook, split service ring, two small jump rings and cut key blanks.
All in metres in the local frame of the open luggage compartment."""
from devicefit import *
from relief import points
import bmesh
from mathutils.bvhtree import BVHTree
patina=mat('25  |  Keys   •   touched brass',(.374,.191,.042),.343,.913,.053,stock='brassPull',span=.048,bump=.000039,amp=.31,polish=.183,fine=True)
silver=mat('25  |  Keys   •   nickel silver',(.441,.437,.411),.305,.934,.054,stock='machineSatin',span=.054,bump=.000019,amp=.213,polish=.136,anis=.317,fine=True)
heat=mat('25  |  Keys   •   inset enamel',(.038,.087,.101),.39,.183,.126,stock='vinyl',span=.019,bump=.000023,amp=.12,fine=True)
def sweep(a,curve,r,normal,m,n=16,loop=False):
 off=len(a.V);L=len(curve)
 for j,p in enumerate(curve):
  d0=curve[j-1] if loop or j else p
  d1=curve[(j+1)%L] if loop or j<L-1 else p
  T=((p-d0).normalized()+(d1-p).normalized()).normalized()
  V=T.cross(normal).normalized();U=V.cross(T)
  for i in range(n):
   t=i*2*pi/n
   a.V.append(p+r*(U*cos(t)+V*sin(t)))
 for j in range(L if loop else L-1):
  for k in range(n):
   b=off+j*n;d=off+((j+1)%L)*n;l=(k+1)%n
   a.face((b+k,b+l,d+l,d+k),m,smooth=True)
 if not loop:
  a.face(tuple(reversed(range(off,off+n))),m)
  a.face(tuple(range(off+n*(L-1),off+n*L)),m)
def bow(a,m):
 # Broach a 7.4 mm hole through the forged head. Chamfers front and back.
 n=64;off=len(a.V);N=8
 for j in range(n):
  t=(j+.5)*2*pi/n;x=cos(t);z=sin(t)
  a0=.00806 if z>=0 else .0154
  r=(abs(x/.00953)**3.14+abs(z/a0)**3.14)**(-1/3.14)
  for R,y in ((r-.00053,.00183),(r,.00128),(r,-.00128),(r-.00053,-.00183),(.00416,-.00183),(.0037,-.00138),(.0037,.00138),(.00416,.00183)):
   a.V.append((x*R,y,z*R))
 for j in range(n):
  for k in range(N):
   l=off+j*N;f=off+((j+1)%n)*N;v=(k+1)%N
   a.face((l+k,f+k,f+v,l+v),m,smooth=k in (1,5))
def blade(a,material,sg):
 # A pressed shoulder and a double longitudinal flute in a non-functional prop key blank.
 a.plate(0,0,-.0151,.0114,.00348,.0046,material,.00081,.00049,4)
 grooves=[(.001,.73),(.00137,.97),(.0055,1),(.006,.76),(.0073,.76),(.0086,.928),(.0113,.928),(.01271,.575),(.01411,.575),(.01537,.76),(.0175,.76),(.01869,.98),(.02127,.98),(.02271,.67),(.024,.67),(.025,.938),(.027,.938),(.0298,.36)]
 if sg<0:grooves=[(d,(.56+.41*(i%4!=0)) if i in (3,4,7,8,11,12,14) else h) for i,(d,h) in enumerate(grooves)]
 start=len(a.V);n=20
 for j,(d,h) in enumerate(grooves):
  edge=.00043+h*.00395
  section=[(-.00371,-.00127),(-.00268,-.00127),(-.00236,-.00069),(-.00139,-.00069),(-.00112,-.00127),(.00041,-.00127),(.00065,-.00103),(edge-.0002,-.00103),(edge,-.00084),(edge,.00084),(edge-.0002,.00103),(.00065,.00103),(.00041,.00127),(-.00015,.00127),(-.00046,.00076),(-.00159,.00076),(-.0019,.00127),(-.00371,.00127),(-.00408,.00098),(-.00408,-.00098)]
 
  for x,y in section:a.V.append((x,y,-.0156-d))
  if not j:a.face(tuple(range(start,start+n)),material)
  else:
   b=start+n*(j-1)
   for k in range(n):
    l=(k+1)%n;a.face((b+k,b+n+k,b+n+l,b+l),material)
 a.face(tuple(reversed(range(len(a.V)-n,len(a.V)))),material)
def blank(sg):
 a=Batch();m=silver if sg>0 else patina
 bow(a,m);blade(a,m,sg)
 for side in sides:
  a.plate(0,side*.00192,-.0088,.01332,.00039,.00621,heat if sg>0 else lap,.00187,.00011,6)
  mark(a,'B 06' if sg>0 else 'K 07',0,side*.002139,-.0088,.00279,ivory,sg=side)
  for j in range(3):a.plate(.00623*side,side*.0019,.0017-.0015*j,.00239,.00026,.00057,m,.00019,.000068)
 return a
def settle(a,carrier,direction):
 # The face tessellation of each loose link governs the bearing point.
 # Settle from inside the opening and stop just short of penetration.
 def mesh(q):
  d=q.make('Mounting test');d.calc_loop_triangles()
  f=[tuple(t.vertices) for t in d.loop_triangles];D.meshes.remove(d);return f
 fixed=BVHTree.FromPolygons(carrier.V,mesh(carrier),all_triangles=True)
 faces=mesh(a)
 def trial(z):
  v=[Vector(p)+direction*z for p in a.V]
  return bool(fixed.overlap(BVHTree.FromPolygons(v,faces,all_triangles=True)))
 lo=-.00092;hi=.00133
 assert trial(lo) and not trial(hi),(lo,hi)
 for i in range(12):
  mid=(lo+hi)*.5
  if trial(mid):lo=mid
  else:hi=mid
 delta=direction*(hi+.00000101)
 a.V=[Vector(p)+delta for p in a.V];return delta
def workshop():
 X=Vector((1.,0.,0.));Y=Vector((0.,1.,0.));Z=Vector((0.,0.,1.))
 hook=Batch()
 path=bez((0,.423,.748),(0,.391,.738),(0,.357,.716),(0,.326,.716),28)
 path+=bez(path[-1],(0,.284,.716),(0,.273,.74),(0,.269,.756),24)[1:]
 sweep(hook,path,.0061,X,al,36)
 hook.rod(path[-1]-.0064*Z,path[-1]+.001*Z,.00699,tin,32,.00135)
 hook.profile((0,.421,.748),[(-.00163,.012),(.001,.0128),(.003,.0116),(.006,.0066)],nick,'y',40)
 for h in (.685,.781):hook.screw(0,.41765,h,.00432,tin,key,phase=h*14)
 pieces=[('Hook',hook)]
 ring=Batch()
 yaw=.338;U=axis(yaw)@X;V=axis(yaw)@Y;R=.01865
 origin=Vector((0,.326,.72338-R))
 def arc(t):return origin+R*(cos(t)*U+sin(t)*Z)
 curve=[]
 for i in range(219):
  t=-.562+3.872*pi*i/218;curve.append(arc(t)+(.00266*((t+.562)/(2*pi)-.963))*V)
 sweep(ring,curve,.00123,V,silver,18)
 origin+=settle(ring,hook,Z)
 pieces.append(('Split ring',ring))
 for sg in sides:
  theta=-pi/2+sg*.517
  up=U*(-sg*sin(.517))+Z*cos(.517)
  Y1=V
  center=arc(theta)-up*.00522
  arc2=[center+.00776*(up*cos(2*pi*j/64)+Y1*sin(2*pi*j/64)) for j in range(64)]
  jump=Batch();sweep(jump,arc2,.000978,up.cross(Y1),patina if sg<0 else tin,16,True)
  center+=settle(jump,ring,up)
  pieces.append(('Loop '+str(sg),jump))
  a=blank(sg)
  rot=axis(yaw-.292*sg)@Euler((-.115*sg,-.223*sg,0)).to_matrix()
  bottom=center-.00776*up
  pos=bottom-Z*.00239-sg*V*.00051
  a.V=[pos+rot@Vector(q) for q in a.V]
  settle(a,jump,Z)
  pieces.append(('Spare' if sg<0 else 'Luggage',a))
 return pieces
def validate(pieces):
 trees=[]
 for name,a in pieces:
  d=a.make('Tool sample')
  d.calc_loop_triangles();f=[tuple(t.vertices) for t in d.loop_triangles];tr=BVHTree.FromPolygons(a.V,f,all_triangles=True)
  bm=bmesh.new();bm.from_mesh(d);bm.normal_update()
  vol=bm.calc_volume(signed=True)
  print(name,len(f),[len(t.overlap(tr)) for t in trees],vol, 'connected',all(e.is_contiguous and e.is_manifold for e in bm.edges),flush=True)
  bm.free();trees.append(tr);D.meshes.remove(d)
def build(s,reg,lights,batches,C):
 d=batches[241].data;p=points(d);sel=(p[:,0]>10.951)&(p[:,0]<11.178)&(p[:,1]<-18.732)&(p[:,1]>-18.923)&(p[:,2]>.558)&(p[:,2]<.842)
 # Retain the hook plate, replace the original bolt pair.
 sel&=(p[:,0]<11.1753)|((p[:,2]>.729)&(p[:,2]<.756)&(abs(p[:,1]+18.8275)<.009))
 bm=bmesh.new();bm.from_mesh(d);bm.verts.ensure_lookup_table()
 verts={bm.verts[int(i)] for i in np.nonzero(sel)[0]}
 for v in list(verts):
  for e in v.link_edges:verts.add(e.other_vert(v))
 assert all(z in verts for v in verts for e in v.link_edges for z in e.verts)
 print('Key blanks',len(verts),flush=True)
 bmesh.ops.delete(bm,geom=list(verts),context='VERTS');bm.to_mesh(d);bm.free();d.update()
 c=C['lobby'];p=next(o for o in s.objects if o.name.startswith('Left luggage   /   10 columns'))
 base=link(c,'Checked keys   /   06',None,(.1395,0,0),0,p)
 for text,a in workshop():a.emit(c,'Left luggage   /   '+text,parent=base)

