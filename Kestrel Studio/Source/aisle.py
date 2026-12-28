from finishes import *
def floor(c,old):
 c=col('10    Anti-static deck and plenum',c)
 base=Batch();grid=Batch();upright=Batch();tread=Batch()
 base.box(0,4.5,-.301,7.42,22.64,.12,slab)
 base.box(0,4.5,3.581,7.42,22.64,.17,slab)
 for x in range(-6,7):
  for j in range(-11,27):
   a=x*.6;y=j*.6
   if x<6:grid.box(a+.30,y,-.049,.596,.033,.031,zn)
   if j<26:grid.box(a,y+.30,-.049,.033,.596,.031,zn)
   upright.cyl(a,y,-.1515,.023,.18,zn,'z',10)
   upright.box(a,y,-.232,.118,.118,.018,iron)
   upright.box(a,y,-.073,.074,.074,.019,nick)
 for j in range(-11,26):
  y=j*.6+.30
  for i in range(-6,6):
   x=i*.6+.3
   if abs(x)>.871 and abs(x)<.93 and (j+7)%6 in [0,1]:continue
   # Joints are open 2 mm above their isolators. The wear course is 3.4 mm thick.
   tread.plate(x,y,-.01855,.598,.598,.0301,iron,.0028,.0009,1,'z')
   tread.plate(x,y,-.00175,.596,.596,.0035,sill,.003,.00058,2,'z')
 base.emit(c,'Cold aisle   /   floor and raceways',old=old['Cold aisle   /   floor and raceways'])
 grid.emit(c,'Deck extrusions  /  neoprene seats')
 upright.emit(c,'Adjustable pedestals  /  foot plates')
 for j in range(-6,6):
  tread.plate(.3+.6*j,15.732,-.018,.598,.263,.036,nick,.002,.0005,2,'z')
 tread.emit(c,'Surface  /  600 mm conductive floor panels')
 gate=Batch();fins=Batch()
 for j in sides:
  gate.plate(.279*j,0,-.017,.04,.597,.034,nick,.004,.001,2,'z')
  gate.plate(0,.279*j,-.017,.518,.04,.034,nick,.004,.001,2,'z')
  gate.plate(.128*j,0,-.017,.009,.518,.034,nick,.003,.0006,2,'z')
  for k in sides:
   gate.screw(.278*j,.261*k,-.0008,.0054,inox,black,'z',12,.12*k)
 for a in range(-19,20):fins.box(0,.01332*a,-.01245,.518,.005,.0247,nick)
 for a in range(-5,6):fins.box(a*.046,0,-.032,.004,.513,.018,iron)
 for a in range(-4,5):fins.box(.056*a,0,-.074,.048,.516,.0025,cold,(0,.48,0))
 gate.box(0,0,-.12,.534,.534,.009,black,up=mesh)
 gm=gate.make('Air tile  /  extruded collar');fm=fins.make('Air tile  /  diffusers and balancing blades')
 markings=Batch()
 for j in range(-11,26):
  y=j*.6+.30
  for side in sides:
   if (j+7)%6 in [0,1]:
    loc=(.9*side,y,0);link(c,'Air tile  /  captive collar',gm,loc);edge(link(c,'Air tile  /  diffuser blades',fm,loc),.00049,2)
   for a,w,m in [(1.315,.033,ivory),(1.393,.0128,label)]:
    markings.box(a*side,y,.000115,w,.592,.00023,m)
   if j%4==0:
    for i in range(3):markings.box(side*1.25,y+.031*i,.00013,.052,.013,.00026,amber,rot=(0,0,side*.47))
   for i in [-1,1]:
    if (i>0 and j%3) or i<0:continue
    markings.cyl(side*.641,y-.257,.00012,.011,.00024,inox,'z',22)
    markings.cyl(side*.641,y-.257,.00026,.007,.00023,black,'z',18)
    markings.box(side*.641,y-.257,.00041,.011,.003,.0001,tin,(0,0,j*.531))
 markings.emit(c,'Wayfinding  /  printed boundaries and lift points')
 # Returned sides, behind both racks. Closed at both ends.
 walls=Batch();services=Batch()
 for side in sides:
  walls.box(side*3.659,4.5,1.714,.129,22.61,3.578,iron)
  for j in range(19):
   y=-6.+j*1.184
   walls.plate(side*3.563,y,1.752,.069,1.177,3.493,wall,.013,.003,3,'x')
   services.box(side*3.508,y,.108,.042,1.178,.2,cold)
   services.box(side*3.481,y,.198,.012,1.175,.026,al)
   services.box(side*3.472,y,1.081,.095,1.182,.197,cold)
   services.box(side*3.419,y,1.081,.014,1.16,.152,lap)
   if j%2==0:
    for k in [-1,1]:
     services.plate(side*3.406,y+.081*k,1.078,.022,.117,.127,paint,.009,.002,3,'x')
     services.cyl(side*3.39,y+.081*k,1.077,.046,.021,black,'x',22)
   for z in [2.76,2.88,3.]:services.cyl(side*3.433,y,z,.041,1.19,zn,'y',24)
   services.box(side*3.493,y,2.878,.09,.057,.389,iron)
   for z in [2.76,2.88,3.]:services.cyl(side*3.433,y,z,.047,.058,inox,'y',22,.002)
 walls.emit(c,'Inner lining  /  vertical seams')
 services.emit(c,'Return walk  /  protected bus, sockets, skirting and drops',bevel=.0015)
def overhead(c,lamps,old):
 c=col('11    Suspended bus, cooling and optical runs',c)
 suspension=Batch();ladders=Batch();trunks=Batch();straps=Batch();runners=Batch()
 y0=-6.615;y1=15.755;centre=(y0+y1)*.5;L=y1-y0
 # Support rails at 1.32 m centres. Lead trays and return pipes carried below.
 for j in range(17):
  y=-5.979+j*1.318
  suspension.box(0,y,3.377,6.768,.048,.076,zn)
  suspension.box(0,y,3.331,6.76,.073,.017,inox)
  for jx in [-3.06,-1.339,-.57,.57,1.339,3.06]:
   suspension.cyl(jx,y,3.443,.009,.157,iron,'z',16)
   suspension.cyl(jx,y,3.483,.035,.026,tin,'z',16,.002)
   suspension.cyl(jx,y,3.317,.019,.019,al,'z',6,.001)
  for side in sides:
   # Independent vertical drops, nuts seated on the U-channel.
   for xx in [.598,1.234]:
    suspension.cyl(xx*side,y,3.112,.007,.453,inox,'z',12)
    for z in [2.911,2.947,3.311]:suspension.cyl(xx*side,y,z,.0135,.012,al,'z',6)
   suspension.box(.916*side,y,2.93,.68,.057,.026,zn)
   suspension.box(.916*side,y,2.914,.531,.057,.006,iron)
   for xx in [.383,1.432,2.823]:
    z=3.117 if xx<1 else 3.144
    r=.064 if xx<1 else .082
    suspension.cyl(xx*side,y,(3.331+z)*.5,.008,3.331-z,inox,'z',14)
    straps.cyl(xx*side,y,z,r+.009,.036,inox,'y',28,.002)
    straps.cyl(xx*side,y-.021,z,r+.005,.007,iron,'y',30)
    straps.cyl(xx*side,y+.021,z,r+.005,.007,iron,'y',30)
    for k in sides:
     straps.box(xx*side+(r+.011)*k,y,z,.025,.036,.01,al)
     straps.cyl(xx*side+(r+.012)*k,y,z,.006,.026,iron,'z',6)
 for side in sides:
  for xx in [.637,1.195]:
   ladders.box(xx*side,centre,3.003,.023,L,.119,zn)
   ladders.box(xx*side,centre,2.954,.047,L,.022,cold)
   ladders.box(xx*side,centre,3.063,.034,L,.015,inox)
  for i in range(111):
   y=-6.51+i*.201
   ladders.box(side*.916,y,2.967,.548,.033,.024,iron)
   if i%8==0:
    for idx in range(4):
     straps.cyl(side*(.706+.137*idx),y,3.014,.037,.018,lap,'y',14)
     straps.box(side*(.706+.137*idx),y,2.989,.076,.018,.021,lap)
  for k in range(4):
   x=.706+.137*k
   trunks.cyl(side*x,centre,3.014,.034,L,coral if k==2 else wire,'y',24)
   for offset in [-1,1]:
    trunks.cyl(side*(x+offset*.045),centre,2.989,.01,L,cyan if k==0 else wire,'y',14)
  for x,r in [(.383,.064),(1.432,.082),(2.823,.082)]:
   z=3.117 if x<1 else 3.144
   trunks.cyl(x*side,centre,z,r,L,al if x<1 else zn,'y',32)
   for j in range(6):
    y=-5.64+j*3.824
    straps.profile((x*side,y,z),[(-.065,r+.003),(-.049,r+.012),(-.031,r+.012),(-.023,r+.009),(.023,r+.009),(.031,r+.012),(.049,r+.012),(.065,r+.003)],cold if x<1 else inox,'y',32)
    for k in [-.122,.122]:straps.cyl(x*side,y+k,z,r+.0009,.025,cyan if x!=1.432 else amber,'y',26)
  for idx in range(24):
   y=-5.119+idx*.882
   x=side*1.977
   runners.plate(x,y,2.743,.456,.296,.054,iron,.022,.002,3,'z')
   for k in range(3):
    yy=y-.071+.071*k
    runners.cyl(x,yy,2.78,.03,.036,inox,'z',18,.002)
    runners.cyl(x,yy,2.8,.021,.021,rub,'z',18,.002)
    runners.cyl(side*1.189,yy,3.058,.027,.056,iron,'x',14,.002)
    path=bez((side*1.179,yy,3.059),(side*1.457,yy,3.035),(x,yy,3.075+k*.019),(x,yy,2.806),18)
    loom(c,'Overhead drop  /  cast boot',[path],wire if k!=2 else coral if idx%4==1 else cyan,.0136,res=1)
 suspension.emit(c,'Strut hangers and cross rails',bevel=.00145)
 ladders.emit(c,'Cable ladder and folded returns',bevel=.001)
 trunks.emit(c,'Bus conductors  /  flow and return pipes')
 straps.emit(c,'Flanged unions and pipe bands')
 runners.emit(c,'Gland blocks and stabilisers')
 # Eight linked practical housings. All use measured areas corresponding to their opal inserts.
 for j in range(8):
  y=-5.14+j*2.775
  z=3.012
  hue=j in [2,5];body=Batch();guard=Batch()
  body.plate(0,0,.107,.381,2.533,.18,iron,.041,.009,5,'z')
  body.plate(0,0,.021,.36,2.482,.063,cold,.029,.006,4,'z')
  body.plate(0,0,-.009,.268,2.398,.026,al,.023,.003,4,'z')
  body.plate(0,0,-.023,.226,2.351,.029,rub,.019,.003,3,'z')
  body.plate(0,0,-.038,.196,2.319,.023,alarm if hue else head,.018,.004,4,'z')
  for u in [-1,1]:
   body.box(u*.129,0,-.023,.013,2.372,.036,iron)
   for h in [-1.177,-.61,0,.61,1.177]:
    body.cyl(u*.157,h,-.013,.008,.011,tin,'z',14,.0008)
   for k in [-.92,.92]:
    body.cyl(u*.108,k,.254,.012,.12,inox,'z',14)
    body.box(u*.108,k,.293,.074,.093,.054,zn)
    body.cyl(u*.108,k,.211,.034,.031,iron,'z',20,.002)
   for h in [-1.24,1.24]:body.box(.105*u,h,-.01,.05,.043,.013,iron)
  for h in range(-5,6):
   guard.box(0,.219*h,-.052,.222,.0035,.004,inox)
  for u in [-.106,.106]:guard.box(u,0,-.049,.006,2.361,.009,cold)
  body.emit(c,'L%02d   /   Batten, opal and retaining frame'%(j+1),(0,y,z))
  guard.emit(c,'L%02d   /   Diffuser stays'%(j+1),(0,y,z),bevel=.00061)
  reuse=old['Practical'+('.%03d'%j if j else '')] if j<5 else None
  lamp(lamps,'L%02d   /   '%(j+1)+('Fault' if hue else 'Work light'),(0,y,2.951),(0,y,0),46.6 if hue else [44.7,49.1,47,42,45,51,49,44.6][j],(1,.033,.012) if hue else (.716,.871,1.),.186,2.299,reuse,155)
  for side in sides:
   if j%2==0:
    # Narrow source switched separately in the rear work aisle
    service=Batch()
    service.plate(3.016*side,y,3.271,.226,1.397,.099,iron,.01,.002,3,'z')
    service.plate(3.016*side,y,3.215,.161,1.336,.042,head,.01,.002,3,'z')
    service.box(3.016*side,y,3.405,.05,.77,.195,zn)
    service.emit(c,'Rear service strip')
    lamp(lamps,'Inspection strip',(3.016*side,y,3.181),(3.016*side,y,0),38,(.79,.898,1),.157,1.296)
def gateworks(c,lamps,old,north):
 c=col('14    Operations  ·  twin slider' if north else '15    Return  ·  service lock',c)
 center=(0,16.166 if north else -6.935,0);angle=0 if north else pi
 origin=link(c,'NORTH  /  07' if north else 'SOUTH  /  01',None,center,angle)
 def tag(body,x,y,z,h,m=ivory,k=0,**kw):return lettering(c,body,(x,y,z),h,m,k,parent=origin,**kw)
 a=Batch();frame=Batch();track=Batch();instrument=Batch()
 import lock
 lock.chamber(c,origin,north,lamps)
 leaves=[]
 for side in sides:
  for j in range(3):
   x=side*(1.62+.79*j)
   a.plate(x,-.02,1.734,.783,.081,3.477,wall,.02,.0035)
   a.box(x,-.065,.085,.78,.028,.17,nick)
   for k in range(2):
    a.plate(x,-.067,.558+1.527*k,.644,.022,.427,iron,.014,.002,3,front=holes,uv=uvrect(.1,.1,.788,.795))
    for t in range(8):a.box(x,-.087,.413+1.527*k+t*.041,.639,.038,.0036,cold,rot=(-.416,0,0))
   a.box(x,-.075,1.314,.49,.032,.69,cold)
   a.plate(x,-.094,1.314,.457,.025,.634,lap,.008,.0012)
   for k in sides:
    a.screw(x+.193*k,-.1066,1.569,.008,tin,black)
    a.screw(x+.193*k,-.1066,1.059,.008,tin,black)
  x=side*1.18
  frame.plate(x,-.119,1.315,.122,.238,2.63,iron,.009,.003)
  frame.box(side*1.118,-.191,1.316,.021,.076,2.596,rub)
  frame.plate(side*1.215,-.241,1.331,.038,.017,2.569,inox,.005,.002)
  frame.plate(side*1.159,-.236,1.321,.039,.019,2.601,black,.009,.002)
  frame.plate(side*1.159,-.247,1.329,.024,.009,2.56,alarm if north else head,.004,.001)
  for z in [.16,.617,1.207,1.875,2.465]:
   frame.screw(side*1.212,-.25,z,.008,al,black,phase=.71*z)
   frame.box(side*1.159,-.255,z,.038,.021,.009,inox)
  # Inner frame and five separate formed stiffeners on each leaf
  x=.556*side;leaf=Batch()
  leaf.plate(x,-.1397,1.301,1.104,.0726,2.576,cold,.014,.0037,6)
  lock.pull(leaf,side,north)
  leaf.plate(x,-.18,1.292,1.038,.017,2.462,lap,.019,.0026,6)
  leaf.plate(x,-.195,1.523,.985,.017,1.849,cold if north else wall,.017,.0026,5)
  leaf.box(side*.016,-.197,1.319,.022,.026,2.522,iron)
  leaf.box(side*.0042,-.119,1.302,.0079,.156,2.561,rub)
  leaf.plate(x,-.197,.249,.987,.021,.387,nick,.013,.0023)
  leaf.plate(x,-.207,.242,.915,.014,.248,iron,.008,.0015,3,front=mesh,uv=uvrect(.02,.23,.95,.468))
  for ii in [-1,1]:
   for jj in [-1,1]:
    leaf.screw(x+.471*ii,-.2075,.249+.164*jj,.008,tin,black,phase=ii+jj)
  for zz in [.471,.517,.572,2.149,2.327,2.409]:
   leaf.plate(x,-.21,zz,.968,.018,.021,iron,.006,.0018)
   leaf.plate(x,-.218,zz+.003,.916,.004,.0037,inox,.001,.0004,2)
  for zz in [.71,.76,2.068]:leaf.box(x,-.204,zz,.941,.001,.0032,iron)
  leaf.plate(side*.898,-.211,1.315,.134,.019,.422,lap,.023,.005,4)
  leaf.plate(side*.898,-.218,1.315,.089,.015,.408,black,.021,.003,5)
  for z in [1.155,1.47]:
   leaf.cyl(side*.92,-.255,z,.026,.064,inox,'y',32,.003)
   leaf.cyl(side*.92,-.231,z,.037,.013,iron,'y',28,.001)
  leaf.cyl(.92*side,-.284,1.313,.019,.39,inox,'z',32,.003)
  leaf.cyl(.92*side,-.284,1.313,.0198,.248,wire,'z',32,.002)
  leaf.plate(x,-.208,1.024,.822,.012,.155,iron,.008,.001)
  for k in [-1,1]:
   leaf.screw(x+.388*k,-.214,1.027,.006,tin,black)
  leaf.plate(x,-.2045,.827,.829,.002,.034,iron,.003,.0004)
  for i in range(17):leaf.box(x-.377+i*.047,-.206,.827,.016,.001,.032,amber if north else label,(0,-.46,0))
  part=leaf.emit(c,'Door   /   '+('east' if side>0 else 'west'),parent=origin)
  part.lock_location=(False,True,True);part.lock_rotation=(True,True,True);part['side']=side
  part['travel_m']=.97
  stop=part.constraints.new('LIMIT_LOCATION');stop.name='Pocket stop   /   970 mm';stop.owner_space='LOCAL';stop.use_min_x=stop.use_max_x=stop.use_transform_limit=True
  stop.min_x=min(0,side*.97);stop.max_x=max(0,side*.97)
  part.lock_scale=(True,True,True);leaves.append(part)
  # Individual markings remain on their respective leaf as it slides.
  num='07' if north else '01'
  if north and side==-1:
   o=old['07.002'];move(c,o);o.location=(-.194,-.20368,1.567);o.parent=part;d=o.data;d.body='0';d.font=font(0);d.size=.772;d.extrude=.00022;d.materials.clear();d.materials.append(ivory)
  else:lettering(c,num[int(side>0)],(.194*side,-.20355,1.567),.772,ivory,0,parent=part)
  if north and side==-1:
   o=old['O P E R A T I O N S'];move(c,o);o.location=(-.318,-.21439,1.027);o.parent=part;d=o.data;d.font=font(0);d.size=.104;d.extrude=.0002;d.align_x='CENTER';d.body='OPERATIONS';d.space_character=1.25;d.materials.clear();d.materials.append(live);o['width_limit']=.684
   o.location.x=-.544
  else:
   lettering(c,('ACCESS   ONLY' if north else 'INTAKE' if side<0 else 'RETURN'),(x,-.21437,1.027),.09 if north else .104,live,0,parent=part,spacing=1.24,width=.726)
  for k in [-1,1]:
   lettering(c,'‹' if side<0 else '›',(x+k*.333,-.2144,1.027),.104,amber,0,parent=part)
  for z in [.072,.101]:
   track.box(side*1.063,-.354,z,.085,.069,.029,iron)
 # Both the face of the wing and the reader stand outside the full swept volume.
 a.V=[(x,y-.351,z) for x,y,z in a.V]
 if north:a.emit(c,'Blast door',parent=origin,old=old['Blast door'])
 else:a.emit(c,'Return end wall',parent=origin)
 # Jamb, header and access reader
 frame.plate(0,-.12,2.718,2.499,.259,.214,cold,.015,.004,4)
 frame.plate(0,-.254,2.712,2.414,.034,.148,iron,.009,.003,4)
 frame.plate(0,-.272,2.654,2.335,.013,.025,alarm if north else head,.006,.001)
 frame.plate(0,-.274,2.741,.316,.07,.074,lap,.023,.003,5)
 frame.plate(0,-.312,2.733,.267,.021,.046,smoke,.009,.002)
 frame.cyl(0,-.325,2.739,.009,.005,glints[0 if north else 1],'y',18,.001)
 for k in range(9):
  if k==4:continue
  frame.screw(-1.125+k*.28125,-.271,2.762,.007,tin,black)
 frame.box(0,-.032,3.147,2.501,.119,.68,lap)
 frame.plate(0,-.11,3.052,2.248,.074,.37,iron,.023,.0027,4,front=holes,uv=uvrect(.039,.266,.92,.32))
 for k in range(7):frame.box(0,-.157,2.91+k*.046,2.147,.046,.0083,cold,(-.3,0,0))
 for k in sides:
  frame.box(.718*k,-.217,2.857,.633,.177,.051,iron)
  frame.box(.718*k,-.228,2.827,.587,.139,.016,head)
  for j in range(3):
   x=1.466+j*.071
   frame.cyl(x*k,-.169,2.917,.021,1.171,inox,'z',18)
   for z in [2.459,2.814,3.29]:frame.cyl(x*k,-.169,z,.026,.031,iron,'z',16)
 track.box(0,-.179,.003,2.248,.292,.006,inox)
 for y in [-.298,-.277,-.157,-.067]:track.box(0,y,.0064,2.238,.007,.001,black)
 for k in range(9):track.screw(-.997+.249*k,-.243,.006,.006,iron,black,'z')
 frame.V=[(x,y-.334,z) for x,y,z in frame.V]
 from receptacle import reserve,flash
 from cardcage import mark
 instrument.forming=5
 contact=mat('11  |  Touch keys   •   moulded ABS',(.019,.022,.027),.411,.007,.165,stock='keycap',span=.036,amp=.087,bump=.000019,polish=.101,fine=True,variation=.034)
 instrument.plate(1.133,-.23,1.333,.159,.102,.319,cold,.013,.002)
 px=1.099
 instrument.plate(px,-.26,1.335,.133,.061,.292,iron,.017,.004,5)
 instrument.plate(px,-.296,1.336,.119,.018,.276,key,.013,.002)
 # A pressed bezel, replacement gasket and the smoked polycarbonate screw-down cover.
 start=len(instrument.V)
 reserve(instrument,0.,0.,0.,[(.101,.081,.009,-.00033),(.101,.081,.009,.00387),(.0996,.0796,.00836,.00482),(.096,.0767,.00688,.00636),(.094,.07475,.0061,.00649),(.092,.07275,.0052,.00597),(.092,.07275,.0052,-.00033)],iron,8)
 instrument.V[start:]=[(px-x,-.305-y,1.401+z) for x,y,z in instrument.V[start:]]
 instrument.plate(px,-.306,1.401,.09208,.00363,.07291,rub,.0056,.00071,8)
 instrument.plate(px,-.30831,1.401,.091,.00638,.072,smoke,.005,.00121,9)
 instrument.plate(px,-.30792,1.449,.088,.0064,.01176,rub,.00331,.00063,7)
 instrument.plate(px,-.31,1.449,.084,.00283,.0104,iron,.00261,.00037,7)
 mark(instrument,'K07   /   CONTROL   '+('N' if north else 'S'),px-.014,-.311541,1.375,.00373,al)
 for dx in range(3):instrument.plate(px+.028+.0031*dx,-.31159,1.375,.00116,.00031,.00167+.00116*dx,nick,.00046,.000049,4)
 from responses import states
 entries=[('west',leaves[0],'location[0]'),('east',leaves[1],'location[0]')]
 cond='east - west > 0.002'
 def lightbar(title,finish):
  a=Batch();a.forming=5;a.plate(px,-.312,1.449,.082,.003,.009,finish,.002,.00053,7)
  return a.emit(c,title,(0,-.334,0),parent=origin)
 states(lightbar('Reader   /   latched',alarm if north else glints[1]),lightbar('Reader   /   released',glints[1]),entries,cond)
 states(tag('LOCKED' if north else 'READY',px,-.645533,1.402,.019,glints[0 if north else 1],1,width=.082),tag('OPEN',px,-.645533,1.402,.022,glints[1],1,width=.081),entries,cond)
 for i in sides:
  for j in sides:
   instrument.screw(px+i*.049,-.3051,1.334+.122*j,.0032,iron,black,phase=.53*i+j)
  instrument.plate(px+i*.061,-.285,1.339,.009,.033,.216,flash,.003,.001,8)
 for k in range(5):instrument.box(px-.009+k*.0045,-.306,1.355,.0018,.002,.005,black)

 for j in range(4):
  for i in range(3):
   x=px+(i-1)*.032;z=1.332-j*.031
   instrument.plate(x,-.30593,z,.0303,.00289,.02917,rub,.0057,.00043,6)
   instrument.plate(x,-.30899,z,.027,.00702,.026,contact,.004,.00111,7)
   if i==1 and j==1:instrument.plate(x,-.312627,z-.008,.0053,.00048,.00091,lap,.0004,.00019,5)
   tag('123456789*0#'[j*3+i],x,-.646533,z,.017,ivory,1)
 instrument.emit(c,'Reader   /   coded entry',(0,-.334,0),parent=origin)
 track.emit(c,'Threshold   /   rail plate and anti-pick shoes',parent=origin,bevel=.00048)
 frame.emit(c,'Jamb   /   safety returns, transom and occupancy sensor',parent=origin,bevel=.0008)
 if north:
  lamp(lamps,'Operations   /   aperture alarm',(0,15.466,2.631),(0,14.814,.61),15.9,(1,.044,.014),2.195,.041,old['Practical.015'])
 for k in sides:
  tr=Vector(center);rot=axis(angle)
  lamp(lamps,'Task strip   /   transom',tr+rot@Vector((k*.718,-.569,2.813)),tr+rot@Vector((k*.699,-.573,.34)),8.9,(.777,.871,1.),.557,.112,spread=108)
  lamp(lamps,'Jamb   /   side spill',tr+rot@Vector((k*1.158,-.598,1.32)),tr+rot@Vector((k*.762,-1.169,1.37)),7.81 if north else 6.1,(1,.043,.008) if north else (.69,.812,1),.021,2.475)
def build(c,lamps,old):
 floor(c,old);overhead(c,lamps,old)
 import wetreturn
 wetreturn.build(c)
 gateworks(c,lamps,old,True);gateworks(c,lamps,old,False)
