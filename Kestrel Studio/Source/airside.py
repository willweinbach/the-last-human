"""Outdoor air handlers. The three inspection leaves on each side share the same service hinge."""
from weatherkit import *
from responses import drive
from functools import lru_cache
S=1.241
# Wipeable, white inner lining and aluminium-skinned mineral fibre sandwich.
fleece=mat('11  |  Filter medium   •   spun fibre',(.455,.405,.316),.823,stock='paper',span=.147,bump=.000416,amp=.248,variation=.206,fine=True)
cu=mat('11  |  Hairpin   •   oxidised copper',(.413,.16,.076),.325,.884,.092,stock='brassPull',span=.147,bump=.000064,amp=.167,variation=.14,anis=.146)
clip=mat('11  |  Catch   •   glass-filled PA',(.021,.031,.036),.381,.033,.093,stock='abs',span=.135,bump=.000038,amp=.184,variation=.067,fine=True)
def components(*items):
 return [(a.make('AHU   /   '+text),text,w) for a,w,text in items]
def attach(c,p,group):
 for m,label,w in group:
  o=link(c,'HV   /   '+label,m,parent=p)
  if w:edge(o,w,2)
@lru_cache(None)
def jamb():
 a=Batch();b=Batch()
 # Mounting frame at X = ±.62. Two weather seals, sill and head flashing.
 for k in sides:
  a.box(.612*k,.041,1.491,.072,.138,2.215,metal)
  a.box(.62*k,-.025,1.491,.044,.046,2.218,zn)
  a.box(.514*k,.118,1.489,.14,.075,2.162,metal)
  a.box(.516*k,.08,1.49,.049,.013,1.98,gasket)
  a.box(0,.116,1.486+k*.962,1.073,.073,.123,metal)
  a.box(0,.07955,1.486+k*.958,1.053,.013,.046,gasket)
  a.box(0,.022,1.486+k*1.066,1.167,.083,.094,W('panel'))
  for z in [.546,1.303,1.696,2.458]:
   b.screw(.61*k,-.0478,z,.0107,tin,iron,phase=z*2,washer=True)
 for z in (.772,1.484,2.198):
  # Bearings outboard of the door return. Split knuckle, caps, cap screw and end play.
  a.plate(.611,-.042,z,.078,.04,.219,iron,.014,.0021)
  for k in sides:
   a.plate(.582,-.053,z+k*.064,.109,.037,.054,inox,.006,.0014,4,'z')
   b.cyl(.541,-.052,z+k*.064,.024,.059,inox,n=32,ch=.0022)
   b.cyl(.541,-.052,z+k*.097,.018,.011,zinc,n=32,ch=.0014)
   b.cyl(.541,-.052,z+k*.105,.012,.01,iron,n=6,ch=.00089)
   b.screw(.623,-.061,z+k*.093,.0098,tin,shadow,phase=z)
 return components((a,.0012,'Jamb and rain return'),(b,0,'Hinge pins'))
@lru_cache(None)
def panel():
 a=Batch();b=Batch();m=Batch()
 # Width 1076 x 1998 mm. Hinge axis slightly outboard of the vertical return.
 x=-.541
 a.plate(x,.087,0,1.076,.067,1.998,coat,.019,.0038,4)
 a.plate(x,.054,0,1.061,.014,1.982,W('panel'),.015,.0024,4)
 a.plate(x,.121,0,1.057,.007,1.977,paint,.012,.0016,4)
 for side in sides:
  a.box(x+side*.524,.05,0,.006,.008,1.933,metal)
  for j in range(6):b.screw(x+side*.511,.0468,(j-2.5)*.372,.0068,zinc,iron,phase=j*.427)
 for z0 in (.772,1.484,2.198):
  z=z0-1.486
  a.plate(-.101,.039,z,.152,.02,.093,inox,.014,.0028,4)
  a.plate(-.043,.014,z,.091,.051,.053,inox,.008,.0022,4,'z',rot=Euler((0,0,-.318)).to_matrix())
  b.profile((0,0,z),[(-.032,.017),(-.029,.02),(-.026,.022),(.026,.022),(.03,.019),(.032,.017)],tin,n=36)
  for k in sides:
   b.cyl(0,0,z+k*.0329,.0189,.0014,brass,n=32)
   b.screw(-.139,.0288,z+k*.025,.0112,tin,shadow,phase=z*4,washer=True)
 # Outside handle and compression insert, shaft, keyed dust shutter, interior lever.
 h=-.925
 for z in (-.431,.463):
  a.plate(h,.044,z,.104,.014,.158,rub,.021,.002,5)
  a.plate(h,.029,z,.093,.026,.147,clip,.019,.004,5)
  for k in sides:
   for l in sides:b.screw(h+k*.032,.0159,z+l*.054,.0067,inox,shadow,phase=k+.441)
  b.profile((h,.019,z),[(-.125,.019),(-.117,.019),(-.004,.026),(.002,.033),(.013,.033),(.016,.029),(.021,.03,zn),(.035,.032,zn),(.038,.031),(.042,.027,clip),(.068,.027,clip),(.074,.021,clip)],al,'y',42,clip)
  b.profile((h,-.055,z),[(0,.017),(.005,.017),(.006,.015),(.0067,.013,brass),(.0075,.012)],tin,'y',32,inox)
  a.box(h,-.0628,z,.003,.0012,.014,black)
  b.profile((h,-.035,z-.179),[(0,.016),(.006,.018),(.026,.018),(.037,.016),(.12,.015),(.166,.021),(.181,.021)],clip,'z',32)
  for l in range(9):b.cyl(h,-.035,z-.144+l*.011,.0168,.0024,rub,'z',24,.0007)
  b.cyl(h,-.035,z-.178,.016,.008,amber,'z',28,.0018)
  b.profile((h,.128,z),[(-.032,.015),(-.019,.022),(-.016,.023),(0,.023),(.004,.026)],nick,'y',28)
  a.plate(h+.04,.151,z,.108,.024,.029,amber,.012,.0027,5)
  b.cyl(h+.091,.149,z-.03,.012,.08,amber,n=20,ch=.002)
 # Legends fitted to the panel itself.
 a.plate(x,.044,.67,.414,.011,.142,rub,.01,.0017)
 a.plate(x,.037,.67,.406,.005,.136,al,.009,.0012)
 a.plate(x-.067,.0343,.67,.207,.001,.105,lap,.003,.0003)
 for k in sides:
  for l in sides:b.screw(x+.187*k,.0344,.67+l*.048,.0061,al,iron,phase=k*.9)
 # Its inspection ID stays on the hinge parent when the panel opens.
 # Thermally isolated drip lip, backside tether and inspection sticker.
 a.plate(x,.126,.489,.206,.004,.171,label,.005,.00079)
 a.box(x,.1287,.55,.172,.001,.022,amber)
 a.box(x,.12821,.466,.174,.00054,.0015,ink)
 return components((a,.00088,'Access panel and locks'),(b,0,'Handles and fasteners'))
def lamp_cover(name,inputs,expr):
 # The visible diffuser and photometric source share the reed contact.
 m=glints[5].copy()
 m.name='11  |  Work light   •   '+name
 drive(bsdf(m).inputs['Emission Strength'],'default_value',inputs,'4.7*'+expr)
 return m
def access(c,base,side,row,num):
 # Outward is negative Y. Machine coordinates point from the intake toward the discharge.
 x=side*row*S
 name=num+(' E' if side>0 else ' W')+str(row+2)
 fixed=link(c,'AHU   /   '+name,None,(1.65*side,row*S,0),side*pi/2,base)
 attach(c,fixed,jamb())
 door=link(c,'Service   /   '+name+'   •   swing Z',None,(.541,-.052,1.486),0,fixed)
 door['ahu']=name;door['travel_degrees']=88.
 door.lock_location=(True,)*3;door.lock_rotation=(True,True,False);door.lock_scale=(True,)*3
 cons=door.constraints.new('LIMIT_ROTATION');cons.owner_space='LOCAL';cons.use_limit_z=True;cons.min_z=0;cons.max_z=radians(88);cons.use_transform_limit=True;cons.name='Door stay'
 attach(c,door,panel())
 from stockmark import stamp
 ident=Batch()
 stamp(ident,'K07'+name.replace(' ',''),-.439,.0345,.65,.121,.022,ink)
 ident.emit(c,'AHU   /   inspection ID '+name,parent=door)
 lettering(c,'AHU   '+num,(-.608,.0336,.67),.039,ivory,1,thick=.00032,parent=door,width=.177)
 lettering(c,('FILTER','COIL','FAN')[row+1],(-.445,.03423,.697),.017,ink,1,thick=.00038,parent=door,width=.101)
 for z,words,h in [(.55,'SERVICE     /     '+('INTAKE','WATER','EC  ARRAY')[row+1],.0182),
     (.51,('610      M 13      03 × 05','CW    /    12 – 18 °C','EC   480 V    3 PH   60 Hz')[row+1],.0144),
     (.485,('CHANGE AT    185 Pa','TEST    /    12 bar','06 × 750 W     IP54')[row+1],.0129),
     (.442,'FACILITY   07   •   '+name,.012),(.42,'KST     7792   /   24',.0115)]:
  lettering(c,words,(-.541,.12916 if z==.55 else .12802,z),h,ink,1,(pi/2,0,pi),.00012,parent=door,width=.164)
 # Maintenance light is physically recessed in the head, enabled on opening.
 args=[('openAngle',door,'rotation_euler[2]')];expr='max(0,min(1,(openAngle-0.079)*3.6))'
 a=Batch();opal=lamp_cover(name,args,expr)
 a.plate(0,-.019,2.555,.806,.106,.052,inox,.012,.0027,4,'z')
 a.plate(0,-.032,2.517,.759,.067,.026,opal,.008,.0022,4,'z')
 for k in sides:
  a.plate(.382*k,-.032,2.537,.073,.087,.049,key,.008,.0021,4,'z')
  a.screw(.372*k,-.072,2.547,.0065,tin,iron,phase=k)
 a.emit(c,'Bulkhead   /   '+name,parent=fixed,bevel=.001)
 light=practical(c,fixed,'Service lamp   /   '+name,(0,-.032,2.499),(0,.087,1.289),0.,(.844,.93,1),.716,.058,153)
 drive(light.data,'energy',args,'14.7*'+expr)
 return door
@lru_cache(None)
def filterbank():
 a=Batch();p=Batch();v=Batch()
 y=-1.216
 # Five trays across, three high. The pleats are formed paper, not a bump field.
 for i in range(6):
  x=(i-2.5)*.586
  a.box(x,y,1.492,.039,.341,2.118,zn)
  for k in sides:a.box(x,y+.167*k,1.493,.062,.028,2.116,inox)
 for j in range(4):
  z=1.492+(j-1.5)*.674
  a.box(0,y,z,2.944,.368,.038,metal)
  a.box(0,y-.192,z,2.922,.021,.025,al)
 for row in range(3):
  for col in range(5):
   x=(col-2)*.586;z=1.492+(row-1)*.674
   for sign in sides:
    a.box(x+sign*.267,y,z,.018,.319,.642,label)
    a.box(x,y,z+sign*.307,.549,.326,.026,label)
    a.box(x,y+.158*sign,z+.283,.542,.009,.029,paint)
    for k in sides:
     a.box(x+k*.255,y+.155*sign,z,.014,.016,.598,paint)
     v.cyl(x+k*.266,y+.179*sign,z-.247,.012,.038,nick,'y',20,.0015)
     a.box(x+k*.252,y+.194*sign,z-.247,.052,.012,.017,iron)
   for j in range(40):
    offset=x+(j-19.5)*.01299
    p.box(offset,y,z,.0029,.2843,.592,fleece,(0,0,(-1)**j*.04577))
   for h in [-.14,.142]:a.box(x,y-.151,z+h,.531,.012,.017,paint)
   for h in [-.134,.132]:v.rod((x+h-.132,y-.155,z-.279),(x+h+.132,y-.155,z+.269),.0035,inox,9)
 for k in sides:
  a.plate(k*1.49,y,1.492,.047,.433,2.067,zinc,.013,.004,3,'x')
  for j in range(3):
   z=1.49+(j-1)*.673
   a.plate(k*1.516,y,z,.015,.352,.606,metal,.012,.0022,4,'x')
   for h in sides:
    a.plate(k*1.535,y,z+h*.097,.065,.044,.035,inox,.004,.001)
    v.cyl(k*1.532,y+.13*h,z+.268,.012,.023,tin,'x',6,.0017)
    v.cyl(k*1.532,y+.13*h,z-.268,.012,.023,tin,'x',6,.0017)
   v.cyl(k*1.549,y,z,.015,.218,inox,'z',24,.0014)
   v.cyl(k*1.549,y,z,.018,.127,clip,'z',24,.002)
   a.plate(k*1.525,y,z+.215,.003,.138,.049,paint,.005,.0008,4,'x')
   from stockmark import stamp
   stamp(v,'F13'+('E' if k==1 else 'W')+str(j+1),k*1.5265,y,z+.215,.128,.024,ink,'+x' if k==1 else '-x')
 return components((a,.00133,'Rails and drop-in filter trays'),(p,.00061,'Pleated medium'),(v,0,'Clips and pulls'))
def return_bend(b,k,y,z):
 # A swept toroidal elbow. The end loops enter both brazed collars.
 base=len(b.V);n=28;nu=28;r=.0145;R=.02205
 for j in range(nu+1):
  t=pi*j/nu
  for h in range(n):
   angle=2*pi*h/n
   b.V.append((k*(1.339+R*sin(t))-r*sin(t)*sin(angle),y+r*cos(angle),z-R*cos(t)+k*r*cos(t)*sin(angle)))
 for j in range(nu):
  start=base+n*j
  for h in range(n):
   p=start+h;q=start+(h+1)%n
   b.face((p,q,q+n,p+n),cu,smooth=True)
 b.face(tuple(reversed(range(base,base+n))),cu)
 b.face(tuple(range(base+n*nu,base+n*(nu+1))),cu)
@lru_cache(None)
def coils():
 a=Batch();b=Batch();v=Batch()
 # Leakage tray with inspection housing. Tube bank is continuous at the end bends.
 a.plate(0,0,.461,2.917,.764,.069,al,.023,.003,5,'z')
 a.plate(0,0,.488,2.859,.696,.027,iron,.023,.003,5,'z')
 for k in sides:
  a.box(k*1.284,0,1.521,.042,.494,1.974,zn)
  a.box(0,0,1.524+.969*k,2.618,.494,.064,metal)
  a.box(0,k*.251,1.526,2.532,.011,1.867,W('fins'))
  for j in range(13):a.box((j-6)*.21,k*.262,1.521,.007,.021,1.872,inox)
  for j in range(42):
   z=1.521+(j-20.5)*.0441
   a.box(0,.269*k,z,2.541,.009,.0043,al)
   for j2 in range(2):
    y=(j2*2-1)*.133
    v.cyl(1.306*k,y,z,.022,.041,inox,'x',20,.0021)
    v.cyl(1.331*k,y,z,.017,.021,cu,'x',20,.0013)
  for j in range(21):
   z=1.521+(j-10)*.0882
   for h in sides:
    return_bend(b,k,h*.133,z)
  for u in sides:
   x=1.403*k;y=.223*u
   v.profile((x,y,.497),[(-.016,.048),(0,.048),(.044,.048),(.052,.037),(1.805,.037),(1.809,.044),(1.828,.044),(1.833,.037),(1.878,.037),(1.9,.018)],cu,n=36,head=brass)
   v.cyl(x,y,.587,.058,.053,brass,'z',8,.003)
   v.cyl(x,y,.689,.062,.057,brass,'z',8,.003)
   v.cyl(x+k*.049,y,.641,.031,.076,brass,'x',20,.002)
   v.cyl(x+k*.093,y,.641,.025,.018,red if u>0 else cyan,'x',28,.0028)
   for j in range(6):
    z=.826+j*.289
    v.cyl(1.348*k,y,z,.014,.108,cu,'x',16,.0027)
    v.cyl(1.382*k,y,z,.018,.059,brass,'x',16,.0024)
   for z in [.966,1.946]:
    v.cyl(x,y,z,.048,.034,inox,n=32,ch=.002)
    a.box(k*1.342,y,z,.118,.061,.028,zn)
    v.cyl(k*1.455,y,z,.011,.019,inox,'x',8,.001)
 return components((a,.00174,'Coil pack and condensate tray'),(b,0,'Hairpin returns'),(v,0,'Flow and return risers'))
def ring(a,x,y,z,section,m,n):
 # Closed radial section in radius and Y. Circumferential rings are face welded.
 off=len(a.V);cnt=len(section)
 for j in range(n):
  ang=j*2*pi/n
  for r,t in section:a.V.append((x+cos(ang)*r,y+t,z+sin(ang)*r))
 for j in range(n):
  for k in range(cnt):
   f=off+j*cnt;g=off+((j+1)%n)*cnt;l=(k+1)%cnt
   a.face((f+k,f+l,g+l,g+k),m,smooth=True)
@lru_cache(None)
def plugfan():
 a=Batch();t=Batch();rotor=Batch()
 # A profiled entrance, backward-curved wheel, EC motor, four rear supports and a separate wire guard.
 ring(a,0,0,0,[(.271,-.283),(.28,-.341),(.314,-.379),(.363,-.405),(.382,-.406),(.391,-.402),(.391,-.391),(.371,-.385),(.321,-.365),(.294,-.325),(.286,-.283)],al,76)
 ring(a,0,0,0,[(.382,-.387),(.389,-.399),(.407,-.397),(.411,-.379),(.407,-.315),(.395,-.308),(.383,-.315)],lap,72)
 ring(rotor,0,0,0,[(.262,-.266),(.271,-.278),(.361,-.228),(.369,-.218),(.37,-.209),(.356,-.205),(.267,-.252)],nick,68)
 rotor.cyl(0,.018,0,.368,.021,cold,'y',72,.005)
 for i in range(11):
  angle=i*2*pi/11;rot=Euler((0,-angle,0)).to_matrix()
  v0=len(rotor.V);count=9
  for j in range(count):
   u=j/(count-1)
   theta=-.327*u**1.8;r=.259+.105*u
   for y0,r0 in [(-.26+.048*u,-.005),(.011,-.005),(.011,.005),(-.26+.048*u,.005)]:
    rotor.V.append(rot@Vector(((r+r0)*cos(theta),y0,(r+r0)*sin(theta))))
   if j:
    v=v0+4*(j-1)
    for k in range(4):
     p=v+k;q=v+(k+1)%4;rotor.face((p,q,q+4,p+4),inox,smooth=True)
  rotor.face(tuple(reversed(range(v0,v0+4))),inox);rotor.face(tuple(range(v0+4*(count-1),v0+4*count)),inox)
 t.profile((0,0,0),[(-.231,.087),(-.211,.11),(-.187,.121),(-.129,.122),(-.123,.112),(-.044,.112),(-.038,.13),(.115,.13),(.124,.119),(.15,.11),(.162,.062)],iron,'y',44,head=metal)
 import ecmotor
 ecmotor.cap(t,ring)
 for i in range(11):t.cyl(0,.052+i*.0066,0,.128,.003,inox,'y',40,.00052)
 for i in range(4):
  angle=(i+.5)*pi*.5;l=cos(angle);h=sin(angle)
  t.rod((l*.081,.155,h*.081),(l*.572,.226,h*.572),.023,zn,18,.001)
  a.plate(l*.431,.012,h*.431,.058,.451,.058,zn,.009,.0014,4,'y')
  t.cyl(l*.43,-.226,h*.43,.017,.044,tin,'y',8,.0026)
  t.cyl(l*.42,.228,h*.42,.021,.069,nick,'y',6,.0023)
 for i in range(9):
  r=.211+.025*i
  ring(t,0,.269,0,[(r-.0031,-.0024),(r+.0031,-.0024),(r+.0031,.0024),(r-.0031,.0024)],zn,60)
 for i in range(12):
  angle=i*2*pi/12;l=cos(angle);h=sin(angle)
  t.rod((l*.123,.264,h*.123),(l*.445,.264,h*.445),.0058,inox,10)
 ring(t,0,.261,0,[(.116,-.008),(.134,-.008),(.134,.006),(.116,.006)],al,48)
 ring(a,0,.216,0,[(.431,-.035),(.457,-.035),(.457,.06),(.431,.06)],metal,64)
 return components((a,.0011,'Spun inlets and square spigots'),(rotor,.00089,'Backward curved blades'),(t,0,'External rotor and finger guard'))
@lru_cache(None)
def house():
 a=Batch();g=Batch();t=Batch()
 a.box(0,0,.363,3.17,6.176,.128,dark)
 a.box(0,0,.428,3.084,6.151,.041,zn)
 a.box(0,0,2.621,3.163,6.174,.091,dark)
 a.box(0,0,2.572,3.039,6.126,.034,paint)
 a.box(0,3.042,1.504,3.165,.091,2.26,metal)
 a.box(0,-3.038,1.513,3.165,.097,2.26,W('fins'))
 for k in sides:
  for j in sides:
   a.box(k*1.54,j*2.488,1.478,.118,1.205,2.238,dark)
  a.box(k*1.574,0,.45,.097,3.686,.052,metal)
  a.box(k*1.574,0,2.546,.097,3.686,.051,metal)
  for j in [0,1,2,3]:a.box(k*1.523,(j-1.5)*S,1.516,.102,.092,2.161,zinc)
  a.box(1.484*k,1.411,1.51,.045,.869,2.137,metal)
  t.plate(1.497*k,1.337,1.473,.069,.354,.492,clip,.024,.0038,4,'x')
  t.plate(1.527*k,1.336,1.474,.029,.321,.449,zn,.014,.004,4,'x')
  t.plate(1.541*k,1.336,1.474,.019,.303,.426,key,.014,.0036,4,'x')
  import ecmotor
  ecmotor.controls(g,k)
  for j in range(3):
   y=1.26+j*.084
   g.cyl(k*1.52,y,1.018,.013,.576,wire,'z',20)
   g.cyl(k*1.52,y,1.223,.023,.069,brass,'z',8,.003)
   g.cyl(k*1.52,y,.743,.022,.057,inox,'z',8,.003)
  a.box(k*1.505,1.361,.661,.098,.479,.128,zinc)
 for k in range(4):
  x=(k-1.5)*.956
  a.box(x,1.365,1.503,.037,.74,2.114,zn)
  for i in sides:a.box(x,1.355+i*.388,1.503,.063,.033,2.127,al)
 for j in range(3):
  z=1.491+(j-1)*.98
  a.box(0,1.36,z,2.884,.764,.053,metal)
  for k in sides:
   a.box(0,1.36+k*.387,z,2.94,.039,.053,inox)
   for i in range(15):g.cyl((i-7)*.19,1.36+k*.412,z,.011,.016,zn,'y',8,.001)
 return components((a,.0029,'Air path and motor cradles'),(g,0,'Supply and glands'),(t,0,'EC control box'))
def assembly(c,base,num):
 for group in (house(),coils(),filterbank()):attach(c,base,group)
 doors=[]
 for k in (-1,0,1):
  for j in sides:
   p=link(c,'Wheel   /   '+num,None,(k*.956,1.421,1.491+j*.49),0,base)
   attach(c,p,plugfan())
   doors.append(access(c,base,j,k,num))
 args=[('a'+str(j),o,'rotation_euler[2]') for j,o in enumerate(doors)]
 expr='max(0,min(1,(max(a0,a1,a2,a3,a4,a5)-0.079)*3.6))'
 opal=lamp_cover(num+'   /   Fan wall',args,expr)
 a=Batch()
 for j,(y,aim,energy) in enumerate([(-2.061,-1.595,20.),(-.724,-.823,14.2),(.634,.757,16.5),(2.406,1.897,32.7)]):
  a.plate(0,y,2.542,2.172,.152,.054,zn,.033,.004,5,'z')
  a.plate(0,y,2.506,2.077,.114,.032,opal,.022,.009,5,'z')
  for k in sides:
   a.plate(1.051*k,y,2.515,.083,.14,.06,key,.012,.004,4,'z')
   a.cyl(k*1.063,y,2.481,.012,.012,tin,'z',6,.002)
  p=practical(c,base,'Lamps   /   '+num+'   •   plenum '+str(j+1),(0,y,2.471),(0,aim,1.382),0.,(.972,.918,.846),2.001,.082,152)
  drive(p.data,'energy',args,str(energy)+'*'+expr)
 a.emit(c,'Luminaires   /   sealed   '+num,parent=base)
