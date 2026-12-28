"""The outward-opening pairs on the two plant wings.
The cinema door skins, kick plates, UVs, hinges, weather seals and pulls are reused.
The wall recess is 74 mm deep behind the reveal (206.5 mm clear behind each leaf).
"""
from weatherkit import *
import bmesh
from cardcage import mark
from responses import drive
from entry import glaze
crystal=glaze('Dial protectors   •   borosilicate','glass',.153,.035)
from collections import Counter
touch=mat('14  |  Service   •   satin nickel',(.284,.301,.324),.357,.874,.082,stock='machineSatin',span=.136,bump=.000021,amp=.118,polish=.032,anis=.321,fine=True)
prefix='Plant access · paired hollow metal doors · '
enclosure=mat('14  |  Service   •   baked enamel',(.29,.332,.331),.423,.118,.184,stock='serviceEnamel',span=.661,bump=.00011,amp=.169,variation=.078,polish=.041,fine=True)
glowgreen=mat('14  |  Service   •   pilot',(.217,.696,.351),.217,.032,.324,1.18,stock='vinyl',span=.067,bump=.000023)
skyblue=mat('14  |  Service   •   return blue',(.027,.119,.222),.339,.218,.184,stock='machineSatin',span=.189,bump=.000036,amp=.133,polish=.086,fine=True)
capillary=mat('14  |  Service   •   capillary',(.384,.173,.076),.361,.891,.128,stock='copperPipe',span=.28,bump=.000067,amp=.342,fine=True)
def mass(a):
 # Keep the roof, piers and abutments. Saw-cut only two service pockets in the first 74 mm.
 a.box(0,20.097,4.3775,42.13,21.746,8.755,dark)
 for left,right in [(-21.065,-17.606),(-15.154,15.154),(17.606,21.065)]:
  a.box((left+right)*.5,9.187,4.3775,right-left,.074,8.755,dark)
 for sg in sides:
  a.box(sg*16.38,9.187,5.726,2.452,.074,6.058,dark)
  a.box(sg*16.38,9.187,.074,2.452,.074,.148,dark)
def belongs(p,d):
 x,y,z=p;w,r,h=d
 if not (.0151<z<2.548 and -.292<y<-.1303 and abs(x)<1.226) or w>1.9:return 0
 if abs(x)>1.2186 and w<.022:
  # The five-knuckle solid castings are replaced by working bearing sleeves and a sliding pin.
  if abs(y+.185)<.03322 and min(abs(z-k) for k in (.282,1.001,1.71,2.369))<.066:return 2
  return 0
 # The overlap strip, including the small compression gasket at its lip,
 # is captive on the active leaf with the brass lock.
 if abs(x)<.032:return 1
 return 1 if x>0 else -1
def rehang(c,reference,centres,swings):
 total=Counter()
 def weld(o,side,sg):
  pivot=swings[sg,side]
  world=o.matrix_world.copy()
  move(c,o);o.parent=pivot;o.matrix_parent_inverse=Matrix.Identity(4)
  o.matrix_basis=pivot.matrix_world.inverted()@world
  o['service_mount']=pivot.name
  total[sg,side]+=1
 for o in list(reference):
  if not o.name.startswith(prefix):continue
  if o.type=='CURVE':
   assert len(o.data.splines)==2
   twin=o.copy();twin.data=o.data.copy();c.objects.link(twin)
   for path,idx in ((o,1),(twin,0)):
    path.data.splines.remove(path.data.splines[idx])
    x=path.data.splines[0].points[0].co.x;sg=1 if x>0 else -1
    # Leaf pulls are in world space. Preserve the translation of the integrated edition.
    path.matrix_world=o.matrix_world.copy() if idx else prev
    prev=path.matrix_world.copy()
    weld(path,1 if x>centres[sg].x else -1,sg)
   continue
  if o.type!='MESH':continue
  bm=bmesh.new();bm.from_mesh(o.data);bm.verts.ensure_lookup_table();bm.verts.index_update()
  for v in bm.verts:v.tag=False
  labels=[None]*len(bm.verts);targets=set();seated=False
  for v in bm.verts:
   if v.tag:continue
   shell=[v];v.tag=True
   for u in shell:
    for e in u.link_edges:
     q=e.other_vert(u)
     if not q.tag:q.tag=True;shell.append(q)
   xyz=np.asarray([a.co[:] for a in shell]);mx=xyz.max(0);mn=xyz.min(0);point=(mx+mn)*.5
   sg=1 if point[0]>0 else -1
   x,y,z=point-np.asarray(centres[sg]);dx,dy,dz=mx-mn
   side=belongs((x,y,z),mx-mn)
   # Use the as-fitted cross section of the bulb seals. Their relaxed state extended
   # 2 mm through the painted backs, including the butt plates.
   if o.name.startswith(prefix+'rubber'):
    if abs(y+.128)<.00028 and abs(dy-.013)<.00021:
     for u in shell:u.co.y=mx[1]+(u.co.y-mx[1])*.8231
     seated=True
    if abs(z-.0175)<.00021 and dx>1.19:
     for u in shell:u.co.z=mx[2]+(u.co.z-mx[2])*.8371
     seated=True
    if abs(x+.02)<.00017 and abs(y+.181)<.00018 and abs(dz-2.479)<.00011:
     for u in shell:
      if u.co.z-mn[2]<.002:u.co.z+=.00032
     seated=True
    if abs(x)<.0001 and abs(y+.172)<.00021 and dz>2.52:
     for u in shell:
      u.co.x=point[0]+.657*(u.co.x-point[0])
      if u.co.z-mn[2]<.002:u.co.z+=.0032
     seated=True
   # Mill the bottom of the astragal clear of the draw on the drip edge.
   if abs(x-.001)<.0001 and abs(y+.179)<.00021 and abs(dx-.044)<.00015:
    for u in shell:
     if u.co.z-mn[2]<.002:u.co.z+=.00142
     if u.co.y>point[1]:u.co.y-=.00004
    seated=True
   part=(sg,side) if side else (0,0)
   if side!=2:targets.add(part)
   for q in shell:labels[q.index]=part
  if seated:bm.to_mesh(o.data);o.data.update()
  bm.free()
  if not targets:D.objects.remove(o,do_unlink=True);continue
  replaced=any(abs(part[1])==2 for part in labels)
  if targets=={(0,0)} and not replaced:continue
  # Start with the static remainder if present. Keep the original object for the first island group.
  copies=[o]
  for j in range(len(targets)-1):
   twin=o.copy();twin.data=o.data.copy();c.objects.link(twin);copies.append(twin)
  for obj,(sg,side) in zip(copies,sorted(targets,key=lambda t:(abs(t[0]),t[1]))):
   if len(targets)>1 or replaced:
    bm=bmesh.new();bm.from_mesh(obj.data);bm.verts.index_update()
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if labels[v.index]!=(sg,side)],context='VERTS')
    bm.to_mesh(obj.data);bm.free();obj.data.update()
   if side:
    if obj!=o:obj.matrix_world=Matrix.Identity(4)
    weld(obj,side,sg)
 print('Mounted leaf groups',dict(total),flush=True);assert min(total.values())>8 and len(total)==4
def mount(c,p,sg,side):
 code=('W' if sg<0 else 'E')+('L' if side<0 else 'R')
 root=link(c,'Plant    |    '+code,None,(1.222*side,-.19,0),0,p)
 root.empty_display_type='CIRCLE';root.empty_display_size=.139
 root['riser']=code;root['riser_travel']=side*94.
 root.lock_rotation=(True,True,False);root.lock_location=(True,)*3;root.lock_scale=(True,)*3
 rule=root.constraints.new('LIMIT_ROTATION');rule.owner_space='LOCAL';rule.use_limit_z=True;rule.use_transform_limit=True
 rule.min_z=radians(min(0.,side*94.));rule.max_z=radians(max(0.,side*94.));rule.name='Check strap   /   94 degrees'
 a=Batch();g=Batch();t=Batch()
 # Folded backskin with a restrained vertical stiffener, a hardware bearer and four hinge pads.
 u=-side*.61075
 a.plate(u,.0538,1.284,1.181,.0042,2.487,enclosure,.011,.0011)
 for k in sides:
  a.plate(u+.568*k,.0591,1.281,.031,.0073,2.436,metal,.005,.00131)
  for z in (.129,.688,1.255,1.899,2.414):g.cyl(u+.568*k,.0631,z,.00591,.0034,zn,'y',24,.0011)
  a.plate(u,.0581,1.277+k*1.208,1.123,.0072,.033,metal,.006,.00093)
 for z in (.506,1.282,2.179):
  a.plate(u,.0591,z,1.115,.0089,.052,zn,.006,.0017)
  for k in sides:
   g.cyl(u+.516*k,.065,z,.0086,.0048,inox,'y',32,.001)
   g.cyl(u+.516*k,.06761,z,.0041,.00074,key,'y',6)
 a.plate(u,.0568,1.587,.291,.0039,.176,label,.008,.00097)
 a.plate(u,.0588,1.642,.27,.001,.036,amber,.002,.0003)
 mark(t,'SERVICE   /   '+code,u,.05941,1.642,.0212,ink,1)
 mark(t,'K07     EXTERIOR',u,.05897,1.588,.016,ink,1)
 mark(t,'CLOSE   AFTER   USE',u,.05897,1.537,.0118,ink,1)
 if side>0:
  a.plate(-1.135,.062,1.156,.107,.014,.266,iron,.008,.0022)
  a.plate(-1.135,.066,1.358,.081,.023,.104,touch,.008,.0024,6)
  # Flush countersunk heads in the satin escutcheon. Axial drive enters from +Y here.
  for dx in sides:
   for dz in sides:
    rr=.00416
    g.profile((-1.135+dx*.0288,.07722,1.358+dz*.0384),[
     (-.000794,[rr*(.433 if k%2 else .305) for k in range(12)]),
     (-.000926,[rr*(.431 if k%2 else .333) for k in range(12)],ink),
     (-.000926,.00386,tin),(-.000681,rr,tin),(.000311,.00396,iron)],ink,'y',12,iron,phase=dx+.319*dz)
  g.cyl(-1.135,.082,1.356,.023,.019,brass,'y',32,.002)
  a.plate(-1.099,.091,1.356,.093,.004,.017,touch,.007,.00078,6)
  # ID block below the weather strip, clear of the swing and closed contact.
  a.plate(-.336,.0063,2.181,.361,.0053,.099,iron,.012,.0007)
  mark(t,('COOLING' if sg>0 else 'POWER')+'    /    '+code[0],-.336,.00343,2.181,.0254,ivory)
  for k in sides:g.screw(-.336+.158*k,.0036,2.181,.0057,inox,key,phase=k*1.713)
 plates(c,root,'Overhaul   /   '+code,[('Pressed liner',a,.00043),('Fittings',g,0),('Markings',t,0)])
 for o in root.children:o.location.y+=.005
 hinge(c,p,root,side,code)
 return root


def build(c,cabinet=True):
 originals=[o for o in s.objects if o.name.startswith(prefix)]
 centres={k:Vector((k*16.38,9.15-(.327 if os.environ.get('K_STAGE') else 0),.148)) for k in sides}
 swings={}
 for sg in sides:
  base=pack(c,'Riser    |    '+('Water' if sg>0 else 'Power'),centres[sg])
  for side in sides:swings[(sg,side)]=mount(c,base,sg,side)
  if cabinet:channel(c,base,sg,swings[(sg,-1)],swings[(sg,1)])
 b.context.view_layer.update()
 rehang(c,originals,centres,swings)
 b.context.view_layer.update()


def sleeve(a,p,r,ri,h,m,axis='z',ch=.00032,n=40):
 # Seamless annulus with separate turned bore, milled faces and outer arrises.
 x,y,z=p;t=h/2;d=min(ch,.45*(r-ri),.28*h);u=len(a.V)
 path=[(r-d,-t),(r,-t+d),(r,t-d),(r-d,t),(ri+d,t),(ri,t-d),(ri,-t+d),(ri+d,-t)]
 for rr,k in path:
  for j in range(n):
   theta=2*pi*j/n;dx=rr*cos(theta);v=rr*sin(theta)
   a.V.append((x+dx,y+v,z+k) if axis=='z' else (x+dx,y-k,z+v))
 for i in range(len(path)):
  j=u+i*n;l=u+((i+1)%len(path))*n
  for k in range(n):
   q=(k+1)%n;a.face((j+k,j+q,l+q,l+k),m,smooth=i in (1,5))

def hinge(c,base,p,side,code):
 fixed=Batch();live=Batch()
 for z0 in (.282,1.001,1.71,2.369):
  x0=1.222*side;y0=-.19
  fixed.cyl(x0,y0,z0,.004815,.1268,iron,n=40,ch=.00027)
  for k in sides:
   fixed.cyl(x0,y0,z0+.0641*k,.0087,.0034,inox,n=40,ch=.00072)
   fixed.cyl(x0,y0,z0+.06576*k,.005,.00059,iron,n=32,ch=.00019)
  for n in range(5):
   moving=(n%2==1) if side==1 else (n%2==0)
   part=live if moving else fixed
   x,y=(0.,0.) if moving else (x0,y0)
   z=z0+(n-2)*.0252;sign=-side if moving else side
   sleeve(part,(x,y,z),.0084,.00506,.02353,zn if n%2 else metal)
   part.plate(x+sign*.00114,y+.0111,z,.00169,.00741,.0226,inox,.00065,.00018,axis='x')
   if n!=4:sleeve(fixed,(x0,y0,z+.0126),.00858,.004802,.00131,brass,ch=.00018)
  # Recessed butt leaves and countersunk fixing heads. The cast knuckles have
  # 0.245 mm radial fitting clearance and thrust shims between each throw.
  for moving in (False,True):
   part,x,y,sign=(live,0.,0.,-side) if moving else (fixed,x0,y0,side)
   part.plate(x+sign*.001237,y+.0356,z0,.001813,.0441,.126,inox,.00241,.000247,axis='x')
   for j,dy in enumerate((.029,.045,.029,.045)):
    u=z0+(j-1.5)*.0312
    part.cyl(x+sign*.000287,y+dy,u,.0048,.000215,metal,'x',24,.000056)
    part.cyl(x+sign*.000161,y+dy,u,.00207,.000103,key,'x',6,phase=j*.529)
 plates(c,base,'Butts   /   '+code,[('Spindles and thrust washers',fixed,0)])
 plates(c,p,'Butts   /   '+code,[('Bored knuckles',live,0)])


def needle(a,t,x,z,reading):
 # A 100 mm industrial pressure dial with rear tapping, restricted take-off,
 # a crimped bezel, 0.1 bar graduations and a separate lens.
 a.cyl(x,-.0085,z,.012,.097,brass,'y',24,.001)
 a.cyl(x,-.0302,z,.017,.016,brass,'y',6,.0012)
 a.cyl(x,-.041,z,.0177,.0061,iron,'y',40,.0011)
 a.profile((x,0,z),[(.0385,.040),(.041,.048),(.044,.05),(.06,.05),(.0627,.048)],inox,'y',64)
 sleeve(a,(x,-.07,z),.0512,.04423,.018,metal,'y',.00091,64)
 sleeve(a,(x,-.079,z),.05184,.0449,.0021,inox,'y',.0006,80)
 a.cyl(x,-.0638,z,.04412,.0024,ivory,'y',64,.00031)
 a.cyl(x,-.0757,z,.04429,.00284,crystal,'y',80,.00038)
 for i in range(61):
  th=radians(225-i*4.5);dx,dz=cos(th),sin(th)
  scale=1 if i%10==0 else (.65 if i%5==0 else .428)
  a.rod((x+.041*dx,-.06513,z+.041*dz),(x+(.041-.00614*scale)*dx,-.06513,z+(.041-.00614*scale)*dz),.00021+.000256*scale,red if i>=51 else ink,8)
  if not i%10:mark(t,str(i//10),x+.0302*dx,-.065124,z+.0302*dz,.0052,ink)
 mark(t,'bar',x,-.06509,z-.0151,.0043,ink)
 mark(t,'KL 1.6',x,-.06508,z-.024,.0027,ink)
 mark(t,'K  /  07',x,-.065079,z+.0146,.0029,ink)
 for k in sides:a.screw(x+k*.0233,-.065,z-.0097,.0019,tin,iron,phase=x+k)
 # Independent dark blade and shortened broad counterweight.
 angle=radians(225-reading*45);dx,dz=cos(angle),sin(angle)
 rot=Matrix.Rotation(-angle,3,'Y')
 a.plate(x+.0176*dx,-.0701,z+.0176*dz,.0379,.00127,.0014,ink,.00058,.000162,rot=rot)
 a.plate(x-.0053*dx,-.0701,z-.0053*dz,.0146,.00113,.00335,ink,.0014,.00031,rot=rot)
 a.cyl(x,-.0689,z,.00256,.008,inox,'y',24,.00043,head=brass)

def handwheel(c,par,a,x,z,mt,tag,angle):
 from plenum import ring
 # At full travel the spokes have 11 mm clearance from the bonnet and
 # the wheel has over 15 mm clearance from the closed leaf reinforcements.
 a.profile((x,.006,z),[(.007,.025),(.041,.025),(.046,.023),(.051,.021),(.056,.015)],brass,'y',48)
 a.cyl(x,-.0508,z,.021,.016,brass,'y',6,.002)
 a.cyl(x,-.066,z,.009,.032,inox,'y',28,.001)
 p=link(c,'Bypass   /   '+tag,None,(x,-.081,z),(0.,angle,0.),par)
 p.empty_display_type='CIRCLE';p.empty_display_size=.032
 p['handwheel']=tag;p.lock_rotation=(True,False,True);p.lock_location=(True,)*3;p.lock_scale=(True,)*3
 w=Batch()
 ring(w,0,0,0,.091,.0092,mt,80,14)
 for j in range(5):
  th=2*pi*j/5;dx=cos(th);dz=sin(th)
  w.rod((.009*dx,.002,.009*dz),(.047*dx,-.0038,.047*dz),.00618,mt,20,.0012)
  w.rod((.041*dx,-.0038,.041*dz),(.089*dx,.0006,.089*dz),.00531,mt,20,.0012)
  w.cyl(.045*dx,-.0039,.045*dz,.0077,.0127,mt,'y',20,.0026)
  w.cyl(.089*dx,-.0002,.089*dz,.01022,.0169,mt,'y',24,.003)
 w.cyl(0,0,0,.0201,.017,mt,'y',32,.0022)
 w.cyl(0,-.0087,0,.0142,.0028,inox,'y',32,.00047)
 w.cyl(0,-.013,0,.0108,.0074,brass,'y',6,.0012)
 w.cyl(0,-.017,0,.00668,.0021,inox,'y',24,.0005)
 plates(c,p,tag,[('Ductile wheel and lock nut',w,0)])

def hydronics(c,base):
 # Individual return and supply risers, two independent zones.
 for j,x in enumerate((-.918,-.399,.399,.918)):
  a=Batch();t=Batch();q=Batch();Y=.007
  colr=skyblue if j%2 else red
  tag=('A' if j<2 else 'B')+' / '+('RETURN' if j%2 else 'FLOW')
  Z=1.062+(j%2)*.092
  # Formed pass-through collars, insulation bands and backed C-strut clamps.
  a.cyl(x,Y,1.282,.03015,2.48,capillary,n=48,ch=.001)
  for h in (.053,2.509):
   a.cyl(x,Y,h,.053,.0214,iron,n=40,ch=.0036)
   a.cyl(x,Y,h,.039,.044,metal,n=40,ch=.0039)
  for z in (.362,.77,1.841,2.28):
   a.plate(x,.05,z,.212,.029,.044,zn,.006,.002)
   a.plate(x,.029,z,.146,.013,.035,metal,.008,.0026)
   sleeve(a,(x,Y,z),.035,.03008,.0338,gasket)
   sleeve(a,(x,Y,z),.0369,.03488,.0273,zn)
   for k in sides:
    a.plate(x+k*.045,Y,z,.029,.0066,.026,zn,.004,.0011)
    a.cyl(x+k*.052,.017,z,.00361,.026,inox,'y',20,.00031)
    a.screw(x+k*.052,.002,z,.0066,inox,iron,phase=x+z*8,washer=True)
    a.screw(x+k*.09,.0355,z,.00661,inox,iron,phase=k*2.151,washer=True)
  for z in (.587,2.079):
   sleeve(a,(x,Y,z),.03194,.02992,.104,colr)
   for k in sides:sleeve(a,(x,Y,z+k*.0431),.03252,.03188,.0049,ivory)
   direction=1-2*(j%2)
   a.rod((x,Y-.032,z-.022*direction),(x,Y-.032,z+.02*direction),.0028,ivory)
   for k in sides:a.rod((x,Y-.0295,z+.019*direction),(x+.0117*k,Y-.0295,z+.003*direction),.0026,ivory)
  a.profile((x,Y,Z),[(-.104,.0316),(-.092,.035),(-.059,.035),(-.044,.0415),(-.028,.047),(.028,.047),(.044,.0415),(.059,.035),(.092,.035),(.104,.0316)],brass,'z',48)
  for k in sides:
   a.cyl(x,Y,Z+k*.087,.0423,.038,brass,n=8,ch=.0023,phase=k*.032)
   a.cyl(x,Y,Z+k*.1125,.0341,.013,metal,n=32,ch=.0013)
   a.cyl(x,Y,Z+k*.149,.034,.018,brass,n=32,ch=.0012)
   a.cyl(x,Y,Z+k*.146,.035,.0023,iron,n=32)
  handwheel(c,base,a,x,Z,colr,tag,[.573,.412,-.471,1.171][j])
  a.cyl(x,Y,1.586,.0358,.094,capillary,n=40,ch=.0048)
  needle(a,t,x,1.586,[3.61,2.76,3.47,2.81][j])
  a.cyl(x,-.002,1.365,.034,.046,metal,n=32,ch=.002)
  a.plate(x,-.0441,1.365,.211,.017,.075,lap,.006,.00128)
  a.plate(x,-.053,1.396,.187,.0018,.00461,colr,.001,.00042)
  mark(t,tag,x,-.0528,1.367,.01536,ivory)
  mark(t,'CHW    0'+str(j+1),x,-.05278,1.341,.0072,label)
  for k in sides:q.screw(x+k*.093,-.0526,1.365,.0041,inox,key,phase=k*x)
  plates(c,base,tag,[('Compression fittings',a,0),('Vitreous dial',t,0),('Captive screws',q,0)])


def meter(a,t,x,y,z,k):
 # Flush-mount 96 mm metering heads, interior digit planes and clear front.
 a.plate(x,y-.0024,z,.102,.0051,.102,gasket,.007,.001)
 a.plate(x,y-.006,z,.096,.0082,.096,lap,.0054,.0014)
 a.plate(x,y-.0102,z+.004,.080,.003,.059,black,.0027,.0006)
 a.plate(x,y-.01182,z+.004,.073,.0011,.053,glints[4],.0016,.00039)
 for i,nb in enumerate((('479.6','481.3','480.1'),('478.2','480.2','479.9'))[k]):
  mark(t,'L'+str(i+1),x-.0251,y-.0125,z+.018-.014*i,.0049,ink)
  mark(t,nb,x+.0006,y-.0125,z+.018-.014*i,.00735,ink)
  mark(t,'V',x+.027,y-.0125,z+.018-.014*i,.0044,ink)
 mark(t,'L  -  L',x-.012,y-.01023,z+.0399,.0048,label)
 a.plate(x,y-.01425,z+.004,.0791,.00174,.0586,crystal,.0027,.00042)
 a.cyl(x+.032,y-.0104,z+.039,.00284,.00118,glints[1],'y',24,.0003)
 for i,tag in enumerate(('SET','-','+','ENT')):
  X=x+(i-1.5)*.0204
  a.plate(X,y-.0117,z-.034,.016,.004,.0099,metal,.0021,.0011)
  mark(t,tag,X,y-.01382,z-.034,.00062 if tag=='-' else .00268,ivory)

def selector(c,base,a,t,x,y,z,k):
 # Recessed selector, manual 90 degree throw. Operator turns about the shaft axis.
 a.plate(x,y-.003,z,.176,.007,.174,lap,.012,.00182)
 a.plate(x,y-.008,z,.16,.004,.16,amber,.01,.00126)
 a.cyl(x,y-.012,z,.055,.005,iron,'y',48,.00111)
 for i in range(13):
  ph=pi*i/24
  a.rod((x+.049*sin(ph),y-.0147,z+.049*cos(ph)),(x+.053*sin(ph),y-.0147,z+.053*cos(ph)),.00075,ivory,10)
 mark(t,'I',x,y-.0102,z+.065,.011,ink)
 mark(t,'O',x+.066,y-.0102,z,.011,ink)
 for k1 in sides:
  for k2 in sides:a.screw(x+k1*.062,y-.0102,z+k2*.062,.00442,inox,iron,phase=k1*k2*1.211)
 p=link(c,'Isolate   /   Bus '+('A' if not k else 'B'),None,(x,y-.021,z),0,base)
 p['switch']=True;p.lock_rotation=(True,False,True);p.lock_location=(True,)*3;p.lock_scale=(True,)*3
 p.empty_display_size=.061
 limit=p.constraints.new('LIMIT_ROTATION');limit.owner_space='LOCAL';limit.use_limit_y=True;limit.min_y=0;limit.max_y=pi/2;limit.use_transform_limit=True
 grip=Batch()
 grip.cyl(0,0,0,.034,.0168,red,'y',48,.0022)
 grip.plate(0,-.0141,.001,.024,.023,.091,red,.011,.0039,5)
 for i in range(5):grip.plate(0,-.02537,(i-2)*.0103,.0174,.0021,.0029,red,.0011,.0008)
 grip.plate(0,-.02583,.037,.015,.0011,.0061,ivory,.002,.00028)
 plates(c,p,p.name,[('Moulded handle',grip,0)])
 return p

def electricity(c,base):
 from plenum import screen
 for k,x in enumerate((-.563,.563)):
  a=Batch();g=Batch();t=Batch();b=Batch();p=Batch()
  name='Plant    /    '+('A' if k==0 else 'B')
  for h in (.261,.718,1.811,2.218):
   a.plate(x,.0558,h,.973,.018,.057,zn,.005,.0014)
   a.plate(x,.0482,h,.915,.014,.025,iron,.003,.0011)
   for u in sides:
    g.screw(x+u*.466,.046,h,.0122,inox,key,washer=True,phase=h*u)
  for i in range(5):
   X=x+(i-2)*.147
   r=.0261 if i<3 else .0179
   for lo,hi in [(.031,.652),(1.88,2.531)]:
    a.cyl(X,.008,(lo+hi)*.5,r,hi-lo,zn if i<3 else metal,n=32,ch=.00127)
    for j in sides:
     h=hi-.023 if j==1 else lo+.023
     a.cyl(X,.008,h,r+.009,.043,gasket,n=32,ch=.0037)
     a.cyl(X,.008,h-j*.024,r+.011,.025,inox,n=8,ch=.003,phase=k*.137+i*.032)
     a.cyl(X,.008,h-j*.039,r+.004,.007,iron,n=32,ch=.0011)
    h=.261 if lo<.4 else 2.218
    a.cyl(X,.008,h,r+.0031,.027,metal,n=28,ch=.0016)
    a.plate(X,.0341,h,.082,.018,.029,zn,.004,.00132)
    for u in sides:g.screw(X+.035*u,.0248,h,.00561,tin,key,phase=h*4)
    # Fine spiral collars on the two small signal runs.
    if i>=3:
     for h in [hi-.072-j*.006 for j in range(11)]:a.cyl(X,.008,h,r+.00137,.0024,inox,n=24,ch=.00082)
  a.plate(x,.006,1.266,.843,.071,1.235,metal,.012,.004)
  a.plate(x,-.0302,1.266,.838,.006,1.231,gasket,.014,.0018)
  a.plate(x,-.0361,1.266,.84,.0076,1.23,enclosure,.013,.00181)
  Y=-.03992
  # Folded face returns, captive quarter-turn fasteners, enamel legend strip.
  for j in sides:
   X=x+j*.383
   a.plate(X,Y-.0014,1.266,.025,.0031,1.171,metal,.006,.00104)
   for h in (.769,1.255,1.756):
    g.cyl(X,Y-.0043,h,.011,.004,inox,'y',32,.0012)
    g.cyl(X,Y-.00624,h,.0085,.0011,iron,'y',28,.00032)
    g.cyl(X,Y-.007,h,.0056,.00171,tin,'y',3,.00032,phase=k*.213+j)
  a.plate(x,Y-.0021,1.786,.66,.0043,.071,lap,.005,.0014)
  mark(t,'DISTRIBUTION    /    W0'+str(k+1),x-.061,Y-.00445,1.787,.0203,ivory)
  mark(t,'480 V',x+.236,Y-.00441,1.786,.0214,ivory)
  for i in sides:g.screw(x+i*.311,Y-.0042,1.786,.0053,inox,key,phase=i*x)
  meter(a,t,x-.186,Y,1.542,k)
  a.plate(x-.187,Y-.001,1.432,.179,.00237,.041,label,.005,.00086)
  mark(t,'LINE    VOLTAGE',x-.187,Y-.00243,1.432,.0118,ink)
  selector(c,base,a,t,x+.159,Y,1.196,k)
  a.plate(x+.159,Y-.0011,1.062,.202,.00242,.036,lap,.004,.0008)
  mark(t,'ISOLATOR   '+('A' if not k else 'B'),x+.159,Y-.00247,1.062,.0118,ivory)
  for i in range(3):
   X=x+.056+i*.102
   g.cyl(X,Y-.004,1.531,.0198,.0091,iron,'y',32,.002)
   g.cyl(X,Y-.0088,1.531,.01541,.0043,inox,'y',36,.001)
   g.cyl(X,Y-.0111,1.531,.0125,.00511,glowgreen if i==0 else smoke,'y',40,.0018)
   mark(t,('LINE','TEST','FAULT')[i],X,Y-.00027,1.482,.0106,ink)
  a.plate(x-.186,Y-.001,1.199,.258,.0026,.168,ivory,.004,.0007)
  a.plate(x-.186,Y-.0028,1.248,.25,.00124,.055,amber,.001,.00031)
  mark(t,'WARNING',x-.186,Y-.0036,1.247,.025,ink)
  mark(t,'ELECTRICAL     HAZARD',x-.186,Y-.0025,1.195,.0123,ink)
  mark(t,'QUALIFIED  PERSONNEL  ONLY',x-.186,Y-.0025,1.159,.0086,ink)
  a.plate(x,Y-.003, .86,.654,.007,.116,lap,.009,.0021)
  a.plate(x,Y-.0072,.86,.621,.003,.091,black,.003,.00131)
  screen(p,x,Y-.0144,.86,.592,.082,58,8,inox,.00141,.341)
  for j in sides:
   a.plate(x+j*.306,Y-.0113,.86,.026,.0098,.097,metal,.004,.001)
   for i in sides:g.screw(x+j*.306,Y-.016,.86+i*.032,.0051,zn,key,phase=x*i*3.612)
  plates(c,base,name,[('Spun conduit and enclosure',a,0),('Lamps and captive fasteners',g,0),('Applied legends',t,0),('Intake screen',p,0)])


def channel(c,base,sg,left,right):
 from airside import lamp_cover
 a=Batch();g=Batch();t=Batch()
 tag='CHW' if sg>0 else 'LV'
 a.plate(0,.0688,1.274,2.447,.0102,2.545,metal,.003,.0012)
 for k in sides:
  # Folded return, angle at the two leading edges and a riveted seam on the back.
  a.plate(k*1.217,-.005,1.277,.009,.148,2.514,zn,.004,.0008,axis='x')
  a.plate(k*1.201,-.074,1.274,.023,.011,2.498,iron,.004,.001)
  a.plate(k*1.184,.0619,1.277,.064,.006,2.491,zn,.003,.00082)
  for i in range(10):
   g.screw(k*1.198,-.0795,.17+.238*i,.0052,inox,iron,phase=i*.932)
   g.screw(k*1.174,.059,.177+.236*i,.0056,inox,iron,phase=i*.387)
 for z in (.028,2.531):
  a.plate(0,-.017,z,2.427,.17,.016,zn,.005,.0011,axis='z')
  a.plate(0,-.084,z,2.404,.019,.033,iron,.009,.003)
 # Recessed vertical splice strip and stamped identifier.
 a.plate(0,.055,1.279,.053,.019,2.495,zn,.008,.00174)
 for h in (.161,.664,1.106,1.661,2.417):g.screw(0,.0457,h,.0087,inox,key,washer=True,phase=h*3)
 a.plate(0,.0316,2.012,.402,.032,.098,iron,.008,.0028)
 mark(t,('WATER' if sg>0 else 'POWER')+'     /     '+tag,0,.0153,2.016,.0238,ivory)
 for k in sides:g.screw(k*.179,.0156,2.012,.0077,inox,key,phase=k)
 args=[('a',left,'rotation_euler[2]'),('b',right,'rotation_euler[2]')]
 expr='max(0,min(1,(max(-a,b)-0.044)*4.31))'
 lit=lamp_cover(tag+'    /    service pair',args,expr)
 # Rated strip luminaire, cast enclosure and two waterproof end caps.
 a.plate(0,-.0725,2.497,2.203,.041,.058,metal,.009,.0032)
 a.plate(0,-.0725,2.465,2.15,.034,.014,lit,.006,.0019,axis='z')
 for k in sides:
  a.plate(k*1.091,-.0725,2.49,.043,.047,.073,lap,.008,.0026)
  g.screw(k*1.091,-.096,2.494,.0059,inox,key,phase=1.69*k)
  a.plate(k*1.152,-.07,2.483,.086,.022,.019,zn,.006,.0018)
 plates(c,base,tag,[('Flush enclosure',a,0),('Fixed hardware',g,0),('Asset plate',t,0)])
 l=practical(c,base,'Reed switch    /    '+tag,(0,-.077,2.449),(0,.09,.673),0.,(.908,.956,1.),2.11,.032,136)
 drive(l.data,'energy',args,'11.3*'+expr)
 for leaf,side in [(left,-1),(right,1)]:batten(c,leaf,tag,side,lamp_cover)
 if sg>0:hydronics(c,base)
 else:electricity(c,base)


def batten(c,leaf,tag,side,cover):
 # Recessed, hinge-fed 24 V service batten on the upper rail. Cable inside return.
 # The narrow strip is visible and functional on both leaves, on its own angle switch.
 u=-side*.61
 a=Batch();g=Batch()
 args=[('q',leaf,'rotation_euler[2]')]
 expr='max(0,min(1,(abs(q)-.31)*1.21))'
 lit=cover(tag+' '+('R' if side==1 else 'L')+' cross rail',args,expr)
 a.plate(u,.0761,2.179,.601,.017,.046,metal,.011,.002)
 a.plate(u,.0844,2.179,.576,.0057,.038,iron,.0081,.0014)
 rot=Matrix.Rotation(radians(-17),3,'X')
 a.plate(u,.0871,2.179,.525,.0102,.0261,lit,.0052,.0026,rot=rot)
 for k in sides:
  a.plate(u+k*.278,.0868,2.179,.031,.0117,.0441,metal,.004,.0019)
  g.cyl(u+k*.278,.0931,2.179,.0045,.00193,inox,'y',24,.00046)
  g.cyl(u+k*.278,.094,2.179,.0021,.00061,key,'y',6)
 plates(c,leaf,'Inside   /   '+leaf['riser'],[('Flood strip',a,0),('End clips',g,0)])
 l=practical(c,leaf,'Service   /   '+leaf['riser'],(u,.098,2.177),(u+side*.47,.954,1.323),0.,(1.,.92,.805),.496,.019,139)
 drive(l.data,'energy',args,'4.1*'+expr)

