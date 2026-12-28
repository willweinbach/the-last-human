from finishes import *
class Press(Batch):
 forming=6
 def plate(self,x,y,z,w,d,h,m,r=.004,ch=.0008,n=3,*a,**kw):
  super().plate(x,y,z,w,d,h,m,r,ch,max(9,n),*a,**kw)
dress=mat('05  |  Escutcheon   •   directional 240',(.353,.391,.406),.344,.932,.087,stock='steel',span=.187,bump=.000019,amp=.107,polish=.045,anis=.257,fine=True)
rivet=mat('05  |  Journal   •   hard chrome',(.326,.353,.368),.298,.921,.056,stock='machineSatin',span=.096,bump=.000016,amp=.091,polish=.077,anis=.197,fine=True)
rim=mat('05  |  Optic   •   claret acrylic',(.281,.005,.004),.278,.023,.36,.031,1.503,.132,stock='frost',span=.057,bump=.000012,amp=.091,polish=.041)
flute=mat('05  |  Optic   •   light pipe',(.631,.011,.003),.239,.02,.269,2.676,1.503,.118,stock='frost',span=.092,bump=.000013,amp=.198,polish=.061)
def journal(a,x,y,z,r,rr,w,m,n=64):
 # Revolved annular bearing, with a 26.42 mm bore radius.
 base=len(a.V)
 hh=w*.5
 for t,h in [(-hh,r-.0008),(-hh+.0008,r),(hh-.0008,r),(hh,r-.0008),(hh,rr+.00042),(hh-.00042,rr),(-hh+.00042,rr),(-hh,rr+.00042)]:
  for i in range(n):a.V.append((x+t,y+h*cos(2*pi*i/n),z+h*sin(2*pi*i/n)))
 for t in range(8):
  for i in range(n):
   k=base+n*t;j=base+n*((t+1)%8);u=(i+1)%n
   a.face((k+i,k+u,j+u,j+i),m,smooth=t in (1,5))
def build(c,old):
 X=240;origin=(X,0,0)
 case=col('51    Switchboard  ·  back pan and raceway',c)
 box=col('52    Isolator  ·  shoe, latch and hardware',c)
 handle=col('53    Lever  ·  rotate the shaft on X',c)
 marks=col('54    Plate stock  ·  engraving',c)
 lum=col('55    Inspection lamps',c)
 def text(body,x,y,z,h,m=ivory,k=0,**kw):return lettering(marks,body,(X+x,y,z),h,m,k,**kw)
 def existing(name,p,h,m,w,body=None,k=0,space=1):
  o=old[name];move(marks,o);d=o.data;d.body=body or name;d.font=font(k);d.space_character=space;d.size=h;d.extrude=.000095;d.bevel_depth=.00004;d.resolution_u=8
  d.materials.clear();d.materials.append(m);o.location=(X+p[0],*p[1:]);o['width_limit']=w
  return o
 # Recessed folded doors, ventilation slots open to a separate core, ventilating louvres with real thickness.
 a=Batch();a.box(0,.305,.31,8.47,.32,3.34,iron);a.box(0,-.14,-1.39,8.57,4.8,.1,slab);a.box(0,.084,1.934,8.4,.208,.098,lap)
 v=Batch(); trim=Batch()
 for i in range(-4,5):
  x=i*.84
  a.plate(x,.088,.296,.831,.116,3.161,lap if i%3 else cold,.016,.0025)
  a.plate(x,.01,.25,.809,.041,2.928,cold if i%2 else lap,.014,.0033)
  a.plate(x,-.016,-1.213,.813,.067,.119,iron,.006,.001)
  for j in [0,1]:
   z=.852 if j==0 else -.915
   a.plate(x,-.018,z,.65,.022,.468,iron,.028,.003)
   a.plate(x,-.033,z,.604,.012,.421,black,.013,.002,front=holes,uv=uvrect(.01,.01,.69,.879))
   for k in range(9):
    v.box(x,-.047,z-.171+k*.042,.579,.029,.0046,cold,(-.547,0,0))
    v.box(x,-.059,z-.1638+k*.042,.582,.004,.0104,lap)
   for j1 in sides:
    for j2 in sides:trim.screw(x+j1*.31,-.029,z+j2*.195,.005,tin,black)
  for j in sides:
   for z in [-1.113,.48,1.59]:
    trim.screw(x+.372*j,-.011,z,.008,inox,black,washer=True)
   if i!=0:
    trim.plate(x+j*.341,-.02,-.12,.029,.021,.327,iron,.006,.002)
    trim.cyl(x+j*.349,-.038,-.122,.012,.206,al,'z',24,.002)
  if i:
   trim.plate(x-.139,-.015,.397,.246,.012,.047,al,.004)
   text('KS7    /    FEEDER   %02d'%(i+9),x-.139,-.0213,.397,.025,ink,1,width=.219)
   trim.plate(x-.227,-.016,.269,.071,.014,.094,amber,.005)
   text('!',x-.227,-.0233,.274,.085,ink,4)
   trim.plate(x+.154,-.016,.412,.217,.022,.081,iron,.009)
   for k in range(3):
    px=x+.098+k*.056
    trim.cyl(px,-.029,.416,.016,.01,black,'y',20,.001)
    trim.cyl(px,-.036,.416,.01,.008,glints[4 if k!=1 else 3],'y',22,.002)
   for z in [-.028,-.371]:trim.plate(x,-.015,z,.549,.016,.041,lap,.004)
   trim.plate(x,-.014,-.186,.221,.013,.153,black,.004)
   for k in range(11):trim.box(x-.099+k*.0196,-.024,-.186,.012,.014,.137,key)
 a.emit(case,'Cable room  /  interlocked panel run',origin)
 v.emit(case,'Folded louvre blades  /  return air',origin,bevel=.0013)
 trim.emit(case,'Door restraints, isolator windows and captive screws',origin)
 # Conduit relief, bonding and the service harness
 feeds=Press()
 for side in sides:
  for y,z in [(-.081,.76),(-.083,-.87)]:
   for i in range(2):
    x=side*(.347+.059*i)
    low,high=(.526,1.923) if z>0 else (-1.34,-.542)
    feeds.cyl(x,y,(high+low)*.5,.018,high-low,zn,'z',32)
    for h in [low+.056,high-.056]:feeds.profile((x,y,h),[(-.027,.02),(-.02,.024),(.019,.024),(.025,.021)],inox,'z',20)
    for h in ([.683,1.29,1.726] if z>0 else [-.729,-1.097]):
     feeds.box(x,-.033,h,.06,.048,.032,iron);feeds.cyl(x,y,h,.022,.035,al,'z',28,.0012)
   for z1 in ([.573] if z>0 else [-.586]):
    feeds.plate(side*.382,-.083,z1,.133,.089,.067,iron,.01,.002)
  # Quarter-turn hinge side and compression latches
  for k in range(3):
   h=-.343+k*.343
   px=.425*side
   feeds.plate(px,-.123,h,.068,.056,.133,iron,.006,.002)
   for t in [-.0537,.0537]:feeds.screw(px+(.0147 if side<0 else 0),-.151,h+t,.006,tin,black,phase=.12+.137*k,washer=True)
   if side<0:
    # The two mounting screws sit inside the access corridor beside the brass head.
    start=len(feeds.V)
    for kk in range(3):journal(feeds,(kk-1)*.029,0,0,.015,.0072,.027,rivet if kk!=1 else tin,56)
    for kk in sides:journal(feeds,kk*.0145,0,0,.0141,.00717,.00188,brass,48)
    feeds.V[start:]=[(px+y,-.159+z,h+x) for x,y,z in feeds.V[start:]]
    feeds.profile((px,-.159,h),[(-.0469,.0064),(-.0463,.007),(.04253,.007),(.04253,.01022),(.04317,.01063),(.04582,.01063),(.04681,.00988),(.04776,.0062)],brass,'z',40)
   else:
    feeds.plate(px,-.161,h,.049,.023,.071,inox,.006,.002)
    feeds.cyl(px,-.178,h,.012,.017,al,'y',24,.0009)
    feeds.box(px,-.187,h,.016,.0017,.0033,black,(0,-.54,0))
 feeds.emit(box,'Galvanised entries  /  seals, keepers and hinge pins',origin)
 housing=Press()
 housing.plate(0,-.073,0,.874,.125,1.121,cold,.044,.008,6)
 housing.plate(0,-.136,0,.807,.035,1.061,dress,.032,.0045,5)
 housing.plate(0,-.156,0,.785,.012,1.027,rub,.027,.0027,5)
 housing.plate(0,-.167,0,.77,.016,1.013,lap,.025,.0041,6)
 housing.plate(0,-.1749,0,.695,.003,.944,cold,.022,.0007,6)
 housing.emit(box,'Interlock enclosure',origin,old=old['Interlock enclosure'])
 hard=Press();hardware=Press()
 for side in sides:
  for j in sides:
   hard.screw(side*.323,-.17647,j*.445,.0135,inox,black,n=24,phase=.3*side+.47*j,washer=True)
   for zz in [.17,.327]:hard.screw(.367*side,-.175,zz*j,.0066,tin,black,n=12,phase=.47*j,washer=True)
  # Pivot bracket sits *outboard* of the moving levers
  x=side*.267
  hard.plate(x,-.19,-.021,.113,.027,.301,inox,.027,.0045,6)
  hard.plate(x,-.21,-.018,.071,.022,.232,iron,.024,.0025,6)
  for z in [-.142,.097]:hard.screw(x,-.20365,z,.0112,al,black,washer=True)
  hard.plate(x,-.277,-.006,.052,.176,.133,inox,.048,.003,7,'x')
  hard.cyl(x,-.33,0,.059,.069,cold,'x',64,.004)
  hard.cyl(side*.303,-.33,0,.048,.016,tin,'x',56,.002)
  hard.cyl(side*.313,-.33,0,.039,.007,iron,'x',52,.002)
  hard.cyl(side*.319,-.33,0,.022,.012,al,'x',6,.0016)
  hard.cyl(side*.326,-.33,0,.011,.002,black,'x',6)
  journal(hard,side*.2296,-.33,0,.041,.02642,.0089,brass)
  journal(hard,side*.222,-.33,0,.047,.02656,.0062,rub)
  for zz in [-.113,.078]:
   for xx in [-.037,.037]:hard.screw(x+xx,-.2038,zz,.0053,iron,black,phase=.51)
  # Embossed radial position ticks on the fixed outboard flange.
  for j in range(9):
   t=-1.+.25*j
   hardware.box(.312*side,-.33-.042*cos(t),.042*sin(t),.002,.005,.00156,ivory,(-t,0,0))
  # Service IDs running vertically under the returns.
  hardware.plate(side*.311,-.18,-.31,.038,.009,.201,iron,.005,.001)
  for j in range(10):hardware.box(side*.311,-.1849,-.23-.017*j,.023,.001,.00155,ivory)
 hard.emit(box,'Twin clevis supports  /  bearing seals and castellated caps',origin)
 hardware.emit(box,'Engraved throw indices',origin,bevel=.00025)
 # Rotating assembly. Positive X swing carries the grip down and forward.
 pivot=link(handle,'PULL    |    local X   0° — 108°',None,(X,-.33,0));pivot.empty_display_type='CIRCLE';pivot.empty_display_size=.08
 pivot.lock_location=(True,True,True);pivot.lock_rotation=(False,True,True);pivot.lock_scale=(True,True,True)
 lim=pivot.constraints.new('LIMIT_ROTATION');lim.owner_space='LOCAL';lim.use_limit_x=True;lim.min_x=0;lim.max_x=radians(108)
 pivot['motion']='Turn local X from 0 to 108 degrees. Pivots, sleeves, grip and end caps travel together.'
 lever=Batch();axle=Batch();clamp=Batch()
 axle.cyl(0,0,0,.026,.464,iron,'x',64,.002)
 axle.cyl(0,0,0,.028,.317,inox,'x',64,.0016)
 for j in sides:
  x=j*.191
  axle.cyl(x,0,0,.049,.052,cold,'x',64,.004)
  axle.cyl(j*.166,0,0,.037,.009,brass,'x',44,.001)
  axle.cyl(j*.159,0,0,.032,.01,iron,'x',44,.002)
  for a in [-1,1]:axle.cyl(j*.191+.017*a,0,0,.05,.005,tin,'x',48,.0005)
  # Separate forged arm and central raised web, filleted shoulders
  direction=(Vector((0,-.15,.21))).normalized()
  rot=Matrix.Rotation(atan2(.15,.21),3,'X')
  metal=Batch()
  metal.plate(x,-.075,.105,.035,.052,.265,al,.019,.003,6,'x',rot=rot)
  metal.plate(x,-.087,.096,.038,.024,.181,red,.01,.0025,5,'x',rot=rot)
  metal.cyl(x,-.15,.21,.038,.052,inox,'x',52,.002)
  ob=old['Throw arm'+('.001' if j>0 else '')];move(handle,ob);ob.parent=pivot
  # Keep the original curve, reform into the visible inboard polishing bead.
  ob.location=(0,0,0);d=ob.data;d.bevel_depth=.003;d.bevel_resolution=3;d.use_fill_caps=True;d.materials.clear();d.materials.append(tin)
  for pt,k in zip(d.splines[0].points,[.21,.84]):pt.co=(x-j*.0172,-.15*k,.21*k,1)
  metal.emit(handle,('Left' if j<0 else 'Right')+'  /  forged swing arm',parent=pivot)
  clamp.cyl(.219*j,-.15,.21,.043,.009,iron,'x',52,.001)
  clamp.cyl(.231*j,-.15,.21,.042,.019,red,'x',52,.003)
  clamp.cyl(.242*j,-.15,.21,.032,.006,tin,'x',56,.0012)
  clamp.cyl(.246*j,-.15,.21,.021,.005,iron,'x',32,.0009)
  clamp.cyl(.25*j,-.15,.21,.011,.006,al,'x',6,.0012)
  clamp.cyl(.254*j,-.15,.21,.0058,.002,black,'x',6)
  for t in [.154,.161]:clamp.cyl(t*j,-.15,.21,.044,.006,red if t>.16 else brass,'x',52,.001)
 axle.emit(handle,'Hardened shaft  /  captive journal and shoulders',parent=pivot)
 clamp.emit(handle,'Mould retainers  /  sleeve and recessed end bolts',parent=pivot)
 # A continuous non-overlapping injection profile, flared collars and finger grooves.
 rings=[(-.244,.024),(-.152,.024),(-.151,.043),(-.148,.047),(-.136,.047),(-.129,.043)]
 for j in range(13):
  x=-.12+.02*j
  for dd,rad in [(-.006,.043),(-.004,.0435),(-.002,.044),(.002,.044),(.004,.0435),(.006,.043)]:
   rings.append((x+dd,rad))
 rings.extend([(.129,.043),(.136,.047),(.148,.047),(.151,.043),(.152,.024),(.244,.024)])
 lever.profile((0,-.15,.21),rings,tpe,'x',96)
 lever.emit(handle,'Emergency handle',parent=pivot,old=old['Emergency handle'])
 # Backlit separable legend with captive screws, thin legends stock, pilot strip
 plate=Batch();plate.plate(0,-.181,.342,.577,.011,.128,black,.013,.002)
 plate.plate(0,-.19,.342,.56,.009,.115,inox,.01,.0018)
 plate.plate(0,-.195,.342,.546,.003,.102,red,.009,.00061)
 for j in sides:plate.screw(j*.251,-.1965,.342,.0075,tin,black,phase=.24*j)
 existing('K I L L    S W I T C H',(0,-.19681,.345),.083,live,.437,'KILL  SWITCH',0,1.151)
 plate.plate(0,-.18,-.294,.359,.008,.074,iron,.008,.001)
 for j in sides:plate.screw(.16*j,-.184,-.294,.0048,tin,black)
 existing('P U L L   D O W N',(0,-.18423,-.292),.0478,ivory,.279,'PULL   DOWN',0,1.18)
 for i in range(3):
  ob=existing('∨'+('.%03d'%i if i else ''),(0,-.177,-.121-.037*i),.059,alarm,.053,'>',1)
  ob.rotation_euler=(pi*.5,pi*.5,0);ob.scale.y=1.22
 for j in sides:
  for i in range(8):
   plate.box(j*.090,-.17659,-.097-.019*i,.015 if i%4 else .024,.00019,.00148,ivory)
 plate.plate(0,-.184,-.38,.506,.016,.037,black,.008,.0018)
 pi1=Batch();pi1.plate(0,-.193,-.38,.467,.007,.016,alarm,.005,.001);engaged=pi1.emit(box,'Pilot  /  live',origin)
 for i in range(-4,5):plate.box(i*.05,-.197,-.38,.002,.0015,.016,iron)
 text('KESTREL   /   07     +     MAIN BUS   A—B',0,-.17674,.455,.019,ivory,1,width=.501)
 text('EMERGENCY  ISOLATION      /      KS–041       •       MANUAL  RESET',0,-.17668,-.443,.015,label,1,width=.523)
 from responses import drive,states
 readings=[('angle',pivot,'rotation_euler[0]')]
 cut='angle > 1.37'
 states(text('ENERGIZED',0,-.17649,-.347,.012,ivory,1),text('ISOLATED',0,-.17649,-.347,.012,glints[1],1),readings,cut)
 pilot=Batch();pilot.plate(0,-.193,-.38,.467,.007,.016,glints[1],.005,.001)
 states(engaged,pilot.emit(box,'Pilot  /  isolated',origin),readings,cut)
 for j in sides:
  plate.plate(.164*j,-.18,.182,.019,.009,.127,iron,.006,.001)
  for kk in range(7):plate.plate(.164*j,-.186,.134+.016*kk,.011,.004,.009,glints[3 if kk in (0,1) else 4],.002,.0006)
 plate.emit(box,'Laser plates  /  mounting frame and trip strip',origin)
 # Task hood and continuous local light source
 hood=Press();hood.plate(0,-.192,.577,.792,.319,.049,cold,.025,.004,5,'z')
 hood.plate(0,-.218,.548,.68,.202,.014,head,.01,.002,3,'z')
 hood.plate(0,-.356,.563,.786,.021,.077,iron,.006,.002)
 for side in sides:
  hood.screw(.366*side,-.367,.565,.008,inox,black)
  hood.plate(side*.395,-.231,.566,.013,.265,.061,iron,.015,.002,4,'x')
  hood.plate(side*.446,-.034,0,.079,.05,1.041,cold,.013,.004,5)
  for z in (-.49,.49):
   hood.screw(.438*side,-.0591,z,.0055,tin,black,washer=True)
  hood.plate(side*.468,-.072,0,.035,.035,1.03,iron,.008,.002)
  for j in range(15):
   u=side*.468;h=-.482+.069*j
   hood.plate(u,-.09065,h,.028,.00261,.054,rub,.005,.00057)
   hood.plate(u,-.09244,h,.025,.0031,.051,rim,.0047,.00091)
   hood.plate(u,-.09508,h,.0226,.00385,.048,flute if j%4 else rim,.004,.00111)
   # Moulded lenticules in the acrylic. Place their axes on the near face.
   for g in range(-5,6):
    hood.cyl(u,-.096926,h+g*.00364,.000283,.01949,alarm if j%4 else rim,'x',16,.000153)
 hood.emit(lum,'Service hood and divided annunciators',origin)
 oldlamps=sorted((o for o in old.values() if o.type=='LIGHT' and o.location.x>200),key=lambda i:i.name)
 lamp(lum,'Service hood  /  cool white',(X,-.213,.537),(X,-.253,-.161),3.79,(.81,.92,1),.65,.161,oldlamps[0],138)
 import electrical
 electrical.room(c,lum,oldlamps)
 for j in sides:lamp(lum,'Annunciator spill',(X+.468*j,-.103,0),(X+.52*j,-.67,.0),1.06,(1,.035,.006),.029,1.01)
 beacon=lamp(lum,'Interlock  /  pilot',(X,-.202,-.38),(X,-.7,-.36),.44,(1,.036,.01),.41,.018)
 drive(beacon.data,'energy',readings,'0.0 if angle > 1.37 else 0.44')
 safe=lamp(lum,'Interlock  /  isolated pilot',(X,-.202,-.38),(X,-.7,-.36),0.,(.096,.839,.422),.41,.018)
 drive(safe.data,'energy',readings,'0.28 if angle > 1.37 else 0.0')
