"""Branch architecture for the ridgeline. Editable growth axes drive local-space boughs.
The eight complete samples are reused throughout the watershed. No point or object in the
canopy depends on a camera, screen scale or projected distance.
"""
from weatherkit import *
import botany
from vegetation import twig
Z=Vector((0,0,1));X=Vector((1,0,0))
def stem(a,path,rad,finish,n=9):
 base=len(a.V)
 for i,p in enumerate(path):
  axis=(path[min(len(path)-1,i+1)]-path[max(0,i-1)]).normalized()
  ort=axis.cross(Z if abs(axis.z)<.947 else X).normalized()
  high=axis.cross(ort)
  o=base+n*i
  for j in range(n):
   phi=2*pi*j/n
   a.V.append(p+rad[i]*(ort*cos(phi)+high*sin(phi)))
  if i:
   for j in range(n):
    k=(j+1)%n;a.face((o-n+j,o-n+k,o+k,o+j),finish,smooth=True)
 a.face(tuple(reversed(range(base,base+n))),finish);a.face(tuple(range(o,o+n)),finish)
def unit(i,span,hang,curve):
 rng=random.Random(61421+i*307);rand=rng.uniform
 e=Batch();ends=[];guide=Batch()
 pitch=rand(-.076,.049)
 def main(t):
  return Vector((t,curve*t*t+.012*sin(t*6),pitch*t-hang*t*(1.-t)*4+.008*sin(t*4.634)))*span
 stem(e,[main(j/15) for j in range(16)],[.00138+.01*span*(1-j/15)**1.187 for j in range(16)],W('bark'),13)
 stem(guide,[main(j/5) for j in range(6)],[.004+span*.025*(1-j/5) for j in range(6)],W('bark'),4)
 N=round(span*4.9)+4
 for j in range(N):
  for sign in sides:
   t=(j+rand(.092,.813))/N
   if t<.141 and rng.random()<.47:continue
   length=span*rand(.145,.33)*(.97-.696*t)
   group=main(t)
   tangent=(main(t+.002)-main(t-.002)).normalized()
   sweep=sign*Z.cross(tangent).normalized()
   tip=group+length*(sweep+tangent*rand(.38,1.78)+Z*rand(-.48,.239))
   k=rand(.012,.202)
   def branch(t):return group.lerp(tip,t)-Z*(length*k*4*t*(1-t))
   stem(e,[branch(n/5) for n in range(6)],[.00114+(.003+length*.00537)*(1-n/5) for n in range(6)],W('bark'),8)
   stem(guide,[branch(n/2) for n in range(3)],[.025,length*.317+.032,.031],W('fir') if j%3 else W('moss'),3)
   ort=Z.cross(tip-group).normalized();axis=(tip-group).normalized()
   M=max(5,min(16,round(6.3+(tip-group).length*7.3)))
   for l in range(M):
    t1=(l+rand(.046,.994))/M
    p=branch(t1);side=ort*(-1 if l%2 else 1)
    axial=(branch(t1+.001)-branch(t1-.001)).normalized()
    H=(.071+.206*(1.-t1*.613))*rand(.53,1.244)*min(1.,.51+.465*length)
    travel=(axial*rand(.468,1.441)+side*rand(.38,1.163)+Z*rand(-1.291,.553)).normalized()*H
    q=p+travel;ends.append((tuple(p),tuple(q)))
    # Subordinate lateral twigs increase both depth and clustering within the spray.
    if H>.09:
     num=3 if H>.146 else 2
     for g in range(num):
      tt=rand(.15,.35)+g*.234
      spur=p.lerp(q,tt)
      spurdir=(travel.normalized()*.58+side*(.69 if g%2 else -.66)+Z*rand(-.786,.401)).normalized()
      ends.append((tuple(spur),tuple(spur+spurdir*H*rand(.386,.684))))
   ends.append((tuple(tip),tuple(tip+axis*rand(.108,.197)+Z*rand(.016,.072))))
 d=botany.comb('Bough   /   '+str(i+1),ends,68934+i,W('fir'),e)
 d['axial_length']=span
 return d,guide.make('Viewport   /   armature '+str(i+1))
bounds=[]
types=[(2.94,.12,.129),(2.78,.097,-.16),(2.72,.064,.048),(1.934,.084,.18),(1.734,.129,-.149),(1.157,.047,.071),(.696,.024,-.138),(.397,.027,.163)]
def program(c):
 library=col('13.7   |   Branch library',c)
 guides=col('13.8   |   Bough studies   •   viewport',c)
 bounds.clear()
 for i,(distance,slope,curve) in enumerate(types):
  data,test=unit(i,distance,slope,curve)
  guide=link(guides,'Drafting   /   Branch %02d'%(i+1),test);guide['nursery']='Guide'
  guide['viewport_only']='Inspection silhouette only. Always bypassed by the render graph.'
  pts=np.empty((len(data.vertices),3),np.float32)
  data.vertices.foreach_get('co',pts.ravel())
  import itertools
  bounds.append([Vector(q) for q in itertools.product(*zip(pts.min(0),pts.max(0)))])
  obj=link(library,'Pseudotsuga   /   Branch %02d'%(i+1),data)
  obj['nursery']='Full'
 for f in (guides,library):f.hide_render=True;f.hide_viewport=True
 ng=D.node_groups.new('13   |   Fir architecture   •   radial growth','GeometryNodeTree')
 for side in ['INPUT','OUTPUT']:ng.interface.new_socket(name='Geometry',in_out=side,socket_type='NodeSocketGeometry')
 toggle=ng.interface.new_socket(name='Needles in viewport',in_out='INPUT',socket_type='NodeSocketBool')
 toggle.default_value=False;toggle.description='Show the individual needles and spur shoots in the viewport. All needles appear on every final render.'
 def node(kind,label,x,y):
  n=ng.nodes.new(kind);n.label=label;n.location=(x,y);n.width=192;return n
 source=node('NodeGroupInput','Growth axis',-1260,730)
 test=node('GeometryNodeIsViewport','Editing context',-1250,563)
 inv=node('FunctionNodeBooleanMath','Draft allowed',-984,711);inv.operation='NOT'
 conjunction=node('FunctionNodeBooleanMath','Draft view only',-709,581);conjunction.operation='AND'
 switch=node('GeometryNodeSwitch','Drawing or full branch',-342,464);switch.input_type='GEOMETRY'
 link1=ng.links.new
 link1(source.outputs[1],inv.inputs[0]);link1(inv.outputs[0],conjunction.inputs[0]);link1(test.outputs[0],conjunction.inputs[1]);link1(conjunction.outputs[0],switch.inputs['Switch'])
 for j,f in enumerate([library,guides]):
  v=node('GeometryNodeCollectionInfo',['Complete foliage','Field silhouettes'][j],-708,376-j*356)
  v.inputs['Collection'].default_value=f;v.inputs['Separate Children'].default_value=True;v.inputs['Reset Children'].default_value=True
  link1(v.outputs[0],switch.inputs[['False','True'][j]])
 inst=node('GeometryNodeInstanceOnPoints','Whorls',56,351);inst.inputs['Pick Instance'].default_value=True
 dest=node('NodeGroupOutput','Canopy',374,350)
 link1=ng.links.new
 link1(source.outputs[0],inst.inputs['Points']);link1(switch.outputs[0],inst.inputs['Instance'])
 for i,(name,socket,ty) in enumerate([('specimen','Instance Index','INT'),('bearing','Rotation','FLOAT_VECTOR'),('growth','Scale','FLOAT_VECTOR')]):
  k=node('GeometryNodeInputNamedAttribute',name.capitalize(),-304,52-210*i)
  k.data_type=ty;k.inputs['Name'].default_value=name;link1(k.outputs[0],inst.inputs[socket])
 link1(inst.outputs[0],dest.inputs[0])
 return ng
def branch_lattice(name,items,boxset=None):
 # Each measurement is a node on a continuous editable growth axis inside the trunk.
 data=D.meshes.new(name)
 points=[tuple(p[0]) for p in items]
 data.from_pydata(points,[(i,i+1) for i in range(len(items)-1)],[])
 for j,(label,typ) in enumerate([('specimen','INT'),('bearing','FLOAT_VECTOR'),('growth','FLOAT_VECTOR')],1):
  var=data.attributes.new(label,typ,'POINT')
  var.data.foreach_set('value' if typ=='INT' else 'vector',np.asarray([v[j] for v in items],'i' if typ=='INT' else 'f').ravel())
 data.update()
 # Object.bound_box on a GN control spine can exclude the rendered instances.
 target=boxset if boxset is not None else bounds
 extent=[]
 for root,k,rotation,stretch in items:
  M=Euler(rotation).to_matrix()@Matrix.Diagonal(Vector(stretch))
  extent.extend([tuple(root+M@b) for b in target[k]])
 extent=np.asarray(extent)
 data['crown_bounds']=np.r_[extent.min(0),extent.max(0)].tolist()
 return data
def tree(k,base):
 rng=random.Random(43127+881*k);rand=rng.uniform
 bark=Batch();deep=[];gold=[]
 r0=rand(.214,.335);start=rand(1.76,3.86);sway=rand(-.397,.497)
 def center(z):return Vector((.048*sin(z*.679)+sway*(z/20)**2,.026*sin(1.643*z+1.)-.082*z/20,z))
 def radius(z):return .0061+r0*(max(0,1-z/20)**.881)*(1+.56*exp(-2.673*z))
 import bole
 limit=bole.trunk(bark,k,base,center,radius,r0,rand)
 rim=bole.mantle(bark,limit)
 for j in range(29):
  z=rand(.747,start+.297);theta=j*2.399;rad=Vector((cos(theta),sin(theta),0));b0=center(z)
  extent=rand(.025,.136);r=rand(.008,.029)
  bole.twig(bark,rim,b0,rad,extent,r,rand(-.084,.066),k*29+j)
 rows=43+rng.randrange(5);spread=rand(2.936,3.498)
 for j in range(rows):
  z=start+(20.076-start)*(j/rows)**.983
  fraction=(j+.21)/rows
  wid=(.693+.392*sin(fraction**.579*pi))*(1-fraction)**.67
  N=rng.randint(5,8)
  for i in range(N):
   if j<7 and rng.random()<.269:continue
   height=z+rand(-.161,.16)*(1.-fraction*.769)+i*.0132
   angle=j*2.39996+2*pi*i/N+rand(-.337,.371)
   L=spread*wid*rand(.771,1.246)
   pitch=rand(-.222,.053)+.515*fraction**3.191
   if j==rows-1:pitch+=.282
   typ=rng.randrange(3) if L>2.352 else rng.choice([3,4]) if L>1.446 else 5 if L>.889 else 6 if L>.515 else 7
   sz=L/types[typ][0]
   origin=center(height)
   side=deep if (i+2*j)%3 else gold
   side.append((origin,typ,(rand(-.561,.362),-pitch,angle),(sz,rand(.771,1.243)*sz**.721,rand(.836,1.253)*sz**.602)))
 prefix='Fir   /   '+str(k)+'   •   '
 return [bole.dress(bark,prefix+'bark and leaders',limit),branch_lattice(prefix+'shaded growth',deep),branch_lattice(prefix+'sun tips',gold)]
def place(o,ng,part):
 if part:
  mod=o.modifiers.new('Form   /   native boughs','NODES');mod.node_group=ng
  o['bough_count']=len(o.data.vertices)

