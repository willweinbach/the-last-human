"""Rain-soaked forest floor. Registered to the triangulated ground and graded road."""
from humus import *
from canopy import stem, branch_lattice
from botany import leaflet
import itertools
from collections import defaultdict
def tuftbed(f):
 r=random.Random(921+509*f);pick=r.uniform;a=Batch()
 h=pick(.091,.244)
 tuft(a,r,0,0,h,38,1)
 for j in range(4+f%4):
  t=j*2.4;d=pick(.13,.43)
  tuft(a,r,d*cos(t),d*sin(t),h*pick(.28,1.22),r.randrange(8,23),1)
 return a.make('Sedge   /   basal rosette '+str(f))
def old_mossbed(f):
 r=random.Random(6798+f*179);choose=r.uniform;a=Batch()
 from mathutils.noise import noise
 for j in range(8):
  rad=choose(.098,.261)
  theta=2.399*j
  ctr=Vector((cos(theta),sin(theta),0))*(choose(.149,.306) if j else 0)
  base=len(a.V);n=35;K=14
  seed=Vector((choose(-3.,8.),choose(3.,17.),choose(-3.,7.)))
  xx=choose(.581,1.64);yy=choose(.448,1.38);roll=axis(choose(-pi,pi))
  height=choose(.189,.438)
  m=clover(r.randrange(4));stemcolour=clover(r.randrange(4))
  def at(phi,t):
   u=Vector((cos(phi),sin(phi),0));v=u*t
   rim=1.+.416*noise(seed+u*1.762)+.102*noise(seed+u*4.68)
   h=(1.-1.061*t**1.82+.391*noise(seed+v*2.446)+.287*noise(v*7.893+seed)+.186*noise(seed+v*15.811))
   return ctr+(roll@Vector((v.x*xx,v.y*yy,0)))*rad*rim+Z*(h*height*rad-.012)
  a.V.append(at(0,0))
  for i in range(K+1):
   for k in range(n):
    x=k*2*pi/n
    p=at(x,min(1.,(i+1)/K))
    if i==K:p.z=-.126
    a.V.append(p)
    u=base+1+i*n+k;v=base+1+i*n+(k+1)%n
    if i==0:a.face((base,u,v),m,smooth=True)
    else:a.face((u-n,u,v,v-n),m,smooth=True)
  a.face(tuple(reversed(range(len(a.V)-n,len(a.V)))),m)
  # Partially collapsed leafy shoots extend just past the irregular surface.
  for l in range(163):
   phi=choose(0,2*pi);p=at(phi,sqrt(r.random())*.914)-Z*.0061
   axis1=Vector((cos(phi),sin(phi),0))
   slope=Z*choose(.007,.0163)+axis1*choose(.001,.0088)
   along=Z.cross(axis1)
   a.rod(p-slope*.187,p+slope,.00176,stemcolour if l%3 else m,4)
   if l%3==2:
    a.rod(p+slope*.3,p+slope*.91+along*.0061,.00148,m,4)
 return a.make('Forest   /   bryophyte '+str(f))
def litterbed(f):
 r=random.Random(69468+331*f);choose=r.uniform;a=Batch()
 m=dead((f+2)%5)
 # Needles still attached to a fallen spur. Each root is inserted into the woody leader.
 for i in range(2):
  ang=choose(.09,2*pi);u=Vector((cos(ang),sin(ang),0));v=Z.cross(u)
  arm=choose(.232,.392);pos=v*choose(-.113,.112)
  curve=choose(.011,.074)
  def root(x):return pos+u*((x-.5)*arm*1.859)+Z*(.019-.194*(x-.5)**2)+v*(curve*sin(3.15*x))
  stem(a,[root(n/10) for n in range(11)],[.00594-.000399*j for j in range(11)],W('bark'),9)
  for j in range(8):
   sign=1 if (j+i)%2 else -1
   start=root(.139+j*.094);tip=start+v*sign*choose(.043,.162)+u*choose(.031,.146)-Z*choose(.001,.021)
   stem(a,[start,start.lerp(tip,.36)+Z*.012,tip],[.00297,.0021,.00086],m,6)
   for k in range(27):
    s1=1 if k%2 else -1
    t=(k+choose(.02,.879))/28
    p=start.lerp(tip,t)+Z*(.012*min(t/.36,(1.-t)/.64))
    line=(u*s1+v*sign*choose(-.841,.961)+Z*choose(-.619,.861)).normalized()*choose(.012,.037)
    stem(a,[p,p+line*.41+Z*.00157,p+line],[.00034,.00093,.00031],dead(r.randrange(5)),3)
 # Folded detached leaves two or three centimetres wide.
 for j in range(23):
  q=Vector((choose(-.336,.314),choose(-.281,.313),-.007))
  ang=choose(-pi,pi);t=Vector((cos(ang),sin(ang),choose(.083,.341)))
  leaflet(a,q,t*choose(.032,.098),choose(.009,.025),Z,choose(-.871,1.182),dead(r.randrange(5)),r)
 return a.make('Forest   /   fallen twigs '+str(f))
def erratics(f):
 r=random.Random(2407+419*f);choose=r.uniform;a=Batch()
 # One embedded erratic per site. Neighbours are separate, much smaller clasts.
 R=choose(.154,.334)
 stone(a,r,0,0,.016,R,granite(f%5),38,26)
 for i in range(12):
  t=2.4*i;d=R+choose(.027,.24)
  stone(a,r,d*cos(t),d*sin(t),-.006,choose(.021,.078),granite(r.randrange(5)),16,10)
 return a.make('Forest   /   glacial float '+str(f))
def fall(f):
 r=random.Random(99861+f*451);choose=r.uniform;a=Batch()
 L=choose(1.28,2.076);radius=choose(.079,.167);curv=choose(.029,.091)
 # Two rotting ends turned earthwards.
 def axis1(t):return Vector((L*(t-.5),curv*sin(4*pi*t),radius*.6-1.046*(t-.521)**2))
 n=31
 stem(a,[axis1(j/n) for j in range(n+1)],[radius*(1.13-.531*j/n+.063*sin(531*j)) for j in range(n+1)],W('bark'),31)
 for j in range(16):
  t=choose(.119,.859);theta=j*2.38
  start=axis1(t);rad=Vector((.19,cos(theta),sin(theta)))
  tip=start+rad*choose(.146,.356)+Vector((.169,.017,-.048));d=choose(.014,.048)
  stem(a,[start,start.lerp(tip,.61),tip],[d,d*.63,d*.33],W('bark'),11)
 return a.make('Windfall   /   cedar '+str(f))
def scatter(c,origins,level,shrubs):
 from rainbed import mossbed
 from landscape import inverse, place, NORTH
 rng=random.Random(468017)
 lib=col('13.9   |   Floor specimens',c);bounds=[];masters=[]
 for fn,k in [(mossbed,4),(tuftbed,4),(erratics,4),(litterbed,4),(fall,3)]:
  for i in range(k):
   d=fn(i);tag=len(masters)
   o=link(lib,'%02d   /   '%tag+d.name,d);o['provenance']='Ground library'
   masters.append(o)
   co=np.empty((len(d.vertices),3),np.float32);d.vertices.foreach_get('co',co.ravel())
   bounds.append([Vector(q) for q in itertools.product(*zip(co.min(0),co.max(0)))])
 for d in shrubs:
  tag=len(masters);o=link(lib,'%02d   /   '%tag+d.name,d)
  o['provenance']='Ground library';masters.append(o)
  co=np.empty((len(d.vertices),3),np.float32);d.vertices.foreach_get('co',co.ravel())
  bounds.append([Vector(q) for q in itertools.product(*zip(co.min(0),co.max(0)))])
 lib.hide_render=True;lib.hide_viewport=True
 ng=D.node_groups.new('13   |   Slope succession   •   debris and bracken','GeometryNodeTree')
 for side in ['INPUT','OUTPUT']:ng.interface.new_socket(name='Geometry',in_out=side,socket_type='NodeSocketGeometry')
 toggle=ng.interface.new_socket(name='All patches in viewport',in_out='INPUT',socket_type='NodeSocketBool')
 toggle.default_value=False;toggle.description='Render includes every ground patch regardless of editor quality.'
 def node(kind,title,x,y):
  a=ng.nodes.new(kind);a.location=x,y;a.label=title;a.width=211;return a
 link1=ng.links.new
 source=node('NodeGroupInput','Surface samples',-1600,513)
 t=node('GeometryNodeCollectionInfo','Specimens',-509,323)
 t.inputs['Collection'].default_value=lib;t.inputs['Separate Children'].default_value=True;t.inputs['Reset Children'].default_value=True
 test=node('GeometryNodeIsViewport','In editor',-1613,311)
 inv=node('FunctionNodeBooleanMath','Reduced detail',-1366,267);inv.operation='NOT'
 conjunction=node('FunctionNodeBooleanMath','Draft preview',-1094,242);conjunction.operation='AND'
 clear=node('GeometryNodeDeleteGeometry','Leave one in eight for editing',-763,522);clear.domain='POINT'
 link1(source.outputs[1],inv.inputs[0]);link1(inv.outputs[0],conjunction.inputs[0]);link1(test.outputs[0],conjunction.inputs[1])
 link1(source.outputs[0],clear.inputs['Geometry'])
 attr=node('GeometryNodeInputNamedAttribute','Additional growth',-1382,-66);attr.data_type='BOOLEAN';attr.inputs['Name'].default_value='detail'
 test2=node('FunctionNodeBooleanMath','Reduce only while editing',-1072,-14);test2.operation='AND'
 link1(conjunction.outputs[0],test2.inputs[0]);link1(attr.outputs[0],test2.inputs[1]);link1(test2.outputs[0],clear.inputs['Selection'])
 inst=node('GeometryNodeInstanceOnPoints','Growth',71,425);inst.inputs['Pick Instance'].default_value=True
 dest=node('NodeGroupOutput','Floor',356,424)
 link1(clear.outputs[0],inst.inputs['Points']);link1(t.outputs[0],inst.inputs['Instance'])
 for i,(name,socket,ty) in enumerate([('specimen','Instance Index','INT'),('bearing','Rotation','FLOAT_VECTOR'),('growth','Scale','FLOAT_VECTOR')]):
  k=node('GeometryNodeInputNamedAttribute',name.capitalize(),-247,98-216*i)
  k.data_type=ty;k.inputs['Name'].default_value=name;link1(k.outputs[0],inst.inputs[socket])
 link1(inst.outputs[0],dest.inputs[0])
 banks=defaultdict(list);boulders=defaultdict(list);rocks=defaultdict(list)
 for x,y,scale in origins:boulders[int(x//2),int(y//2)].append((x,y,.321*scale))
 def attempt(x,y,f=None):
  d=max(-x-34.91,x-38.19,y-(48.41+NORTH),-y-40.61)
  if d<.19 or abs(x)>429 or y>138 or y< -477:return
  t,u=inverse(x,y)
  if t>25 and abs(u)<7.136:return
  if x>-34.91 and x<38.19 and -45.91<y<48.41+NORTH:return
  if f==None:f=rng.choices(range(5),weights=(22,38,8,30,2))[0]
  if f==4 and (d<1.6 or abs(u)<8.2):return
  idx=4*f+rng.randrange(4 if f!=4 else 3)
  size=rng.uniform(.671,1.421)
  if f==2:size*=rng.uniform(.528,1.236)
  radius=[.152,.034,.247,.077,.64][f]*size
  key=int(x//2),int(y//2)
  for i,j in itertools.product(range(key[0]-1,key[0]+2),range(key[1]-1,key[1]+2)):
   if any((a-x)**2+(b-y)**2<(radius+r)**2 for a,b,r in boulders.get((i,j),[])):return
  if f in (2,4):boulders[key].append((x,y,radius))
  yaw=rng.uniform(-pi,pi)
  rot=lean(x,y,yaw,level,.394 if f==4 else .176)
  p=Vector((x,y,level(x,y)-[.008,.007,.011,.001,.019][f]*size))
  ratio=(size,size*rng.uniform(.832,1.204),size*rng.uniform(.841,1.165))
  banks[math.floor(x/29),math.floor(y/29)].append((p,idx,tuple(rot),ratio))
 # Sheltered clusters attached to root collars and to sheltered rain banks.
 for x,y,scale in origins:
  for i in range(rng.randrange(19,41)):
   phi=rng.uniform(-pi,pi);radius=rng.uniform(.377,4.937)
   attempt(x+radius*cos(phi),y+radius*sin(phi))
 for j in range(13983):
  v=rng.random();a=(rng.random()**1.639)*14.7
  if v<.267:x,y=-35.12-a,rng.uniform(-46.,63.+NORTH)
  elif v<.452:x,y=38.52+a,rng.uniform(-38.,58.+NORTH)
  elif v<.767:x,y=rng.uniform(-38.,42.1),48.731+NORTH+a
  else:x,y=place(rng.uniform(42.,116.),rng.choice(sides)*(6.923+a))
  attempt(x,y)
 for j in range(4670):
  x=rng.uniform(-86,84);y=rng.uniform(-109,105)
  attempt(x,y)
 # Thin gullies in the far road cutting carry sedges where run-off collects.
 for j in range(4723):
  t=rng.uniform(87.,157.8);x,y=place(t,rng.choice(sides)*rng.uniform(6.794,16.387))
  if y>-203.47:attempt(x,y,rng.choices([0,1,2,3],weights=[15,38,29,18])[0])
 sub=col('13.10   |   Floor growth by area',c)
 for (x,y),items in sorted(banks.items()):
  center=Vector((x*29+14.5,y*29+14.5,0.))
  for j in range(0,len(items),1200):
   group=items[j:j+1200]
   local=[(p-center,i,rot,scale) for p,i,rot,scale in group]
   d=branch_lattice('Swale   /   %d %d'%(x,y),local,bounds)
   att=d.attributes.new('detail','BOOLEAN','POINT')
   att.data.foreach_set('value',(np.arange(len(local))%8!=0))
   o=link(sub,'Forest   /   %d • %d'%(x,y),d,center)
   mod=o.modifiers.new('Slope and growth','NODES');mod.node_group=ng;o['patch_count']=len(local)
 print('FOREST',len(masters),'tools',sum(len(q) for q in banks.values()),'instances',len(banks),'sectors',flush=True)
 return ng,bounds

