"""Field services. Re-anchor free stays, rebuild condenser leads and terminate the high voltage cabinet returns."""
from weatherkit import *
def radio(c):
 a=Batch();m=Batch()
 prefix='Mechanical deck · louvers, cooling, radio · zinc'
 o=next(o for o in s.objects if o.type=='CURVE' and o.name.startswith(prefix) and len(o.data.splines)==3)
 for j,q in enumerate(o.data.splines):
  p=Vector(q.points[0].co[:3]);old=Vector(q.points[-1].co[:3]);rise=(old-p).normalized()
  if old.x>-21.18:
   target=Vector((-20.5,15.621,9.588));height=9.15;point=target.xy
  else:
   # The shoulder of the paved lot remains inside the back fence.
   point=Vector((-32.817,22.167)) if old.y>14 else Vector((-29.617,3.885))
   height=0.
   target=Vector((*point,.438))
  import forging
  sag=Vector((0,0,.676))
  direction=(p-target-sag).normalized()
  forging.shop(c,target,direction,j)
  seat=target+direction*.931
  # Cable is seized into the blind end of the swaged barrel. The load line stops there.
  for k,vert in enumerate(q.points):
   t=k/(len(q.points)-1);delta=-sag*t*(1-t)
   vert.co=(*p.lerp(seat,t)+delta,1)
  m.box(*point,height+.113,.591,.558,.229,stoop)
  m.box(*point,height+.259,.367,.311,.071,zinc)
  for sign in sides:
   for v in sides:
    x,y=point.x+.144*sign,point.y+v*.116
    a.cyl(x,y,height+.3,.029,.011,zn,n=30,ch=.002)
    a.cyl(x,y,height+.323,.022,.037,ironwork,n=6,ch=.003,phase=sign*v*1.57)
    a.cyl(x,y,height+.349,.011,.017,zn,n=24,ch=.002)
  # Grip at the opposite face of the tower leg.
  u=(seat-p-sag).normalized()
  a.rod(p-u*.032,p+u*.122,.042,zn,28,.006)
  for pos in (.121,.174,.257,.274):
   a.rod(p+u*pos,p+u*(pos+.027),.0315 if pos<.211 else .019,iron,24,.0021)
  a.rod(p+u*.118,p+u*.271,.021,forging.forge,36,.003)
 for i in range(3):
  t=i*2*pi/3;x=-26.97+1.04*cos(t);y=13.86+1.04*sin(t)
  m.box(x,y,.073,.562,.526,.159,stoop)
  m.box(x,y,.179,.351,.348,.057,ironwork)
  for u in sides:
   for v in sides:a.cyl(x+.124*u,y+.124*v,.224,.028,.068,zinc,n=6,ch=.004)
  # Transfer triangular foot into the rotated top at the original datum.
  r=.746
  x=-26.97+r*cos(t);y=13.86+r*sin(t)
  x1=-26.97+.73*cos(.27+t);y1=13.86+.73*sin(.27+t)
  a.rod((x,y,9.089),(x1,y1,9.177),.11,metal,12,.009)
  a.cyl(x1,y1,9.223,.09,.174,zinc,n=12,ch=.009)
 plates(c,None,'Antenna   /   hold-downs',[('Cables and pins',a,0),('Piers',m,.009)])
def relay(c):
 for j in range(3):
  base=pack(c,'Distribution   /   T%02d'%(j+1),(23.9+4.2*j,2.82,.37),pi)
  m=Batch();q=Batch();a=Batch()
  m.box(0,-.897,1.817,2.476,.138,2.221,metal)
  m.box(0,-.968,1.817,2.448,.021,2.182,gasket)
  # Removable return covers, each with its own stud line, test socket and sealed lifting handles.
  for i in sides:
   x=.614*i
   m.plate(x,-.997,1.817,1.215,.047,2.172,coat,.022,.005)
   for u in sides:
    xx=x+u*.55
    for k in range(7):a.screw(xx,-1.02,.817+k*.334,.015,ironwork,shadow,washer=True)
    m.box(x+.295*u,-1.039,1.867,.094,.045,1.768,metal)
    m.box(x+.296*u,-1.067,1.865,.056,.022,1.767,coat)
    q.cyl(x+u*.41,-1.108,1.839,.017,.31,ironwork,n=16,ch=.003)
    for l in sides:
     zz=1.839+l*.138
     m.box(x+u*.41,-1.052,zz,.057,.092,.046,zinc)
     m.box(x+u*.41,-1.023,zz,.099,.018,.092,metal)
   q.cyl(x,-1.039,1.184,.081,.056,ironwork,'y',28,.008)
   q.cyl(x,-1.077,1.184,.062,.04,zinc,'y',28,.009)
   q.cyl(x,-1.106,1.184,.036,.028,metal,'y',6,.003)
   for l in range(10):
    m.box(x,-1.037,2.126+l*.043,.423,.053,.023,dark,(.441,0,0))
    m.box(x,-1.059,2.112+l*.043,.434,.023,.008,zinc)
  m.box(0,-.997,2.955,2.566,.243,.057,zinc,(.183,0,0))
  warning(c,base,.612,-1.024,1.784,'K07     /     T-0'+str(j+1),fs=.073,w=.409,h=.127)
  warning(c,base,-.612,-1.024,1.784,'ISOLATE',fs=.064,w=.383,h=.106,bright=ink,base=amber)
  for u in sides:
   # External hinge barrel and weather caps.
   for zz in (1.11,1.97,2.754):
    m.box(1.244*u,-.918,zz,.096,.123,.181,metal)
    a.cyl(1.24*u,-.999,zz,.034,.152,zinc,n=16,ch=.005)
   for zz in (.829,2.887):
    m.box(1.413*u,-.712,zz,.264,.257,.084,metal)
    q.cyl(1.42*u,-.745,zz+.068,.042,.051,zinc,n=6,ch=.005)
   m.box(u*1.342,-.174,1.86,.052,.321,2.138,ironwork)
   for n in range(8):q.cyl(u*1.381,-.171,.889+n*.261,.021,.037,zinc,'x',6,.003)
  bulk(c,base,0,3.091,False,32,d=1.126,aim=.34,w=.461)
  m.box(0,-1.011,3.304,.211,.348,.294,metal)
  m.box(0,-.752,3.189,.218,.329,.12,ironwork)
  plates(c,base,'T%02d'%(j+1),[('Tank and cover',m,.003),('Contacts',q,0),('Studs',a,0)])
def extensions(c):
 rain=col('11.6   |   Weather beyond gate',c)
 for ident,x,y in [(0,-51.388,42.345),(0,29.851,42.345),(0,29.841,69.317),(0,-51.393,69.317),(1,1.337,58.284 if not os.getenv('K_STAGE') else 68.465)]:
  original=D.objects['Wind driven rain · '+str(ident)]
  p=pack(rain,'West wind   /   %d, %d'%(x,y),(x,y,0))
  dup=original.copy();dup.name='Wind driven rain   /   perimeter';rain.objects.link(dup);dup.parent=p
  dup['driven by']=original.name
def build(parent):
 c=col('11.5   |   Utility yard',parent)
 radio(c);relay(c);extensions(parent)
 import bushings
 bushings.build(c)
