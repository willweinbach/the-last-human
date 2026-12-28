"""Work common to both the movie exterior and its registered site variant."""
from weatherkit import *
from parts import locate
def no_step():
 # An above-floor concrete wing carried the standard bottom nosing from a ground wall.
 o=D.objects['South elevation · mechanical mezzanine · slab']
 num=locate(o,lambda p,sz,q: abs(p[0]+5.092)<.008 and abs(p[1]-4.44)<.01 and sz[1]>9.9)
 assert num==8,('airborne wall curb',num)
 # The former construction lattice for the van windshield is no longer needed after the aperture cut.
 import bmesh
 for obj in list(s.objects):
  if obj.name.startswith('Utility   /   pressed hood and roof'):
   d=obj.data;bm=bmesh.new();bm.from_mesh(d);debris=[v for v in bm.verts if not v.link_faces]
   if debris:bmesh.ops.delete(bm,geom=debris,context='VERTS');bm.to_mesh(d);d.update()
   bm.free()
def raindrops():
 templates={}
 for o in list(s.objects):
  if o.name.startswith('Wind driven rain   /   perimeter'):
   data=o.data
   if data not in templates:
    q=data.copy();q.name='Sheltered   /   '+data.name
    n=10 if data.name.endswith('0') else 6
    co=np.zeros(len(q.vertices)*3,'f');q.vertices.foreach_get('co',co);p=co.reshape(-1,n,3)
    centers=p.mean(axis=1,keepdims=True)
    p[:]=centers+(p-centers)*.61
    q.vertices.foreach_set('co',co);q.update();templates[data]=q
   o.data=templates[data]
def elbows(c):
 # One forged reducing sweep at each real change in tangent. Cut back the original
 # leads to their sockets and follow the two measured directions at the union.
 from bushings import crown
 # Continuous 3D die casting with a controlled as-cast skin and a finer second scale.
 cast=mat('14  |  Power   •   vapour blasted aluminium',(.347,.381,.417),.362,.898,.052,span=.0073,amp=.208,bump=.000211,polish=.154,variation=.039,fine=True)
 tree=cast.node_tree;src=next(n for n in tree.nodes if n.type=='TEX_COORD')
 field=tree.nodes.new('ShaderNodeTexNoise');field.location=(-1130,-793);field.label='Glass bead texture'
 field.inputs['Scale'].default_value=1151.;field.inputs['Detail'].default_value=2.31
 tree.links.new(src.outputs['Object'],field.inputs['Vector'])
 fine=tree.nodes.new('ShaderNodeBump');fine.location=(-223,-517);fine.label='Peened highlights'
 fine.inputs['Strength'].default_value=.513;fine.inputs['Distance'].default_value=.000085
 tree.links.new(field.outputs[0],fine.inputs['Height']);p=bsdf(cast)
 tree.links.new(p.inputs['Normal'].links[0].from_socket,fine.inputs['Normal']);tree.links.new(fine.outputs[0],p.inputs['Normal'])
 a=Batch();f=Batch();j=Batch();leads={};rises={}
 for o in list(s.objects):
  if o.type!='CURVE' or not o.name.startswith('Primary feed · suspended conductors · iron'):continue
  for sp in o.data.splines:
   if len(sp.points)==19 and abs(sp.points[0].co.z-6.437)<.002:leads[round(sp.points[0].co.x,3)]=sp
   if len(sp.points)==4 and abs(sp.points[-1].co.z-6.447)<.002:rises[round(sp.points[-1].co.x,3)]=sp
 assert set(leads)==set(rises) and len(leads)==9
 for x,sp in leads.items():
  low=rises[x].points;hi=sp.points
  n=56;first=len(a.V)
  O=Vector((x,3.12,6.437));T=Vector(low[-2].co[:3]);H=Vector(hi[1].co[:3])
  u=(O-T).normalized();v=(H-O).normalized()
  A=O-u*.099;B=O+v*.099
  low[-1].co=(*(A-u*.068),1);hi[0].co=(*(B+v*.069),1)
  for k in range(19):
   t=k/18;P=A.lerp(O,t).lerp(O.lerp(B,t),t);r=.049+.007*(t*t*(3-2*t))
   d=u.lerp(v,t).normalized()
   for i in range(n):
    theta=2*pi*i/n
    a.V.append(tuple(P+Vector((cos(theta),d.z*sin(theta),-d.y*sin(theta)))*r))
   st=first+k*n
   if k==0:a.face(tuple(reversed(range(st,st+n))),cast)
   else:
    for i in range(n):
     p=st-n+i;q=st-n+(i+1)%n
     a.face((p,q,q+n,p+n),cast,smooth=True)
    if k==18:a.face(tuple(range(st,st+n)),cast)
  for p,w,r in ((A,-u,.034),(B,v,.044)):
   # Overmoulded seals either side of a die-forged hexagonal nut.
   for h0,h1,g,mt,n0,bv in [
    (-.003,.015,.019,crown,44,.0019),(.0148,.021,.016,iron,44,.0007),
    (.0206,.046,.025,zn,6,.0028),(.0457,.059,.0166,crown,40,.0019),
    (.0587,.064,.0174,inox,44,.00091),(.0636,.078,.013,rub,42,.0017),
    (.0777,.094,.009,iron,40,.003),(.0938,.102,.0042,rub,44,.0013)]:
    f.rod(p+w*h0,p+w*h1,r+g,mt,n0,bv)
   for i in range(3):
    offset=.082+i*.00449
    j.rod(p+w*offset,p+w*(offset+.0018),r+.00947,inox,40,.00045)
 plates(c,None,'Reducer bends',[('Swages',a,0),('Nuts',f,0),('Gripping rings',j,0)])

def termination(c):
 # Hook the insulated leads to the beam with a short porcelain string and three isolated overhead buses.
 a=Batch();v=Batch();m=Batch()
 for o in list(s.objects):
  if o.type!='CURVE' or not o.name.startswith('Primary feed · suspended conductors · iron'):continue
  for sp in o.data.splines:
   if len(sp.points)!=19 or abs(sp.points[-1].co[2]-8.56)>.04:continue
   for j,p in enumerate(sp.points):
    t=j/(len(sp.points)-1);p.co.y-=.699*t;p.co.z+=.063*t*t
 elbows(c)
 for j,x in enumerate((22.27,27.67,33.12)):
  m.box(x,7.62,.079,.567,.544,.154,stoop)
  m.box(x,7.62,.164,.394,.399,.098,metal)
  for sg in sides:
   for u in sides:a.cyl(x+.155*sg,7.62+u*.155,.218,.024,.057,zinc,n=6,ch=.004)
  a.cyl(x,7.62,9.417,.097,1.878,zinc,n=16)
  a.cyl(x,7.62,10.365,.116,.067,zinc,n=16,ch=.012)
  a.rod((x,7.62,8.539),(x,6.54,9.927),.039,zinc,12,.003)
  for k in range(3):
   zz=9.132+.479*k
   m.box(x,7.012,zz-.27,.114,1.473,.113,metal)
   a.cyl(x,6.55,zz-.119,.034,.243,ironwork,n=12)
   for l in range(3):a.cyl(x,6.55,zz-.183+l*.056,.074,.031,W('porcelain'),n=16,ch=.009)
   a.cyl(x,6.55,zz-.012,.042,.067,metal,n=12,ch=.007)
 for k in range(3):
  zz=9.132+.479*k
  a.cyl(27.682,6.55,zz,.025,11.354,zinc,'x',16,.004)
  g=23.84+.963*(-1.96,-.84,.84)[k]
  y0=7.69+.271*(-1.96,-.84,.84)[k]
  # Loop out toward the transformer side from each utility pole bushing.
  path=bez((g,y0,12.029),(g+.11,y0,11.653),(g+.259,6.317,zz+.338),(22.46+k*.278,6.55,zz),29)
  loom(c,'Phase   /   '+'ABC'[k],[path],ironwork,.0198,res=2)
  for j in range(3):
   x=23.9+4.2*j+.93*(k-1)
   a.cyl(x,7.472,8.624,.114,.081,metal,'y',24,.011)
   a.cyl(x,7.176,8.624,.043,.578,ironwork,'y',16,.002)
   for l in range(6):
    a.profile((x,7.413-.072*l,8.624),[(-.026,.05),(-.019,.084),(-.012,.106),(.007,.108),(.026,.068),(.031,.051)],W('porcelain'),'y',24)
   a.cyl(x,6.906,8.624,.073,.156,zinc,'y',16,.014)
   a.cyl(x,6.832,8.624,.047,.104,ironwork,'y',16,.012)
   for y in (6.927,6.949):
    a.cyl(x,y,8.624,.081,.015,metal,'y',16,.004)
   vec=bez((x,6.928,8.633),(x,7.096,8.85),(x,7.198,zz+.19),(x,6.55,zz),16)
   loom(c,'Secondary   /   %d   '%(j+1)+'ABC'[k],[vec],ironwork,.021,res=1)
   a.cyl(x,6.55,zz,.039,.197,metal,'x',16,.006)
   m.box(x,6.598,zz,.161,.119,.112,zinc)
   for sign in sides:a.cyl(x+.049*sign,6.611,zz+.071,.014,.031,ironwork,n=6,ch=.002)
 # High mast platform light for service inspection. A compact bracket reaches around the top crossbar.
 for xx in (22.27,33.12):
  v.rod((xx,7.63,6.003),(xx,7.64,6.838),.151,zinc,16,.009)
  v.rod((xx,7.63,6.186),(xx,6.836,6.737),.039,metal,16)
  m.box(xx,7.169,6.777,.083,1.082,.089,metal)
  m.box(xx,6.473,6.733,.687,.453,.144,metal,(-.23,0,0))
  m.box(xx,6.459,6.664,.59,.432,.054,W('iceCell'),(-.23,0,0))
  practical(c,None,'Utility   /   service path',(xx,6.436,6.622),(xx+(.976 if xx<27 else -.98),4.754,1.91),112,(.841,.899,1.),.647,.398)
 plates(c,None,'Substation   /   primary',[('Crossarms and brackets',m,.006),('Ferrules',a,0),('Collars',v,0)])
def apron(c):
 # Drain the unprotected edge of the stoop into a heel-proof grate.
 a=Batch();v=Batch();t=Batch()
 for sign in sides:
  x=sign*4.25
  for j in range(7):
   xx=x+sign*(j-3)*1.115;yy=-2.892
   t.box(xx,yy,.1817,1.107,.145,.0037,ironwork)
   for k in sides:
    t.box(xx,yy+k*.072,.184,1.108,.009,.005,al)
    t.box(xx+k*.545,yy,.184,.012,.141,.0045,metal)
   for k in range(49):t.box(xx+(k-24)*.0219,yy,.185,.012,.132,.0034,zinc)
   for k in sides:v.screw(xx+k*.54,yy,.185,.0073,metal,ironwork,ax='z')
 # Weather-sealed ingress reader posts and rubber collars on the original bollards.
 for x in (-6.33,-3.48,-1.91,1.91,3.48,5.05,7.94):
  a.cyl(x,-3.94,.035,.181,.074,ironwork,n=24,ch=.007)
  for j in range(5):
   angle=2*pi*j/5
   a.cyl(x+.163*cos(angle),-3.94+.163*sin(angle),.082,.012,.033,zinc,n=6,ch=.001)
  a.cyl(x,-3.94,.182,.124,.043,metal,n=28,ch=.005)
  a.cyl(x,-3.94,.673,.116,.01,gasket,n=28)
  a.cyl(x,-3.94,.753,.116,.01,gasket,n=28)
 plates(c,None,'Covered way   /   apron',[('Bollard flanges',a,0),('Drain rails',t,.00061),('Drain retainers',v,0)])
def flood(c):
 # Two low work standards on each side, supported clear of the condenser walk.
 for sign in sides:
  for j in range(2):
   x=sign*19.872;y=23.318+8.607*j;h=9.15
   # The western standard moves off the marked edge of the walk.
   x=sign*20.317
   a=Batch();v=Batch()
   a.box(x,y,h+.056,.309,.321,.115,metal)
   v.cyl(x,y,h+1.434,.043,2.765,zinc,n=20)
   v.cyl(x,y,h+.368,.079,.519,ironwork,n=20,ch=.014)
   v.rod((x,y,h+2.78),(x-.535*sign,y,h+2.921),.044,metal,16)
   a.box(x-.546*sign,y,h+2.879,.556,.289,.152,metal,(0,.218*sign,0))
   a.box(x-.531*sign,y,h+2.789,.461,.24,.042,W('iceCell'),(0,.218*sign,0))
   for v1 in sides:
    for v2 in sides:v.cyl(x+.113*v1,y+.127*v2,h+.127,.018,.036,zinc,n=6)
   plates(c,None,'Deck standards',[('Hood',a,.004),('Pipe',v,0)])
   practical(c,None,'Roof   /   access',(x-.524*sign,y,h+2.719),(x-2.276*sign,y,h+.12),94,(.674,.811,1.),.491,.23)
def shared(parent):
 c=col('11.8   |   Utility connections and forecourt',parent)
 no_step();termination(c);raindrops();apron(c);flood(c)
 return c
