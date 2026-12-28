"""Cut-and-sew soft parts. Shared adaptable profile for the intake bench and task chair."""
from weatherkit import *
def arch(q,a):return math.copysign(abs(q)**a,q)
def pad(t,splines,center,w,d,h,rot,m,seed,back=False,lumbar=False):
 # The perimeter is sampled uniformly by rays through an Lp profile. Rings near the edge take more samples.
 N=96;RR=24;off=len(t.V);phase=seed*4.537
 def point(q,angle):
  dx=cos(angle);dy=sin(angle);v=1/(abs(dx)**10.7+abs(dy)**10.7)**(1/10.7)
  r=cos(q)**.488
  x=dx*v*r;y=dy*v*r
  compression=exp(-3.68*(x*x+.829*(y-.19)**2))
  crease=exp(-124*(abs(y)-.852)**2)*exp(-3.815*x*x)
  fold=sin(x*23+phase+2*y)*exp(-33*(abs(y)-.805)**2)*exp(-13*(abs(x)-.697)**2)
  stress=sin(y*52+phase)*exp(-42*(abs(x)-.89)**2)
  v1=arch(sin(q),.448)
  zz=h*.5*v1
  if q>0:
   zz+=((.0049 if not back else .007)-(.014 if not back else .009)*compression-.00263*crease+.00112*fold+.00057*stress)*v1*(.242 if lumbar else 1)
  else:zz+=.0039*compression
  return Vector(center)+rot@Vector((x*w*.5,y*d*.5,zz))
 for k in range(RR+1):
  q=-pi/2+.0018+(pi-.0036)*k/RR
  for j in range(N):t.V.append(point(q,j*pi*2/N))
  if not k:continue
  for j in range(N):
   i=off+(k-1)*N+j;l=off+(k-1)*N+(j+1)%N
   t.face((i,l,l+N,i+N),m,smooth=True)
 t.face(tuple(reversed(range(off,off+N))),m)
 t.face(tuple(range(off+RR*N,off+(RR+1)*N)),m)
 if splines is not None:splines.append([point(-.062,j*pi*2/N) for j in range(N+1)])
def build(c):
 main=mat('14  |  Seating   •   basalt twill',(.118,.142,.149),.724,.005,.017,stock='textileSeat',span=.247,bump=.000451,amp=.391,variation=.082,polish=.093)
 m2=mat('14  |  Seating   •   lumbar panel',(.071,.096,.107),.687,.001,.015,stock='fabric',span=.17,bump=.000297,amp=.296,variation=.049)
 welt=mat('14  |  Piping   •   bias tape',(.037,.047,.052),.612,stock='caseWeave',span=.121,bump=.00027,amp=.294)
 for m in (main,m2,welt):
  p=bsdf(m);p.inputs['Sheen Weight'].default_value=.244;p.inputs['Sheen Roughness'].default_value=.729
 pre='West lounge · waiting for Intake · '
 front=Batch();backs=Batch();cable=[];a=Batch();v=Batch()
 for x,y,ang,count in [(-6.254,1.277,pi,4),(-10.397,4.323,pi/2,3)]:
  rot=axis(ang)
  for i in range(count):
   off=Vector((x,y,.188))+rot@Vector(((i+.5-count/2)*.631,0,0))
   pad(front,cable,off+rot@Vector((0,-.011,.468)),.546,.547,.082,rot,main,i)
   back=off+rot@Vector((0,.267,.711))
   slant=rot@Matrix.Rotation(-.199,3,'X')
   pad(front,cable,back+slant@Vector((0,-.034,0)),.546,.483,.068,slant@Matrix.Rotation(pi/2,3,'X'),main,i+.3,True)
   pad(backs,None,back+slant@Vector((0,-.081,-.108)),.48,.129,.047,slant@Matrix.Rotation(pi/2,3,'X'),m2,i,True,True)
   for sign in sides:
    for y1 in (-.13,.133):
     v.cyl(*(off+rot@Vector((sign*.225,y1,.369))),.012,.042,metal,n=8)
 front.emit(c,'Section upholstery',old=D.objects[pre+'seat'])
 backs.emit(c,'Lumbar support',old=D.objects[pre+'seat.001'])
 loom(c,'Bias tape',cable,welt,.00234,res=1,old=D.objects[pre+'piping.001'])
 import welts
 welts.stitch(c,cable,None)
 v.emit(c,'Seat mounting posts')
 # Task chair above the original five-star base and radial castors.
 pre='Intake · suspended ceiling and affidavit counter · '
 p=pack(c,'Intake   /   operator chair',(.416,1.928,.187),-.58)
 low=Batch();high=Batch();wc=[];hard=Batch();bolt=Batch()
 pad(low,wc,(0,0,.521),.498,.467,.082,Matrix.Identity(3),m2,11)
 # Back surface faces the sitter, +Y.
 pad(high,wc,(0,-.229,.807),.437,.556,.074,Matrix.Rotation(-pi/2+.16,3,'X'),main,13,True)
 low.emit(c,'Operator   /   seat',old=D.objects[pre+'seat'],parent=p)
 high.emit(c,'Operator   /   back',old=D.objects[pre+'seat.001'],parent=p)
 loom(c,'Bound edges   /   operator',wc,welt,.00208,res=1,parent=p)
 welts.stitch(c,wc,p)
 hard.plate(0,0,.474,.447,.396,.038,iron,.037,.008,axis='z')
 hard.plate(0,-.273,.798,.389,.029,.498,key,.061,.008,rot=Euler((.16,0,0)).to_matrix())
 for x in (-.052,.052):
  hard.box(x,-.136,.435,.062,.282,.044,iron)
  hard.box(x,-.272,.542,.057,.034,.246,iron,(-.032,0,0))
  for z in (.637,.842):bolt.screw(x,-.3+.16*(.798-z),z,.011,zinc,shadow)
 bolt.cyl(0,0,.316,.051,.174,iron,n=24,ch=.004)
 bolt.cyl(0,0,.418,.029,.108,tin,n=24,ch=.002)
 bolt.cyl(0,0,.145,.067,.139,metal,n=28,ch=.009)
 bolt.rod((0,0,.452),(-.249,.019,.431),.006,al)
 hard.plate(-.226,.005,.429,.095,.061,.02,key,.021,.004,axis='z')
 for j in range(5):
  alpha=pi*2*j/5
  x=.31*cos(alpha);y=.31*sin(alpha)
  bolt.cyl(x,y,.077,.026,.047,key,n=16,ch=.005)
  bolt.cyl(x,y,.043,.011,.07,tin,n=16,ch=.001)
  hard.box(x*.547,y*.547,.115,.286,.051,.034,key,(0,.22,alpha))
 plates(c,p,'Task chair',[('Shell',hard,.004),('Column and hubs',bolt,0)])
 # Visitor form on the low reading table.
 table=pack(c,'Review   /   sign-in forms',(-8.748,2.419,.188),.064)
 paper=pack(c,'Table   /   top copy',(-.118,.049,.48192),-.375);paper.parent=table
 # Directed pools from existing pendants. Correct a side return with no practical coverage.
 for o in s.objects:
  if o.type=='LIGHT' and o.name.startswith('Intake · downlight'):
   if o.location.x< -5 and o.location.y<6:o.data.energy*=1.264
   if o.location.y>6:o.data.energy*=.856
   if o.location.x < -9 and o.location.y < 2:
    o.data.energy*=1.399
    o.location.z-=.011
    if o.data.type=='AREA':o.data.size=.128;o.data.size_y=.128
    o.rotation_euler=(Vector((-10.28,2.04,.76))-o.location).to_track_quat('-Z','Y').to_euler()
