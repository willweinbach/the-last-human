"""Narrow double-leaf roof housings. The heel bearing and lid socket are independent."""
from weatherkit import *
lid=mat('11  |  Relief caps   •   satin zinc',(.199,.232,.254),.437,.683,.323,stock='agedGalv',span=1.436,bump=.000137,amp=.132,variation=.12)
polish_layer(lid,'roadPools',1.442,.096)
trim=mat('11  |  Hasp paint   •   yellow oxide',(.522,.226,.026),.409,.038,.181,stock='highwayPaint',span=.21,bump=.000107,amp=.169)
pivotMetal=mat('11  |  Relief axle   •   satin steel',(.32,.34,.362),.354,.839,.054,stock='machineSatin',span=.259,bump=.000028,amp=.073,variation=.06,anis=.17)
def hinge(core,gear,t,j):
 # Short pinned journal, dog-bone leaf and pressed bracket. Frame pivot axis is .483 above datum.
 for side in sides:
  x=side*1.115;y=j*.742
  core.plate(x,-.0+y,.263,.086,.276,.231,dark,.009,.0028,axis='x')
  core.plate(side*1.053,y,.261,.072,.268,.137,metal,.011,.003,axis='x')
  for k in sides:
   z=y+.095*k
   core.plate(x,z,.382,.057,.064,.206,pivotMetal,.006,.002)
   gear.cyl(x,z,.483,.037,.068,inox,'y',40,.002)
   gear.cyl(x,y+.13*k,.483,.025,.011,al,'y',28,.0015)
   gear.cyl(x,y+.14*k,.483,.014,.012,nick,'y',6,.001)
   gear.cyl(x,y+.049*k,.483,.026,.007,brass,'y',32,.001)
   for h in [.241,.312]:gear.cyl(side*1.157,z,h,.019,.005,inox,'x',32,.00082)
   gear.cyl(side*1.161,z,.241,.013,.014,tin,'x',6,.001)
   gear.cyl(side*1.161,z,.312,.013,.014,inox,'x',6,.001)
 # One revolving side. Half millimetre end play.
 t.cyl(0,y,0,.035,.089,pivotMetal,'y',48,.0026)
 t.plate(.091,y,.008,.185,.078,.048,inox,.012,.0026,4,'z',rot=Euler((0,-.058,0)).to_matrix())
def hood():
 core=Batch();gear=Batch();filter=Batch();t=Batch();a=Batch();v=Batch()
 # Insulated curb section, gasket compression strip and drainage apron.
 core.plate(0,0,.026,2.268,2.231,.054,ironwork,.039,.007,4,'z')
 core.plate(0,0,.055,2.173,2.186,.037,metal,.016,.007,4,'z')
 core.plate(0,0,.087,2.066,2.127,.054,dark,.011,.005,4,'z')
 core.plate(0,0,.123,1.988,1.963,.028,black,.008,.002,4,'z')
 for sd in sides:
  core.plate(1.001*sd,0,.224,.084,2.116,.312,metal,.012,.003)
  core.plate(0,1.016*sd,.224,1.921,.081,.312,metal,.012,.003)
  core.plate(1.011*sd,0,.394,.127,2.13,.034,ironwork,.007,.002)
  core.plate(0,1.016*sd,.394,1.902,.105,.034,ironwork,.006,.001)
  core.plate(1.023*sd,0,.417,.051,2.093,.014,gasket,.005,.0014)
  core.plate(0,1.013*sd,.413,1.985,.039,.009,gasket,.003,.0009)
  for j in range(7):
   u=(j-3)*.289
   gear.cyl(u,1.065*sd,.174,.013,.018,inox,'y',8,.001,phase=.174*j)
   gear.cyl(1.057*sd,u,.174,.013,.032,inox,'x',8,.001,phase=.127*j)
   gear.screw(1.106*sd,u,.0528,.0106,tin,iron,'z',phase=.475*j,washer=True)
   gear.screw(u,1.096*sd,.0528,.0094,al,iron,'z',phase=.749*j,washer=True)
  hinge(core,gear,t,sd)
 # Dampers sit inside, a continuous mesh protects the blades.
 for j in range(19):
  z=(j-9)*.1
  filter.box(0,z,.257,1.939,.114,.013,zn,(.543,0,0))
  filter.box(0,z-.048,.231,1.94,.021,.019,iron)
 for j in range(65):
  q=(j-32)*.03
  filter.cyl(q,0,.33,.00245,1.977,inox,'y',8)
  filter.cyl(0,q,.335,.00245,1.977,inox,'x',8)
 for sd in (-1,0,1):core.box(.597*sd,0,.354,.032,1.971,.039,metal)
 # Fixed ridge below the pair of mating gaskets.
 core.box(0,0,.404,.097,2.103,.051,metal)
 core.box(0,0,.448,.088,2.105,.047,rub)
 # Lid geometry in the local frame tilts three degrees to drain at the heel.
 rot=Euler((0,-.058,0)).to_matrix()
 def P(x,y,z):return tuple(rot@Vector((x,y,z)))
 def box(x,y,z,w,d,h,m):
  a.box(*P(x,y,z),w,d,h,m,rot)
 def bolt(x,y,z,r):
  v.cyl(*P(x,y,z),r*1.44,.0032,nick,n=20,ch=.00048,rot=rot)
  v.cyl(*P(x,y,z+.0042),r,.008,inox,n=6,ch=.0006,rot=rot)
 a.plate(*P(.591,0,0),1.029,2.168,.121,coat,.012,.004,4,'z',rot=rot)
 a.plate(*P(.59,0,.061),1.024,2.157,.008,lid,.012,.0017,5,'z',rot=rot)
 a.plate(*P(.589,0,-.059),.976,2.067,.006,metal,.01,.0016,3,'z',rot=rot)
 box(1.099,0,.057,.015,2.163,.039,metal)
 box(1.106,0,.044,.005,2.143,.037,gasket)
 for sd in sides:
  box(.587,1.079*sd,.037,1.026,.018,.071,metal)
  box(.587,1.085*sd,.022,1.029,.015,.011,iron)
  # Steel strap over the return, with independent pivot-side fixings.
  a.plate(*P(.157,sd*.742,.069),.156,.105,.012,zn,.009,.0016,3,'z',rot=rot)
  for t0 in sides:bolt(.196,.742*sd+.028*t0,.076,.009)
 for j in range(4):
  y=(j-1.5)*.52
  box(.592,y,.074,.996,.023,.025,metal)
  box(.592,y,.086,.994,.026,.007,zn)
  for x in [.122,.337,.846,1.049]:bolt(x,y,.09,.0053)
 # Magnetic inspection strips on the inside, gasket and micro switch on the return flange.
 for xp in (.519,.787):
  a.plate(*P(xp,0,-.068),.102,1.007,.016,iron,.009,.0019,4,'z',rot=rot)
  a.plate(*P(xp,0,-.076),.072,.984,.014,inox,.006,.0018,4,'z',rot=rot)
  a.plate(*P(xp,0,-.085),.055,.923,.014,glints[5],.006,.0017,4,'z',rot=rot)
  for t0 in sides:
   a.plate(*P(xp,t0*.478,-.083),.08,.043,.024,lap,.004,.00071,4,'z',rot=rot)
   v.cyl(*P(xp,t0*.478,-.096),.0061,.005,tin,'z',18,.0008,rot=rot)
  for i in range(4):a.plate(*P(xp,(i-1.5)*.209,-.087),.071,.007,.019,iron,.002,.00046,3,'z',rot=rot)
 a.plate(*P(.316,.421,-.074),.123,.166,.031,cold,.009,.002,4,'z',rot=rot)
 for u0 in sides:
  u1=.409+u0*.024
  v.rod(P(.339,u1,-.072),P(.79,u1,-.072),.0048,wire,14)
  v.rod(P(.33,u1,-.073),P(.209,u1,-.073),.0064,rub,14)
  v.cyl(*P(.219,u1,-.072),.01,.031,nick,'x',20,.0011,rot=rot)
 # Folding D-grip, key socket and safety tab.
 for y in [-.119,.119]:
  a.plate(*P(.877,y,.071),.099,.063,.015,metal,.009,.002,4,'z',rot=rot)
  for x in [.843,.911]:bolt(x,y,.079,.0067)
  v.cyl(*P(.877,y,.096),.018,.035,tin,'y',24,.0018,rot=rot)
  v.rod(P(.877,y,.094),P(.871,y,.131),.012,metal,20,.0018)
 v.cyl(*P(.871,0,.131),.012,.251,inox,'y',32,.0022,rot=rot)
 v.cyl(*P(.871,0,.131),.016,.179,key,'y',32,.0024,rot=rot)
 for j in range(14):v.cyl(*P(.871,(j-6.5)*.0115,.131),.0163,.0018,ironwork,'y',24,rot=rot)
 a.plate(*P(1.01,0,.070),.089,.177,.012,iron,.008,.0019,3,'z',rot=rot)
 for k in sides:bolt(1.01,k*.068,.076,.0074)
 v.cyl(*P(1.01,0,.081),.031,.012,zn,'z',32,.0019,rot=rot)
 v.cyl(*P(1.01,0,.089),.024,.009,iron,'z',32,.0013,rot=rot)
 v.cyl(*P(1.01,0,.094),.019,.007,tin,'z',24,.00068,rot=rot)
 box(1.01,0,.097,.024,.004,.002,ink)
 box(1.01,.042,.077,.006,.012,.002,trim)
 # Hinge-side safety mark is on the cover, installed to its pitch.
 a.plate(*P(.331,-.473,.0663),.288,.116,.0035,iron,.009,.0011,4,'z',rot=rot)
 a.plate(*P(.331,-.473,.0682),.276,.104,.0012,trim,.007,.00048,4,'z',rot=rot)
 for sd in sides:
  bolt(.207,-.473+sd*.033,.0691,.0046);bolt(.455,-.473+sd*.033,.0691,.0046)
 return [(u.make(title),title,w) for u,title,w in [(core,'Curb   /   seals and insulation',.0011),(gear,'Curb   /   pinned brackets',0),(filter,'Curb   /   plenum blades and screen',.00086),(a,'Lid   /   pressed sheet and retaining cleats',.00113),(v,'Lid   /   drive socket and bail',0),(t,'Lid   /   hinge barrel',0)]]
def run(c):
 masters=hood()
 for j in range(3):
  for k in range(3):
   num=1+k*3+j;x=-4.409+j*3.697;y=24.772+k*3.043
   p=pack(c,'Relief   /   %02d'%num,(x,y,9.151));p['hatch']=num
   for mesh,title,w in masters[:3]:
    o=link(c,title,mesh,parent=p)
    if w:edge(o,w,3)
   for sd in sides:
    q=link(c,('Left' if sd<0 else 'Right')+'   /   %02d   •   lift local Y'%num,None,(1.115*sd,0,.483),0 if sd<0 else pi,p)
    q['hood_span']=1.115;q['side']=sd;q['service_angle']=-91.;q.lock_rotation=(True,False,True);q.lock_location=(True,True,True);q.lock_scale=(True,True,True)
    m=q.constraints.new('LIMIT_ROTATION');m.owner_space='LOCAL';m.use_limit_y=True;m.min_y=radians(-91);m.max_y=0;m.use_transform_limit=True;m.name='Lid travel'
    from responses import drive
    lamp0=practical(c,q,'H%02d   /   lid lamp'%num,(.663,0,-.096),(.21,0,-1.18),0.,(.776,.897,1),.306,.931,132)
    drive(lamp0.data,'energy',[('lift',q,'rotation_euler[1]')],'11.7*max(0,min(1,(-lift-0.14)*3.1))')
    for mesh,title,w in masters[3:]:
     o=link(c,title,mesh,parent=q)
     if w:edge(o,w,3)
    u=Euler((0,-.058,0)).to_matrix()@Vector((.331,-.473,.06887))
    lettering(c,'H%02d   /   '%num+('A' if sd<0 else 'B'),u,.035,ink,1,rot=(0,-.058,0),thick=.00022,parent=q,width=.209)
