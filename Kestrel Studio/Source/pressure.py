"""Six panel-mounted oil gauges. Datum is the face of the transfer at 1.442 m."""
from weatherkit import *
from parts import locate
from servicebay import sleeve
import microdrive
from cardcage import mark
prefix='Primary feed · suspended conductors · '
old=lambda k:D.objects[prefix+k]
whitebronze=mat('12  |  Mount    •    turned nickel',(.393,.436,.454),.354,.941,.046,stock='machineSatin',span=.43,amp=.103,bump=.000024,fine=True,anis=.224,variation=.061)
ceylon=mat('12  |  Pointer    •    black oxide',(.027,.019,.013),.425,.67,.091,stock='machineSatin',span=.059,bump=.000016,amp=.103)
hub=mat('12  |  Arbor    •    machined bronze',(.338,.197,.076),.318,.859,.137,stock='brassPull',span=.087,amp=.174,bump=.000027,anis=.218)
def hand(g,x,high):
 lx,lz=(-.075,.0576 if high else .034)
 w=math.hypot(lx,lz)
 u=Vector((lx/w,0.,lz/w));v=Vector((-lz/w,0.,lx/w))
 # Balanced die-cut aluminium hand with a folded pointer and a separately turned pivot.
 shape=[(-.02183,-.00333),(-.02097,-.00426),(-.01141,-.00451),(-.00931,-.00334),(.0141,-.00334),(.033,-.00271),(w-.00442,-.00086),(w,0.)]
 shape+= [(h,-r) for h,r in shape[-2::-1]]
 base=len(g.V);n=len(shape)
 for y,f in ((1.44023,.98),(1.44011,1.),(1.43891,1.),(1.43879,.98)):
  for a,b in shape:g.V.append(Vector((x,y,2.859))+f*b*v+a*u)
 start=len(g.V)
 g.face(tuple(reversed(range(base,base+n))),ceylon)
 for j in range(3):
  for i in range(n):
   k=base+n*j+i;d=base+n*j+(i+1)%n
   g.face((k,d,d+n,k+n),ceylon)
 g.face(tuple(range(start-n,start)),ceylon)
 g.profile((x,1.44232,2.859),[(0.,.00897),(.0013,.00953),(.0018,.0091),(.0022,.0068),(.00374,.0068),(.00411,.0077),(.00471,.0077),(.00512,.0069),(.00526,.0059)],ceylon,'y',60,head=hub)
 g.cyl(x,1.43698,2.859,.00313,.00092,hub,'y',40,.00021)
 g.plate(x,1.436513,2.859,.0036,.000112,.00063,key,.00018,.000036,5,rot=Euler((0,.513 if high else -.247,0)).to_matrix())
def build(c,crystal):
 # Re-use original component identities and exact textures. The previous angular
 # pointer and screw covers shared hardware batches with the contactors.
 def remove(p,d,q):
  return 1.424<p[1]<1.483 and 2.742<p[2]<3.016 and 23.<p[0]<32.32 and d[0]<.347
 for k,n in [('steel',432),('rubber',432),('iron',504)]:
  removed=locate(old(k),remove)
  assert removed==n,(k,removed)
 piv=Batch();face=Batch();rear=Batch();cap=Batch();edges=[];need=Batch();case=Batch()
 for j in range(3):
  x=23.443+4.2*j
  ob=D.objects['Oil circulation · inspection'+('.%03d'%j if j else '')];ob.data.energy=1.89
  ob.rotation_euler=(Vector((x,1.446,2.869))-ob.location).to_track_quat('-Z','Y').to_euler()
  for idx,xx in enumerate((x-.23,x+.222)):
   def plane(y):return (xx,y,2.859)
   # The adapter seats across the ribs. Its capillary enters the tank in the clear
   # channel between two blades, which are at 94 mm centres and 35 mm wide.
   px=x+.457+(-.658 if not idx else -.188)
   cap.cyl(px,1.788,2.859,.0092,.409,copper,'y',22,.00054)
   for y in (1.626,1.937,1.958):cap.cyl(px,y,2.859,.0171,.018,iron,'y',6,.0017)
   cap.plate(xx,1.5934,2.859,.247,.0144,.184,zn,.0174,.0028,7)
   for sx in sides:
    for sz in sides:
     microdrive.captive(cap,xx+.108*sx,1.58627,2.859+.074*sz,.0068,whitebronze,2.17*j+idx+.74*sz)
   rear.profile(plane(1.587),[(0,.068),(.004,.074),(.017,.074),(.023,.103),(.029,.111),(.033,.113),(.053,.113),(.054,.122),(.059,.125),(.111,.125),(.112,.127),(.121,.127),(.126,.131)],coat,'y',92)
   sleeve(cap,plane(1.537),.119,.111,.0097,iron,'y',.0011,78)
   case.profile(plane(1.483),[(.016,.137),(.018,.143),(.0213,.143),(.0226,.1486),(.0238,.1503),(.026,.1503),(.02755,.14971),(.028,.14841),(.028,.12987),(.02951,.12931),(.031,.127),(.034,.123)],whitebronze,'y',128)
   sleeve(case,plane(1.4625),.1441,.132,.00253,rub,'y',.00043,116)
   face.cyl(xx,1.445867,2.859,.11582,.00726,W('porcelain'),'y',128,.00039)
   sleeve(case,plane(1.44215),.124,.11547,.0141,whitebronze,'y',.00147,132)
   sleeve(case,plane(1.43843),.11561,.11119,.007611,iron,'y',.00094,128)
   sleeve(case,plane(1.43544),.11467,.10972,.000944,rub,'y',.000225,128)
   sleeve(case,plane(1.43347),.11652,.11292,.00417,rub,'y',.00054,128)
   sleeve(case,plane(1.43149),.11871,.11127,.00087,whitebronze,'y',.000169,128)
   piv.profile(plane(1.435),[(0,.11256),(.00038,.113),(.003171,.113),(.0036,.11251)],crystal,'y',128)
   # A continuous rolled steel wire retains the edge of the window.
   edges.append([(xx+.11829*cos(i*pi/72),1.43447,2.859+.11829*sin(i*pi/72)) for i in range(144)])
   for k in range(3):
    a=pi*2*k/3
    microdrive.captive(cap,xx+.137*sin(a),1.45492,2.859+.137*cos(a),.0077,whitebronze,k*2.913+j*1.079+.79*idx,True)
   hand(need,xx,idx)
   mark(need,'T%02d   /   '%(j+1)+'AB'[idx],xx,1.441989,2.819,.00385,ink)
   mark(need,'CL  1.6',xx+.049,1.441989,2.786,.00286,ink)
   # Four tenths clearance around the minor radius. Ink backed directly by the enamel.
   i=2*j+idx
   o=D.objects['Insert · dial'+('.%03d'%i if i else '')]
   ctr=np.array([v.co[:] for v in o.data.vertices]).mean(0)
   assert abs(ctr[0]-xx)<.000413,(ctr,xx)
   uv=o.data.uv_layers.active
   span=[max(abs(row.uv[l]-.5) for row in uv.data) for l in range(2)]
   mat0=o.data.materials[0];d=D.meshes.new('Insert · dial');n=128
   d.from_pydata([(xx+.11176*cos(k*2*pi/n),1.442,2.859+.11176*sin(k*2*pi/n)) for k in range(n)],[],[tuple(range(n))]);d.materials.append(mat0)
   tex=d.uv_layers.new(name='Fitted detail')
   for k,row in enumerate(tex.data):
    t=k*2*pi/n;row.uv=(.5+span[0]*cos(t),.5+span[1]*sin(t))
   d.update();o.data=d
 # Aperture, mount, movement and face remain independent editable parts.
 face.emit(c,'Six enamel beds',old=old('porcelain'));rear.emit(c,'Back of instrument',old=old('powder.001'))
 piv.emit(c,'6   /   sealed meters',old=old('glass'))
 edge=loom(c,'Six retaining lips',edges,whitebronze,.00446,res=4,old=old('chrome'))
 for u in edge.data.splines:u.use_cyclic_u=True
 case.emit(c,'Six flange seats and seals')
 cap.emit(c,'Six covers   /   hardware')
 need.emit(c,'Calibrated hands and arbors')

