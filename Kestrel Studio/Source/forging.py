"""Open body take-up and crimped cable ends. All dimensional offsets measured along the line of pull."""
from weatherkit import *
from cardcage import mark
forge=mat('14  |  Tower   •   forged, hot dipped',(.312,.336,.369),.399,.904,.041,stock='agedGalv',span=.506,bump=.000099,amp=.317,polish=.186,variation=.162)
machine=mat('14  |  Tower   •   thread crest',(.298,.315,.342),.294,.953,.083,stock='machineSatin',span=.173,bump=.000018,amp=.142,anis=.421)
def torus(a,p,profile,stock,n=40,axis='x'):
 start=len(a.V);N=len(profile)
 for r,d in profile:
  for j in range(n):
   t=2*pi*j/n
   v=(d,r*cos(t),r*sin(t)) if axis=='x' else (r*cos(t),r*sin(t),d)
   a.V.append(tuple(u+w for u,w in zip(p,v)))
 for i in range(N):
  for j in range(n):
   nxt=(j+1)%n;u=start+i*n;v=start+(i+1)%N*n
   a.face((u+j,u+nxt,v+nxt,v+j),stock,smooth=True)
def eye(a,x,z,r,w,bore=.0185,mt=forge):
 e=.0021
 torus(a,(x,0,z),[(bore+e,-w),(r-e,-w),(r,-w+e),(r,w-e),(r-e,w),(bore+e,w),(bore,w-e),(bore,-w+e)],mt,48)
def thread(a,start,turns=28,pitch=.0037,hand=1,rad=.0149):
 # Closed helical trapezoidal rib with true pitch, opposing hands at the two ends.
 n=32;offset=len(a.V)
 for j in range(turns*n+1):
  t=(j/n)*2*pi
  # Cross section ordered in the radial / axial plane.
  phi=hand*t
  for r,d in [(-.00057,-.00162),(.0015,-.00029),(.0015,.00029),(-.00057,.00162)]:
   a.V.append(((rad+r)*cos(phi),(rad+r)*sin(phi),start+pitch*j/n+d))
 def side(indices):a.face(indices if hand>0 else tuple(reversed(indices)),machine, smooth=len(indices)==4)
 for j in range(turns*n):
  l=offset+j*4
  for i in range(4):
   nxt=(i+1)%4
   side((l+i,l+4+i,l+4+nxt,l+nxt))
 side(tuple(offset+k for k in range(4)))
 side(tuple(reversed([offset+4*turns*n+k for k in range(4)])))
def pin(a,h):
 import safetywire
 safetywire.drill(a,h,machine)
 eye(a,.058,h,.029,.004,.018,zn)
 safetywire.cotter(a,h)
def frame(a,sg):
 # Forging parting line and rounded rail sections. Jaws and guide are forged around the stud.
 path=[(.207,.023,.016),(.219,.031,.015),(.232,.039,.0135),(.25,.045,.0128),(.269,.047,.0122),(.301,.047,.0117),(.447,.047,.0117),(.484,.047,.0122),(.504,.044,.0129),(.523,.038,.0134),(.536,.03,.014),(.547,.022,.016)]
 start=len(a.V);n=24
 for j,(z,y,r) in enumerate(path):
  for k in range(n):
   t=k*2*pi/n
   def sp(x):return math.copysign(abs(x)**.64,x)
   a.V.append((sp(cos(t))*.0168,sg*y+r*sp(sin(t)),z))
  if j==0:a.face(tuple(reversed(range(start,start+n))),forge)
  else:
   u=start+n*(j-1)
   for k in range(n):
    q=u+(k+1)%n;a.face((u+k,q,q+n,u+n+k),forge,smooth=True)
 a.face(tuple(range(len(a.V)-n,len(a.V))),forge)
def shop(c,target,direction,which):
 u=direction.normalized()
 X=Vector((-u.y,u.x,0)).normalized();Y=u.cross(X).normalized()
 p=pack(c,'Take-up   /   %02d'%(which+1),target,Matrix((X,Y,u)).transposed().to_euler())
 a=Batch();m=Batch();k=Batch()
 # Drilled clevises and a keeper at each end.
 for h,sg in [(0.,1.),(.754,-1.)]:
  pin(a,h)
  for i in sides:
   x=.037*i
   eye(a,x,h,.044,.016)
   a.plate(x,0,h+sg*.058,.032,.064,.065,forge,.014,.0032,5,'x')
   a.plate(x,0,h+.087*sg,.036,.057,.034,forge,.011,.003,6,'x')
  a.plate(0,0,h+.096*sg,.093,.055,.031,forge,.016,.006,6,'z')
  a.cyl(0,0,h+.117*sg,.023,.029,forge,n=36,ch=.004)
  a.cyl(0,0,h+.198*sg,.0149,.185,machine,n=40,ch=.0014)
  a.cyl(0,0,h+.173*sg,.026,.022,nick,n=6,ch=.0026,phase=1.641*sg)
  a.cyl(0,0,h+.188*sg,.029,.009,zn,n=36,ch=.00099)
  a.cyl(0,0,h+.214*sg,.034,.055,forge,n=32,ch=.004)
  thread(a,.127 if sg>0 else .466,43,hand=int(sg))
 for i in sides:frame(a,i)
 # Raised mill reference on a small ground flat.
 a.plate(.017,.047,.375,.0023,.021,.132,zn,.005,.00044,4,'x')
 mark(k,'K  •  M32    /    12',0,0,0,.0091,ink)
 k.V=[(.018201-w,.047-t,.375+v) for v,w,t in k.V]
 # Fork grips the lug cast into the cold-swaged socket.
 eye(a,0,.754,.039,.019,.0189,zn)
 a.plate(0,0,.802,.037,.046,.068,zn,.011,.0037,6,'x')
 a.profile((0,0,0),[(.814,.018),(.832,.024),(.839,.026),(.851,.026),(.857,.022),(.958,.019),(.968,.018),(.972,.014)],forge,n=36)
 for i in range(5):a.cyl(0,0,.869+.018*i,.0226-.00052*i,.006,machine,n=36,ch=.0013)
 a.cyl(0,0,.956,.0204,.011,amber,n=40,ch=.001)
 plates(c,p,'Tension link',[('Open jaw, rods and pin',a,0),('Stamp',k,0)])
 # Stationary bearing mounted in a vertical plane at the same pin axis.
 Z=Vector((0.,0.,1.));N=Z.cross(X)
 root=pack(c,'Anchor   /   %02d'%(which+1),target,Matrix((X,N,Z)).transposed().to_euler())
 a=Batch()
 eye(a,0,0,.051,.019)
 a.plate(0,0,-.089,.038,.093,.13,forge,.011,.003,6,'x')
 for i in sides:
  a.rod((0,.033*i,-.048),(0,.095*i,-.145),.018,forge,24,.004)
  a.box(.021*i,0,-.139,.009,.146,.012,nick,(0,i*.68,0))
 a.plate(0,0,-.143,.143,.228,.015,forge,.017,.003,8,'z')
 plates(c,root,'Anchor',[('Gusset and bore',a,.00054)])
 return p

