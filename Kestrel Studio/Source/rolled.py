"""Formed steel wheel, separate mounting bell, draw radius at each ventilation aperture."""
from weatherkit import *
from parts import locate
import bmesh
finish=mat('16  |  Wheel   •   warm silver polyester',(.318,.339,.352),.336,.722,.289,stock='powder',span=.193,bump=.000029,amp=.103,variation=.086,fine=True)
polish_layer(finish,'handlingMarks',.287,.127)
hub=mat('16  |  Wheel   •   cold zinc',(.269,.284,.298),.421,.884,.053,stock='agedGalv',span=.207,bump=.000087,amp=.141,variation=.245,fine=True)
def polar(d,r,t):return (d,r*cos(t),r*sin(t))
def ring(a,rings,m,sh=True):
 n=len(rings[0]);off=len(a.V)
 for j,row in enumerate(rings):
  assert len(row)==n
  a.V.extend(row)
  if j:
   for k in range(n):
    i=off+(j-1)*n;id=i+k;next0=i+(k+1)%n
    a.face((id,next0,next0+n,id+n),m,smooth=sh)
def roll(a,points,m,n=96):
 ring(a,[[polar(x,r,i*2*pi/n) for i in range(n)] for x,r in [*points,points[0]]],m)
def wheel():
 # Parametrise the holes and merge their common edges. Fillets turned inward.
 a=Batch();count=15;step=2*pi/count;n=24
 def form(r):
  u=min(1,max(0,(r-.125)/.066))
  return .111-.042*(.26*u+.74*u*u*(3-2*u))
 for i in range(count):
  t=step*i
  edge=[];throat=[]
  for j in range(n*4):
   k,f=divmod(j,n);f=f/n
   dr,dt=[(1,2*f-1),(1-2*f,1),(-1,1-2*f),(2*f-1,-1)][k]
   edge.append((.158+.033*dr,t+.5*step*dt))
   ang=(j/n-.5)*.5*pi
   u=cos(ang);v=sin(ang)
   throat.append((u,v))
  path=[]
  for r,k,x in [(0,0,0),(.027,.374,0),(.026,.725,0),(.025,1,0),(.023,1,.00031),(.021,1,.00121),(.0192,1,.00278),(.0182,1,.00459),(.01785,1,.00714),(.01794,1,.00954),(.01862,1,.01158),(.02,1,.01257),(.021,1,.01235),(.0219,1,.0113),(.02168,1,.00907),(.02196,1,.00731),(.02313,1,.00536),(.025,1,.00429),(.027,1,.004),(.027,.672,.004),(.027,.273,.004),(0,0,.004)]:
   row=[]
   for (rr,theta),(u,v) in zip(edge,throat):
    z=.158+r*u;q=r*v
    r0=rr*(1-k)+k*sqrt(z*z+q*q);phi=theta*(1-k)+k*(t+atan2(q,z))
    row.append(polar(form(r0)-x,r0,phi))
   path.append(row)
  ring(a,path,finish)
 # Fill the two margins at the rolled edge of the plate.
 nn=count*n
 ring(a,[[polar(x,r,(i/n-.5)*step) for i in range(nn)] for x,r in [(.069,.191),(.069,.193),(.0678,.1941),(.0656,.1933),(.065,.191)]],finish)
 ring(a,[[polar(x,r,(i/n-.5)*step) for i in range(nn)] for x,r in [(.107,.125),(.107,.12),(.11,.116),(.114,.117),(.113,.12),(.111,.125)]],finish)
 # The bead seat is a separate rolled section spot welded to the ventilated disc.
 roll(a,[(-.082,.21),(-.082,.204),(-.074,.201),(-.066,.2),(.052,.199),(.061,.195),(.068,.1919),(.081,.193),(.092,.195),(.1,.1964),(.104,.198),(.106,.1997),(.1071,.201),(.1078,.204),(.1071,.2071),(.1055,.21),(.1037,.2121),(.101,.2133),(.099,.2128),(.0977,.211),(.0979,.2082),(.1,.205),(.0992,.2025),(.095,.2021),(.077,.2055),(.037,.207),(-.051,.209)],finish,192)
 # Spring balance weight on the flange and retaining tongue.
 for t in [.437,3.719]:
  rows=[]
  for j in range(21):
   phi=t+.292*(j/20-.5)
   rows.append([polar(x,r,phi) for x,r in [(.104,.196),(.108,.194),(.111,.1949),(.113,.197),(.113,.201),(.111,.203),(.108,.2034)]])
  q=len(a.V);ring(a,rows,hub)
  a.face(tuple(reversed(range(q,q+7))),hub);a.face(tuple(range(q+140,q+147)),hub)
  a.box(*polar(.111,.203,t),.0061,.02,.013,iron,Matrix.Rotation(t,3,'X'))
 # Pressed cover over the hub retaining nut.
 roll(a,[(.121,.046),(.124,.054),(.129,.056),(.133,.058),(.141,.056),(.145,.051),(.148,.045),(.151,.041),(.151,.034),(.147,.032),(.146,.037),(.141,.046),(.13,.049),(.127,.043)],rub,72)
 roll(a,[(.133,.056),(.135,.059),(.137,.059),(.139,.057),(.138,.055)],key,72)
 a.cyl(.1505,0,0,.0355,.0048,key,'x',72,.0014)
 roll(a,[(.152,.023),(.153,.0238),(.154,.023),(.154,.019),(.1522,.018)],nick,64)
 for j in range(6):
  theta=j*pi/3;u=.081*cos(theta);v=.081*sin(theta)
  a.cyl(.138,u,v,.011,.0068,tin,'x',32,.0018)
  a.cyl(.14,u,v,.0081,.0038,inox,'x',32,.00066)
  for k in range(3):a.box(.14194,u+(k-1)*.0036,v,.00039,.00126,.0056,iron)
 d=a.make('Wheel   /   pressed shell')
 bm=bmesh.new();bm.from_mesh(d)
 bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000002)
 bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
 print('Presswork',len(bm.faces),'faces',sum(not e.is_manifold for e in bm.edges),'open edges',flush=True)
 if any(not e.is_manifold for e in bm.edges):print('MISFIT',[(tuple(e.verts[0].co),len(e.link_faces))for e in bm.edges if not e.is_manifold][:5],flush=True)
 assert all(e.is_manifold for e in bm.edges)
 bm.to_mesh(d);bm.free();d.update();d.set_sharp_from_angle(angle=.724)
 return d
def build(c,base,get):
 # Original batches stay live, limited to the reinforcement, wheel nuts and remainder of the shell.
 b.context.view_layer.update()
 for name,m in [('steel',finish),('zinc.001',hub),('black.003',key),('chrome.002',tin),('iron',iron)]:
  o=get(name);d=o.data
  inv=base.matrix_world.inverted()@o.matrix_world
  def wheelco(p):
   x,y,z=inv@Vector(p)
   return .717<abs(x)<1.093 and (min(abs(y-1.675),abs(y+1.678))**2+(z-.375)**2)<.231**2
  if name=='steel':
   n=locate(o,lambda p,d,q:len(q) in (96,1200) and wheelco(p))
   assert n==(1200+96*15)*4,n
  if m.name not in d.materials:d.materials.append(m)
  slot=d.materials.find(m.name)
  for f in d.polygons:
   if wheelco(f.center):
    f.material_index=slot
    if name!='chrome.002':f.use_smooth=True
  d.set_sharp_from_angle(angle=.743);d.update()
 d=wheel()
 for sd in sides:
  for j,y in enumerate((-1.678,1.675)):
   link(c,'Wheel   /   16   •   '+('F' if j else 'R')+('S' if sd>0 else 'P'),d,(sd*.92,y,.375),0 if sd>0 else pi,base)

