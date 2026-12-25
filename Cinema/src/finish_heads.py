def alter(skull,wh):
 # Slice the shells with defined engineering joints. Use a single continuous head in each. 
 bm=bmesh.new();bm.from_mesh(skull.data)
 def cut(p,n,clear=False):
  bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),dist=1e-6,plane_co=p,plane_no=n,clear_inner=clear)
 cut((0,0,-1.23),(0,0,1),True)
 if wh=='atlas':
  for z in [-1.02,-.83,-.542,-.297,-.247,-.026,.032,.246,.442,.504,.624,.723,.774,.83,.93,1.02]:
   cut((0,0,z),(.045,-.035,1))
 if wh=='ada':
  cut((0,0,-.57),(.06,-.39,1))
  cut((0,0,.46),(-.15,.18,1))
  cut((0,-.11,0),(.1,1,-.27))
 bm.to_mesh(skull.data);bm.free()
 if wh in ['eve','atlas','ada']:fracture(skull,wh)
def fracture(o,n):
 from scipy.spatial import cKDTree
 rnd=np.random.default_rng(904)
 m=o.data
 v=np.array([v.co[:] for v in m.vertices]);normal=np.array([v.normal[:] for v in m.vertices])
 points=[];faces=[];labels=[];mi=[];norms=[];slot={};anim=[]
 rand=rnd.random
 if n=='eve':
  centers=rnd.uniform([-.86,-.3,-1.3],[.86,1.3,1.2],(685,3))
  centers=np.concatenate([centers,[[.18,-1.,.27],[-.3,-.82,-.16],[.46,-.98,-.47],[-.25,-.64,.64],[.54,-.71,.58],[.11,-.5,-.9],[.71,-.48,-.03]]])
  tree=cKDTree(centers)
  # true internal boundaries follow nearest seed, cut large faces into smaller fragments
  label=tree.query(v)[1]
 def index(center,fi):
  x,y,z=center
  if n=='atlas':return np.searchsorted([-1.02,-.83,-.542,-.297,-.247,-.026,.032,.246,.442,.504,.624,.723,.774,.83,.93,1.02],z+.045*x-.035*y)
  if n=='ada':return 2*int(.06*x-.39*y+z<-.57)+int(-.15*x+.18*y+z>.46)+4*int(.1*x+y+.11-.27*z>0)
  if n=='eve':
   return np.bincount(label[fi]).argmax()
 ids=defaultdict(list);orig={}
 polys=[list(p.vertices) for p in m.polygons]
 if n=='eve':
  from voronoi import cut_near_cells
  v,normal,ids=cut_near_cells(v,normal,polys,centers)
 else:
  for face in polys:
   key_=int(index(np.mean(v[face],axis=0),face));ids[key_].append(face)
 for k,polygons in ids.items():
  ff=np.unique([a for l in polygons for a in l])
  cent=v[ff].mean(axis=0);x,y,z=cent
  if n=='atlas':
   delta=.012*(k-6)+.002*(k-7)**2
   rot=Matrix.Rotation(.005*sin(k*1.82)+(.094*sin(k*2.46) if k>8 or k in (3,5) else 0),3,'Z')
   dis=np.array([.048*sin(k*97) if k>6 else .012*cos(k),0,delta])
   grad=.018;sep=.994
   mat=2 if k in (5,10,14) else 0
   plus=np.array([.12*sin(k) if k>6 else .016*cos(k),.025*sin(k),delta*.62])
  elif n=='ada':
   rot=Matrix.Identity(3)
   dis=np.array([0,.01*int(k>=4),.009*(int(k%4==1)-int(k%4==2))])
   sep=.993
   mat=0 if k<4 else 2
   plus=np.array([0,.03*int(k>=4),.034*(int(k%4==1)-int(k%4==2))])
  else:
   f=max(0,min(1,(y+.03)*1.02+.17*(z>.52)))
   if z<-.82:f*=.35
   dis=np.array([x*rand(),(rand()**2.4)*2.6,rand()-.35])*f*.59
   if y>.79 and rand()>.65:continue
   rot=Euler(tuple((rand(3)-.5)*f*2)).to_matrix()
   sep=.986-.15*f**1.7
   if k>=685:sep=.985;rot=Matrix.Identity(3);dis=np.array([0.,0.,0.]);f=0
   mat=(2 if rand()>.48 else (3 if rand()>.86 else 1)) if rand()<f*.9 else 0
   plus=dis*(1+2*rand())+np.array([.42*(rand()-.5),.9*rand(),.55*(rand()-.5)])*f
  R=np.array(rot)
  translated=((v[ff]-cent)@R.T)*sep+cent+dis
  for idx,source in enumerate(ff):
   slot[source]=len(points);points.append(translated[idx]);norms.append(normal[source]@R.T);anim.append(plus)
  for poly in polygons:
   faces.append([slot[j] for j in poly]);mi.append(mat)
 new=mesh(n.upper()+'   /   Synthetic shell',points,faces,body,parent=root,smooth=True)
 for mat in [back,steel,red]:new.data.materials.append(mat)
 new.data.polygons.foreach_set('material_index',np.int32(mi))
 new.data.normals_split_custom_set_from_vertices(norms)
 # The shells are rigid bodies. Bake bevels and thickness once per shard,
 # then apply the translation to every new point using a named point attribute.
 # This keeps topology and motion vectors identical at both shutter samples.
 so=new.modifiers.new('Depth','SOLIDIFY');so.thickness=.019;so.offset=-1;so.material_offset_rim=1;so.material_offset=1;so.use_even_offset=False
 bevel(new,.0018,2)
 if n!='ada':
  field=new.data.attributes.new('ReleaseDelta','FLOAT_VECTOR','POINT')
  field.data.foreach_set('vector',np.asarray(anim,dtype=np.float32).ravel())
  b.context.view_layer.update()
  graph=b.context.evaluated_depsgraph_get()
  baked=b.data.meshes.new_from_object(new.evaluated_get(graph),preserve_all_data_layers=True,depsgraph=graph)
  keylen=3*len(baked.vertices)
  P=np.zeros(keylen,dtype=np.float32);D=np.zeros(keylen,dtype=np.float32)
  baked.vertices.foreach_get('co',P)
  baked.attributes['ReleaseDelta'].data.foreach_get('vector',D)
  assert np.isfinite(P).all() and np.isfinite(D).all()
  # Validate every edge is part of a rigid shard. Blended motion would tear it.
  edge=np.zeros(2*len(baked.edges),dtype=np.int32)
  baked.edges.foreach_get('vertices',edge)
  diff=np.max(np.abs(D.reshape(-1,3)[edge[::2]]-D.reshape(-1,3)[edge[1::2]]))
  print('rigid',n,len(baked.vertices),np.max(np.abs(D)),diff,flush=True)
  if diff>.00001:
   from scipy.sparse import csr_array
   from scipy.sparse.csgraph import connected_components
   N=keylen//3
   A=csr_array((np.ones(len(edge)//2),(edge[::2],edge[1::2])),shape=(N,N))
   pieces,indices=connected_components(A,directed=False)
   for k in range(pieces):
    ids=np.where(indices==k)[0]
    D.reshape(-1,3)[ids]=np.median(D.reshape(-1,3)[ids],axis=0)
  baked.attributes.remove(baked.attributes['ReleaseDelta'])
  new.modifiers.clear();new.data=baked;delta=P+D
 else:delta=np.float32(np.array(points)+np.array(anim)).ravel()
 new.shape_key_add(name='Rest')
 sk=new.shape_key_add(name='Release')
 sk.data.foreach_set('co',delta)
 key(sk,'value',1,.82);key(sk,'value',65,.05);key(sk,'value',145,.42)
 sk.slider_max=4;key(sk,'value',190,.025);key(sk,'value',285,2.5)
 b.data.objects.remove(o,do_unlink=True)
def cyl_mesh(name,x,y,z,r1,r2,h,m,parent=None,res=120):
 verts=[(x+R*cos(2*pi*j/res),y+R*sin(2*pi*j/res),z+d) for d,R in [(-h/2,r1),(h/2,r2)] for j in range(res)]
 faces=[(i,(i+1)%res,res+(i+1)%res,res+i) for i in range(res)]
 faces.extend([tuple(range(res-1,-1,-1)),tuple(range(res,res*2))])
 o=mesh(name,verts,faces,m,parent=parent)
 for k,p in enumerate(o.data.polygons):p.use_smooth=k<res
 bevel(o,.004)
 return o
def pedestal(n):
 y=.36
 for i,(z,r,h,mat) in enumerate([(-1.24,.65,.14,black),(-1.31,.64,.042,steel),(-1.35,.589,.04,back),(-1.388,.547,.048,steel),(-1.425,.52,.01,red),(-1.456,.503,.04,steel)]):
  cyl_mesh('Coupling',0,y,z,r,r+.006,h,mat,root)
 for k in range(3):
  num=[142,41,7][k];lines=[]
  for i in range(num):
   angle=i/num*pi*2;R=.5*random.random()**.37
   speed=random.uniform(.3,.95);off=random.uniform(.22,.6)
   path=[]
   for t in np.linspace(0,1,80):
    a=angle+t*speed;rad=R+t*t*off
    path.append((rad*cos(a)+sin(t*3)*t*.12,y+rad*sin(a)+t*t*1.3,-1.417-t*3.3))
   lines.append(path)
  curve('Nerves',lines,[black,steel,red][k],[.028,.018,.0085][k],root,2)
def pieces(n):
 # Separated recording strata, sheared clear of the sectioned profile.
 for group in range(3):
  V=[];F=[]
  for j in range([280,190,45][group]):
   x=random.uniform(-1.1,1.1);y=.5+random.random()**1.6*2.4;z=random.uniform(-1.4,1.36)
   y+=.245*cos(z*1.5)
   a=random.uniform(.008,.068)*(1.28 if group!=2 else .45)
   if n=='atlas':
    h=a*.13;d=a*random.uniform(1,4);z=round(z/.058)*.058
    vv=np.array([[a*i,d*j,h*k] for k in [-1,1] for j in [-1,1] for i in [-1,1]])
    ff=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]
   else:
    vv=np.array([[0,0,-a],[a,0,0],[-a,a*.64,a*.24],[a*.24,a*.22,a*1.1]])
    ff=[(0,2,1),(0,1,3),(1,2,3),(0,3,2)]
    vv=vv@np.array(Euler(tuple(random.uniform(-3,3) for _ in range(3))).to_matrix())
   F+=[tuple(i+len(V) for i in f) for f in ff];V.extend(vv+[x,y,z])
  ob=mesh('Dissolution',V,F,[steel,body,red][group],parent=root);bevel(ob,.001)
  for t,a in [(1,-.16),(145,.32),(190,.27),(296,1.6)]:
   key(ob,'rotation_euler',t,(.12*a,(-1 if group==0 else 1)*a,.15*a));key(ob,'location',t,(0,abs(a)*.47,a*.2))
