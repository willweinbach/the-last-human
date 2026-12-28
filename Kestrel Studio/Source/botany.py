"""Kestrel • fixed botanical meshes, dimensions in metres.
References   Oregon State Landscape Plants. Douglas fir, sword fern and red huckleberry.
All growth takes place in the plant's local space, independent of rendering.
"""
from weatherkit import *
Z=Vector((0,0,1))
def norm(a):return a/np.maximum(1e-9,np.linalg.norm(a,axis=1,keepdims=True))
def ones(a):return np.asarray(a,dtype=np.float32)
def comb(name,rays,seed,material,twig=None):
 """Round tapering leaders, alternate flattened blades with a bent tip and radially dispersed bases."""
 rng=np.random.default_rng(seed)
 qq=ones(rays);start=qq[:,0];offset=qq[:,1]-start
 length=np.linalg.norm(offset,axis=1,keepdims=True)
 count=np.clip((length[:,0]*728.+12).astype('i'),25,196)
 size=len(rays)
 direction=norm(offset)
 side=norm(np.cross(direction,ones((0,0,1))))
 up=norm(np.cross(side,direction))
 # Tapered, four-sided axis. Darker woody stem remains between all needles.
 turn=(np.arange(4,dtype='f')*(np.pi/2))[None,:,None]+rng.random((size,1,1),dtype='f')*.967
 vec=up[:,None,:]*np.cos(turn)+side[:,None,:]*np.sin(turn)
 diam=np.clip(.00047+length*.004,.00071,.00168)[:,None,:]
 stem=np.concatenate((start[:,None,:]+vec*diam,(start+offset)[:,None,:]+vec*diam*.299),axis=1)
 # Winding of up->side is positive along the growth tangent.
 sfaces=np.array([[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7],[0,3,2],[0,2,1],[4,5,6],[4,6,7]],dtype='i')
 faces=sfaces[None,:,:]+8*np.arange(size,dtype='i')[:,None,None]
 idx=np.repeat(np.arange(size,dtype='i'),count)
 n=len(idx);order=np.arange(n,dtype='i')-(np.cumsum(count)-count)[idx]
 rg=lambda a,b: (a+(b-a)*rng.random((n,1),dtype='f'))
 t=(order[:,None]+rg(.01,.9))/count[idx,None]
 t=ones(.036+.961*t)
 base=start[idx]+offset[idx]*t
 glow=rng.uniform(-.31,.489,size)[idx,None]
 az=ones(glow+rg(-1.04,1.15))
 h=ones((order[:,None]%2)*2-1)
 radial=side[idx]*h*np.cos(az)+up[idx]*np.sin(az)
 f=rg(.15,.64)+t**3*.311
 leading=norm(direction[idx]*f+radial*(1.094-.526*f))
 wide=norm(np.cross(leading,up[idx]+side[idx]*rg(-.482,.482)))
 depth=norm(np.cross(wide,leading))
 span=rg(.0192,.0317)*(1.034-.156*t)
 bias=ones(rng.uniform(.881,1.291,size)[idx,None])
 tip=base+leading*span*bias
 w=wide*rg(.00083,.00137)*bias
 mid=base+(tip-base)*rg(.521,.733)+depth*rg(-.00153,.00142)
 # Lenticular two-stage needle. Thickness changes along growth. The midrib
 # rolls onto both sides at the tip and enters the bark at the base.
 ridge=depth*rg(.000178,.000311)
 center=base*.437+mid*.563;cap=mid*.231+tip*.769
 vert=np.stack([base,center-w*.89,center+ridge,center+w*.926,center-ridge*.784,
                  cap-w*.686,cap+ridge*.782,cap+w*.631,cap-ridge*.584,tip],axis=1)
 tri=[]
 for j in range(1,5):
  nxt=j%4+1
  tri.extend([(0,nxt,j),(j,nxt,nxt+4),(j,nxt+4,j+4),(j+4,nxt+4,9)])
 tri=np.asarray(tri,'i')
 fn=tri[None,:,:]+8*size+10*np.arange(n,dtype='i')[:,None,None]
 V=np.concatenate([stem.reshape(-1,3),vert.reshape(-1,3)]).astype('f',copy=False)
 F=np.concatenate([faces.reshape(-1,3),fn.reshape(-1,3)]).astype('i',copy=False)
 if twig:
  core=[]
  for face in twig.F:
   for j in range(1,len(face)-1):core.append((face[0],face[j],face[j+1]))
  F=np.vstack([F,np.asarray(core,'i')+len(V)])
  V=np.vstack([V,np.asarray(twig.V,'f')])
 d=D.meshes.new(name)
 d.vertices.add(len(V));d.vertices.foreach_set('co',V.ravel())
 d.loops.add(F.size);d.loops.foreach_set('vertex_index',F.ravel())
 d.polygons.add(len(F));d.polygons.foreach_set('loop_start',np.arange(len(F),dtype='i')*3)
 d.materials.append(W('bark'));d.materials.append(material);d.materials.append(W('moss'))
 color=np.zeros(len(F),'i');light=(t[:,0]>.778)&(rng.random((n,),dtype='f')>.27)
 color[size*12:size*12+16*n]=np.repeat(light.astype('i')+1,16)
 d.polygons.foreach_set('material_index',color)
 d.polygons.foreach_set('use_smooth',np.ones(len(F),'?'))
 d.update(calc_edges=True)
 d['leader_count']=size;d['needle_count']=n
 print(name,size,'leaders',n,'needles',len(F),'triangles',flush=True)
 return d

def finish():
 for key,weight in [('fir',.133),('moss',.169),('fern',.233)]:
  m=W(key)
  if m.get('botany'):continue
  m['botany']='Cuticle and diffuse transmission'
  tree=m.node_tree;p=bsdf(m)
  out=next(v for v in tree.nodes if v.type=='OUTPUT_MATERIAL')
  p.inputs['Coat Weight'].default_value=.245 if key=='fern' else .156
  p.inputs['Coat Roughness'].default_value=.184 if key=='fern' else .213
  for n in tree.nodes:
   if n.type=='BUMP':
    n.inputs['Strength'].default_value=.108
    n.inputs['Distance'].default_value=.00011 if key=='fern' else .000036
  scatter=tree.nodes.new('ShaderNodeBsdfTranslucent');scatter.location=(501,-398)
  scatter.label='Light through the leaf'
  mix=tree.nodes.new('ShaderNodeMixShader');mix.location=(806,109);out.location=(1030,106)
  if p.inputs[0].is_linked:tree.links.new(p.inputs[0].links[0].from_socket,scatter.inputs[0])
  else:scatter.inputs[0].default_value=(.031,.123,.023,1)
  mix.inputs[0].default_value=weight
  tree.links.new(p.outputs[0],mix.inputs[1]);tree.links.new(scatter.outputs[0],mix.inputs[2]);tree.links.new(mix.outputs[0],out.inputs[0])
 
def leaflet(a,base,axis,width,normal,roll,m,rng,frond=False):
 # A raised central fold, convex inserted base, recurved tip and serrations. 
 across=normal.cross(axis).normalized()
 length=axis.length
 if across.length<.01:return
 normal=axis.cross(across).normalized()
 startfaces=len(a.F);back=[];gauge=.000163 if frond else .000216
 rise=normal*width*rng.uniform(.29,1.41)
 bend=across*width*rng.uniform(-.341,.591)
 N=13 if frond else 7;off=len(a.V)
 for k in range(N):
  t=k/N
  s=width*(.128+.913*max(0,sin(pi*(.041+.959*t**.8)))**.64)*(1.08-.39*t if frond else 1.)
  swing=Quaternion(axis.normalized(),roll*(t-.27));e1=swing@across;e2=swing@normal
  q=base+axis*t+rise*t*(1.-t)*2.+bend*t*t
  x=1. if not frond else (1.091 if k%2 else .895)
  if not k:x=.192
  l=e1*(s*x);low=e2*(s*.215)
  a.V.extend([q-l-low,q,q+l+e1*(s*.669 if k==2 and frond else 0)-low*.774])
  back.extend([a.V[-3]-e2*(gauge*.607),a.V[-2]-e2*(gauge*2.189),a.V[-1]-e2*(gauge*.617)])
  if k:
   j=off+(k-1)*3
   a.face((j,j+3,j+4,j+1),m,smooth=True)
   a.face((j+1,j+4,j+5,j+2),m,smooth=True)
 tip=base+axis+bend-normal*width*.111;last=len(a.V)
 a.V.append(tip)
 a.face((last-3,last,last-2),m);a.face((last-2,last,last-1),m)
 # Distinct folded lower cuticle, centre vein and thin rolled lip.
 back.append(tip-e2*(gauge*.48));delta=len(back)
 a.V.extend(back)
 perimeter={}
 for f in a.F[startfaces:]:
  a.face(tuple(t+delta for t in reversed(f)),m,smooth=True)
  for i,j in zip(f,(*f[1:],f[0])):
   if (j,i) in perimeter:del perimeter[(j,i)]
   else:perimeter[i,j]=True
 for i,j in perimeter:a.face((j,i,i+delta,j+delta),m,smooth=True)
 from winter import foliate
 foliate(a,off,startfaces,N,delta,width)
def spread(k):
 from vegetation import twig
 a=Batch();rng=random.Random(3194+k*719)
 vine=bool(k%2)
 from winter import cuticle
 green=cuticle('fern');pale=cuticle('moss');bark=W('bark')
 for idx in range(16 if vine else 22):
  ang=idx*2.398+rng.uniform(-.18,.22);r=Vector((cos(ang),sin(ang),0));u=Z.cross(r)
  tilt=rng.uniform(.34,1.23);length=rng.uniform(.618,1.243)
  p=r*rng.uniform(.008,.077)-Z*.054
  if not vine:
   # Overlapping rosette. Lower fronds arch gracefully towards the surface.
   h=(1.183-.46*tilt)*length
   def axis(t):
    return p+r*(.726*length*tilt*t**1.69)+Z*(h*(1.424*t-.88*tilt*t*t))+u*.047*sin(4.17*t)
   steps=19
   for j in range(steps):
    t=j/steps
    twig(a,axis(t),axis((j+1)/steps),.00335-.00267*t,.00326-.00267*t,W('moss'),7)
   twist=rng.uniform(-.58,.74)
   for j in range(63):
    t=.21+.78*(j+rng.uniform(.05,.66))/63;v=(t-.21)/.78
    point=axis(t);vector=(axis(t+.006)-axis(t-.006)).normalized()
    radial=Quaternion(vector,twist*(t-.41))@u;side=(-1 if j%2 else 1)
    length1=(.097-.065*v**1.925)*rng.uniform(.815,1.102)*length
    leaf=(side*radial+vector*(.339+.322*t+.387*v**4)-Z*rng.uniform(-.213,.242)).normalized()
    orientation=radial.cross(vector).normalized()
    if orientation.z<0:orientation.negate()
    leaflet(a,point,leaf*length1,.00821*length*(1.-.66*v*v),orientation,rng.uniform(-.46,.37),green if rng.random()>.082 else pale,rng,True)
   leaflet(a,axis(.986),vector*.047,.004,orientation,.11,green,rng,True)
  else:
   # Young huckleberry on a succession of angled laterals.
   L=length*rng.uniform(.63,1.157)
   def main(t):return p+r*(.52*tilt*L*t**1.374)+Z*L*t+u*.034*sin(5.12*t)
   for j in range(8):
    twig(a,main(j/8),main((j+1)/8),.0051-.0043*j/8,.0047-.0043*j/8,bark if j<4 else pale,6)
   for j in range(13):
    h=(j+rng.uniform(.01,.816))/13
    t=.191+.782*h;side=(-1)**j;point=main(t)
    delta=(r*.273+u*side+Z*rng.uniform(.14,.97)).normalized()*(.264-.119*h)*L
    mid=point+delta*.61-Z*.011;tip=point+delta
    twig(a,point,mid,.00137,.000927,pale,5);twig(a,mid,tip,.000983,.00042,pale,5)
    perp=delta.cross(Z).normalized()
    for n in range(11):
     root=(point.lerp(mid,(n+.136)/6.) if n<6 else mid.lerp(tip,(n-6+.237)/5.))
     s=1 if n%2 else -1
     shoot=(perp*s+delta.normalized()*.664+Z*rng.uniform(-.389,.461)).normalized()
     base=root+shoot*.003
     twig(a,root,base,.00056,.00026,pale,4)
     w=rng.uniform(.016,.032)
     leaflet(a,base,shoot*w,w*.304,(Z+perp*rng.uniform(-.493,.618)).normalized(),rng.uniform(-.64,.56),green if n<8 else pale,rng)
 return a.make(('Vaccinium   /   ' if vine else 'Polystichum   /   ')+str(k))

