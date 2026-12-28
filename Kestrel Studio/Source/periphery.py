"""Human scale. Fine seams, convex palm shells, switch paddles and woven binding."""
from devicefit import *
from math import asin
shell=mat('25  |  Mouse   •   graphite ABS',(.038,.042,.045),.372,.029,.192,stock='fingerprint',span=.077,bump=.000027,amp=.117,fine=True,polish=.139,variation=.042)
left=mat('25  |  Mouse   •   polished paddle',(.044,.047,.051),.318,.026,.131,stock='keycap',span=.049,bump=.000018,amp=.091,fine=True,polish=.107)
right=mat('25  |  Mouse   •   fine grain',(.043,.046,.049),.41,.023,.081,stock='keycap',span=.053,bump=.000024,amp=.122,fine=True,polish=.071)
collar=mat('25  |  Mouse   •   pewter',(.169,.174,.18),.36,.483,.173,stock='powder',span=.071,bump=.000014,amp=.114,fine=True)
cord=mat('25  |  Pad   •   lock stitch',(.073,.069,.063),.826,0.,0.,stock='clothTape',span=.036,bump=.000024,amp=.144,fine=True)
# Physical sections taken from the original control. Source skirt, lower base, wheel,
# tact switches, relieved button carriers, strain gland, cords and cable grommets remain.
profile=np.asarray([(.0584,.0039,.0097),(.0576,.0087,.016),(.055,.014,.021),(.044,.0241,.032),(.031,.0296,.038),(.019,.032,.041),(.006,.033,.04),(0,.033,.039),(-.008,.0328,.037),(-.013,.032,.036),(-.024,.0305,.032),(-.034,.0285,.029),(-.04,.026,.0265),(-.047,.021,.023),(-.055,.014,.018),(-.0575,.0085,.014),(-.0583,.0038,.0097)])
def spline(t):
 k=min(15,int(t));s=t-k
 a,c,d,e=profile[max(k-1,0)],profile[k],profile[k+1],profile[min(k+2,16)]
 return c+.5*s*((d-a)+s*((2*a-5*c+4*d-e)+s*(3*(c-d)+e-a)))
def position(t,q,side,h):
 z,w,H=spline(t)
 if not side:
  angle=q*1.48
  X=sin(angle)*w
 else:
  v=(t-6)/10
  z-=.00082*(1.-v)
  slot=max(0,min(1,(.0177-abs(z+.024))/.0061))
  inside=.000874+slot*slot*(3.-2.*slot)*.00354
  q1=(1+q*side)*.5
  X=side*(inside+(w-inside)*sin(q1*1.461))
  angle=asin(X/w)
 f=max(0,1.-(X/w)**2)
 return Vector((X+h*sin(angle),-z,.0097+(H-.0097)*f**.59+h*cos(angle)))
def close(a,u,v,fn,top,edge):
 start=len(a.V);offset=(u+1)*(v+1)
 for sign in (1,-1):
  for i in range(v+1):
   for j in range(u+1):
    a.V.append(fn(i/v,j/u,sign))
    if i and j:
     t=len(a.V)-1;ids=(t-u-2,t-u-1,t,t-1)
     a.face(ids if sign==1 else tuple(reversed(ids)),top if sign==1 else edge,smooth=True)
 boundary=list(range(u))+[j*(u+1)+u for j in range(v)]+[offset-1-i for i in range(u)]+[(v-i)*(u+1) for i in range(v)]
 for i,k in enumerate(boundary):
  c=start+k;d=start+boundary[(i+1)%len(boundary)]
  a.face((d,c,c+offset,d+offset),edge)
@lru_cache(None)
def slider():
 a=Batch()
 for sd in (0,-1,1):
  def cap(v,u,sign):
   t=(6.063+v*9.447 if sd else .244+v*5.669)
   lip=1.-min(1.,17*min(u,1.-u,v,1.-v))
   lift=(.00153 if sd else .00126)-.00038*lip**2 if sign==1 else -.00044
   return position(t,u*2.-1.,sd,lift)
  close(a,24 if sd else 48,53 if sd else 37,cap,left if sd<0 else right if sd else shell,lap)
 # Embossed angular K, flush with the gently curved surface. Keep the paint within the moulding.
 def path(uv):
  x,y=uv
  t=3.773+y*77;z,w,h=spline(t)
  return position(t,asin(x/w)/1.48,0,.001305)
 for e,f in [((-.0031,-.0039),(-.0031,.0039)),((.0023,-.0039),(-.0022,.0003)),((-.0009,-.0011),(.0034,.0039))]:
  delta=Vector(f)-Vector(e);n=Vector((-delta.y,delta.x)).normalized()*.000436
  def tab(v,u,sign):return path(Vector(e)+delta*v+n*(1.-2.*u))+Vector((0,0,.000071*sign))
  close(a,2,11,tab,collar,collar)
 # Roller tread retains the existing axle. Add the narrow hard rings at the wheel shoulders.
 for sd in sides:
  a.cyl(.003338*sd,.024,.03,.009488,.000396,collar,'x',42,.000127)
  for k in range(6):
   phi=-.897+.362*k
   a.box(.0031*sd,.024+.009412*sin(phi),.03+.009412*cos(phi),.00123,.000874,.000811,rub,(-phi,0,0))
 # The groove in the front fascia holds the original cord. An overmould sits against the cap.
 for j in range(3):a.cyl(0,.05893+.00173*j,.012,.00426-.00023*j,.00123,wire,'y',28,.00031)
 return a.make('Pointer   /   separate paddles and roller')
@lru_cache(None)
def edging(w,h):
 a=Batch();st=Batch()
 # The pad surface lies below each loop. Chamfered tongues give a rounded yarn silhouette.
 for sd in sides:
  a.cyl(sd*(w/2-.0012),0,-.00031,.00131,h-.0021,rub,'y',12,.00028)
  a.cyl(0,sd*(h/2-.0012),-.00031,.00131,w-.0021,rub,'x',12,.00028)
  for k in range(2):
   width,length=(w,h) if k==0 else (h,w)
   count=int((length-.006)/.00168)
   for j in range(count):
    x=sd*(width/2-.00137);p=-length*.5+.003+(j+.5)*(length-.006)/count
    endpoints=[(x+sd*o,p+o*.26,z) if not k else (p+o*.26,x+sd*o,z) for o,z in [(-.00175,-.00008),(-.00055,.00101),(.00058,.00101),(.00119,.00022)]]
    for t1,t2 in zip(endpoints,endpoints[1:]):st.rod(t1,t2,.000243,cord,6)
 return a.make('Pad   /   seam'),st.make('Pad   /   overlock')
def build(s,reg,lights,batches,C):
 cases=json.load(open(home/'Source/peripherals.json'))
 for it in cases:
  if it['fwd'][1]<0:continue
  w,h=it['width'],it['height']
  seat=it['surface'] in ('mouse','cleanPad','coffeeRings') and abs(w-.181)<.0001
  gate=it['surface']=='mouse' and it['first'] in [29076,51342]
  if not (seat or gate):continue
  c=C[it['room']]
  # Pad normal points upward. In the assembly frame the mouse's local Y points toward the display.
  mat=basis(it)
  origin=local(it['center'])
  rotation=Matrix([mat.col[0],mat.col[2],-mat.col[1]]).transposed()
  for d in edging(.199 if gate else .1824,.183 if gate else .2154):
   o=link(c,d.name,d,origin,rotation.to_euler());o['source_batch']=it['batch']
  if gate:continue
  d=slider();o=link(c,d.name,d,origin+rotation@Vector((.003,-.013,-.00002)),(rotation@axis(-.092)).to_euler())
  o['source_batch']=it['batch']

