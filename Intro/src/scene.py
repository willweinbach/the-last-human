"""Run from Intro using Blender's Python module."""
import bpy as b,random as r,os,sys,time
from math import *
from mathutils import Vector
from pathlib import Path
r.seed(27)
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.name='KESTREL   /   Incident 041'
s.render.engine='CYCLES'
s.render.fps=24;s.frame_start=1;s.frame_end=2160
s.render.resolution_x=1920;s.render.resolution_y=1080
s.render.resolution_percentage=100
s.render.use_persistent_data=True
s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=96
s.cycles.samples=4;s.cycles.use_denoising=True;s.cycles.max_bounces=2;s.cycles.diffuse_bounces=0;s.cycles.glossy_bounces=1
s.cycles.use_adaptive_sampling=False;s.cycles.sample_clamp_indirect=1
s.world=b.data.worlds.new('After hours');s.world.color=(.0005,.001,.002);s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.001,.003,.007,1)
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
s.view_settings.exposure=.5
s.render.filepath='//production/frames/'
def col(name):
 global c
 c=b.data.collections.new(name);s.collection.children.link(c)
def obj(n,d=None,pos=(0,0,0)):
 o=b.data.objects.new(n,d);c.objects.link(o);o.location=pos;return o
def mat(n,rgb,power=0,metal=0,rough=.45):
 m=b.data.materials.new(n);m.diffuse_color=(*rgb,1);m.use_nodes=True
 ns=m.node_tree.nodes;bs=ns.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*rgb,1);bs.inputs['Metallic'].default_value=metal;bs.inputs['Roughness'].default_value=rough
 if power:
  em=ns.new('ShaderNodeEmission');em.inputs[0].default_value=(*rgb,1);em.inputs[1].default_value=power
  m.node_tree.links.new(em.outputs[0],ns.get('Material Output').inputs[0]);m.cycles.emission_sampling='NONE'
 return m
black=mat('Ceramic',(.014,.022,.03),metal=.28)
steel=mat('Brushed nickel',(.25,.3,.34),metal=.7,rough=.28)
panel=mat('Powder coat',(.095,.13,.16),metal=.47)
floor=mat('Raised tile',(.12,.17,.21),metal=.56,rough=.16)
ink=mat('Blackout',(.002,.003,.005))
alab=mat('Bone',(.65,.67,.6))
ver=mat('Interlock red',(.58,.019,.006),metal=.2,rough=.21)
red=mat('Alarm',(1,.045,.009),5)
gold=mat('Sodium',(1,.39,.064),5)
blue=mat('Status',(.035,.55,1),2.3)
mint=mat('Online',(.16,1,.57),2)
white=mat('Fluorescent',(.68,.91,1),6)
dim=mat('Standby',(.22,.52,.76),.35)
violet=mat('Echo',(.59,.14,1),2.4)
def batch():
 global V,F,MI,materials
 V=[];F=[];MI=[];materials=[]
def put(v,f,m):
 if m not in materials:materials.append(m)
 k=len(V);V.extend(v);F.extend([tuple(x+k for x in face) for face in f]);MI.extend([materials.index(m)]*len(f))
def flush(name,bevel=0,pos=(0,0,0)):
 me=b.data.meshes.new(name);me.from_pydata(V,[],F)
 for m in materials:me.materials.append(m)
 me.polygons.foreach_set('material_index',MI);me.update();o=obj(name,me,pos)
 if bevel:
  mod=o.modifiers.new('Edge highlights','BEVEL');mod.width=bevel;mod.segments=2;mod.harden_normals=True
 batch();return o
batch()
def box(x,y,z,a,d,h,m):
 put([(x+i*a/2,y+j*d/2,z+k*h/2) for k in [-1,1] for j in [-1,1] for i in [-1,1]],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m)
def cyl(p,R,h,m,ax=2,n=24):
 v=[]
 for z in [-h/2,h/2]:
  for i in range(n):
   a=2*pi*i/n;D=[R*cos(a),R*sin(a),z];v.append(tuple(p[j]+D[(j-ax+2)%3] for j in range(3)))
 put(v,[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(j,(j+1)%n,n+(j+1)%n,n+j) for j in range(n)],m)
def line(name,paths,m,radius,origin=(0,0,0)):
 d=b.data.curves.new(name,'CURVE');d.dimensions='3D';d.bevel_depth=radius;d.bevel_resolution=0;d.materials.append(m)
 for path in paths:
  a=d.splines.new('POLY');a.points.add(len(path)-1)
  for pt,p in zip(a.points,path):pt.co=(*p,1)
 return obj(name,d,origin)
def label(body,p,sz,m,rot=(pi/2,0,0)):
 d=b.data.curves.new(body,'FONT');d.body=body;d.align_x='CENTER';d.align_y='CENTER';d.size=sz;d.extrude=.0006;d.materials.append(m)
 o=obj(body,d,p);o.rotation_euler=rot;return o
def light(p,color,power,sz,target=None):
 d=b.data.lights.new('Practical','AREA' if target else 'POINT');d.color=color;d.energy=power
 if target:d.shape='DISK';d.size=sz
 else:d.shadow_soft_size=sz
 o=obj('Practical',d,p)
 if target:o.rotation_euler=(Vector(target)-Vector(p)).to_track_quat('-Z','Y').to_euler()
 return o
def key(o,attr,t,value):
 setattr(o,attr,value);o.keyframe_insert(data_path=attr,frame=1+t*24)
def spin(o,a,z,p,q):
 key(o,'rotation_euler',a,p);key(o,'rotation_euler',z,q)
col('01   /   North hall')
# Raised floor and overhead power bus
box(0,6,-.065,7,29,.10,black);box(0,6,3.43,7,29,.1,black)
for j in range(-10,32):
 for i in range(-3,3):box((i+.5)*.6,(j+.5)*.6,-.045,.596,.596,.09,floor)
 for side in [-1,1]:
  box(side*1.32,j*.6,.003,.037,.58,.005,alab)
  box(side*1.41,j*.6,.003,.015,.58,.005,alab)
  box(side*.94,j*.6,2.96,.55,.026,.05,panel)
for side in [-1,1]:
 for x in [.65,1.22]:box(side*x,6,2.98,.045,26,.14,steel)
 for j in range(6):cyl((side*(.72+.085*j),6,3.04),.039,26,ver if j==2 else black,1,12)
 for x in [1.58,.34]:cyl((side*x,6,3.25),.072,26,steel,1)
for j in range(-2,7):
 y=j*2.85
 box(0,y,3.13,.39,2.53,.18,black)
 box(0,y,3.02,.196,2.33,.045,white if j%3 else red)
 box(0,y-1.33,3.27,4.75,.084,.12,panel)
 if j%2==0:light((0,y,2.88),(.46,.78,1) if j%3 else (1,.05,.008),84,1.3,(0,y,0))
flush('Cold aisle   /   floor and raceways',.003)
# Server cabinets
for side in [-1,1]:
 for idx in range(24):
  y=-5+idx*.89
  def rack(x,dy,z,w,d,h,m):box(side*x,y+dy,z,w,d,h,m)
  rack(2.1,0,1.36,1.04,.875,2.69,black)
  for i in [-1,1]:rack(1.54,.413*i,1.38,.135,.052,2.6,panel)
  for z in [.13,2.58]:rack(1.54,0,z,.135,.86,.14,panel)
  rack(1.458,0,2.58,.03,.163,.079,ink)
  rack(1.46,-.29,2.58,.03,.126,.013,red if idx%4==1 else dim)
  label('%02d'%(idx+1),(1.436*side,y,2.58),.072,alab,(pi/2,0,-side*pi/2))
  for j in range(18):
   z=.26+j*.129
   rack(1.545,0,z,.131,.74,.116,ink if j%5 else panel)
   for k in [-1,1]:rack(1.464,k*.336,z,.047,.04,.091,steel)
   for k in range(6):rack(1.47,k*.064-.15,z,.021,.054,.08,black)
   for k in range(3):
    if r.random()<.82:rack(1.45,.227+.025*k,z+.01,.012,.012,.022,r.choice([blue,mint,gold,dim,dim]) if idx%4!=1 else red)
   if j%4==1:rack(1.451,-.255,z,.014,.092,.02,alab)
  if idx%5==1:
   rack(1.47,-.403,1.36,.026,.014,2.19,red)
   light((side*1.29,y-.38,1.44),(1,.023,.002),22,.55)
  if idx%2==0:
   line('Patch leads',[[(side*(1.45-.098*sin(t*pi)),y-.23+.19*t+.017*k,1.84-.387*t-.12*sin(pi*t)) for t in [i/14 for i in range(15)]] for k in range(3)],ver if idx%4 else steel,.008)
 flush('Racks   /   '+('West' if side<0 else 'East'))
box(0,16,1.5,9,.23,5,panel)
for side in [-1,1]:
 box(side*.56,15.8,1.3,1.11,.16,2.6,black)
 box(side*1.15,15.64,1.3,.042,.06,2.6,red)
 for i in range(6):box(side*.56,15.708,.28+i*.35,1.05,.03,.022,panel)
box(0,15.64,2.62,2.34,.06,.04,red)
label('07',(0,15.65,1.6),.76,alab);label('O P E R A T I O N S',(0,15.65,1.05),.108,white)
light((0,14.9,2.23),(1,.032,.009),90,1.4)
flush('Blast door',.012)
col('02   /   Call 041   •   digital twin')
# Cyan traced city in miniature
O=40
city=mat('Map',(.043,.111,.178),.43)
road=mat('Asphalt',(.013,.046,.075),.29)
for i in range(-18,19):
 for j in range(-14,16):
  x=O+i*.66;y=j*.72
  box(x,y,-.05,.63,.69,.08,road)
  for k in [-1,1]:
   for h in [-1,1]:
    a=x+.145*k;d=y+.155*h;hgt=r.uniform(.06,.25)+r.random()**8*.65
    if i in [-1,0,1] and j in [-1,0,1]:hgt=.04
    box(a,d,hgt/2,.267,.282,hgt,city)
    box(a,d+.14,hgt,.262,.008,.005,dim)
    box(a+.133,d,hgt,.006,.277,.006,dim)
    if r.random()>.65:box(a+.04,d-.1,hgt+.009,.06,.05,.01,dim)
flush('Streets   /   sector nine')
line('Route incomplete',[[(O+x,y,.34) for x,y in [(-9,-1.8),(-3.63,-1.8),(-3.63,.36),(-1.65,.36),(-1.65,-.36),(-.76,-.36)]]],red,.022)
for j in range(3):
 ring=line('Waiting   /   beacon',[[((.23+.22*j)*cos(i*pi/60),(.23+.22*j)*sin(i*pi/60),0) for i in range(121)]],red,.009,(40,0,.28))
 for k in range(12):key(ring,'scale',10+k,(1+.35*(k%2),1+.35*(k%2),1))
cyl((40,0,.56),.015,.76,red);cyl((40,0,.94),.06,.045,white)
flush('Caller')
col('03   /   Agent signatures')
# distinct mathematical sculptures, two interlocked shells each
for index,(ox,m,st,en) in enumerate([(80,gold,21,32),(120,blue,32,42.5),(160,violet,42.5,53)]):
 for layer in [0,1]:
  paths=[]
  if index==0:
   for j in range(82):
    a=j*2*pi/82
    pts=[]
    for k in range(101):
     u=2*pi*k/100;rho=(1+.14*cos(5*a+u*2))*(.77+.23*cos(u))*(1-.22*layer);ang=a+.47*sin(u)+.13*cos(a*3)
     pts.append((rho*cos(ang),.42*sin(u)+.17*cos(a*3+u),rho*sin(ang)))
    paths.append(pts)
  if index==1:
   for i in range(-7,8):
    for j in range(-7,8):
     a=i*.093;d=j*.093
     if layer==0:
      if abs(i)==7 or abs(j)==7:paths.extend([[(-.65,a,d),(.65,a,d)],[(a,-.65,d),(a,.65,d)],[(a,d,-.65),(a,d,.65)]])
     else:
      for k in range(-7,8):
       if r.random()>.31:continue
       R=r.uniform(.009,.035)
       box(a,d,k*.093,R,R,R,m if r.random()>.12 else white)
  if index==2:
   for j in range(39):
    a=j/39*2*pi
    pts=[]
    for i in range(161):
     t=i*pi/80;u=t+.19*cos(a+2*t);rad=.92+.12*cos(a)
     pts.append((rad*sin(u),.30*cos(t)+.19*sin(a),.55*rad*sin(2*u)+.11*sin(a+t*3)))
    paths.append(pts)
  ob=line(['Pulse','Lattice','Recall'][index],paths,m if not layer else [red,blue,blue][index],.0029 if layer==0 else .00165,(ox,0,0)) if paths else flush('Packets',0,(ox,0,0))
  ang=-1 if layer else 1
  p=(.24,.1,-.27);q=(.24+ang*.59,ang*1.4,.39 if index!=2 else -.02)
  spin(ob,st,en,p,q)
  if index==2:
   spin(ob,79,84,q,(.36,-.57*ang,.45*ang))
   key(ob,'scale',79,(1,1,1));key(ob,'scale',83.97,(.48,.48,.48) if layer==0 else (1.52,1.52,1.52))
 for i in range(2200):
  a=r.random()*2*pi;rad=r.uniform(.82,4.6);h=r.random()**3*.013+.002
  box(rad*cos(a),r.uniform(-1.2,2),rad*sin(a),h,h,h,r.choice([dim,dim,m]))
 stars=flush('Suspended data',0,(ox,0,0));spin(stars,st,en,(0,0,0),(0,.24,.16))
col('04   /   Uplink')
for j in range(11):
 paths=[]
 for k in range(45):
  a=r.uniform(0,2*pi);R=r.uniform(.6,3.2);yy=r.uniform(-6,13)
  paths.append([(200+R*cos(a),yy,R*sin(a)),(200+R*cos(a),yy+r.uniform(.06,1.9),R*sin(a))])
 ob=line('Transmit',paths,r.choice([dim,dim,blue,red,gold,violet]),.006,(0,0,0))
 key(ob,'location',53,(0,0,0));key(ob,'location',60,(0,-2-j*.44,0))
col('05   /   Interlock')
X=240
box(X,.35,0,7,.38,5,black)
for i in range(-4,5):
 box(X+i*.84,.129,0,.815,.09,3,panel)
 for j in range(10):box(X+i*.84,.053,.62+j*.055,.55,.04,.025,ink)
box(X,0,0,.87,.18,1.11,black);box(X,-.11,0,.78,.045,1.02,steel);box(X,-.14,0,.732,.05,.95,black)
for side in [-1,1]:
 for j in [-1,1]:cyl((X+.329*side,-.177,j*.437),.021,.03,steel,1,8)
 box(X+.23*side,-.23,-.045,.072,.25,.31,steel);cyl((X+.23*side,-.35,0),.051,.105,ink,0)
 for k in range(15):box(X+.43*side,.012,-.51+k*.07,.05,.08,.04,ver)
box(X,-.17,.324,.47,.02,.107,ver)
box(X,-.17,-.38,.42,.021,.017,red)
flush('Interlock enclosure',.008)
for side in [-1,1]:
 line('Throw arm',[[(X+.212*side,-.35,0),(X+.212*side,-.48,.21)]],steel,.029)
 cyl((X+.285*side,-.48,.21),.069,.046,black,0)
cyl((X,-.48,.21),.065,.535,ver,0,48)
for i in range(-7,8):cyl((X+i*.032,-.48,.21),.067,.006,ver,0)
flush('Emergency handle',.002)
label('K I L L    S W I T C H',(X,-.185,.324),.054,white)
label('P U L L   D O W N',(X,-.183,-.286),.035,alab)
for i in range(3):label('∨',(X,-.18,-.127-i*.038),.043,red)
light((X-.59,-.65,.55),(1,.035,.007),34,.42)
light((X+.7,-.8,.73),(.6,.84,1),38,.5)
light((X,-.8,-.46),(1,.032,.006),13,.23)
exec(open('src/bake.py').read())
