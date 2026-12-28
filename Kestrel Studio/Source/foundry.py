"""Rolled bell mouths, clamp saddles and weatherproof contact surfaces."""
from weatherkit import *
from thermal import tubular
def bells(c):
 # Original rotation curves and blade geometry remain. Replace each stepped shroud from the measured profile.
 driven=[o for o in s.objects if o.name.startswith('Roof fan · driven wheel')]
 assert len(driven)==28
 pfx='Mechanical deck · louvers, cooling, radio · '
 prev=D.objects[pfx+'fanZinc'];wire=D.objects[pfx+'graphite.001']
 assert len(prev.data.vertices)==29792 and len(wire.data.splines)==336
 zinc=prev.data.materials[0];b=Batch();v=Batch()
 # Shape-preserving subdivision on the mouth section alone. Fixed mounting surfaces retain their diameters.
 cross=[(3.123,.93),(3.156,.913),(3.19,.874),(3.252,.826),(3.315,.796),(3.39,.786),(3.449,.792),(3.481,.797),(3.493,.804),(3.498,.816),(3.502,.828),(3.517,.829),(3.521,.827),(3.522,.798),(3.519,.791),(3.515,.788),(3.46,.778),(3.37,.772),(3.297,.786),(3.237,.817),(3.176,.861),(3.12,.908)]
 Q=np.array(cross);P=np.r_[Q[-1:],Q,Q[:2]]
 profile=[]
 for i,q in enumerate(Q):
  a,t,d,e=P[i:i+4]
  for u in (0.,.3333,.6667):
   if i in (10,11,12,13,20,21):val=t*(1-u)+d*u
   else:val=.5*((2*t)+(d-a)*u+(2*a-5*t+4*d-e)*u*u+(3*t-3*d+e-a)*u**3)
   profile.append(tuple(val))
 tubular(b,0,0,[(z,r,zinc) for z,r in profile],152)
 for i in range(10):
  t=i*pi*.2;x=.804*cos(t);y=.804*sin(t)
  v.cyl(x,y,3.524,.019,.01,iron,'z',20,.0016)
  v.cyl(x,y,3.529,.016,.005,inox,'z',20,.00068)
  v.cyl(x,y,3.559,.0167,.013,tin,'z',6,.0012)
  v.cyl(x,y,3.566,.0092,.005,ironwork,'z',14,.001)
 for i in range(12):
  t=i*pi/6;x=.951*cos(t);y=.951*sin(t)
  v.cyl(x,y,3.131,.018,.004,al,'z',24,.00079)
  v.cyl(x,y,3.138,.013,.0135,metal,'z',6,.0013)
 # Profile the rolled seam through 360°, complete with a small drain return.
 tubular(v,0,0,[(3.475,.794,iron),(3.476,.798,inox),(3.482,.799,inox),(3.483,.796,iron)],152)
 master=b.make('Throat   /   rolled 21 mm return');bolt=v.make('Rim   /   welded stand-offs and shim sets')
 for j,o in enumerate(driven):
  p=o.location.copy();p.z-=3.351
  if j==0:
   prev.data=master;prev.location=p
   prev['refit']='Cooling   /   rolled bell 01'
  else:link(c,'Cooling   /   rolled bell %02d'%(j+1),master,p)
  link(c,'Cooling   /   guard shoes %02d'%(j+1),bolt,p)
 # Keep the 336 original wires and their radii. Interpolate the rings by measured axis, not a faceted polygon.
 d=wire.data
 for path in d.splines:
  if path.type!='POLY':continue
  q=np.array([a.co[:3] for a in path.points]);p=(q.max(0)+q.min(0))/2
  r=np.linalg.norm((q[0]-p)[:2]);N=max(len(q),int(2*pi*r/.028))
  path.points.add(N-len(q))
  path.use_cyclic_u=True
  path.points.foreach_set('co',np.array([(p[0]+r*cos(2*pi*i/N),p[1]+r*sin(2*pi*i/N),p[2],1.) for i in range(N)],'f').ravel())
 d.bevel_resolution=2
def ladder(c,root):
 # All rack parts retain local dimensions of the service-van insert.
 a=Batch();v=Batch()
 prefix='Service fleet · extension ladder · '
 for key,w in [('alum',.00192),('tie',.00253),('iron',.0023),('steel',.00134),('zinc',.0031)]:
  ob=D.objects[prefix+key]
  if not ob.modifiers:edge(ob,w,3)
 # Original rungs used the same span at both heights. The narrow half stops at the inner flanges.
 rungs=D.objects[prefix+'steel']
 raw=Batch()
 for z,w in [(2.792,.243),(2.901,.198)]:
  for j in range(15):
   y=-2.681+.294*j
   radii=[.0234 if k%2==0 else .02235 for k in range(32)]
   raw.profile((.403,y,z),[(-w,radii),(w,radii)],metal,'x',32)
   for sd in sides:
    x=.403+sd*w
    a.cyl(x-sd*.0122,y,z,.028,.008,inox,'x',24,.001)
    a.cyl(x+sd*.0097,y,z,.022,.0043,zinc,'x',24,.00053)
    a.cyl(x+sd*.0123,y,z,.014,.002,rub,'x',22,.00042)
    a.cyl(x+sd*.0141,y,z,.0098,.0039,pale,'x',6,.00074)
 rungs.data=raw.make('Ladder   /   fluted rungs');rungs.matrix_parent_inverse=Matrix.Identity(4);rungs.location=(0,0,0);rungs.rotation_euler=(0,0,0);rungs.modifiers.clear()
 for y in (-2.275,.857):
  for x in (.097,.709):
   a.plate(x,y,2.986,.054,.089,.038,iron,.009,.002,4,'z')
   a.cyl(x,y,3.005,.019,.005,tin,'z',24,.001)
   a.cyl(x,y,3.013,.013,.013,nick,'z',6,.0014)
   a.cyl(x,y,3.02,.008,.007,inox,'z',16,.00082)
   for sd in sides:
    a.cyl(x,y+.039*sd,2.736,.017,.014,tin,'y',20,.0014)
    a.cyl(x,y+.047*sd,2.736,.011,.011,nick,'y',6,.0006)
   a.plate(x,y,2.735,.054,.071,.07,iron,.007,.002)
  for x in (.205,.601):
   a.plate(x,y,2.955,.068,.067,.015,rub,.005,.0017,3,'z')
   a.plate(x,y,2.963,.075,.069,.005,iron,.004,.0012,3,'z')
  v.plate(.403,y,2.986,.189,.038,.0014,lap,.004,.00039,3,'z')
  lettering(c,'LOCK     •     07',(.403,y,2.98678),.0226,ivory,1,(0,0,0),parent=root,spacing=1.19,thick=.0002)
  for x in (.145,.64):v.box(x,y,2.986,.024,.054,.0016,ivory)
 for y in (-2.273,-.52,.857):
  for sd in sides:
   x=.794*sd
   a.plate(x,y,2.566,.152,.232,.048,gasket,.024,.004,6,'z')
   a.plate(x,y,2.591,.148,.212,.021,metal,.018,.003,4,'z')
   for sg in sides:
    a.cyl(x,y+sg*.083,2.603,.012,.006,inox,'z',18,.001)
    a.cyl(x,y+sg*.083,2.608,.0088,.0097,zinc,'z',6,.0012)
   a.cyl(x,y,2.739,.018,.007,inox,'z',20,.001)
   a.cyl(x,y,2.745,.014,.011,metal,'z',6,.0014)
 # One visible ID and rated load on the far side of the aluminium rail.
 for sd in sides:
  x=.403+sd*.243
  v.plate(x,-1.987,2.846,.037,.432,.0015,lap,.004,.00045,3,'z')
  lettering(c,'A   /   07     •     AL  15', (x,-1.987,2.84682),.021,ivory,1,(0,0,pi/2),parent=root,spacing=1.22,thick=.00021)
 plates(c,root,'Ladder',[('Pivots, clamps and feet',a,0),('Service labels',v,.0002)])
