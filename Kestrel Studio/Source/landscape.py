"""Graded road, tree banks and linked modular perimeter."""
from weatherkit import *
import horizon
NORTH=8.85 if os.getenv("K_STAGE") else 0.
rng=random.Random(190713)
import alignment
A=.336;C=cos(A);S=sin(A)
def smooth(t):
 t=min(1,max(0,t));return t*t*(3-2*t)
def road(t):
 v=max(0,t-59)
 return -.0086*v*v+24.7*(1.-cos(.059*max(0.,t-207.)))
def gradient(t):return -.0172*max(0.,t-59.)+1.4573*sin(.059*max(0.,t-207.))
def axis_at(t):
 if t>290.:
  x,y,a,b1=alignment.axis(t);return math.atan2(a,-b1)
 return A+math.atan(gradient(t))
def place(t,u=0):
 if t>290.:return alignment.point(t,u)
 x=.66+C*road(t)+S*t+u*cos(axis_at(t));y=-9.37+S*road(t)-C*t+u*sin(axis_at(t))
 return x,y
def grade(t):return -.001-3.811*smooth((t-66)/51)+2.63*smooth((t-110)/36)-2.783*smooth((t-145)/27)-2.812*smooth((t-168)/26.)+5.821*smooth((t-196)/37.)-7.023*smooth((t-236)/35.)+11.62*smooth((t-273)/55.)-8.192*smooth((t-335)/40.)+6.382*smooth((t-382)/41.)-5.41*smooth((t-438)/27.)+5.19*smooth((t-517)/42.)
def inverse(x,y):
 if x<-212 and y<-205 and alignment.dist(x,y)>-38:return alignment.projection(x,y)
 dx=x-.66;dy=y+9.37;t0=S*dx-C*dy;u0=C*dx+S*dy
 if t0<=59.:return t0,u0
 # At each edge the bank is registered perpendicular to the curved centre line.
 t=t0
 for _ in range(13):
  k=gradient(t);diff=u0-road(t)
  second=-.0172 if t<=207. else -.0172+.0859807*cos(.059*(t-207))
  delta=(t-t0-diff*k)/max(1.,1+k*k-diff*second)
  t=max(59.0001,t-max(-31.,min(31.,delta)))
  if abs(delta)<.00001:break
 return t,(u0-road(t))*sqrt(1+gradient(t)**2)
def surface(x,y):
 t,u=inverse(x,y);apron=max(-x-34.,x-38.,y-48.-NORTH)
 slope=smooth((apron+.8)/10.8)
 ripple=.58*sin(.384*x+.2*y)+.106*sin(x*1.38-y*.804)+.146*sin(.708*x+.894*y)
 relief=1.681+.71*sin(x*.18+y*.08)+.673*cos(y*.37)+ripple
 ridge=max(y-47.-NORTH,0.)*(.118+.047*sin(.128*x+.036*y))
 base=-.184+slope*(relief+ridge)
 # Draw a cut through the embankment beyond the barrier. The road disappears into a bend.
 # The slab ends at the fence verge. A low soil fillet rises to the granite kerb.
 edge=max(-x-34.626,x-37.97,y-48.116-NORTH,-y-41.356)
 def swale(z):
  if edge>2.124:return z
  fade=smooth((edge+1.523)/1.441)
  f=-.187+fade*(.133+.013*sin(.681*x+1.386*y))
  blend=smooth((edge-.221)/1.88)
  return (1-blend)*f+z*blend
 if y> -18.3:return swale(base)
 distance=abs(u)
 berm=grade(t)-.178+smooth((distance-5.84)/8.74)*(2.19+relief*.397+1.24*sin(.047*x-.062*y)+.923*cos(.027*x-.097*y)+ripple*.393)
 berm+=smooth((distance-12.4)/23.72)*(4.133+1.72*cos(.134*x+.066*y)+1.29*sin(.098*x-.12*y))
 berm+=smooth((distance-6.51)/11.78)*(3.72*smooth((t-104)/17.2)+smooth((max(-y,abs(x))-98)/49)*3.47)
 berm+=smooth((distance-10.3)/18.)*smooth((t-98)/28.)*(4.1+2.31*sin(.231*x+.072*y))
 delta=smooth((-y-39.97)/14.856)
 return swale(base*(1-delta)+berm*delta)
def field(c):
 # Preserve the original bank heights around the tower. Close the full perimeter below grade.
 nx=342;ny=419
 a=Batch();floor=W('forestfloor')
 def coordinate(i):return (i-171)*.841
 for j in range(ny):
  y=coordinate(j-76)
  for i in range(nx):
   x=coordinate(i);z=surface(x,y);a.V.append((x,y,z))
   u=j*nx+i
   if i and j:a.face((u-nx-1,u-nx,u,u-1),floor,smooth=True)
 rim=[*range(nx-1),*range(nx-1,nx*ny-1,nx),*range(nx*ny-1,nx*(ny-1),-1),*range(nx*(ny-1),0,-nx)]
 off=len(a.V)
 a.V.extend((a.V[k][0],a.V[k][1],-18.47) for k in rim)
 for j,u in enumerate(rim):
  i=(j+1)%len(rim)
  a.face((rim[i],u,off+j,off+i),floor)
 a.V.append((0.,0.,-18.47))
 for j in range(len(rim)):a.face((off+(j+1)%len(rim),off+j,len(a.V)-1),floor)
 a.emit(c,'Basin   /   apron and drive',old=D.objects['Watershed · bank and swale · forestfloor'])
 import highcountry
 highcountry.ridges(c,[a.V[j] for j in rim])
def strips(a,t0,t1,u,w,h,d,m,spacing=.229):
 n=math.ceil((t1-t0)/spacing);start=len(a.V)
 for j in range(n+1):
  t=t0+j*(t1-t0)/n;z=grade(t)+h
  for height,sign in ((z-d,-1),(z-d,1),(z,1),(z,-1)):
   pos=u+sign*w*.5
   # Saw cut to the watershed boundary, on each side independently.
   last=exit_at(pos) if t1==582. and t>574. else t1
   use=t+(last-t1)*smooth((t-574)/8.)
   a.V.append((*place(use,pos),height))
  if j:
   k=start+4*(j-1)
   for l in range(4):a.face((k+l,k+(l+1)%4,k+4+(l+1)%4,k+4+l),m,smooth=False)
 a.face(tuple(reversed(range(start,start+4))),m)
 a.face(tuple(range(start+n*4,start+n*4+4)),m)
@lru_cache(None)
def exit_at(offset):
 lo=570.;hi=610.
 for _ in range(28):
  t=(lo+hi)*.5
  x,y=place(t,offset)
  d=math.hypot(x,y)*(1-min(143.811/abs(x),207.727/abs(y)))
  if d<2207.959:lo=t
  else:hi=t
 return lo
def drive(c):
 import turnout
 a=Batch();t=Batch();v=Batch()
 # Intersect the road edges with the true southern saw cut. Match the rolled wearing surface
 # to the yard height. No second sheet of asphalt extends into the forest.
 t=Batch();v=Batch()
 for ix in range(2):
  for h,sg in ((-.421,-1),(-.421,1),(0,1),(0,-1)):
   u=sg*6.089
   foot=(41.356-9.37+S*u)/C if not ix else 43.05
   a.V.append((*place(foot,u),grade(foot)+h))
 for l in range(4):a.face((l,(l+1)%4,4+(l+1)%4,4+l),W('asphalt'))
 a.face((3,2,1,0),W('asphalt'));a.face((4,5,6,7),W('asphalt'))
 strips(a,43.05,582.,0,12.178,0,.421,W('asphalt'))
 for sign in sides:
  strips(t,46.785,582.,4.879*sign,.117,.0032,.0034,ochre)
  strips(t,46.785,582.,4.684*sign,.064,.0032,.0034,ochre)
  turnout.gutter(c,sign)
  dist=38.127
  while dist<exit_at(5.982*sign)-.63:
   turnout.delineate(c,sign,dist)
   dist+=min(6.114,17.885/math.hypot(1.,gradient(dist)))
 dist=46.99
 while dist<exit_at(.0)-.94:
  step=min(4.532,9.612/math.hypot(1.,gradient(dist)))
  strips(t,dist-.1857*step,dist+.1857*step,0,.111,.0032,.0034,white)
  t0=dist+.357*step;x,y=place(t0)
  turnout.stud(c,t0)
  dist+=step
 # concrete approach arms protect the gate operator
 for sign in sides:
  for i in range(8):
   dist=33.106+i*1.792;x,y=place(dist,5.796*sign)
   v.box(x,y,.097,.142,1.768,.196,stoop,(0,0,A))
 plates(c,None,'Canyon road',[('Bitumen',a,0),('Line work',t,0),('Verges',v,.005)])
def growth(c):
 rng.seed(9287);locs=[tuple(o.location) for o in s.objects if o.name.startswith('Douglas fir') and 'bark' in o.name]
 t=col('13.1   |   Linked fir stands',c);f=col('13.2   |   Fern beds',c)
 def tree(x,y,scal=1):
  z=surface(x,y);k=rng.randrange(5)
  h=rng.uniform(.477,1.354)*scal;w=h*rng.uniform(.77,1.244);rot=(rng.uniform(-.079,.079),rng.uniform(-.051,.051),rng.random()*2*pi)
  p=(x,y,z-.417)
  for m in ['bark','fir','moss']:
   o=D.objects['Douglas fir %02d · '%k+m]
   new=link(t,'Ridge   /   %03d   •   '%len(locs)+m,o.data,p,rot)
   new.scale=(w,w,h)
  locs.append(p)
 def fern(x,y):
  z=surface(x,y);k=rng.randrange(3);template=D.objects['Sword fern · crown '+str(k)+' · fern']
  v=link(f,'Fern   /   crown '+str(k),template.data,(x,y,z-.072),(rng.uniform(-.151,.12),rng.uniform(-.103,.122),rng.random()*2*pi))
  size=rng.uniform(.47,1.639);v.scale=(size,)*3
 for j in range(2050):
  x=rng.uniform(-97,93);y=rng.uniform(-119,109)
  distance,off=inverse(x,y)
  if abs(x)<39 and -46<y<56+NORTH or distance>30 and abs(off)<9.33 or x>36 and x<47 and -46<y<-21:continue
  if -40<x<-25 and 53<y<70 or -23<x<-13 and 47<y<55 or 1<x<8 and -57<y<-43:continue
  if min((x-a)**2+(y-b)**2 for a,b,_ in locs)<(3.68 if abs(y)<69 else 4.12)**2:continue
  tree(x,y)
  if len(locs)>455:break
 for sign in sides:
  for j in range(74):
   x,y=place(rng.uniform(42,95),sign*rng.uniform(7.23,12.379))
   if y< -46:fern(x,y)
 for j in range(88):
  x=rng.uniform(-38.1,42.31);y=rng.uniform(50.179,55.54)+NORTH;fern(x,y)
def fence(c):
 # Linked chain-link mesh, individual shoulder posts at the corner junctions.
 template=Batch();u=2.677
 for z,r in [(2.438,.032),(.134,.018)]:template.cyl(u*.5,0,z,r,u,metal,'x',12)
 for j in range(3):
  y=-.259-.104*j;z=2.682+.106*j
  for i in range(10):
   def turn(k):return (k*u/10,y,z-.156*k/10*(1-k/10))
   template.rod(turn(i),turn(i+1),.005,ironwork,6)
  for i in range(17):
   t=(i+.4)/17
   for sign in sides:template.rod((t*u-.012,y-.018,z-.156*t*(1-t)-sign*.015),(t*u+.012,y+.018,z-.156*t*(1-t)+sign*.015),.0028,metal,5)
 import knuckle
 mesh=knuckle.fabric(u,template)
 tube=template.make('Perimeter   /   tension')
 pole=Batch()
 pole.cyl(0,0,1.286,.046,2.574,zinc,n=16)
 pole.cyl(0,0,2.58,.052,.075,metal,n=16,ch=.008)
 pole.box(0,0,.026,.262,.244,.054,ironwork)
 pole.rod((0,0,2.427),(0,-.481,2.928),.026,zinc,12)
 for z in [.135,1.181,2.432]:
  pole.cyl(0,0,z,.054,.041,metal,n=12)
  pole.box(0,-.036,z,.192,.033,.024,metal)
 for sign in sides:
  for sg in sides:pole.cyl(.097*sign,.085*sg,.066,.017,.025,zinc,n=6)
 polemesh=pole.make('Perimeter   /   jamb')
 c0=col('13.3   |   Perimeter screen',c)
 for a,b in [((-34.161,-39.07),(-6.28,-39.07)),((25.99,-39.07),(37.44,-39.07)),((37.44,-39.07),(37.44,47.605+NORTH)),((37.44,47.605+NORTH),(-34.161,47.605+NORTH)),((-34.161,47.605+NORTH),(-34.161,-39.07))]:
  v=Vector(b)-Vector(a);length=v.length;angle=atan2(v.y,v.x);n=round(length/u);span=length/n
  for j in range(n):
   pt=(*Vector(a).lerp(Vector(b),j/n),0)
   if abs(pt[0]-25.99)>.002:link(c0,'Corner   /   post',polemesh,pt,angle)
   for d in [mesh,tube]:link(c0,d.name,d,pt,angle).scale.x=span/u
 knuckle.corners(c0,NORTH)
 knuckle.warning(c0)
from roadway import pole,sky
columns=((-1,39.889),(1,58.349),(-1,77.496),(1,94.466),(-1,110.115),(1,123.61),(-1,135.782),(1,147.457),(-1,158.274))
def build(c):
 horizon.sky();field(c);drive(c);growth(c);fence(c)
 import verge
 verge.finish(c)
 import vegetation
 vegetation.build(col('13.4   |   Near plantings',c))
 sky(c)
 for sign,t in columns:
  x,y=place(t,6.483*sign)
  pole(c,x,y,axis_at(t)-sign*pi/2,min(surface(x,y),grade(t))-.145,322 if t<52 else 272,sign>0)
 pole(c,-18.214,46.672+NORTH,0,-.066,344,False)
 pole(c,-32.182,4.672,-pi/2,-.066,266,False)
 pole(c,-32.137,-22.975,-pi/2,-.066,182,True)
 pole(c,1.114,-37.661,.12,-.066,144,False)
 pole(c,20.114,-37.661,-.37,-.066,132,True)
 pole(c,17.541,46.672+NORTH,0,-.066,279,True)
 pole(c,32.512,14.522,-pi/2,-.07,256,False)
