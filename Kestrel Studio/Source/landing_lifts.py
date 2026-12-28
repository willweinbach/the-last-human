"""The two closed ends of the B6 crossing. Paired landing and car doors share a dolly per side."""
from finishes import *
from responses import drive
skin=mat('06  |  Elevator   •   hairline 304',(.395,.421,.44),.319,.87,.018,stock='machineSatin',span=.83,bump=.000036,amp=.113,variation=.083,anis=.454,fine=True)
polish_layer(skin,'handlingMarks',.391,.039)
mull=mat('06  |  Elevator   •   warm grey',(.329,.335,.309),.431,.19,.173,stock='serviceEnamel',span=.714,bump=.000076,amp=.107,variation=.077)
def write(c,root,text,x,y,z,h,w,m,rev=False):
 return lettering(c,text,(x,y,z),h,m,1,rot=(pi/2,0,pi if rev else 0),width=w,parent=root,thick=.00034)
def lantern(c,p,a,g,x,y,z,interior=False):
 a.plate(x,y,z,.122,.023,.293,iron,.017,.004)
 a.plate(x,y-.012,z,.114,.006,.279,al,.013,.001)
 for k in sides:
  g.screw(x,y-.0149,z+.119*k,.0047,inox,black,phase=k*.561)
  g.cyl(x,y-.019,z+k*.04,.029,.013,iron,'y',36,.0017)
  g.cyl(x,y-.024,z+k*.04,.026,.009,glints[1] if k>0 else rub,'y',36,.00081)
  g.cyl(x,y-.028,z+k*.04,.0214,.0079,tin,'y',36,.0015)
  if interior:write(c,p,'07' if k==1 else '06',x,y-.03195,z+k*.04,.020,.031,black)
  else:
   indicator(a,x,y-.032,z+k*.04,k,.024,.00082,black)
  for j in range(4):g.cyl(x-.01+j*.006,y-.0153,z+.088*k,.0014,.0012,tin,'y',12)
def leaf(c,root,k,ref):
 a=Batch();t=Batch()
 p=link(c,'L'+ref+'   /   '+('West' if k==-1 else 'East')+'   •   travel X',None,parent=root)
 p['car_slide']=.561;p['car_side']=k;p.lock_location=(False,True,True);p.lock_rotation=(True,)*3;p.lock_scale=(True,)*3
 d=p.constraints.new('LIMIT_LOCATION');d.owner_space='LOCAL';d.use_min_x=d.use_max_x=True;d.use_transform_limit=True;d.min_x=min(.561*k,0);d.max_x=max(.561*k,0)
 # Leading edge, safety strip, stainless over folded subframe. Both tracks independently exposed.
 for i,y in enumerate([.086,.183]):
  x=.289*k
  a.plate(x,y,1.119,.566,.041,2.204,lap,.009,.002)
  a.plate(x,y+(-.021 if not i else .021),1.119,.562,.003,2.199,skin,.006,.0008)
  a.plate(.0052*k,y,1.114,.0069,.041,2.191,rub,.002,.00114,4,'z')
  a.plate(.011*k,y+(-.021 if not i else .021),1.113,.005,.005,2.181,nick,.002,.001)
  a.box(.565*k,y,1.12,.023,.051,2.201,iron)
  a.box(.29*k,y,2.232,.522,.035,.033,zn)
  for j in [.066,.496]:
   a.box(k*j,y,.015,.052,.008,.026,iron)
   t.cyl(k*j,y,2.257,.022,.019,key,'y',28,.001)
   t.cyl(k*j,y,2.257,.013,.026,inox,'y',24,.001)
   t.cyl(k*j,y,2.257,.0076,.031,zn,'y',8,.0008)
  for j in range(4):t.cyl(.014*k,y+(.025 if i else -.025),.183+.492*j,.0028,.0022,key,'y',16,.00053)
 a.box(.287*k,.133,2.238,.103,.09,.042,zn)
 a.emit(c,'L'+ref+'   /   paired doors',parent=p,bevel=.00091)
 t.emit(c,'L'+ref+'   /   hangers and photocells',parent=p)
 return p
def build(c,shaft,side,fern):
 ref='A' if side>0 else 'B'
 root=link(c,'L'+ref+'   /   landing and car',None,(side*4.356,1.32,0),-side*pi/2,shaft)
 root['lift']=ref;root['car_at']='06'
 a=Batch();t=Batch();g=Batch();outer=Batch();inner=Batch()
 # Lobby terminal, wraparound return and a tunnel between face and car.
 for k in sides:
  outer.box(k*.983,-.003,1.423,.721,.064,2.891,slab)
  outer.box(k*.824,-.043,1.137,.401,.023,2.263,mull)
  a.box(k*.611,-.029,1.113,.141,.141,2.224,iron)
  a.plate(k*.613,-.1,1.109,.151,.026,2.212,skin,.011,.002)
  a.box(k*.555,-.019,1.104,.027,.105,2.2,inox)
  a.box(k*.553,.045,1.124,.019,.023,2.221,rub)
  a.box(k*.861,.038,1.205,.631,.026,2.439,cold)
  a.box(k*.861,.24,1.205,.631,.026,2.439,cold)
  a.box(k*1.184,.127,1.284,.064,.32,2.598,zn)
  for z in [.275,1.083,1.947]:
   t.screw(k*.651,-.113,z,.0059,tin,black,phase=z+1)
 outer.box(0,.004,2.548,1.382,.071,.591,slab)
 a.box(0,-.032,2.221,1.374,.149,.109,iron)
 a.box(0,.113,2.544,2.338,.285,.461,cold)
 a.box(0,.011,2.241,1.156,.068,.089,cold)
 a.box(0,.261,2.234,1.169,.047,.091,iron)
 a.plate(0,-.109,2.221,1.367,.006,.093,skin,.009,.001)
 a.plate(0,-.047,2.442,.463,.052,.191,iron,.016,.0024)
 a.plate(0,-.074,2.442,.444,.008,.177,ink,.012,.0021)
 write(c,root,'06',0,-.07814,2.444,.144,.264,glints[3])
 for k in sides:
  # Backlit up and down chevrons, with the upward direction selected at this landing.
  indicator(a,k*.168,-.07837,2.44,-k,.079,.00136,glints[3] if k<0 else cold)
  for sd in sides:
   t.screw(k*.204,-.07804,2.442+.069*sd,.0043,key,ink,phase=k+sd*.45)
  for y in [.011,.261]:
   a.box(k*.156,y,2.196,.444,.041,.021,inox)
 # Guarded grooves at landing and car. The moving bottom guides project below the top rim.
 a.box(0,.13,-.022,2.405,.276,.042,iron)
 for mid,w in [(-.025,.2),(.1345,.081),(.239,.094)]:
  a.box(0,mid,.001,2.366,w,.021,nick)
  for n in range(5):a.box(0,mid+(n-2)*w/6,.0117,1.098,.002,.00071,iron)
 for k in sides:
  for q in [-.075,.121,.227]:
   t.screw(k*.462,q,.0116,.0058,tin,iron,'z',phase=k+q)
 for y in [.086,.183]:
  a.box(0,y,.0001,2.343,.015,.0011,black)
  a.box(0,y,2.299,2.343,.044,.035,zn)
  a.box(0,y+(-.021 if y<.1 else .021),2.268,2.343,.004,.068,tin)
 lantern(c,root,a,t,.841,-.066,1.233)
 a.plate(-.849,-.055,1.611,.279,.012,.331,iron,.014,.001)
 a.plate(-.849,-.062,1.611,.265,.007,.312,fern,.011,.001)
 write(c,root,'L'+ref,-.849,-.06551,1.648,.16,.231,ivory)
 write(c,root,'SERVICE',-.849,-.06551,1.525,.039,.217,ivory)
 # Open car detail. Recessed bumper strips, overhead grille, hanging ceiling and handrails.
 inner.box(0,1.479,-.057,2.224,2.416,.129,slab)
 inner.box(0,1.471,2.61,2.236,2.433,.137,iron)
 inner.box(0,2.623,1.331,2.236,.127,2.666,cold)
 for i in range(4):
  x=(i-1.5)*.527
  inner.box(x,2.556,1.318,.521,.031,2.578,mull)
  inner.box(x,2.535,1.712,.524,.016,.126,fern)
  for j in range(5):inner.box(x,.494+j*.456,.0031,.525,.454,.011,sill)
  for k in sides:t.screw(x+k*.227,2.5399,2.23,.0056,nick,black,phase=i+.49)
 for k in sides:
  inner.box(1.121*k,1.417,1.311,.128,2.306,2.594,iron)
  for j in range(4):
   y=.569+j*.559
   inner.box(1.049*k,y,1.31,.023,.552,2.566,skin)
   inner.box(1.036*k,y,1.717,.012,.556,.121,cold)
   for z in [.105,.673,1.056]:inner.box(k*1.011,y,z,.044,.552,.138,rub if z<1 else inox)
   for h in [1.977,2.137]:t.cyl(k*1.036,y,h,.006,.008,tin,'x',18,.0009)
  t.cyl(.964*k,1.414,.887,.023,1.971,inox,'y',32,.003)
  for j in [-1,0,1]:t.cyl(.999*k,1.414+j*.857,.887,.017,.089,tin,'x',26,.003)
  inner.box(.802*k,.302,1.221,.492,.108,2.422,cold)
  inner.box(.547*k,.302,1.117,.043,.116,2.23,al)
  inner.box(.591*k,.31,2.258,.946,.141,.104,iron)
  inner.plate(k*.562,1.369,2.495,.467,1.997,.103,key,.041,.006,5,'z')
  inner.plate(k*.562,1.369,2.443,.421,1.94,.028,head,.027,.004,6,'z')
  o=lamp(c,'Lift   /   ceiling',(k*.563,1.37,2.416),(.071*k,1.541,.516),18.43,(.927,.924,.861),.406,1.86,spread=137)
  o.parent=root
 for z in [.106,.674,1.067]:
  inner.box(0,2.502,z,1.948,.082,.156,iron)
  inner.box(0,2.456,z,1.921,.021,.123,rub if z<1 else inox)
  for k in sides:t.screw(.893*k,2.445,z,.009,tin,black,phase=z)
 for j in range(22):inner.box(0,1.002+j*.041,2.531,.419,.019,.039,lap)
 inner.box(0,.287,2.374,1.188,.087,.382,iron)
 t.cyl(0,2.374,.887,.027,1.809,al,'x',36,.004)
 for k in sides:t.cyl(k*.79,2.449,.887,.018,.181,inox,'y',22,.002)
 write(c,root,'SERVICE     /     '+ref,0,2.5269,1.708,.075,.693,ivory)
 v=link(c,'Lift   /   control rail',None,(-.783,.356,0),pi,root)
 panel=Batch();barrel=Batch()
 lantern(c,v,panel,barrel,0,-.014,1.057,True)
 panel.plate(0,-.013,1.423,.273,.028,.332,al,.007,.002)
 panel.plate(0,-.028,1.48,.207,.006,.145,ink,.011,.002)
 write(c,v,'06',0,-.03113,1.48,.112,.143,glints[3])
 write(c,v,'1600   kg',0,-.02704,1.341,.037,.188,ink)
 for j in range(4):panel.box(0,-.028,1.388+j*.004,.146,.002,.00172,black)
 # Engraved load plaque, door buttons, keyed service selector and call speaker.
 for h in (1.271,1.575):
  for k in sides:barrel.screw(k*.124,-.02705,h,.0048,inox,ink,phase=h+k)
 write(c,v,'FREIGHT    /    L'+ref,0,-.02706,1.292,.0202,.196,ink)
 panel.plate(0,-.011,.789,.164,.025,.206,al,.008,.0011)
 panel.plate(0,-.024,.807,.116,.003,.092,iron,.0081,.00069)
 for j in range(7):
  for ix in range(10):
   x=-.043+(ix+.5*(j%2))*.009
   barrel.cyl(x,-.02566,.782+j*.0087,.0026,.00087,ink,'y',12)
 for k in sides:
  for j in sides:barrel.screw(k*.069,-.0236,.789+j*.087,.0048,tin,key,phase=2*k-j)
 barrel.cyl(-.035,-.026,.734,.023,.009,iron,'y',32,.0016)
 barrel.cyl(-.035,-.031,.734,.019,.007,amber,'y',32,.0014)
 write(c,v,'SOS',.031,-.02354,.734,.023,.052,ink)
 barrel.cyl(0,-.014,1.232,.027,.021,iron,'y',36,.002)
 barrel.cyl(0,-.026,1.232,.022,.011,tin,'y',36,.001)
 panel.box(0,-.03145,1.232,.005,.0007,.022,ink)
 panel.emit(c,'Lift   /   car panel',parent=v,bevel=.00072)
 barrel.emit(c,'Lift   /   selecting buttons',parent=v)
 for title,batch,w in [('Trim',a,.00084),('Call mechanism',t,0),('Opening',outer,.0024),('Interior',inner,.0015)]:
  batch.emit(c,'L'+ref+'   /   '+title,parent=root,bevel=w)
 left=leaf(c,root,-1,ref);right=leaf(c,root,1,ref)
 right['Synchronised']='Move positive local X to open car and hall doors'
 d=left.driver_add('location',0).driver;d.type='SCRIPTED'
 t=d.variables.new();t.name='travel';t.type='SINGLE_PROP';t.targets[0].id=right;t.targets[0].data_path='location[0]';d.expression='-travel'
