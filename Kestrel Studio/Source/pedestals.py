"""Two desk pedestals, six independent pulls. Measured to the retained apron and 64 mm worktop."""
from weatherkit import *
from checkin import felt,olive,enamel
from nightdesk import get
from parts import locate
veneer=mat('14  |  Desk pedestals   •   American walnut',(.198,.101,.047),.392,.015,.214,stock='beechDesk',span=.753,bump=.000071,amp=.235,polish=.093,variation=.077)
wenge=mat('14  |  Cut edge   •   waxed timber',(.108,.047,.021),.421,.016,.148,stock='wood',span=.534,bump=.000036,amp=.168,variation=.052)
alloy=mat('14  |  Pulls   •   frosted anodising',(.282,.264,.235),.335,.823,.119,stock='machineSatin',span=.338,bump=.000025,amp=.096,polish=.061,anis=.35)
tray=mat('14  |  Steel storage   •   warm grey',(.243,.237,.214),.419,.131,.077,stock='powder',span=.451,bump=.000068,amp=.111,variation=.073)
bond=mat('14  |  Blanks   •   ivory stock',(.689,.681,.597),.734,stock='paper',span=.215,bump=.000059,amp=.131)
def lay(c,root,side):
 a=Batch();v=Batch();q=Batch()
 # 19 mm cheeks. 16 mm back, open loading channel and real toe space.
 for u in sides:
  a.plate(u*.3575,.402,.585,.019,.771,.599,tray,.003,.0008,3,'x')
  a.plate(u*.3575,.0185,.585,.018,.007,.575,iron,.003,.00066)
  a.box(u*.357,.39,.8857,.015,.736,.0046,rub)
  a.box(u*.318,.388,.239,.021,.719,.092,lap)
  for y in (.091,.67):
   v.cyl(u*.285,y,.185,.026,.01,rub,n=32,ch=.0014)
   v.cyl(u*.285,y,.197,.0153,.019,zn,n=8,ch=.001)
  for j in range(3):
   z=.398+.188*j
   # Receiver return, stops and concealed screws.
   a.plate(u*.343,.378,z,.011,.712,.045,zn,.004,.0009,3,'x')
   for dz in sides:a.plate(u*.338,.378,z+dz*.0207,.013,.701,.0037,iron,.00102,.00044,3,'x')
   for k in range(4):
    v.cyl(u*.338,.066+.189*k,z,.0054,.0032,tin,'x',12,.00063)
    v.cyl(u*.3367,.066+.189*k,z,.0024,.00163,key,'x',6)
   v.plate(u*.337,.7209,z-.008,.014,.042,.019,rub,.004,.001)
 a.plate(0,.773,.585,.699,.019,.581,tray,.002,.00071)
 a.plate(0,.379,.296,.697,.731,.023,tray,.003,.0007,3,'z')
 a.plate(0,.392,.878,.695,.754,.015,lap,.004,.0008,3,'z')
 a.plate(0,.386,.244,.648,.724,.084,iron,.007,.0018)
 a.plate(0,.393,.202,.637,.706,.006,rub,.002,.0007)
 a.plate(0,.021,.295,.73,.014,.023,iron,.004,.0007)
 for z in (.314,.502,.69,.875):
  a.plate(0,.023,z,.701,.016,.015,black,.003,.00058)
  for u in sides:a.cyl(u*.298,.016,z,.0059,.003,rub,'y',12)
 for k in range(2):a.box(0,.387,.5+.188*k,.696,.721,.008,tray)
 if side<0:
  a.emit(c,'W   /   drawer case',parent=root,old=get('dry_powder.001'))
  v.emit(c,'W   /   runner stops',parent=root,old=get('dry_iron.001'))
 else:plates(c,root,'E   /   filing case',[('Panels',a,0),('Runner stops',v,0)])
def box(c,root,side,j):
 a=Batch();v=Batch();q=Batch();f=Batch()
 code=('W' if side<0 else 'E')+str(3-j)
 # Local Y is zero against the front datum. A mechanical stop retains 123 mm of bearing at full extension.
 z=.407+j*.188
 pivot=link(c,'SLIDE   |   '+code,None,(0,0,z),0,root)
 pivot['drawer']=code;pivot['extension']=.566;pivot['opening']='Slide local Y toward -0.566 m.'
 pivot.lock_location=(True,False,True);pivot.lock_rotation=(True,)*3;pivot.lock_scale=(True,)*3
 m=pivot.constraints.new('LIMIT_LOCATION');m.name='Runner stops';m.owner_space='LOCAL';m.use_min_y=m.use_max_y=True;m.min_y=-.566;m.max_y=0;m.use_transform_limit=True
 # Face sheet, edge band and rolled finger lip. The face terminates 3 mm below the next leaf.
 a.plate(0,0,0,.718,.025,.181,wenge,.0035,.00155,5)
 a.plate(0,-.0125,0,.716,.0026,.179,veneer,.0029,.00083,4)
 f.plate(0,-.015,.033,.252,.005,.051,lap,.004,.00073)
 f.plate(0,-.017,.033,.248,.0021,.047,cold,.003,.00068)
 # Thin return strip at the top of a recessed extrusion.
 f.plate(0,-.033,.053,.229,.035,.008,alloy,.0024,.0008,4,'z')
 f.plate(0,-.0495,.046,.229,.006,.02,alloy,.003,.0012,4)
 f.plate(0,-.0467,.0365,.224,.008,.0038,iron,.0018,.00062,4)
 for u in sides:
  f.plate(u*.113,-.033,.045,.0038,.035,.021,alloy,.0019,.00072,4,'x')
  f.screw(u*.119,-.0182,.032,.0036,al,key,phase=u*.87+j,washer=True)
  f.screw(u*.088,-.0182,.015,.0034,inox,iron,phase=j*.412+u)
 if j==2:
  f.profile((-.307,-.01374,.041),[(-.004,.0166),(.0014,.0166),(.0024,.0154),(.0031,.0142,alloy),(.0042,.0142,tin),(.0046,.0136,al),(.0046,.0108,al),(.0043,.0102,iron),(.0042,.0098,key),(.0042,.0093,nick),(.005,.009,alloy),(.0054,.0083,pale)],iron,'y',40,head=alloy)
  f.plate(-.307,-.01931,.041,.0031,.00056,.013,ink,.00063,.00017)
  f.box(-.3088,-.01938,.043,.0025,.00051,.0029,key)
  f.box(-.306,-.01938,.039,.0023,.00061,.0029,black)
  v.cyl(-.307,.032,.041,.016,.043,nick,'y',24,.0016)
  v.cyl(-.307,.056,.041,.012,.006,tin,'y',8,.001)
  v.plate(-.307,.059,.023,.010,.005,.046,inox,.003,.0008)
 # Tray, base and resilient liner.
 a.plate(0,.356,-.067,.652,.683,.013,tray,.004,.00078,4,'z')
 a.plate(0,.355,-.059,.626,.659,.0035,felt,.006,.00075,4,'z')
 a.plate(0,.02,-.005,.649,.012,.136,tray,.003,.00089)
 a.plate(0,.691,-.005,.65,.012,.139,tray,.003,.0008)
 for u in sides:
  a.plate(u*.319,.357,-.005,.012,.677,.136,tray,.003,.00082,3,'x')
  a.plate(u*.319,.357,.062,.014,.674,.006,alloy,.002,.00047,3,'x')
  a.plate(u*.328,.359,-.009,.007,.678,.032,nick,.002,.00067,3,'x')
  v.plate(u*.332,.358,-.009,.0035,.668,.028,alloy,.002,.00062,3,'x')
  for k in range(3):
   yy=.113+.256*k
   v.cyl(u*.334,yy,-.009,.006,.0021,inox,'x',16,.00062)
   v.cyl(u*.335,yy,-.009,.0026,.00123,iron,'x',6)
  for yy in (.054,.658):
   v.cyl(u*.313,yy,.026,.0056,.0048,inox,'x',18,.00052)
   v.cyl(u*.31,yy,.026,.0025,.0033,ink,'x',6)
  v.plate(u*.298,.019,.076,.009,.010,.009,rub,.002,.0006)
 plates(c,pivot,code,[('Veneer, box and liner',a,0),('Roll-formed pull',f,0),('Runner, cam and fasteners',v,0)])
 if j==2:stock(c,pivot,side)
def stock(c,p,side):
 a=Batch();v=Batch();h=-.05725
 # Dividers and two wrapped stacks of visitor slips. No loose gear against the slides.
 for dx in (-.077,.074,.216):
  a.plate(dx,.354,h+.028,.004,.654,.056,iron,.0013,.0006,3,'x')
 for i in range(2):
  x=0 if not i else .145;y=.123 if not i else .181
  for j in range(12):
   a.plate(x,y,h+.00054+.00108*j,.098,.144,.00108,bond,.004,.00021,3,'z')
  a.plate(x,y,h+.01328,.099,.058,.00064,olive,.002,.00018,3,'z')
  for u in sides:a.box(x+.04942*u,y,h+.00646,.00064,.058,.0131,olive)
  lettering(c,'V I S I T O R' if not i else 'A C C E S S',(x,y,h+.01368),.0138,ivory,0,(0,0,0),thick=.00016,parent=p)
  a.box(x,y+.056,h+.01319,.08,.0018,.00043,olive)
  for k in range(4):a.box(x,y-.035-.009*k,h+.0131,.079,.00045,.00029,nick)
 for i in range(2):
  x=-.194;y=.222;z=h+.026*i
  angle=(.023 if i else -.042)*side
  pad=pack(c,'Request log   /   spare %02d'%(1+i),(x,y,z),angle);pad.parent=p
  q=Batch()
  for t in (0,.0245):q.plate(0,0,.00075+t,.179,.272,.0015,lap if i else olive,.006,.00052,3,'z')
  q.plate(0,.001,.013,.173,.265,.023,bond,.004,.00053,3,'z')
  q.plate(-.087,0,.013,.006,.271,.026,lap if i else olive,.002,.00086,3,'z')
  for j in range(13):q.box(0,-.13155,.003+j*.0015,.169,.0005,.00024,label)
  q.plate(.002,.061,.02632,.137,.071,.00065,label,.004,.00025,3,'z')
  lettering(c,'KESTREL   /   07',(.002,.074,.02672),.015,ink,1,(0,0,0),thick=.00015,parent=pad)
  lettering(c,'RECEPTION LOG',(.002,.05,.02672),.018,olive,0,(0,0,0),thick=.00015,parent=pad,spacing=1.18)
  q.emit(c,'Spare log   /   wrapped boards',parent=pad)
 for j in range(3):
  x=.239+j*.021
  v.profile((x,.18,h+.0052),[(-.071,.003),(-.069,.005),(-.016,.005),(-.011,.0049,tin),(.048,.0049,olive if j==1 else lap),(.049,.0052,tin),(.059,.0052),(.062,.0048),(.074,.0014,al),(.076,.00063,tin)],ink,'y',18)
  v.box(x,.231,h+.011,.003,.051,.0017,al)
  v.box(x,.245,h+.009,.003,.008,.004,al)
 plates(c,p,'Refills',[('Filing separators and stock',a,0),('Rollerball pens',v,0)])
def build(c):
 assert locate(get('walnut'),lambda p,d,q:abs(p[1]-2.355)<.001 and abs(d[0]-.718)<.001)==48
 assert locate(get('dry_black'),lambda p,d,q:abs(p[1]-2.333)<.001 and abs(p[2]-.824)<.001)==16
 assert locate(get('dry_alum'),lambda p,d,q:abs(p[1]-2.3425)<.001 and abs(p[2]-.824)<.001)==48
 assert locate(get('dry_alum.001'),lambda p,d,q:abs(p[1]-2.324)<.001)==48
 assert locate(get('dry_black.001'),lambda p,d,q:abs(p[1]-2.784)<.001)==16
 for side in sides:
  p=pack(c,('West' if side<0 else 'East')+'   /   storage pedestal',(2.335*side,2.355,0));p['pedestal']=side
  lay(c,p,side)
  for j in range(3):box(c,p,side,j)
