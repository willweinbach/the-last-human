"""Fire return between the switch room and an enclosed egress stair. Local negative Y faces switchgear."""
from finishes import *
import responses
from cardcage import mark
skin=mat('04  |  Fire skin   •   enamel',(.254,.307,.33),.395,.112,.204,stock='serviceEnamel',span=.891,bump=.000101,amp=.078,fine=True)
enamel=mat('04  |  Exit marking   •   bottle green',(.031,.116,.098),.496,.08,.026,stock='highwayPaint',span=.367,bump=.00009,amp=.134)
tread=mat('04  |  Anti-slip   •   corundum',(.139,.159,.17),.653,.134,.077,stock='rubberWear',span=.253,bump=.00037,amp=.344,fine=True,variation=.086)
polish_layer(tread,'floorWear',1.618,.124)
def source(c,root,name,p,q,area,colour,w,h,angle=126):
 o=lamp(c,name,p,q,area,colour,w,h,spread=angle);o.parent=root;return o
def bore(a,x,y,z,r,boreRadius,h,m):
 # Bearing sleeve extruded around an open axis.
 base=len(a.V);n=36;t=h*.5
 for j,(rr,hi) in enumerate([(r-.001,-t),(r,-t+.001),(r,t-.001),(r-.001,t),(boreRadius+.00054,t),(boreRadius,t-.00054),(boreRadius,-t+.00054),(boreRadius+.00054,-t)]):
  for k in range(n):
   phi=2*pi*k/n;a.V.append((x+rr*cos(phi),y+rr*sin(phi),z+hi))
 for j in range(8):
  i=base+j*n;k=base+((j+1)%8)*n
  for l in range(n):
   r=(l+1)%n;a.face((i+l,i+r,k+r,k+l),m,smooth=j in (1,5))
def drive2(d,k,index,params,expression):
 assert len(expression)<255
 driver=d.driver_add(k,index).driver;driver.type='SCRIPTED'
 for title,ob,prop in params:
  a=driver.variables.new();a.name=title;a.type='SINGLE_PROP';a.targets[0].id=ob;a.targets[0].data_path=prop
 driver.expression=expression
def turn_cap(a,x,y,z,phi):
 # Pair of stepped D sections over a common base. A real slot remains between them.
 from isolate import rivet
 a.profile((x,y,z),[(0,.00518),(.0007,.00586),(.0031,.00586),(.00325,.00576)],rivet,'y',48,iron)
 for sg in sides:
  off=len(a.V);N=31
  for j,(h,r,gap) in enumerate(((.00319,.00581,.00062),(.00432,.00581,.00062),(.00455,.00569,.00068),(.00468,.00542,.00077))):
   q=math.acos(gap/r)
   for i in range(N):
    t=phi-q+2*q*i/(N-1)
    a.V.append((x+sg*r*cos(t),y-h,z+sg*r*sin(t)))
   if j:
    start=off+(j-1)*N
    for ii in range(N):
     p=start+ii;w=start+(ii+1)%N
     a.face((p,w,w+N,p+N),rivet,smooth=(ii<N-1))
  a.face(tuple(reversed(range(off,off+N))),rivet)
  a.face(tuple(range(off+N*3,off+N*4)),rivet)
def closer(c,root,leaf,frame,door):
 from isolate import Press,rivet,dress
 a=Press();b=Batch();g=Batch()
 # Valve body and separately milled end caps, spindle covers, mounting screws and adjusting plugs.
 a.plate(.257,-.026,2.138,.368,.024,.129,inox,.011,.002)
 a.plate(.257,-.065,2.138,.313,.086,.109,cold,.017,.0035,5)
 a.plate(.258,-.11,2.138,.298,.017,.095,iron,.011,.003,6)
 a.plate(.217,-.1189,2.139,.166,.002,.051,nick,.004,.00051,4)
 for k in sides:
  x=.257+k*.143
  a.plate(x,-.069,2.138,.028,.102,.106,dress,.012,.003,8,'x')
  for h in sides:
   a.screw(.257+k*.169,-.038,2.138+h*.041,.0076,tin,iron,phase=k*h)
   a.cyl(x,-.12033,2.138+h*.028,.0071,.0016,iron,'y',40,.00032)
   turn_cap(a,x,-.12101,2.138+h*.028,k*h*.643+.331*k-.441*h)
 a.cyl(.311,-.096,2.1415,.029,.111,lap,n=36,ch=.0026)
 a.cyl(.311,-.096,2.199,.024,.011,inox,n=36,ch=.0015)
 a.cyl(.311,-.096,2.214,.0086,.038,brass,n=36,ch=.0011)
 a.cyl(.311,-.096,2.232,.013,.007,tin,n=6,ch=.0007)
 a.cyl(.311,-.096,2.08,.026,.016,nick,n=32,ch=.002)
 a.plate(.358,-.119,2.134,.054,.003,.041,black,.003,.0005)
 from stockmark import stamp
 stamp(a,'K07C',.358,-.1205,2.131,.051,.021,label)
 mark(a,'K  /  07',.214,-.119992,2.14,.017,ivory)
 a.emit(c,'Closing valve   /   casting and adjusters',parent=leaf,bevel=.00038)
 # Fixed anchor on the underside of the lintel.
 frame.plate(-.124,-.087,2.303,.136,.052,.064,tin,.008,.0014)
 frame.plate(-.124,-.115,2.284,.113,.076,.019,inox,.007,.0012,4,'z')
 for u in sides:frame.screw(-.124+.051*u,-.114,2.315,.0083,tin,iron,phase=u)
 frame.cyl(-.124,-.126,2.27,.018,.038,iron,n=32,ch=.002)
 frame.cyl(-.124,-.126,2.2507,.019,.0028,brass,n=32,ch=.0007)
 frame.cyl(-.124,-.126,2.239,.0086,.037,tin,n=32,ch=.0012)
 frame.cyl(-.124,-.126,2.223,.013,.007,tin,n=6,ch=.0007)
 # Equal arms simplify the crank. P is the drive spindle, F the fixed lintel bearing.
 p=link(c,'Closer   /   moving spindle',None,(.311,-.096,2.217),0,root)
 elbow=link(c,'Closer   /   knee',None,(.072,-.35,2.217),0,root)
 for obj in [p,elbow]:obj.empty_display_size=.019;obj.lock_location=(True,)*3
 v=[('r',door,'rotation_euler[2]')]
 drive2(p,'location',0,v,'.504-.193*cos(r)+.186*sin(r)')
 drive2(p,'location',1,v,'.09-.193*sin(r)-.186*cos(r)')
 inputs=[('x',p,'location[0]'),('y',p,'location[1]')]
 factor='sqrt(max(0,0.34**2/((x+.124)**2+(y+.126)**2)-.25))'
 drive2(elbow,'location',0,inputs,'(x-.124)*.5+(y+.126)*'+factor)
 drive2(elbow,'location',1,inputs,'(y-.126)*.5-(x+.124)*'+factor)
 fixed=link(c,'Closer   /   shoe',None,(-.124,-.126,2.217),0,root)
 for i,obj in enumerate([p,fixed]):
  holder=link(c,'Closer   /   bearing '+str(i+1),None,(0,0,0),0,obj)
  z=i*.021;t=Press()
  t.plate(.17,0,z,.303,.027,.014,inox if not i else cold,.009,.00193,5,'z')
  bore(t,0,0,z,.022,.0095,.021,iron)
  bore(t,.34,0,z,.022,.0103,.016,nick)
  t.box(.169,0,z+.007,.251,.012,.00184,zn)
  if i:
   t.plate(.168,0,z,.106,.037,.028,dress,.004,.0018,7,'x')
   t.cyl(.223,0,z,.023,.016,rivet,'x',6,.0016)
   t.cyl(.109,0,z,.021,.013,rivet,'x',6,.0018)
   for at in (.1015,.2321):
    t.cyl(at,0,z,.0168,.00273,dress,'x',42,.00046)
   # Witness marks on the two flanks of the forged sleeve.
   for sg in sides:
    for l in range(7):
     t.box(.168+.00773*(l-3),.01852*sg,z,.000493,.000088,.00814 if l%3==0 else .00451,iron)
  t.emit(c,'Closer   /   '+('forearm' if i else 'main arm'),parent=holder,bevel=.00072)
  obj.empty_display_size=.017
  con=holder.constraints.new('DAMPED_TRACK');con.name='Equal arm linkage';con.target=elbow;con.track_axis='TRACK_X'
 b.cyl(0,0,.01,.0096,.047,brass,n=36,ch=.0017)
 b.cyl(0,0,.0105,.019,.0033,tin,n=32,ch=.0007)
 b.cyl(0,0,.033,.014,.006,tin,n=24,ch=.001)
 b.cyl(0,0,.036,.011,.006,nick,n=6,ch=.0007)
 b.cyl(0,0,-.012,.016,.006,inox,n=24,ch=.001)
 b.emit(c,'Closer   /   centre pin',parent=elbow)
def exit_head(c,root,a):
 # Concealed emergency light and externally charged illuminated sign.
 a.plate(0,-.053,2.457,.395,.113,.143,lap,.018,.003)
 a.plate(0,-.117,2.459,.361,.026,.11,enamel,.011,.002)
 for k in sides:
  a.plate(k*.195,-.069,2.459,.024,.117,.118,iron,.009,.002,4,'x')
  a.screw(k*.169,-.13,2.459,.0056,al,black)
  a.plate(k*.252,-.062,2.411,.046,.226,.056,iron,.004,.0012,4,'x')
  a.plate(k*.252,-.176,2.411,.036,.063,.114,inox,.009,.0019)
  a.cyl(k*.249,-.167,2.427,.017,.057,nick,'x',22,.002)
  a.plate(k*.277,-.21,2.426,.043,.141,.071,lap,.008,.0012,4,'x')
  a.plate(k*.278,-.241,2.404,.156,.086,.069,iron,.013,.0024,5,'z')
  a.plate(k*.278,-.241,2.369,.148,.079,.016,al,.008,.0016,5,'z')
  a.plate(k*.278,-.241,2.36,.131,.068,.014,head,.006,.0015,4,'z')
  for j in range(3):a.box(k*.278+(j-1)*.041,-.241,2.352,.0025,.069,.007,iron)
  source(c,root,'Emergency   /   recessed optic',(k*.278,-.241,2.347),(k*.091,-.087,1.221),3.25,(.982,.877,.736),.135,.061)
 lettering(c,'EXIT',(0,-.13027,2.459),.096,glints[1],0,parent=root,spacing=1.21,thick=.0006)
 a.cyl(.13,-.131,2.425,.0038,.003,glints[1],'y',17)
def build(c,x0,flight=None):
 root=link(c,'Port   /   fire return',None,(x0-4.185,-1.194,-1.314),pi/2) if flight is None else link(c,'Port   /   lower return',None,(-1.351,2.414,-3.42),pi/2,flight)
 upper=flight is None
 frame=Batch();pan=Batch();h=Batch()
 # Door stop, press-formed lining and threshold. Bearing on outward side.
 for i in sides:
  frame.plate(.558*i,-.004,1.179,.102,.147,2.383,iron,.011,.003)
  frame.plate(.569*i,.103,1.179,.082,.093,2.383,iron,.008,.002)
  frame.plate(.516*i,-.049,1.148,.039,.05,2.286,rub,.006,.001)
  frame.box(.586*i,-.081,1.176,.014,.009,2.331,al)
  for j in range(4):frame.screw(.569*i,-.078,.192+.653*j,.0074,inox,black,phase=.6*j)
  for j in sides:frame.plate(i*.648,.012,1.175+.585*j,.099,.097,1.167,wall,.008,.002)
 frame.plate(0,.025,2.327,1.101,.224,.113,iron,.007,.002)
 frame.plate(0,-.035,2.289,1.006,.092,.028,rub,.004,.001)
 frame.plate(0,.028,.003,1.087,.211,.012,tin,.004,.001,axis='z')
 frame.plate(0,.024,2.462,1.447,.087,.163,wall,.006,.001)
 for j in range(6):frame.box(0,-.042+.031*j,.009,.988,.004,.0025,nick)
 door=link(c,'Egress   /   rotate Z',None,(.504,.09,0),0,root)
 door['landing']='Upper' if upper else 'Lower'
 door['fire_door']=True;door['max_angle']=-94.;door.lock_location=(True,)*3;door.lock_rotation=(True,True,False);door.lock_scale=(True,)*3
 m=door.constraints.new('LIMIT_ROTATION');m.owner_space='LOCAL';m.use_limit_z=True;m.min_z=radians(-94.);m.max_z=0;m.use_transform_limit=True;m.name='Hinge stop'
 leaf=link(c,'Egress   /   lock edge',None,(-.504,-.09,0),0,door)
 pan.plate(0,.023,1.14,.979,.077,2.244,cold,.006,.0014)
 pan.plate(0,-.013,1.14,.972,.009,2.229,skin,.006,.002)
 pan.plate(0,.061,1.14,.971,.007,2.217,skin,.005,.0013)
 pan.plate(0,-.019,.274,.923,.005,.438,inox,.006,.001)
 pan.plate(0,.066,.238,.916,.005,.347,nick,.007,.001)
 for i in sides:
  for j in sides:
   pan.screw(.432*i,-.0215,.274+.189*j,.0066,tin,iron,phase=.68*j)
   pan.cyl(.433*i,.07,.238+.151*j,.0064,.005,tin,'y',16,.00075)
  pan.plate(.392*i,-.062,1.055,.115,.091,.183,iron,.019,.006)
  pan.plate(.394*i,-.113,1.055,.096,.027,.154,tin,.021,.003)
  pan.plate(.394*i,-.128,1.055,.062,.008,.087,key,.011,.002)
  for z in (.998,1.111):pan.screw(.394*i,-.1268,z,.0064,iron,black,phase=.594)
  h.cyl(.387*i,-.095,1.06,.024,.123,iron,'x',32,.002)
 pan.plate(0,-.119,1.054,.754,.053,.104,iron,.024,.007,5)
 pan.plate(0,-.15,1.054,.676,.028,.086,inox,.019,.005,5)
 for j in sides:pan.box(0,-.1642,1.054+.0265*j,.607,.0008,.0018,cold)
 lettering(c,'PUSH    TO    OPEN',(0,-.16441,1.055),.032,ink,1,parent=leaf,spacing=1.29,thick=.00054)
 pan.plate(0,-.021,1.628,.479,.011,.216,iron,.013,.002)
 pan.plate(0,-.028,1.628,.468,.005,.194,cold,.009,.002)
 for j in sides:pan.screw(j*.216,-.0305,1.626,.0052,tin,ink)
 lettering(c,'ELECTRICAL' if upper else 'PLANT',(0,-.0308,1.656),.059,ivory,0,parent=leaf,spacing=1.12,thick=.00061)
 lettering(c,'SERVICE    /    07' if upper else 'LOWER    /    06',(0,-.0308,1.584),.029,ivory,1,parent=leaf,thick=.0006)
 pan.plate(-.391,.066,1.093,.106,.011,.274,iron,.017,.0021)
 pan.plate(-.391,.073,1.093,.094,.009,.261,al,.012,.0021)
 pan.cyl(-.391,.089,1.163,.033,.036,lap,'y',36,.0023)
 pan.cyl(-.391,.108,1.163,.024,.014,tin,'y',28,.0012)
 pan.box(-.391,.116,1.163,.003,.003,.021,iron)
 pan.cyl(-.391,.109,1.032,.021,.079,inox,'y',28,.002)
 pan.plate(-.324,.149,1.032,.162,.032,.029,inox,.011,.005,5,'z')
 pan.cyl(-.255,.139,1.032,.014,.036,inox,'y',22,.003)
 pan.plate(-.0001,.066,1.633,.354,.01,.108,enamel,.007,.0023)
 lettering(c,'SWITCH   /   07' if upper else 'STAIR   /   B',(0,.0711,1.633),.031,ivory,1,rot=(pi/2,0,pi),parent=leaf,thick=.0003)
 for j in range(3):
  z=.226+j*.914
  frame.plate(.551,.17,z,.069,.072,.168,nick,.009,.002)
  frame.plate(.567,.126,z,.082,.09,.138,iron,.008,.0012)
  h.plate(.447,.067,z,.085,.015,.149,inox,.007,.0015)
  h.plate(.463,.081,z,.061,.022,.069,tin,.004,.0011)
  bore(h,.504,.09,z,.017,.0095,.071,al)
  frame.cyl(.504,.09,z,.0087,.113,inox,n=24,ch=.0014)
  for u in sides:
   h.cyl(.43,.075,z+u*.049,.0069,.005,iron,'y',20,.0008)
   frame.cyl(.504,.09,z+u*.061,.019,.044,tin,n=32,ch=.0018)
   frame.cyl(.504,.09,z+u*.085,.013,.008,iron,n=6,ch=.001)
   frame.cyl(.523,.098,z+u*.06,.015,.05,tin,'x',20,.002)
   frame.cyl(.504,.09,z+u*.0375,.015,.0032,brass,n=28,ch=.00063)
 exit_head(c,root,frame)
 closer(c,root,leaf,frame,door)
 frame.emit(c,'Egress   /   steel jamb and pin seats',parent=root,bevel=.00064)
 pan.emit(c,'Egress   /   fire door and push latch',parent=leaf,bevel=.00053)
 h.emit(c,'Egress   /   hinge leaves',parent=leaf,bevel=.00058)
 if upper:landing(c,link(c,'Stair B   /   landings',None,(0,.715,0),0,root))
 else:
  import crosswalk
  crosswalk.build(c,root,enamel)
saddle_metal=mat('02  |  Rail   •   pickled joint',(.341,.366,.388),.358,.931,.041,stock='machineSatin',span=.071,bump=.000017,amp=.114,polish=.083,variation=.082)
railfinish=mat('02  |  Rail   •   spun return',(.431,.462,.49),.285,.952,.088,stock='aluminum',span=.267,bump=.000041,amp=.133,polish=.071,anis=.244,fine=True)
def post(a,x,y,h,L):
 # Cope the top of each tube to the underside of the actual bent handrail.
 # The intersection with a constant-y plane is the local rail curve offset
 # by the height available on the circular cross-section at that y.
 path=np.array([(v.x,v.z) for v in L])
 U=np.diff(path,axis=0);U/=np.linalg.norm(U,axis=1)[:,None]
 T=np.vstack([U[0],U[:-1]+U[1:],U[-1]])
 T/=np.linalg.norm(T,axis=1)[:,None]
 def cope(dx,dy):
  q=path+sqrt(max(0,.0215**2-dy**2))*T[:,::-1]*(1.,-1.)
  return float(np.interp(x+dx,q[:,0],q[:,1]))
 # A 2.6 mm fishmouth fillet. The heat-affected edge is distinct from the
 # brushed post, tapering near the two vertical tangencies.
 n=64;start=len(a.V)
 for j,(rad,off,m) in enumerate([(.02088,-.0,railfinish),(.02088,-.00561,railfinish),(.02088,-.00331,railfinish),(.02097,-.00276,saddle_metal),(.02156,-.00193,saddle_metal),(.02257,-.00114,saddle_metal),(.02334,-.00042,saddle_metal),(.02359,.00026,saddle_metal)]):
  for i in range(n):
   phi=2*pi*i/n;si=sin(phi);co=cos(phi)
   w=1.-abs(si)**7*.891
   r=.02088+(rad-.02088)*w
   px,py=r*co,r*si
   z=h+.022 if j==0 else cope(px,py)+off*(.6+.4*w)+(.000092*sin(23*phi+h*121.7) if j>=4 else 0.)
   a.V.append((x+px,y+py,z))
  base=start+(j-1)*n
  if j:
   for i in range(n):
    a1=base+i;b1=base+(i+1)%n;a.face((a1,b1,b1+n,a1+n),m,smooth=j not in (3,))
 a.face(tuple(reversed(range(start,start+n))),railfinish)
 # The coped rim is non-planar. Carry its closing fan inside the handrail
 # with an analytic interior point. No n-gon tessellation across the seam.
 end=len(a.V);a.V.append((x,y,cope(0,0)+.013))
 for i in range(n):a.face((end-n+i,end-n+(i+1)%n,end),saddle_metal)
def arch(a,v,x0,x1,z0,z1):
 # A single formed handrail, with eased transitions at the posts.
 h=1.017
 path=[(x0-.338,v,z0+.52),(x0-.338,v,z0+h),(x0,v,z0+h),
       (x1,v,z1+h),(x1+.358,v,z1+h),(x1+.358,v,z1+.52)]
 pts=list(map(Vector,path));L=[pts[0]]
 for j in range(1,len(pts)-1):
  p=pts[j];e=(pts[j-1]-p).normalized();f=(pts[j+1]-p).normalized()
  d=.089 if j in [1,4] else .039
  L+=bez(p+e*d,p+e*d*.357,p+f*d*.357,p+f*d,11)
 L.append(pts[-1])
 n=60;start=len(a.V);r=.0215
 for j,p in enumerate(L):
  u=(L[min(len(L)-1,j+1)]-p).normalized();w=(p-L[max(0,j-1)]).normalized();t=(u+w).normalized()
  A=Vector((0,1,0));B=t.cross(A).normalized()
  for k in range(n):
   q=2*pi*k/n;a.V.append(p+A*(r*cos(q))+B*(r*sin(q)))
  if j:
   i0=start+(j-1)*n
   for k in range(n):
    g=i0+k;l=i0+(k+1)%n;a.face((g,l,l+n,g+n),railfinish,smooth=True)
 a.face(tuple(reversed(range(start,start+n))),al)
 a.face(tuple(range(len(a.V)-n,len(a.V))),al)
 for npost in (0,3,6,9):post(a,x0+(x1-x0)*npost/9,v,z0+(z1-z0)*npost/9,L)
 a.rod((x0-.338,v,z0+.529),(x0,v,z0+.529),.018,al,24)
 a.rod((x0,v,z0+.529),(x1,v,z1+.529),.018,al,24)
 a.rod((x1,v,z1+.529),(x1+.358,v,z1+.529),.018,al,24)
def stanchion(a,x,y,h,slope,sg,j):
 # Turned socket with a fine lip, isolated from the steel by a slim EPDM collar.
 bore(a,x,y,h+.043,.0327,.02123,.029,inox)
 bore(a,x,y,h+.059,.0251,.02091,.0041,rub)
 bore(a,x,y,h+.031,.0361,.0287,.004,iron)
 a.cyl(x,y+.0322*sg,h+.043,.00566,.0041,iron,'y',16,.00046)
 a.cyl(x,y+.03413*sg,h+.043,.00269,.00087,black,'y',6,.00023)
 # Socketed side rail and crimp. Keep the top rail entirely smooth under the hand.
 for sign in sides:
  q=0 if (j==0 and sign<0) or (j==9 and sign>0) else slope
  r=Euler((0,pi*.5-atan2(q,1),0)).to_matrix()
  start=len(a.V)
  bore(a,0,0,.0365*sign,.02084,.01798,.022,inox)
  bore(a,0,0,.0486*sign,.0199,.01798,.0034,iron)
  a.V[start:]=[Vector((x,y,h+.529))+r@Vector(v) for v in a.V[start:]]
def landing(c,root):
 # An isolated set has no scenery beyond the original end wall. Give it a block stair and quarter-space.
 a=Batch();r=Batch();f=Batch()
 # Upper and lower half-landings, two runs with a shared edge.
 x=.999;step=.284;rise=.171;width=1.304;mid=1.664;gap=.206
 sockets=Batch()
 xmax=x+step*10;limit=xmax+1.479
 a.box(-.139,.586,-.113,2.276,2.329,.225,slab)
 a.box(-.139,2.433,-3.533,2.276,1.418,.225,slab)
 a.box(-.139,1.648,-1.799,2.276,.147,3.368,slab)
 a.box(3.152,-.193,.097,4.342,.73,5.827,slab)
 a.box(3.155,.162,1.497,4.351,.041,.135,enamel)
 for j in range(5):
  a.box(1.365+.857*j,.173,.207,.846,.04,.136,iron)
  for k in sides:r.cyl(1.365+.857*j+k*.323,.15,.207,.008,.009,inox,'y',12,.001)
 a.box(xmax+.735,1.661,-1.812,1.489,2.989,.204,slab)
 for k in sides:
  y=mid+(gap/2+width/2)*k
  for j in range(10):
   h=-rise*(j+1 if k<0 else 19-j)
   u=x+step*(j+.5);a.box(u,y,h-.104,step,width+.04,.188,slab)
   a.box(u,y,h-.188,step-.001,width+.044,.056,zn)
   a.box(u,y,h-.007,step-.001,width+.052,.015,inox)
   a.box(u+k*.029,y,h+.0015,step-.063,width+.042,.005,tread)
   a.box(u-k*(step/2-.028),y,h+.002,.058,width+.057,.009,amber if j in [0,9] else iron)
   for m in range(3):a.box(u-k*(step/2-.01-m*.014),y,h+.007,.0035,width-.077,.0016,key)
   for sd in sides:
    r.screw(u-k*(step/2-.027),y+sd*.637,h+.0064,.0058,inox,iron,'z',phase=.719*j)
   if j in [0,3,6,9]:
    for sd in sides:
     v=y+sd*.584
     stanchion(sockets,u,v,h,k*rise/step,sd,j)
     r.cyl(u,v,h+.012,.064,.033,iron,n=24,ch=.003)
     for m in range(3):
      t=2*pi*m/3;r.cyl(u+.043*cos(t),v+.043*sin(t),h+.031,.008,.014,tin,n=6,ch=.001)
  z0=-rise*(1 if k<0 else 19);z1=-rise*(10 if k<0 else 10)
  for sd in sides:
   v=y+.584*sd
   arch(r,v,x+step*.5,xmax-step*.5,z0,z1)
   # Side stringer, folded in two directions. Each tread bears on an angle.
   c1=x+step*5;h=(z0+z1)*.5-.094;ang=-atan2(z1-z0,step*9);run=step*10/cos(ang)
   a.box(c1,y+sd*.682,h,run+.18,.021,.271,zn,(0,ang,0))
   for top in sides:
    a.box(c1+top*.139*sin(ang),y+sd*.668,h+top*.139*cos(ang),run+.181,.053,.013,iron,(0,ang,0))
   for j in range(10):
    u=x+step*(j+.5);h=z0+(z1-z0)*j/9
    a.box(u,y+sd*.627,h-.224,.233,.103,.019,iron)
    for m in sides:
     bolt=u+m*.061;level=h-.104-m*.061*tan(ang)
     r.cyl(bolt,y+sd*.694,level,.01741,.00341,railfinish,'y',40,.00059)
     r.cyl(bolt,y+sd*.7003,level,.013,.011,iron,'y',6,.00114,phase=.339*m+.79*j)
     r.cyl(bolt,y+sd*.7061,level,.0078,.0039,tin,'y',32,.00087)
     for q in (-1,1):r.cyl(bolt,y+sd*(.70715+.00129*q),level,.008,.000617,inox,'y',32,.00011)
 # Return behind the upper landing. Full station-width access to the staircase passage.
 for z0 in [0,-3.42]:
  y=.914 if z0==0 else 2.427
  for j in range(4):
   a.box(-.988+j*.592,y,z0-.001,.583,1.412,.012,sill)
  if z0==0:
   a.box(-.139,-.185,-.001,2.27,.763,.012,sill)
   f.plate(-1.217,y,z0+1.57,.105,.759,.447,iron,.028,.003,5,'x')
   for j in range(11):f.box(-1.143,y,z0+1.387+j*.035,.071,.669,.0066,al,(0,.441,0))
 # Walls, slab bands, conduit, painted arrows and recessed stair nosing light.
 a.box(-1.358,.541,-.241,.181,2.438,6.631,slab)
 a.box(-1.358,3.168,-.241,.181,.211,6.631,slab)
 a.box(-1.358,2.414,1.052,.181,1.313,3.953,slab)
 a.box(limit+.091,1.664,-.241,.185,3.27,6.631,slab)
 a.box(2.062,3.246,-.249,6.751,.205,6.629,slab)
 a.box(3.002,-.646,-.241,4.657,.192,6.631,slab)
 a.box(-.989,-.643,-.245,.677,.184,6.629,slab)
 a.box(-.009,-.637,-1.789,1.312,.18,3.544,slab)
 a.box(0,-.637,2.79,1.48,.18,.577,slab)
 a.box(1.977,1.294,3.085,6.735,4.062,.214,slab)
 a.box(1.959,1.294,-3.592,6.735,4.062,.178,slab)
 a.box(-.131,1.659,.55,2.268,.141,1.127,slab)
 a.box(-.12,1.659,1.109,2.303,.162,.036,zn)
 for j in range(6):
  u=-.697+j*1.091
  for v in [1.647,-1.652]:
   a.box(u,3.128,v,1.083,.043,3.289,slab)
  a.box(u,3.099,.774,1.088,.012,.166,enamel)
  for z in [.506,1.855,2.633,-.36,-1.853,-3.039]:
   for off in sides:
    f.cyl(u+off*.404,3.104,z,.019,.012,cold,'y',20,.003)
    f.cyl(u+off*.404,3.096,z,.013,.006,slab,'y',20,.002)
 for u in [3.96,4.187]:
  r.cyl(u,2.991,1.443,.056,2.975,red,n=28,ch=.003)
  r.cyl(u,2.991,-.913,.056,1.791,red,n=28,ch=.003)
  r.cyl(u,2.991,2.938,.084,.091,iron,n=32,ch=.004)
  r.cyl(u,2.991,2.918,.091,.012,tin,n=36,ch=.002)
  r.cyl(u,2.991,-1.71,.086,.069,iron,n=28,ch=.002)
  for z in [-1.598,-.362,1.118,2.641]:
   r.cyl(u,2.991,z,.071,.07,iron,n=24,ch=.002)
   r.box(u,3.058,z,.047,.111,.051,zn)
   r.cyl(u,2.921,z,.014,.032,tin,'y',6,.002)
 # Graphics are painted on the far, sealed wall, positioned above its datum stripe.
 lettering(c,'07',(-.246,3.1051,1.761),.846,enamel,4,parent=root,thick=.00132)
 lettering(c,'E L E C T R I C A L',(-.224,3.1051,1.268),.063,ink,1,parent=root,thick=.00129)
 lettering(c,'STAIR    /    B',(-.252,3.0924,.774),.077,ivory,1,parent=root,thick=.00136)
 import direction
 direction.mark(f,enamel)
 for j in range(3):
  u=-.139+2.318*j
  a.plate(u,1.939,2.831,.271,1.273,.14,iron,.018,.004,4,'z')
  a.plate(u,1.939,2.747,.228,1.199,.061,head,.029,.008,5,'z')
  for k in sides:
   a.box(u+.115*k,1.939,2.75,.013,1.23,.059,tin)
   for l in range(6):a.box(u+.073*k,1.41+.214*l,2.716,.091,.01,.008,inox)
   a.box(u,1.939+.549*k,2.939,.087,.076,.139,zn)
  source(c,root,'Flight   /   protected overhead',(u,1.933,2.692),(u,2.03,.043),39.6 if j!=1 else 17.,(.811,.887,1),.189,1.164,138)
 a.plate(-.147,2.938,-.353,1.339,.152,.125,iron,.016,.002,4,'z')
 a.plate(-.147,2.938,-.424,1.264,.127,.028,head,.014,.002,4,'z')
 for sd in sides:
  a.plate(-.147+sd*.544,3.069,-.347,.128,.102,.17,zn,.012,.0028)
  a.box(-.147+sd*.544,2.983,-.349,.063,.163,.038,iron)
  r.screw(-.147+sd*.544,3.019,-.282,.008,inox,black,phase=1.28)
 source(c,root,'Flight   /   below landing',(-.147,2.931,-.45),(-.146,2.41,-3.24),24.8,(.811,.889,1.),1.258,.103,137)
 import soffit
 soffit.build(c,root)
 # Protected lamp illuminating the channel under the upper flight.
 a.plate(2.353,.273,-1.503,1.347,.224,.152,cold,.013,.0018)
 a.plate(2.353,.385,-1.503,1.291,.033,.096,head,.009,.003)
 for sd in sides:
  a.box(2.353+.627*sd,.311,-1.503,.039,.221,.142,iron)
  r.screw(2.353+.627*sd,.2,-1.507,.008,tin,black)
  a.plate(-.147+.605*sd,2.935,-.351,.036,.164,.148,zn,.004,.0011,4,'z')
  r.screw(-.147+.605*sd,2.851,-.351,.0077,inox,black,phase=sd)
  for i in range(4):a.box(-.147+sd*(.332+i*.047),2.858,-.363,.029,.002,.005,rub)
 source(c,root,'Stair   /   cleaning light',(2.353,.414,-1.503),(2.349,1.921,-1.567),13.91,(.982,.834,.641),1.216,.072,157)
 a.plate(-.143,-.352,2.88,1.194,.171,.211,iron,.028,.004,4,'z')
 a.plate(-.143,-.354,2.771,1.127,.137,.032,head,.022,.002,5,'z')
 source(c,root,'Stair   /   bearing light',(-.143,-.352,2.736),(.324,-.454,1.354),9.74,(.978,.908,.841),1.091,.113)
 build(c,None,root)
 sockets.emit(c,'Fire stair   /   collars and swaged bushes',parent=root)
 r.emit(c,'Fire stair   /   turned handrail and risers',parent=root,bevel=.00078)
 a.emit(c,'Fire stair   /   structure and landings',parent=root,bevel=.00138)
 f.emit(c,'Fire stair   /   cradles and ventilation',parent=root,bevel=.0007)
