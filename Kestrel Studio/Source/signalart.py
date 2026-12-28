"""Photographic miniatures for the animated sector display. Retain authored marker and channel animation."""
from finishes import *
def build(cl,old):
 c=cl[2];cg=cl[3];u=cl[4]
 blue=mat('07  |  Milled tracer • azure',(.046,.32,.546),.275,.31,.215,.84,stock='frost',span=.12,bump=.000063)
 aqua=mat('07  |  Milled tracer • index',(.081,.212,.305),.358,.5,.21,.42,stock='machineSatin',span=.264,bump=.000074)
 site=mat('07  |  Acrylic table • deep ink',(.013,.037,.063),.25,.323,.266,.038,stock='glass',span=.916,bump=.00008,amp=.17,polish=.07)
 night=mat('07  |  Blocks • architectural blue',(.028,.103,.152),.301,.306,.351,.033,stock='powder',span=.378,bump=.000088,amp=.164,variation=.129)
 roof=mat('07  |  Aluminum masks • silver blue',(.091,.19,.245),.414,.556,.142,.027,stock='steel',span=.52,bump=.000117,amp=.166)
 accent=mat('07  |  Route • stalled',(.726,.015,.003),.21,.053,.226,5.35,stock='lampPrism',span=.094,bump=.000046)
 shadow=mat('07  |  Etched channels',(.008,.023,.043),.37,.398,.217,.04,stock='rubber',span=.122,bump=.00017)
 a=Batch();street=Batch();detail=Batch();cover=Batch();inked=Batch();finger=Batch()
 source=old['Streets   /   sector nine'];d=source.data
 coords=np.empty(len(d.vertices)*3,'f');d.vertices.foreach_get('co',coords);pts=coords.reshape(-1,8,3)
 mats=np.empty(len(d.polygons),'i');d.polygons.foreach_get('material_index',mats);ids=mats.reshape(-1,6)[:,0]
 crops=pts[ids==1];assert len(crops)==4440
 pos=(40,0,0);rng=random.Random(60337)
 # Original square grid and footprints. Shallow reveals between each individual block.
 street.plate(0,.36,-.089,24.712,21.85,.133,lap,.118,.012,6,'z')
 street.plate(0,.36,-.024,24.51,21.71,.012,shadow,.071,.003,5,'z')
 for i in range(-18,19):
  for j in range(-14,16):
   x=i*.66;y=j*.72
   street.plate(x,y,-.009,.622,.678,.018,site,.039,.002,2,'z')
   if (abs(x)<4.93 and abs(y)<3.82):
    for side in sides:
     for h in range(5):
      street.box(x-.21+h*.087,y+side*.352,-.0173,.046,.002,.0019,aqua)
      street.box(x+side*.324,y-.192+h*.095,-.0173,.002,.047,.0019,aqua)
     for t in range(3):
      street.box(x-.263+t*.0123,y+side*.359,-.017,.006,.024,.0023,aqua)
      street.box(x+side*.33,y+.228+t*.0123,-.017,.024,.006,.0023,aqua)
 # Conserve the occupied volumes, reserve clearance for the elevated signal path.
 for item in crops:
  x,y,h=map(float,item.max(0));x-=40+.267*.5;y-=.282*.5
  w=rng.uniform(.161,.249);dep=rng.uniform(.165,.266)
  district=int(abs(x*1001+y*451))%13
  if district in (3,6,8):w*=.695
  if district in (4,5,11):dep*=.73
  if abs(x)<1.22 and abs(y)<1.22:h=min(h,.161)
  if ((abs(y+1.8)<.252 and -9.21<x<-3.44) or (abs(x+3.63)<.234 and -2<y<.591) or (-3.84<x<-.48 and abs(y)<.57)):h=min(.247,h)
  h=max(.026,h-.007)
  a.box(x,y,h*.5,w,dep,h,night if rng.random()<.63 else site)
  cover.box(x,y,h+.004,w+.004,dep+.004,.008,roof if rng.random()<.56 else night)
  if abs(x)<5.4 and abs(y)<4.22:
   # Window ribbons, alternate facades and tiny planted roof outlines.
   for k in range(1,max(1,int(h/.048))):
    zz=k*.048
    detail.box(x,y,zz,w+.0018,dep+.0018,.007,shadow)
    if rng.random()>.76:detail.box(x-.135*w,y-dep*.5-.0013,zz,w*.54,.0018,.0039,blue)
    if rng.random()>.77:detail.box(x+.5*w+.0013,y+.108*dep,zz,.0018,dep*.59,.0039,aqua)
   if district in (0,2,9):
    for l in range(3):
     detail.box(x-.236*w,y+dep*.243*(l-1),h+.015,w*.195,dep*.18,.014,site)
     detail.cyl(x-.236*w,y+dep*.243*(l-1),h+.023,min(w,dep)*.061,.0025,shadow,'z',10)
   elif rng.random()<.583:
    detail.box(x-.141*w,y+.154*dep,h+.014,w*.39,dep*.32,.012,site)
    if h>.13:
     for off in [-.02,-.01,0,.01,.02]:detail.box(x-.141*w+off,y+.154*dep,h+.021,.003,dep*.273,.0021,roof)
   else:
    detail.box(x+.16*w,y-.131*dep,h+.011,w*.34,dep*.35,.006,shadow)
    for off in [-.008,.008]:detail.box(x+.16*w+off,y-.131*dep,h+.016,.004,dep*.272,.004,roof)
   for off in sides:
    inked.box(x,y+.46*off*dep,h+.0084,w*.941,.00184,.0009,blue if rng.random()<.31 else aqua)
    inked.box(x+.46*w*off,y,h+.0084,.0018,dep*.91,.0009,aqua)
  elif rng.random()<.4:detail.box(x,y,h+.012,w*.51,dep*.452,.008,site)
 street.emit(c,'Survey plinth  /  curb ramps and dashed centre lines',pos)
 a.emit(c,'Streets   /   sector nine',pos,bevel=.002,old=source)
 cover.emit(c,'Rooftop recesses and lift blocks',pos,bevel=.0017)
 detail.emit(c,'Storey reveals  /  plant and HVAC grilles',pos,bevel=.0006)
 inked.emit(c,'Plan register  /  traced edges',pos)
 # Preserve the three scale envelopes. These rings intentionally denote a projected signal.
 for k in range(3):
  ob=old['Waiting   /   beacon'+('.%03d'%k if k else '')];d=ob.data;d.materials.clear();d.materials.append(accent)
  d.bevel_depth=.008-.00086*k;d.bevel_resolution=3;d.use_fill_caps=True
 ob=old['Route incomplete'];d=ob.data;d.bevel_depth=.017;d.bevel_resolution=3;d.use_fill_caps=True;d.materials.clear();d.materials.append(accent)
 pin=Batch()
 pin.profile((0,0,0),[(-.012,.062),(.007,.062),(.012,.054),(.013,.038),(.018,.036),(.027,.023),(.039,.018),(.891,.014),(.894,.022),(.907,.025)],accent,'z',48)
 pin.profile((0,0,.933),[(-.03,.03),(-.025,.047),(-.017,.056),(.014,.056),(.018,.054),(.026,.04),(.029,.013)],live,'z',52)
 pin.cyl(0,0,.967,.023,.014,accent,'z',32,.002)
 pin.emit(c,'Caller',pos,old=old['Caller'])
 for x,y,z in [(-3.63,-1.8,.34),(-3.63,.36,.34),(-1.65,.36,.34),(-1.65,-.36,.34),(-.76,-.36,.34)]:
  finger.cyl(x,y,z,.025,.043,red,'z',24,.004)
  finger.cyl(x,y,z+.021,.013,.008,live,'z',18,.002)
 for side in sides:
  finger.box(.014*side,0,.009,.005,.31,.01,red)
 for t in range(52):
  angle=2*pi*t/52
  finger.box(.583*cos(angle),.583*sin(angle),.279,.024 if not t%4 else .048,.0039,.006,alarm,(0,0,angle))
 finger.emit(c,'Routing exposure  /  turns and range ticks',pos)
 for k,(x,y,a,w) in enumerate([(-6.295,-1.8,0,5.37),(-3.63,-.72,pi/2,2.12),(-2.64,.36,0,1.975),(-1.65,0,pi/2,.717),(-1.202,-.36,0,.89)]):
  o=lamp(c,'Trace  /  reflected segment',(40+x,y,.312),(40+x,y,0),w*2.46,(1,.034,.013),w,.028,spread=143);o.rotation_euler.z=a
 lamp(c,'Incident  /  beacon return',(40,.04,.238),(40,0,0),1.662,(1,.033,.01),.37,.37)
 lamp(c,'Incident  /  overhead',(36,-3.69,6.79),(38,.3,0),575,(.561,.786,1),6,2.5)
 lamp(c,'Incident  /  rim',(41.3,3.9,3.24),(39,0,0),281,(.292,.697,1),6.8,.561)
 lamp(c,'Incident  /  west',(29.8,2.78,3.46),(37,0,0),362,(.17,.456,.85),4.7,3.1)
 # Original signatures, rolled caps and dielectrics. No re-keying, analogue colours kept per channel.
 channels={}
 for name,clr,strength in [('Sodium',(1,.388,.078),2.76),('Alarm',(.837,.061,.012),2.67),('Status',(.036,.468,.982),2.13),('Standby',(.159,.32,.567),.49),('Fluorescent',(.74,.929,1.),3.11),('Echo',(.562,.148,1.),2.13)]:
  channels[name]=mat('08  |  Fibre   /   '+name,clr,.253,.182,.336,strength,stock='frost',span=.183,bump=.000064,amp=.235)
 for group in [cg,u]:
  for ob in list(group.objects):
   d=ob.data
   for i,stock in enumerate(d.materials):d.materials[i]=channels[stock.name]
   if ob.type=='CURVE':
    d.bevel_resolution=2;d.use_fill_caps=True
    if ob.name.startswith(('Recall','Pulse')):
     for spline in d.splines:
      for k,p in enumerate(spline.points):p.radius=.78+.214*cos(k*.31)+.08*sin(k*.164)
   if ob.type=='MESH':edge(ob,.0012 if ob.name=='Packets' else .00027,2)
 # Gradient from the lighting rack at the edge of each optical instrument. Preserve the original black field.
 for x,colour in [(80,(1.,.385,.098)),(120,(.115,.56,1)),(160,(.57,.178,.983))]:
  lamp(cg,'Glint    /   fibre core',(x+.823,-1.96,2.13),(x,0,0),164,(.671,.812,1.),1.63,.24)
  lamp(cg,'Glint    /   fibre edge',(x-1.97,1.163,.096),(x,.28,.12),106,colour,.19,2.21)
