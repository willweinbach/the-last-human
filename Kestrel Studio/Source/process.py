"""Fittings for the plate exchanger, recirculating pumps, power terminals and buffer shells."""
from clerical import *
warning=mat('24  |  Safety film   •   mustard',(.677,.352,.027),.491,.033,.117,stock='highwayPaint',span=.172,bump=.000039,variation=.078)
supply=mat('24  |  Flow guide   •   medium blue',(.041,.139,.253),.386,.02,.212,stock='vinyl',span=.148,bump=.000047)
ret=mat('24  |  Flow guide   •   brick',(.321,.073,.032),.428,.03,.179,stock='vinyl',span=.151,bump=.000039)
brushed=mat('24  |  Milled plate   •   sealed satin',(.435,.478,.501),.361,.764,.051,stock='machineSatin',span=.274,bump=.000017,amp=.064,anis=.28)
def ring(a,x,y,z,r,h,depth,m,n=64,start=-pi,extent=2*pi):
 # Roll a strip of constant section into a closed band, leaving the pipe hollow.
 b=len(a.V);full=abs(extent-2*pi)<1e-5
 for i in range(n if full else n+1):
  t=start+extent*i/n
  for R,u in ((r,-h/2),(r+depth,-h/2),(r+depth,h/2),(r,h/2)):
   a.V.append((x+R*sin(t),y-R*cos(t),z+u))
 for i in range(n):
  f=b+i*4;g=b if full and i==n-1 else f+4
  for j in range(4):
   k=(j+1)%4
   a.face((g+j,g+k,f+k,f+j),m,smooth=(j%2==1))
 if not full:
  a.face((b,b+1,b+2,b+3),m)
  q=b+n*4;a.face((q+3,q+2,q+1,q),m)
def flow(a,x,y,z,r,h,up,plant=False):
 # Aluminium edge tapes and die-cut vinyl arrow wrap with short overlap on the back.
 ring(a,x,y,z,r-.0015,h,.0035,ret if (up!=plant) else supply)
 for sd in sides:
  ring(a,x,y,z+sd*(h*.5-.005),r+.0019,.009,.0017,al)
  ring(a,x,y,z+sd*(h*.5-.018),r+.0019,.003,.00034,ivory)
 ring(a,x,y,z,r+.00194,h-.013,.001,iron,4,pi*.5-.092,.138)
 # Each strip on the shoulder of the arrow follows the same cylinder.
 # Keep the chord error below the 0.5 mm relief at the broadest point.
 for az in (0,pi):
  base=len(a.V);n=22
  taps=[(-.344,.111),(.055,.111)]
  for j in range(1,10):taps.append((.055+.0038*j/9,.111+.242*j/9))
  for j in range(1,12):taps.append((.0588+.2852*j/11,.353-.351*j/11))
  pitch=(n+1)*2
  for u,w in taps:
   for step in range(n+1):
    t=az+w*(step*2/n-1)
    for rad in [r+.00176,r+.00253]:
     a.V.append((x+rad*sin(t),y-rad*cos(t),z+h*u*(1 if up else -1)))
  def face(*p,soft=False):a.face(tuple(p if up else p[::-1]),ivory,smooth=soft)
  for f in range(len(taps)-1):
   k=base+f*pitch
   for j in range(n):
    v=k+2*j
    face(v+1,v+3,v+pitch+3,v+pitch+1,soft=True);face(v,v+pitch,v+pitch+2,v+2,soft=True)
   face(k,k+1,k+pitch+1,k+pitch)
   e=k+2*n;face(e,e+pitch,e+pitch+1,e+1)
  for j in range(n):
   v=base+j*2
   face(v,v+2,v+3,v+1)
   v+=(len(taps)-1)*pitch
   face(v,v+1,v+3,v+2)
def heads(c,side):
 p=pack(c,'Recirculation cabinet   /   '+('N' if side<0 else 'S'),(20.104,6.6-side*4.753,0),-pi/2)
 a=Batch();v=Batch()
 for j in sides:
  x=.506*j;code='AC–'+('1' if side<0 else '2')+('A' if j<0 else 'B')
  # Existing dark mesh is the filter. Set a removable light-trap over it.
  for k in sides:
   a.plate(x,-.545,2.379+.0665*k,.889,.024,.009,iron,.002,.001)
   a.plate(x+.442*k,-.545,2.379,.013,.024,.135,iron,.003,.001)
  for i in range(5):
   a.box(x,-.548,2.379+.0234*(i-2),.88,.024,.0042,cold,(.501,0,0))
  for k in (-.273,.056,.279):a.plate(x+k,-.556,2.379,.009,.012,.126,tin,.002,.00087)
  a.plate(x-.11,-.565,2.379,.28,.011,.084,lap,.007,.0013)
  a.plate(x-.11,-.5712,2.379,.269,.0021,.074,brushed,.004,.00059)
  a.plate(x-.142,-.5725,2.379,.147,.00089,.063,fern,.002,.00026)
  for u in sides:
   v.screw(x-.11+.121*u,-.57223,2.379,.0052,inox,ink,phase=j*u)
   a.plate(x-.11+.11*u,-.562,2.379,.012,.017,.070,iron,.002,.001)
  lettering(c,code,(x-.142,-.57304,2.379),.041,ivory,1,spacing=1.074,thick=.00025,parent=p,width=.137)
  lettering(c,'AIR',(x-.037,-.57235,2.393),.013,ink,0,thick=.00025,parent=p,spacing=1.18,width=.045)
  from stockmark import stamp
  stamp(v,'AIR%02d'%(j+1),x-.037,-.57225,2.368,.047,.018,ink)
  # Quarter-turn access points on the intact filter surround.
  for k in sides:
   for v0 in sides:
    v.cyl(x+k*.391,-.5855,1.399+.579*v0,.0121,.0033,nick,'y',20,.0011)
    v.screw(x+k*.391,-.587,1.399+.579*v0,.0078,tin,iron,phase=.246*side+k*j)
  for k in sides:
   a.box(x+k*.402,-.5851,1.40,.0029,.0018,1.072,iron)
 plates(c,p,'Recirculation',[('Cassette   /   pressed aluminium',a,.00043),('Latch   /   captive hardware',v,0)])
def manifold(c):
 p=pack(c,'Plate cooler   /   process flow',(19.842,6.6,0),-pi/2)
 a=Batch()
 for side in sides:
  # Keep straps below the pipe cleats and clear of the spindle and wheel.
  flow(a,side*1.339,-.627,2.234,.076,.252,False)
  flow(a,side*.778,-.386,2.334,.076,.191,True)
  for zz in (1.331,):ring(a,side*1.339,-.627,zz,.074,.018,.006,inox,40)
 a.emit(c,'Marker tape   /   feed and return',parent=p)
def motor(c,x,i):
 root=pack(c,'Recirculating set   /   P%02d'%i,(x,-9.87,0),pi)
 a=Batch();v=Batch()
 flow(a,-1.303,0,2.364,.12,.20,False,True)
 flow(a,-.526,0,2.364,.12,.20,True,True)
 for x in [-1.303,-.526]:
  ring(a,x,0,2.245,.117,.014,.006,tin,56)
  ring(a,x,0,2.486,.121,.013,.003,inox,56)
 a.emit(c,'Jacket tape   /   suction and discharge',parent=root)
 p=link(c,'Pump plate   /   equipment register',None,(.634,0,1.29850),0,root)
 v.plate(0,0,.00158,.294,.144,.0033,iron,.008,.0007,4,'z')
 v.plate(0,0,.00355,.286,.137,.0018,brushed,.006,.00054,4,'z')
 for t in sides:
  for j in sides:v.screw(t*.128,.056*j,.00441,.0047,tin,ink,'z',phase=t*.284)
 v.plate(-.081,.017,.00462,.075,.079,.00056,fern,.003,.00016,3,'z')
 line(c,p,'P–%02d'%i,-.081,.017,.00491,.0231,ivory,1,width=.068)
 line(c,p,'CIRCULATION',.037,.038,.004464,.0222,ink,0,spacing=1.229,width=.144)
 line(c,p,'3   PH      /      60   HZ',.035,.011,.004464,.0116,ink,1,width=.142)
 line(c,p,'MTR    07  2889–%03d'%(121+i*4),.035,-.012,.004464,.0111,ink,1,width=.143)
 line(c,p,'KESTREL    /    PLANT     07',.03,-.045,.004464,.0113,ink,1,width=.158)
 v.box(0,-.03,.00451,.224,.001,.00017,ink)
 from stockmark import stamp
 stamp(v,'P%02d%03d'%(i,121+i*4),-.0866,-.045,.00445,.066,.02,ink,'+z')
 v.emit(c,'Blue plate   /   motor and terminal access',parent=p)
def pressure(c,x,i):
 p=pack(c,'Buffer   /   treatment %02d'%i,(x,-11.993,0),pi)
 a=Batch();v=Batch()
 # Pair of hoop bands fitted with a shallow shoe. The new plate clears the glass guards.
 for sd in sides:
  ring(a,0,0,1.864+sd*.052,.606,.018,.006,inox,96)
  for k in sides:
   a.plate(k*.124,-.611,1.864+sd*.052,.056,.056,.029,iron,.006,.002)
   a.cyl(k*.124,-.621,1.864+sd*.052,.013,.043,tin,'y',24,.003)
 a.plate(0,-.643,1.864,.37,.015,.15,iron,.016,.0029)
 a.plate(0,-.652,1.864,.361,.006,.141,inox,.012,.001)
 a.plate(0,-.6555,1.864,.348,.002,.128,label,.011,.00054)
 a.plate(-.086,-.65696,1.864,.115,.00143,.117,fern,.006,.00041)
 for t in sides:
  for u in sides:v.screw(.158*t,-.65644,1.864+u*.048,.0062,tin,ink,phase=t*.52+u*.14)
 lettering(c,'V%02d'%i,(-.086,-.65778,1.864),.052,ivory,1,width=.099,parent=p,thick=.00029)
 lettering(c,'EXPANSION',(.058,-.65659,1.889),.033,ink,0,spacing=1.127,width=.158,parent=p,thick=.00026)
 lettering(c,'CW   /   K07–%03d'%(206+i),(.058,-.65659,1.837),.016,ink,1,width=.152,parent=p,thick=.00026)
 a.box(.058,-.65658,1.864,.157,.00029,.0013,iron)
 plates(c,p,'Vessel',[('Band, welded saddle and plate',a,0),('Fasteners',v,0)])
 lampcase=pack(c,'Service batten   /   treatment %02d'%i,(x,-10.35,0),0)
 u=Batch();v=Batch()
 for sd in sides:
  xp=sd*.277
  hoop=Batch()
  ring(hoop,0,0,0,.136,.032,.006,zn,60)
  r=Matrix.Rotation(pi/2,3,'Y')
  hoop.V=[tuple(Vector((xp,0,3.347))+r@Vector(q)) for q in hoop.V]
  hoop.emit(c,'Batten   /   retaining band',parent=lampcase)
  for h in sides:
   u.plate(xp,.144*h,3.347,.036,.036,.023,zn,.004,.0006)
   v.cyl(xp,.151*h,3.347,.0072,.035,tin,'z',6)
  u.plate(xp,0,3.172,.031,.042,.089,iron,.004,.001)
  u.plate(xp,-.038,3.143,.039,.108,.043,nick,.006,.0013)
  v.cyl(xp,-.072,3.122,.011,.051,tin,'x',20,.001)
 m=Euler((-.481,0,0)).to_matrix()
 for z,d,w,ma in [(0.,.064,.054,iron),(-.031,.083,.032,cold),(-.051,.067,.015,head)]:
  pt=Vector((0,-.072,3.113))+m@Vector((0,0,z))
  u.plate(*pt,.559 if ma!=head else .492,d,w,ma,.009,.0018,4,'z',rot=m)
 for j in range(5):
  x1=(j-2)*.096
  pt=Vector((x1,-.072,3.113))+m@Vector((0,0,-.056))
  u.plate(*pt,.0037,.086,.022,iron,.003,.0005,3,'z',rot=m)
 plates(c,lampcase,'Batten',[('Seal and diffusion strip',u,0),('Wedge bolts',v,0)])
 practical(c,lampcase,'Tank gauge   /   CW%02d'%i,(0,-.111,3.043),(0,-1.062,1.891),9.27,(1.,.884,.719),.489,.051,116)
def bus(c,x,i):
 p=pack(c,'Inspection light   /   TX %02d'%i,(x,-4.027,0),0)
 a=Batch();v=Batch()
 # On the aisle side of the take-off cover, clear of the bare ceramic terminals.
 for side in sides:
  a.plate(.799*side,-.31,3.253,.091,.073,.065,iron,.009,.003)
  a.plate(.799*side,-.417,3.252,.056,.209,.039,zn,.005,.0011)
  a.plate(.799*side,-.506,3.219,.034,.073,.12,nick,.004,.0018,4,'x')
  v.cyl(.799*side,-.509,3.18,.019,.052,al,'x',24,.003)
  for t in sides:v.screw(.799*side+.032*t,-.3466,3.251,.0068,tin,ink,phase=t*.531)
 a.cyl(0,-.51,3.179,.009,1.6,iron,'x',24,.001)
 a.plate(0,-.51,3.181,1.562,.096,.069,lap,.012,.0034,4,'z')
 a.plate(0,-.51,3.149,1.539,.091,.017,al,.01,.002,4,'z')
 a.plate(0,-.51,3.138,1.503,.073,.014,head,.008,.002,4,'z')
 for j in range(7):
  a.box((j-3)*.232,-.51,3.128,.004,.081,.005,iron)
 for sd in sides:a.plate(0,-.51+sd*.043,3.132,1.511,.006,.031,iron,.002,.0009)
 for j in range(3):
  # Phase code on the front rail. Four registered screw heads are already on the existing cover.
  x=(j-1)*.544+.142
  a.plate(x,-.277,3.256,.087,.004,.048,lap,.004,.0008)
  a.plate(x,-.2795,3.256,.079,.002,.041,[ret,warning,supply][j],.003,.0004)
  lettering(c,'L%d'%(j+1),(x,-.28064,3.256),.033,ivory if j!=1 else ink,1,parent=p,thick=.00032)
 plates(c,p,'Transformer',[('Clamp and guard',a,.00056),('Fixings',v,0)])
 loom(c,'Inspection lamp   /   supply tail',[bez((.73,-.271,3.255),(.684,-.402,3.306),(.703,-.467,3.289),(.666,-.485,3.207),17)],wire,.008,parent=p)
 practical(c,p,'Transformer   /   service diffuser',(0,-.51,3.113),(0,-.221,2.45),10.81,(.944,.94,1.),1.484,.065,118)
def build(s,reg,lights,batches,C):
 a=col('06.   Air and water',C['compute']);c=col('07.   Utilities',C['plant'])
 for j in sides:heads(a,j)
 manifold(a)
 for j,x in enumerate([12.763,16.849]):motor(c,x,j+1)
 for j,x in enumerate([11.7,13.316,15.242]):pressure(c,x,j+1)
 for j,x in enumerate([5.693,11.069]):bus(c,x,j+1)
