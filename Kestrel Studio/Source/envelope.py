"""Weather envelope, roll-up receiving bays and maintenance stairs."""
from weatherkit import *
import registration as reg
site=bool(os.getenv("K_STAGE"))
def pier(c,p,width,levels,n,base=0.,breaks=(),depth=.1):
 # Explicit drainage gaps with recessed elastomer. Cut a surrounding panel into returns at openings.
 u=width/n; a=Batch();t=Batch();v=Batch();joints=Batch()
 heights=[base,*levels]
 for i in range(n):
  l0=-.5*width+i*u;r0=l0+u
  for j,(lo,hi) in enumerate(zip(heights,heights[1:])):
   face=W('cast'+str(R.randrange(5)))
   skin=depth+R.uniform(-.002,.002)
   slices=[(l0+.011,r0-.011,lo+.011,hi-.011)]
   for center,w,h in breaks:
    updated=[];a1=center-w/2;a2=center+w/2
    for ll,rr,bb,tt in slices:
     if ll>=a2 or rr<=a1 or h<=bb:updated.append((ll,rr,bb,tt));continue
     if a1-ll>.018:updated.append((ll,a1,bb,tt))
     if rr-a2>.018:updated.append((a2,rr,bb,tt))
     if tt-h>.018:updated.append((max(ll,a1),min(rr,a2),h,tt))
    slices=updated
   for ll,rr,bb,tt in slices:
    a.box((ll+rr)/2,-skin*.5,(bb+tt)/2,rr-ll,skin+.003,tt-bb,face)
    if rr-ll>.529 and tt-bb>.549:
     for x in (ll+.178,rr-.178):
      for z in (bb+.196,tt-.196):
       t.profile((x,-skin,z),[(-.003,.022),(.001,.022),(.002,.019),(.002,.013),(.0004,.011,ironwork)],zinc,'y',12,ironwork)
   if i:
    start=lo
    for center,w,h in breaks:
     if abs(center-l0)<w/2+.009:start=max(start,h)
    if hi-start>.021:joints.box(l0,-depth+.024,(start+hi)/2,.021,.021,hi-start-.01,gasket)
   if j and not any((abs(center-(l0+r0)/2)<w/2 and lo<h) for center,w,h in breaks):
    for ll,rr,bb,tt in slices:
     if bb<lo+.02:joints.box((ll+rr)/2,-depth+.023,lo,rr-ll,.021,.02,gasket)
  h=levels[-1]
  v.box((l0+r0)/2,-.009,h+.031,u-.007,.301,.067,zinc)
  v.box(l0,-.009,h+.067,.062,.31,.015,metal)
  v.box((l0+r0)/2,-.128,h-.029,u-.003,.05,.066,ironwork)
  if base<.12:
   for ll,rr,bb,tt in cutsegments(l0+.008,r0-.008,breaks):
    v.box((ll+rr)/2,-.044,.132,rr-ll,.219,.268,stoop)
    v.box((ll+rr)/2,-.112,.264,rr-ll,.118,.019,zinc,(.156,0,0))
 plates(c,p,'Drainage plane',[('Panel units',a,.007),('Returns and copings',v,.004),('Sealant',joints,.003),('Tie ends',t,0)])
def cutsegments(left,right,openings):
 initial=[(left,right,0,0)]
 for x,w,h in openings:
  res=[]
  for l,r,b,t in initial:
   if l>=x+w/2 or r<=x-w/2:res.append((l,r,0,0));continue
   if x-w/2>l+.007:res.append((l,x-w/2,0,0))
   if x+w/2<r-.007:res.append((x+w/2,r,0,0))
  initial=res
 return initial
def dock(c,parent,x,number):
 d=pack(c,'Load   /   '+number,(x,0,0));d.parent=parent
 f=Batch();a=Batch();g=Batch();v=Batch()
 # Face-mounted steel coiling door and anchored column angles. Backing seal is behind the corrugations.
 f.box(0,.023,2.226,4.526,.051,4.452,shadow)
 a.box(0,-.076,2.228,4.318,.057,4.406,metal)
 for j in range(53):
  z=.134+j*.0818
  a.box(0,-.116,z,4.246,.034,.078,coat)
  a.box(0,-.136,z+.018,4.229,.019,.015,dark,(.072,0,0))
  a.box(0,-.133,z-.03,4.23,.008,.004,zinc)
 for sign in sides:
  xx=sign*2.187
  f.box(xx,-.143,2.268,.182,.219,4.536,metal)
  f.box(xx,-.256,2.223,.122,.042,4.442,ironwork)
  f.box(xx-sign*.097,-.17,2.22,.032,.05,4.415,gasket)
  f.box(xx+sign*.107,-.08,2.262,.083,.201,4.526,zinc)
  for j in range(13):
   g.screw(xx,-.279,.184+j*.336,.0143,zinc,shadow,n=12,washer=True)
  f.box(sign*2.321,-.213,.757,.109,.15,1.515,ochre)
  for z in (.279,.711,1.143):
   f.box(sign*2.321,-.29,z,.108,.004,.168,dark)
  guardpost(g,sign*2.513,-1.42)
  f.box(sign*2.073,-.237,4.577,.197,.353,.562,dark)
  f.rod((sign*2.067,-.556,4.666),(sign*2.067,-1.36,4.903),.031,ironwork)
 f.box(0,-.343,4.563,4.78,.63,.538,dark)
 f.box(0,-.665,4.565,4.741,.056,.502,metal)
 f.box(0,-.744,4.904,5.31,1.448,.115,dark,(.053,0,0))
 f.box(0,-1.473,4.868,5.318,.047,.144,zinc)
 for j in range(9):f.box((j-4)*.574,-.757,4.969,.038,1.382,.045,zinc,(.053,0,0))
 a.box(0,-.144,.073,4.234,.127,.114,ironwork)
 a.box(0,-.137,.013,4.222,.123,.026,gasket)
 for dx in sides:
  for z in (.076,):
   for k in range(7):g.screw(dx*(.241+k*.29),-.209,z,.012,zinc,shadow)
 # Low outside call station.
 g.plate(2.537,-.21,1.313,.227,.224,.429,metal,.023,.01)
 g.plate(2.537,-.334,1.313,.214,.025,.401,coat,.018,.004)
 for j,m in enumerate((red,key,glints[1])):
  g.cyl(2.537,-.354,1.226+j*.081,.032,.017,ironwork,'y',24,.004)
  g.cyl(2.537,-.368,1.226+j*.081,.024,.02,m,'y',24,.006)
 g.cyl(2.537,-.183,2.904,.022,2.777,zinc,n=12)
 for fz in (1.763,2.83,4.066):
  g.box(2.537,-.143,fz,.119,.09,.056,ironwork)
 # Work light faces out under the rain shade
 for dx in (-1.2,1.2):
  f.box(dx,-.961,4.763,1.256,.192,.098,ironwork)
  f.box(dx,-.961,4.704,1.188,.156,.026,W('iceCell'))
  practical(c,d,'Dock seal   /   '+number,(dx,-.966,4.681),(dx,-1.66,.4),62,(.731,.862,1.),1.18,.148,122)
 for j in range(5):
  for k in sides:
   v.box(k*2.553,-2.49-j*1.049,.0001,.095,.986,.0022,ochre)
 v.box(0,-7.467,.0001,5.2,.152,.0022,white)
 for j in range(7):v.box((j-3)*.71,-.717,.0001,.686,.284,.0022,nick)
 for j in range(105):v.box((j-52)*.047,-.717,.0018,.028,.233,.002,shadow)
 plates(c,d,'Receiving   '+number,[('Guide tracks',f,.005),('Roll door',a,.002),('Anchors',g,0),('Gutter and paint',v,0)])
 warning(c,d,0,-.695,4.563,'RECEIVING   /   '+number,w=1.846,h=.33,base=cold,fs=.235)
 return d
def hollow():
 # Clear only the rear service depth from the original filled mass, retaining the entire roof and all original front components.
 import bmesh
 o=D.objects['Plant access · paired hollow metal doors · graphite']
 bm=bmesh.new();bm.from_mesh(o.data)
 verts=[v for v in bm.verts if abs(abs(v.co.x)-21.065)<.001 and min(abs(v.co.y-9.15),abs(v.co.y-36.05))<.001 and min(abs(v.co.z),abs(v.co.z-9.134))<.001]
 assert len(verts)==8,len(verts)
 # Narrow the volume at the bottom. Restore upper and side construction with a continuous roof surface.
 for v in verts:
  if v.co.z<1:v.co.z=8.755
 bm.to_mesh(o.data);bm.free()
 a=Batch()
 if site:return reg.connect(a)
 import servicebay;servicebay.mass(a)
 for sign in sides:a.box(20.876*sign,33.51,4.3775,.378,5.08,8.755,dark)
 a.box(0,33.486,.013,41.374,5.032,.028,stoop)
 def addregion(l,r,h0,h):
  a.box((l+r)*.5,35.903,(h+h0)*.5,r-l,.294,h-h0,dark)
 for l,r,b0,t in cutsegments(-20.687,20.687,[(0,4.47,4.38),(-7.021,4.47,4.38)]):addregion(l,r,0,4.38)
 addregion(-20.687,20.687,4.38,8.755)
 # A steel-framed loading corridor behind the seals.
 for x in (-19.459,-12.772,-3.485,3.488,10.51,17.509):
  for y in (31.267,35.546):
   a.box(x,y,4.23,.243,.31,8.415,metal)
   a.box(x,y,.45,.36,.399,.85,ochre)
  a.box(x,33.367,8.543,.289,4.853,.417,metal)
 for j in range(3):a.box(0,31.135,1.13+j*2.52,41.42,.311,2.5,wall)
 return a
def stairs(c,base):
 # Four flights with alternating inner and outer running lines. Top landing bridges the parapet.
 u=Batch();r=Batch();g=Batch();cross=Batch();w=3.705
 centre=1.64;landing=1.52;x0=centre-w*.5;x1=centre+w*.5;h=9.228/4
 inside=-1.124;outside=-2.506
 for x in [x0-1.455,x0-.051,x1+.051,x1+1.455]:
  for y in (-.503,-3.14):
   u.box(x,y,.039,.409,.409,.081,metal)
   u.box(x,y,4.649,.143,.143,9.143,dark)
   for k in sides:
    for l in sides:g.cyl(x+.142*k,y+.142*l,.103,.023,.047,zinc,n=6)
 for i in range(5):
  z=i*h;sgn=(-1)**i
  x=x0 if sgn>0 else x1;xc=x-sgn*landing/2
  if i:
   u.box(xc,-2.364,z-.232,.193,1.071,.071,ironwork)
   u.box(xc,-2.364,z-.274,.154,.976,.03,W('iceCell'))
   for k in sides:u.box(xc,-2.364+.432*k,z-.137,.081,.047,.222,zinc)
   practical(c,base,'Landing   /   '+str(i),(xc,-2.364,z-.298),(xc+sgn*.326,-2.033,z-h),23,(.831,.888,1.),.153,.974)
   for xp in (x-sgn*.046,x-sgn*1.461):
    u.box(xp,-1.823,z-.133,.126,2.802,.196,metal)
   for y in (-.498,-1.81,-3.132):
    u.box(xc,y,z-.155,landing,.097,.138,dark)
   for j in range(33):u.box(xc+(j-16)*.045,-1.821,z-.019,.009,2.686,.038,zinc)
   for j in range(15):u.box(xc,-1.821+(j-7)*.185,z-.037,landing,.01,.017,metal)
   railings(r,(x-sgn*1.459,-3.144),(x-sgn*1.459,-.5),z,count=2)
   for y in ([-3.14] if i==4 else [-3.14,-.501]):railings(r,(x-sgn*1.406,y),(x-sgn*.016,y),z,count=1)
   if i in [2,4]:
    u.rod((xc,-.51,z-2*h+.239),(xc,-.51,z-.153),.046,dark)
    for yy in (-3.142,-.5):
     cross.rod((x-sgn*1.405,yy,z-h*2+.283),(x-sgn*.117,yy,z-.272),.032,metal)
     cross.rod((x-sgn*.117,yy-.066,z-h*2+.283),(x-sgn*1.405,yy-.066,z-.272),.032,zinc)
  if i==4:
   for j in range(11):u.box(xc,-.46+j*.063,z-.019,1.4,.018,.038,zinc)
   for xp in (x-sgn*1.459,x-sgn*.051):
    u.box(xp,-.135,z-.023,.056,.731,.046,metal)
    railings(r,(xp,-.445),(xp,.28),z,foot=False)
   u.box(xc,.253,9.173,landing,.157,.078,metal)
   break
  yc=outside if sgn>0 else inside;dh=h/14
  for j in range(13):
   xx=x+sgn*(j+.5)*.285;zz=z+dh*(j+1)
   for v in range(6):u.box(xx+(v-2.5)*.044,yc,zz-.02,.012,1.11,.039,zinc)
   u.box(xx-sgn*.133,yc,zz-.027,.033,1.157,.053,ochre if j in [0,12] else metal)
   for k in range(6):u.box(xx,yc+(k-2.5)*.188,zz-.038,.27,.019,.023,metal)
  for j in sides:
   yy=yc+j*.568
   u.box(centre,yy,z+.5*h-.054,sqrt(w*w+(h-dh)**2),.054,.202,metal,(0,-sgn*math.atan((h-dh)/w),0))
   for k in range(5):
    xp=x+sgn*w*k/4;zp=z+dh+(h-dh)*k/4
    r.cyl(xp,yy,zp+.461,.024,1.25,zinc,n=12)
    g.cyl(xp,yy,zp-.103,.021,.103,ironwork,'y',6)
   for zz in (.54,1.094):
    r.rod((x,yy,z+dh+zz),(x+sgn*w,yy,z+h+zz),.026,zinc,16,.002)
  if i%2==0:
   bulk(c,base,x-.88,z+1.918,False,61,d=.106,aim=3.197,w=.432)
  else:
   bulk(c,base,x+.75,z+1.912,False,55,d=.106,aim=2.181,w=.432)
 plates(c,base,'Escape   /   galvanized steel',[('Open tread',u,.002),('Rails',r,0),('Cleats',g,0),('Cross ties',cross,0)])
def build(c):
 C=col('11.1   |   Precast shell and service bays',c);T=col('11.2   |   Maintenance stair',c)
 hollow().emit(C,'Receiving   /   Returns and column lines',bevel=.004)
 import servicebay;servicebay.build(col('11.3   |   Utility pairs',c))
 import climb;climb.build(col('11.4   |   Maintenance ladders',c))
 north=pack(C,'North   /   Receiving',(0,36.05,0),pi)
 if site:reg.ops(C,north)
 else:
  pier(C,north,42.234,[3.081,6.134,9.144],12,breaks=((0,4.486,4.416),(-7.021,4.486,4.416)))
  for x,id in [(0,'01'),(-7.021,'02')]:dock(C,north,x,id)
  a=Batch();v=Batch()
  for x in [-17.584,-13.901,6.998,10.527,14.053,17.585]:
   bank(a,v,x,5.861,3.169,2.83)
  for x in [-19.96,-11.652,4.226,12.289,19.574]:
   bulk(C,north,x,4.048,x in (4.226,-19.96),108,aim=2.84)
  for x in [-19.191,-10.766,4.909,18.915]:pipe(C,north,x)
  for x in [-7.021,0]:
   for i in range(2):bank(a,v,x+1.472*(i-.5)*2,7.12,2.76,1.6)
  plates(C,north,'Heat rejection',[('Acoustic fins',a,.0036),('Clamp bolts',v,0)])
 for i in sides:
  base=pack(C,'East   /   Return' if i>0 else 'West   /   Return',(i*21.065,22.6,0),i*pi/2)
  pier(C,base,26.959,[3.081,6.134,9.144],9,breaks=((-i*7.0,13.313,4.625 if i>0 else 3.629),) if site else ())
  if site:reg.sidesill(C,base,i)
  a=Batch();v=Batch()
  for j in range(-4,5):
   x=j*2.988
   if j in [-4,-3,-2,0,1,2,3,4] and (i<0 or j not in [0,1]):
    bank(a,v,x,6.524 if site and i>0 and j<0 else 5.927,2.619,2.87 if site and i>0 and j<0 else 3.143)
   if site and x*i<0:continue
   if j in [-4,-1,2,4] and (i<0 or j!=2):
    bulk(C,base,x,3.705,j==-1,107,aim=2.162)
   if j in (-2,3) and i<0:
    bank(a,v,x,1.644,2.442,1.372)
  for xx in (-10.48,-4.492,7.47,12.943):
   if not site or xx*i>0:pipe(C,base,xx)
  for j in range(7):
   x=-8.931+j*2.996
   if site and x*i<.44:continue
   if (i<0 and j in (1,6)) or (i>0 and j in (3,4,5)):continue
   for q in sides:a.box(x+q*.274,-.169,1.427,.032,.129,2.529,zinc)
   a.box(x,-.248,1.422,.969,.227,1.93,dark)
   a.box(x,-.374,1.422,.943,.039,1.904,metal)
   for k in range(10):a.box(x,-.401,2.018+k*.029,.788,.029,.019,ironwork,(.272,0,0))
   for k in range(3):
    x1=x-.313+k*.315
    a.cyl(x1,-.261,3.239,.05,1.71,zinc,n=16)
    for zz in (2.71,3.91):a.cyl(x1,-.261,zz,.059,.071,ironwork,n=16)
    a.box(x1,-.185,4.086,.152,.218,.133,metal)
   for k in sides:v.screw(x+.391*k,-.396,1.078,.015,zinc,shadow,n=12)
  plates(C,base,'Windward return',[('Louvers and drops',a,.004),('Bolted clips',v,0)])
  if i>0:
   support=pack(T,'East   /   Stair tower',(21.065,22.6,0),pi/2);stairs(T,support)
  b0=pack(C,'Rainscreen   /   '+('East' if i>0 else 'West'),(11.52*i,4.551,0),i*pi/2)
  pier(C,b0,9.151,[2.272,4.349],4,depth=.053)
  b1=pack(C,'Upper   /   '+('East' if i>0 else 'West'),(11.549 if i>0 else -11.629,4.562 if i>0 else 4.419,0),i*pi/2)
  pier(C,b1,9.15 if i>0 else 10.006,[7.126,9.889] if i>0 else [7.126,10.11,13.64],4,base=4.351)
  a=Batch();v=Batch()
  for x in (-2.81,0,2.81):bank(a,v,x,6.968,2.551,2.714)
  if i<0:
   for x in (-2.242,.568):bank(a,v,x,11.906,2.66,1.82)
  plates(C,b1,'Wind baffle',[('Folded lips',a,.004),('Clips',v,0)])
  bulk(C,b0,-1.83,3.413,i>0,62,d=.053)
  pipe(C,b1,4.21 if i>0 else -4.316,9.914 if i>0 else 13.667)
 back=pack(C,'Tower   /   North',(-8.364,9.427,0),pi)
 pier(C,back,6.519,[11.187,13.639],3,base=9.134)
 bulk(C,back,0,12.681,False,122,aim=4.24)
 return C
