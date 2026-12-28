"""Hot-aisle cabinet kit. All measurements and connection points in rack space, metres."""
from finishes import *
import steelmesh,cardcage
pitch=.1297
pintle=(.415,1.148,0)
hinge_z=(.28,1.32,2.37)
def frame(a):
 # Returns of the side sheets, load bearing hat sections and two independent pdu rails.
 for side in sides:
  def x(f):return side*f
  a.plate(x(.418),1.081,1.366,.032,.095,2.472,iron,.006,.0014)
  a.plate(x(.398),1.063,1.363,.013,.027,2.406,rub,.005,.001)
  for y in (.053,.797):
   a.plate(x(.26),y,1.365,.027,.041,2.438,zn,.003,.00054,2)
   for z in (.212,1.382,2.521):
    a.plate(x(.35),y,z,.154,.033,.046,lap,.006,.0013)
    a.cyl(x(.358),y+.017,z,.0076,.0036,tin,'y',6)
  # Uprights & channels, feed the supply rails through the top and bottom grommets.
  a.plate(x(.317),.843,1.35,.086,.055,2.357,cold,.006,.001)
  a.plate(x(.317),.873,1.35,.079,.008,2.347,wire,.006,.001)
  a.plate(x(.356),.876,1.35,.005,.007,2.346,coral if side<0 else cyan,.0015,.0004)
  for z in (.217,.795,1.353,1.923,2.455):
   a.box(x(.396),.837,z,.076,.048,.034,cold)
   a.cyl(x(.384),.863,z,.0067,.005,tin,'y',12)
  for z in (2.539,.16):
   a.cyl(x(.317),.837,z,.013,.094,wire,'z',16)
   a.cyl(x(.317),.837,z,.022,.016,rub,'z',16,.0015)
  for j in range(18):
   z=.238+j*pitch
   a.box(x(.251),.421,z,.014,.776,.028,iron)
   a.box(x(.25),.413,z,.010,.659,.009,al)
   a.box(x(.265),.804,z,.018,.044,.073,cold)
   a.cyl(x(.266),.828,z,.0056,.004,al,'y',6)
   a.plate(x(.313),.879,z+.011,.058,.008,.054,lap,.003,.00063,2)
   a.plate(x(.313),.884,z+.011,.035,.004,.026,black,.003,.00052,2)
   a.box(x(.314),.8777,z-.029,.058,.0018,.003,ink)
   a.box(x(.335),.879,z-.037,.016,.003,.0059,ivory)
   a.box(x(.293),.879,z-.036,.009,.003,.0034,glints[1 if j%7 else 4])
  # Vertical brush seals and smoke baffle at rear edge of bay.
  a.plate(x(.389),.764,1.346,.069,.012,2.316,lap,.004,.00063)
 for z in (.147,2.549):
  a.plate(0,.958,z,.804,.215,.04,cold,.006,.00076)
  a.box(0,1.06,z,.788,.025,.027,rub)
 for side in sides:
  for z in hinge_z:
   a.plate(.418*side,1.122,z,.031,.014,.148,tin,.006,.001)
   for j in sides:
    a.cyl(.415*side,1.148,z+.049*j,.013,.038,tin,'z',24,.001)
    a.cyl(.415*side,1.148,z+.069*j,.009,.004,iron,'z',16,.0006)
    a.plate(.416*side,1.133,z+.049*j,.024,.029,.032,tin,.004,.00056,2)
   a.cyl(.415*side,1.148,z,.0046,.135,tin,'z',18,.0003)
def gate_half(k):
 a=Batch();x=.209*k
 for side in sides:
  h=1.334+side*.593
  for si in sides:
   a.plate(x+.155*si,1.106,h,.013,.016,1.143,cold,.003,.0006)
   a.plate(x,1.106,h+.567*si,.312,.016,.013,cold,.003,.0006)
   for j in range(5):
    a.cyl(x+si*.151,1.115,h-.50+.25*j,.0054,.0042,tin,'y',12,.00032)
    a.box(x+si*.151,1.1172,h-.50+.25*j,.005,.00046,.0012,lap)
   a.plate(x,1.105,h+si*.203,.303,.012,.01,lap,.002,.00031,2)
 for z,t in [(.154,.044),(1.334,.042),(2.521,.059)]:
  a.plate(.1975*k,1.104,z,.381,.038,t,iron,.004,.0012)
 a.plate(.379*k,1.104,1.334,.023,.038,2.431,iron,.005,.0012)
 a.plate(.030*k,1.104,1.334,.048,.038,2.431,iron,.005,.0012)
 # Compressible perimeter return
 a.plate(.005*k,1.113,1.334,.004,.013,2.367,rub,.001,.00034)
 if k<0:
  a.plate(-.0355,1.132,1.276,.053,.045,.224,iron,.009,.0023)
  a.plate(-.0355,1.087,1.349,.049,.011,.103,cold,.005,.001)
  a.plate(-.209,1.117,2.46,.19,.008,.067,lap,.006,.001)
  a.plate(-.209,1.122,2.46,.181,.002,.056,label,.004,.00039)
  steelmesh.fittings(a)
 else:
  for z in (.258,2.411):
   a.plate(.031,1.127,z,.029,.012,.112,cold,.005,.001)
   a.plate(.031,1.133,z,.022,.009,.074,black,.003,.0007)
   a.plate(.031,1.139,z+.018*(1 if z>1 else -1),.019,.009,.036,tin,.003,.0006)
   for u in sides:a.cyl(.031,1.134,z+u*.047,.0039,.0023,inox,'y',12)
 for z in hinge_z:
  a.plate(.382*k,1.127,z,.032,.015,.152,cold,.004,.0011)
  for j in sides:
   a.cyl(.38*k,1.136,z+j*.054,.006,.0044,tin,'y',16,.00062)
   a.box(.38*k,1.1381,z+j*.054,.006,.00084,.0013,iron)
  a.plate(.391*k,1.139,z,.033,.018,.044,iron,.005,.00125)
  sleeve(a,(.415*k,1.148,z),.0138,.0055,.0558,iron)
 return a.make('Swing panel   /   three lift-off knuckles and '+('cam release' if k<0 else 'shoot bolts'))
def gate():return {k:gate_half(k) for k in sides}
def sleeve(a,pt,r,ri,w,m):
 off=len(a.V);n=24;z=w*.5
 for height,radius in ((-z,ri),(-z,r),(-z+.001,r+.00065),(z-.001,r+.00065),(z,r),(z,ri)):
  for j in range(n):
   t=j*2*pi/n;a.V.append((pt[0]+radius*cos(t),pt[1]+radius*sin(t),pt[2]+height))
 for k in range(6):
  for j in range(n):
   a.face([off+u*n+t%n for u,t in ((k,j),(k,j+1),((k+1)%6,j+1),((k+1)%6,j))],m,smooth=k in (2,5))
def bind(c,code,anchor,grille,d):
 controls=[]
 for k in sides:
  hinge=(pintle[0]*k,pintle[1],0)
  lr='   /   '+('cam' if k<0 else 'bolts')
  pivot=link(c,'VENT    |    '+code+lr,None,hinge,0,anchor)
  pivot['rack_swing']=code;pivot['rack_side']=k;pivot['swing_max']=90
  controls.append(pivot)
  pivot['opening']='Lift-off rear panel. Turn local Z from 0 to '+str(-90*k)+' degrees.'
  pivot.lock_location=(True,True,True);pivot.lock_rotation=(True,True,False);pivot.lock_scale=(True,True,True)
  lim=pivot.constraints.new('LIMIT_ROTATION');lim.name='Jamb   /   90° stop';lim.owner_space='LOCAL';lim.use_limit_z=True;lim.min_z=radians(min(-90*k,0));lim.max_z=radians(max(-90*k,0))
  door=link(c,code+'   /   Service door'+lr,d[k],tuple(-v for v in hinge),0,pivot)
  for sgn in sides:link(c,code+'   /   Punched steel'+lr,grille,(k*.209,1.1135,1.334+sgn*.593),pi,door)
  if k<0:lettering(c,'RETURN   /   '+code,(-.209,1.12304,2.462),.023,ink,1,parent=door,rot=(pi*.5,0,pi),spacing=1.12)
 witness(c,anchor,code,controls)
def strand(a,path,r,m):
 # Parallel transport of the cable section around the bend.
 off=len(a.V);n=32;norm=Vector((0,0,1))
 for j,v in enumerate(path):
  tangent=(path[min(j+1,len(path)-1)]-path[max(j-1,0)]).normalized()
  u=norm.cross(tangent).normalized();norm=tangent.cross(u).normalized()
  for k in range(n):
   t=2*pi*k/n;a.V.append(v+u*r*cos(t)+norm*r*sin(t))
  if j==0:a.face(tuple(reversed(range(off,off+n))),m);continue
  b=off+(j-1)*n
  for k in range(n):
   e=b+(k+1)%n;a.face((b+k,e,e+n,b+n+k),m,smooth=True)
 a.face(tuple(range(len(a.V)-n,len(a.V))),m)
def feed(j):
 a=Batch();a.forming=3;run=random.Random(8746+j*4217)
 # Lifted panels around two power sleds. Rear faces point +Y.
 r=axis(pi)
 a.plate(0,.841,0,.481,.005,.122,zn,.004,.00072,8)
 a.plate(0,.844,0,.185,.006,.11,iron,.004,.00054,8)
 a.forming=0
 cardcage.adapter(a,j)
 for side in sides:
  x=side*.166;a.forming=3
  a.plate(x,.845,0,.137,.011,.112,inox,.004,.0006,8)
  exhaust(a,side,j)
  a.plate(.206*side,.854,.011,.046,.007,.039,iron,.005,.0005,7)
  a.cyl(.201*side,.8542,.041,.00511,.00287,lap,'y',24,.00071)
  a.cyl(.201*side,.85568,.041,.00427,.00137,nick,'y',24,.00027)
  a.cyl(.201*side,.85641,.041,.00334,.00231,glints[1 if not (side<0 and j==4) else 3],'y',28,.00054)
  a.plate(.207*side,.853496,-.03,.042,.001221,.018,iron,.00141,.000231,6)
  a.plate(.207*side,.854243,-.03,.041,.000514,.017,label,.00118,.000138,8)
  code=('B' if side<0 else 'A')+'%02d'%(j+1)
  cardcage.strip(a,code,.207*side,.8545,-.02796,.041,.00947,1)
  cardcage.mark(a,'PWR  /  '+code, .207*side,.854527,-.03514,.00258,ink,1)
  # Independent A/B rubber overmoulds. Endpoint collars sit directly on the paired receptacles.
  for xx,y in ((.206*side,.857),(.313*side,.885)):
   a.plate(xx,y+.013,.011,.03,.031,.022,key,.004,.00058,7)
   for i in range(3):a.plate(xx,y+.01+.0049*i,.011,.031,.002,.023,rub,.004,.00035,6)
   bell=[(.0274,.0096),(.0281,.0096),(.02914,.00923),(.0296,.00834)]
   for k in range(5):
    r=.0091-.00051*k
    for dt,rr in ((-.00129,.921),(-.00095,.962),(-.00067,.992),(-.00034,1.),(.00038,1.),(.00074,.991),(.00094,.943),(.00104,.849)):
     bell.append((.031+.0031*k+dt,r*rr))
   bell.extend([(.0457,.00603),(.0469,.00584),(.0475,.00531)])
   a.profile((xx,y,.011),[(-h,r) for h,r in reversed(bell)],wire,'y',32)
  z=-.032-run.random()*.018
  reach=1.012+run.random()*.034
  mid=(side*(.251+.012*run.random()),reach,z)
  p=bez((.206*side,.901,.011),(.206*side,.963,.011),(.183*side,reach,z),mid,13)
  p+=bez(mid,(.331*side,reach,z),(.313*side,.995,.011),(.313*side,.928,.011),13)[1:]
  strand(a,p,.0048,wire)
  for k in [2,3]:
   a.rod(p[k],p[k+1],.00523,(coral if side<0 else cyan) if k==2 else ivory,36)
 return a.make('Service set   /   two independent feeds · I/O riser and strain relief %02d'%(j+1))

def exhaust(a,side,j):
 """Nested rolled inlet & outlet and nine-bar safety screen, separate from the blades."""
 import plenum,microdrive,trayfit
 x=side*.166;u=side*.138;z=.009
 # Rolled and punched face finishes at .852. Relieved pressure plate behind.
 a.plate(x,.849,-.001,.134,.0055,.106,key,.003,.00047,8)
 start=len(a.V)
 plenum.screen(a,-x,-.8532,-.001,.131,.103,27,21,steelmesh.perforated,.00163,.369)
 a.V[start:]=[(-x,-y,z) for x,y,z in a.V[start:]]
 start=len(a.V)
 plenum.rotors(a,0,0,j*.739+side*.662)
 a.V[start:]=[(u-.853*x,.8521-.54*y,z+.853*t) for x,y,t in a.V[start:]]
 start=len(a.V)
 plenum.loop(a,0,0,[(.0344,0),(.03561,.00091),(.0357,.0088),(.0348,.00966),(.0339,.00986),(.0331,.00896),(.0331,.0011)],plenum.skirt,60)
 a.profile((0,-.001,0),[(0,.01016),(.001,.01172),(.0078,.01172),(.0087,.01075),(.0087,.00887)],plenum.glassfill,'y',36,head=lap)
 a.cyl(0,-.00986,0,.0073,.00059,plenum.blued,'y',36,.00016)
 a.cyl(0,-.01026,0,.0033,.00053,cold,'y',22,.00016)
 a.cyl(0,-.01063,0,.00151,.00048,tin,'y',6)
 # Flanged rear screen, spot-welded stays and service latch.
 for k in range(-4,5):
  zz=.0072*k;span=2*sqrt(.035**2-zz**2)
  a.plate(0,-.01269,zz,span,.00231,.00242,nick,.00068,.00041,2)
 for k in sides:
  a.plate(.012*k,-.01437,0,.00212,.00195,.068,plenum.blued,.0008,.00038,2)
  for f in sides:
   a.plate(k*.012,-.0118,.0316*f,.0061,.006,.007,lap,.00156,.00057)
   microdrive.captive(a,k*.012,-.01473,.0318*f,.00173,trayfit.satin,k+f*.471,False)
 a.V[start:]=[(u-x,.852-y,z+t) for x,y,t in a.V[start:]]
 for k in sides:
  stud=x+side*.0601*k
  a.plate(stud,.853352,-.046,.0094,.00112,.0097,iron,.00218,.00026,6)
  off=len(a.V)
  microdrive.captive(a,-stud,-.8539,-.046,.00316,trayfit.satin,j*1.37+.77*k+side*.418)
  a.V[off:]=[(-vx,-vy,vz) for vx,vy,vz in a.V[off:]]
  a.plate(u+k*.022,.859,-.037,.0054,.012,.008,al,.0014,.00054)
 a.plate(u,.864,-.037,.049,.005,.009,cold,.00174,.00061,3)
 a.plate(u,.86681,-.037,.033,.0015,.005,cyan if j%2 else amber,.00096,.00031)
 for i in range(6):a.box(u+(i-2.5)*.0051,.8676,-.037,.00114,.00054,.00411,lap)


def witness(c,anchor,code,pivots):
 """Two shuttered 24 V service bars inside the cabinet return. The door contacts are normally open."""
 from responses import drive
 args=[('latchA',pivots[0],'rotation_euler[2]'),('latchB',pivots[1],'rotation_euler[2]')]
 f='max(0,min(1,(max(latchA,-latchB)-0.065)*3.9))'
 opal=smoke.copy();opal.name='14  |  Access lamp   •   '+code
 p=bsdf(opal);p.inputs['Emission Color'].default_value=(.839,.934,1.,1)
 p.inputs['Transmission Weight'].default_value=0.
 opal.cycles.emission_sampling='NONE'
 drive(p.inputs['Emission Strength'],'default_value',args,'3.37*'+f)
 a=Batch()
 for k in sides:
  x=k*.391;y=1.058;z=1.354
  for zz in [.259,1.43,2.423]:
   a.plate(k*.405,y,zz,.037,.024,.046,lap,.003,.0008)
   a.cyl(k*.404,y+.014,zz,.005,.009,tin,'y',6,.00054)
  off=len(a.V)
  a.plate(0,0,0,.029,.022,2.273,cold,.006,.0015,4)
  a.plate(0,-.011,0,.023,.005,2.241,nick,.005,.00073,4)
  a.plate(0,-.0141,0,.017,.004,2.19,opal,.005,.00081,4)
  for zz in [-1.117,1.117]:
   a.plate(0,-.013,zz,.024,.018,.041,lap,.003,.0007)
   a.screw(0,-.022,zz,.0041,tin,black,n=12,phase=.221*zz)
  for j in sides:
   a.plate(j*.013,-.013,0,.003,.012,2.229,iron,.0014,.00041)
  pivot=axis(-k*1.011)
  a.V[off:]=[Vector((x,y,z))+pivot@Vector(t) for t in a.V[off:]]
  p=Vector((x,y,z))+pivot@Vector((0,-.023,0))
  ob=lamp(c,'Cage   /   '+code+'   •   access light',p,(0,.813,z),0.,(.823,.938,1.),.016,2.191,spread=115)
  ob.parent=anchor
  drive(ob.data,'energy',args,'1.6*'+f)
  ob['control']='Either leaf past 3.7 degrees'
 a.emit(c,'Reed switch   /   '+code+'   •   service lights',parent=anchor)

