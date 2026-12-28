"""Building sign shop. All labels are rigidly applied or carried on measured standoffs."""
from weatherkit import *
bronze=mat('21  |  Satin bronze   •   pale gold',(.49,.347,.183),.319,.892,.076,stock='brassPull',span=.291,bump=.000054,amp=.121,anis=.317,fine=True)
fern=mat('21  |  Stoved enamel   •   deep pine',(.022,.071,.062),.377,.068,.179,stock='enamel',span=.367,bump=.000082,amp=.119,variation=.041)
fleece=mat('21  |  Reversible maintenance mat',(.046,.053,.049),.741,.0,.016,stock='matting',span=.772,bump=.000662,amp=.277,polish=.092)
bsdf(fleece).inputs['Sheen Weight'].default_value=.18
lampglass=mat('21  |  Opal   •   warm white',(.72,.646,.477),.321,.026,.126,2.22,stock='frost',span=.117,bump=.000067)
def wayplate(c,pos,ang,first,last):
 root=pack(c,'Threshold  /  '+first+' • '+last,pos,ang)
 a=Batch();t=Batch()
 a.plate(0,-.014,0,1.332,.031,.241,iron,.021,.003,5)
 a.plate(0,-.032,0,1.314,.012,.22,bronze,.016,.0021,4)
 a.plate(0,-.04,0,1.301,.008,.21,fern,.012,.0017,3)
 a.plate(-.473,-.0445,0,.002,.0019,.158,bronze,.0007,.0002)
 for side in sides:
  for j in sides:t.screw(.624*side,-.044,.076*j,.0049,tin,ink,washer=True,phase=j*.32)
 lettering(c,first,(-.55,-.04443,.002),.083,lampglass,1,parent=root,width=.106,spacing=1.02,thick=.001)
 lettering(c,last,(.067,-.04448,.001),.096,lampglass,0,parent=root,width=.935,spacing=1.237,thick=.001)
 plates(c,root,'Identification',[('Face and perimeter',a,.0004),('Fixings',t,0)])
def directory(c):
 # Header at the north edge of intake. The luminous type remains below the ceiling duct.
 wayplate(c,(0,-13.3013,3.089),0,'02','NORTH   HALL')
 wayplate(c,(-8.4,-13.3013,3.089),0,'03','STAFF   ONLY')
 wayplate(c,(8.4,-13.3013,3.089),0,'07','PLANT')
 for side in sides:
  x=side*4.314
  root=pack(c,'Identification   /   '+('Intake' if side<0 else 'Orientation'),(x,-13.3845,1.468))
  # Backing engages the front of the existing acoustic lining. Solid front and return edges.
  d=Batch();v=Batch()
  if side<0:
   d.plate(0,.0004,.041,2.952,.004,.633,iron,.037,.0018,6)
   d.plate(0,-.004,.041,2.934,.006,.618,fern,.035,.002,5)
   lettering(c,'KESTREL',(0,-.0171,.093),.362,bronze,0,parent=root,spacing=1.244,thick=.02,bevel=.00093,width=2.438)
   lettering(c,'SITE     07        /        INTAKE',(0,-.0095,-.134),.078,ivory,1,parent=root,spacing=1.123,thick=.005)
   for u in sides:
    for k in sides:v.screw(u*1.423,-.007,.041+.265*k,.0082,tin,iron,washer=True)
  else:
   # Enamel directory strips, standing off the wall by 11 mm.
   for i,(first,title,direction) in enumerate([('01','BAGGAGE     /     LOCKERS','>'),('02','NORTH   HALL','<'),('03','SHIFT   OFFICE','<')]):
    z=.356-.308*i
    d.plate(0,.0004,z,2.289,.008,.237,iron,.012,.002)
    d.plate(0,-.011,z,2.274,.018,.229,fern,.011,.002)
    d.box(-.823,-.021,z,.003,.002,.171,bronze)
    for u in sides:
     for k in sides:v.screw(u*1.112,-.02,z+.079*k,.0053,tin,iron)
    lettering(c,first,(-.978,-.02045,z),.127,ivory,1,parent=root,width=.177,thick=.001)
    lettering(c,title,(-.729,-.02049,z),.112,ivory,0,parent=root,align='LEFT',spacing=1.133,width=1.527,thick=.001)
    lettering(c,direction,(.926,-.0205,z),.188,bronze,1,parent=root,thick=.0013)
  plates(c,root,'Wall lettering',[('Formed enamel pans',d,.0006),('Fixings',v,0)])
 # Ribbed scraper between the back of the two chairs and the inside of the steel weather sill.
 # Steel-faced nosings and closed, sloping rubber edges.
 a=Batch();v=Batch()
 x=0;y=-21.429
 a.plate(x,y,.00215,2.323,.809,.0043,rub,.011,.0015,4,'z')
 for i in range(5):
  u=x+(i-2)*.451
  a.plate(u,y,.0056,.447,.742,.0045,fleece,.005,.0018,3,'z')
  for j in range(37):
   z=y+(j-18)*.02
   v.box(u,z,.0073,.445,.003,.0026,iron)
   v.box(u,z-.0032,.0075,.445,.0014,.0023,wire)
 for j in sides:
  a.plate(j*1.146,y,.004,.031,.814,.008,tin,.003,.0012,3,'z')
  a.plate(0,y+.391*j,.004,2.263,.028,.008,tin,.003,.0011,3,'z')
  for i in range(-5,6):a.screw(.196*i,y+.391*j,.0078,.0032,inox,iron,'z')
 a.emit(c,'Mat well   /   perimeter and felt')
 v.emit(c,'Mat well   /   ribbed scraper',bevel=.00044)
def hall(c,batches):
 wayplate(c,(0,13.0987,3.052),0,'04','OPERATIONS')
 wayplate(c,(0,-13.0987,3.052),pi,'01','INTAKE')
 for side in sides:
  for j in sides:
   name,ix={(-1,1):('ARCHIVE','05'),(-1,-1):('SHIFT   OFFICE','03'),(1,1):('COMPUTE','06'),(1,-1):('PLANT','07')}[side,j]
   wayplate(c,(side*2.8987,6.6*j,3.049),-side*pi/2,ix,name)
 # 48 cabinet IDs on individual crown returns. The front of each cabinet faces the central aisle.
 def carrier():
  q=Batch();v=Batch()
  q.plate(0,-.0185,.038,.247,.018,.066,lap,.006,.001)
  q.plate(0,-.028,.038,.228,.0038,.058,tin,.005,.0009)
  q.plate(0,-.0305,.038,.218,.003,.05,cold,.004,.00047)
  q.box(.036,-.0321,.038,.0014,.00043,.038,al)
  for j in sides:
   q.box(.087*j,.014,.005,.034,.063,.009,iron)
   q.box(.087*j,-.013,.017,.034,.009,.033,iron)
   q.screw(j*.087,.028,.0095,.005,tin,ink,'z')
   q.screw(j*.115,-.028,.038,.0032,tin,ink)
  return q.make('Rack header   /   rolled pocket')
 a=carrier()
 for i,o in batches.items():
  if not o.get('section','').startswith('rack · '):continue
  _,sg,num=o['section'].split(' · ')
  side=int(sg);num=int(num)
  if o['source_room']!='spine':continue
  y=(min(u[1] for u in o.bound_box)+max(u[1] for u in o.bound_box))*.5
  code=('A' if side<0 else 'B')+' %02d'%num
  n=pack(c,'Header   /   '+code,(side*1.6665,y,2.346),-side*pi*.5)
  link(c,'Identification   /   '+code,a,parent=n)
  from stockmark import stamp
  v=Batch();stamp(v,code.replace(' ',''),.073,-.032,.036,.057,.018,label)
  v.emit(c,'Routing   /   '+code,parent=n)
  lettering(c,code,(-.031,-.03215,.039),.042,ivory,1,parent=n,spacing=1.14,thick=.00036,width=.121)
 # Linear secondary lights on the slotted bottom of each overhead trunk. Keep the camera sweeps and end junctions clear.
 q=Batch();v=Batch()
 for side in sides:
  for k in range(7):
   x=side*1.419;y=-11.236+3.744*k
   if k in (1,5):continue
   length=2.586 if k not in (0,6) else 2.364
   q.plate(x,y,2.746,.111,length,.073,iron,.013,.002,3,'z')
   q.plate(x,y,2.708,.093,length-.035,.017,al,.007,.002,3,'z')
   q.plate(x,y,2.696,.061,length-.061,.013,live,.004,.0009,2,'z')
   for sign in sides:
    yy=y+sign*(length*.5-.069)
    q.plate(x,yy,2.698,.097,.026,.027,cold,.006,.001,3,'z')
    q.box(x,yy,2.838,.032,.039,.169,tin)
    q.box(x+side*.171,yy,2.936,.369,.039,.031,zn)
    for k2 in sides:v.cyl(x+k2*.031,yy,2.683,.004,.004,tin,'z',14,.0006)
   p=lamp(c,'Header wash   /   '+('A' if side<0 else 'B')+str(k+1),(x,y,2.683),(side*1.786,y,1.438),7.43+(k%3)*1.471,(.784,.903,1.) if k!=4 else (1,.846,.652),.051,length-.083,spread=111)
   # Long axis runs parallel to the enclosure row. Track -Z, long axis matched to world Y.
   aim=(Vector((side*1.766,y,1.63))-p.location).normalized()
   p.rotation_euler=aim.to_track_quat('-Z','Y').to_euler();p.data.size,p.data.size_y=length-.083,.051
   p['fixture']='Rack inspection   /   bottom channel'
 q.emit(c,'Rack inspection   /   bottom channel',bevel=.00071)
 v.emit(c,'Rack inspection   /   fasteners')
 # Two detachable lift keys seated on each ordinary access tile at the perimeter of the aisle.
 a=Batch();v=Batch()
 for j in range(-22,22):
  y=j*.6+.3
  for side in sides:
   if j%4!=1 or abs(y)<.2:continue
   for h in sides:
    x=side*(.509 if h==-1 else 1.273)
    a.cyl(x,y-.193,.00042,.0119,.00086,tin,'z',28,.00032)
    a.cyl(x,y-.193,.001,.0078,.00082,iron,'z',24)
    v.box(x,y-.193,.00151,.014,.0029,.0004,al,(0,0,side*j*.543))
 a.emit(c,'Raised access panels   /   flush releases')
 v.emit(c,'Raised access panels   /   keys',bevel=.00013)
def finishes():
 # Retain 3-channel source response. Restore the gloss variation hidden by a common lower limit.
 for n,mn,mx,coat in [('groundSlate',.213,.516,.194),('epoxy',.201,.612,.127),('pebble',.244,.711,.115)]:
  m=D.materials['Surface   /   '+n]
  for v in m.node_tree.nodes:
   if v.type=='CLAMP' and v.label in ['Bounded roughness','Specified finish']:
    v.inputs[1].default_value=mn;v.inputs[2].default_value=mx
   if v.type=='BUMP' and n=='groundSlate':
    v.inputs['Strength'].default_value=.147;v.inputs['Distance'].default_value=.000132
  m['roughness_limits']=[mn,mx]
  p=bsdf(m);p.inputs['Coat Weight'].default_value=coat;p.inputs['Coat Roughness'].default_value=.217
