"""Moulded covers, valance tooling and localised rain beads at the service vehicle."""
from weatherkit import *
class Draw(Batch):
 def plate(self,x,y,z,w,d,h,m,r=.004,ch=.0008,n=3,axis='y',front=None,uv=None,rot=None):
  if min(w,d,h)<.011 or max(w,d,h)<.103 or front or not ch:
   return super().plate(x,y,z,w,d,h,m,r,ch,n,axis,front,uv,rot)
  if axis=='z':a,b0,t=w/2,d/2,h/2
  elif axis=='x':a,b0,t=d/2,h/2,w/2
  else:a,b0,t=w/2,h/2,d/2
  r=min(a*.997,b0*.997,r);ch=min(t*.965,r*.973,ch);n=max(11,n)
  pts=[(u*(a-r),v*(b0-r),cos((i+k/n)*pi*.5),sin((i+k/n)*pi*.5)) for i,(u,v) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for k in range(n+1)]
  N=len(pts);num=6
  rings=[(-t+ch-ch*cos(k*pi*.5/num),r-ch+ch*sin(k*pi*.5/num)) for k in range(num+1)]
  rings+= [(-z0,r0) for z0,r0 in reversed(rings)]
  for j,(dep,rad) in enumerate(rings):
   off=len(self.V)
   for u0,v0,c,d in pts:
    u=u0+rad*c;v=v0+rad*d
    q=(u,v,dep) if axis=='z' else (dep,u,v) if axis=='x' else (u,-dep,v)
    if rot is not None:q=rot@Vector(q)
    self.V.append((x+q[0],y+q[1],z+q[2]))
   if not j:self.face(tuple(reversed(range(off,off+N))),m);continue
   for k in range(N):
    b=(k+1)%N
    self.face((off-N+k,off-N+b,off+b,off+k),m,smooth=True)
  self.face(tuple(range(off,off+N)),m)
def surround(a,section,x0,R,yend,front,y0,m):
 # The cross-section is developed along the neutral line of a wraparound bumper.
 # Decreasing Y at the two ends, increasing X across the nose. Positive offsets point out.
 path=[(-x0-R+(j/12-1)**2*.006,y0+(yend-y0)*j/12,-1,0) for j in range(12)]
 for i in range(25):
  u=i*pi/48
  path.append((-x0-R*cos(u),yend+R*sin(u),-cos(u),sin(u)))
 for x in np.linspace(-x0,0,37)[1:]:
  j=(x+x0)/x0
  path.append((x,yend+R+front*.5*(1-cos(j*pi)),-front*.5*pi*sin(j*pi)/x0,1))
 path+=[(-x,y,-u,v) for x,y,u,v in reversed(path[:-1])]
 start=len(a.V);N=len(section)
 for i,(x,y,dx,dy) in enumerate(path):
  for d,z in section:a.V.append((x+d*dx,y+d*dy,z))
  k=start+i*N
  if i:
   for j in range(N):
    j1=(j+1)%N
    a.face((k-N+j,k-N+j1,k+j1,k+j),m,smooth=True)
 a.face(tuple(reversed(range(start,start+N))),m)
 a.face(tuple(range(k,k+N)),m)
def bumper(t,hood,guard,body):
 bumper=mat('16  |  Valance   •   graphite TPO',(.043,.053,.06),.461,.039,.199,stock='abs',span=.273,bump=.000095,fine=True,amp=.187,variation=.104)
 surround(t,[(-.094,.353),(-.041,.353),(-.022,.36),(-.008,.374),(-.003,.39),(.002,.414),(.005,.532),(.004,.559),(.002,.575),(.015,.59),(.02,.608),(.021,.638),(.02,.657),(.018,.663),(.009,.675),(-.007,.682),(-.035,.685),(-.096,.685)],.691,.25,2.595,.016,2.165,bumper)
 surround(t,[(-.043,.346),(-.022,.33),(-.012,.329),(-.003,.336),(.002,.353),(.003,.369),(-.003,.377),(-.031,.389),(-.056,.39)],.691,.245,2.594,.016,2.185,rub)
 surround(hood,[(-.076,.671),(-.027,.671),(-.014,.674),(-.008,.68),(-.005,.69),(-.004,.712),(-.006,.759),(-.009,.778),(-.013,.798),(-.022,.814),(-.034,.822),(-.048,.824),(-.092,.824)],.712,.241,2.562,.021,2.192,body)
 surround(hood,[(-.035,.679),(-.007,.68),(-.001,.683),(-.001,.689),(-.01,.69),(-.024,.69)],.711,.245,2.573,.022,2.185,gasket)
 surround(t,[(-.014,.568),(.005,.565),(.008,.567),(.009,.57),(.007,.574),(-.009,.576)],.691,.25,2.595,.016,2.169,iron)
 for side in sides:
  # Removable fog-light cheeks with deep dark seals, integrated beading and a return toward each wheel.
  t.plate(side*.74,2.825,.484,.241,.095,.201,bumper,.066,.028)
  t.plate(side*.74,2.851,.487,.216,.052,.197,gasket,.066,.019)
  guard.plate(side*.936,2.293,.522,.042,.177,.031,key,.014,.007,axis='x')
  guard.plate(side*.956,2.287,.521,.009,.142,.017,W('sodiumLens'),.007,.003,axis='x')
  for j in range(19):guard.box(side*.962,2.23+j*.0064,.521,.0019,.00116,.012,W('hazard'))
 # Return behind perforated lower radiator housing.
 t.plate(0,2.849,.46,1.305,.065,.149,black,.049,.016)
 t.plate(0,2.867,.463,1.251,.041,.128,iron,.043,.014)
 t.plate(0,2.89,.461,1.196,.006,.118,black,.027,.002,n=9)
def fascia(c,base,body,half,roofpos,h):
 # Fine flocked lip follows the hood perimeter into the shut line between the lamps.
 trim=Batch();vent=Batch()
 line=[(x,2.736,roofpos(x,2.736)+.00047) for x in np.linspace(-.525,.525,105)]
 loom(c,'Bonnet   /   front return',[line],gasket,.00293,parent=base)
 for sd in sides:
  # Set the ultrasonic sensor into the corner with its head normal to the moulding.
  theta=.717;N=Vector((sd*sin(theta),cos(theta),0));o=Vector((sd*.691,2.595,.587))+N*.2618
  trim.profile(o,[(-.016,.013),(.0004,.013),(.00175,.012),(.00191,.0091),(.00054,.0084),(.0007,.0077),(.00154,.0073)],rub,'z',28,head=bumperMat(),rot=N.to_track_quat('Z','Y').to_matrix())
  # Two graduated reveals at the jambs. Profile around the front wheel.
  def pos(y,z):
   return (sd*(half(y)+np.interp(z,[.398,.433,.488,.813,.96,1.299,1.359],[-.047,-.017,.001,.002,-.003,-.016,-.022])+.002),y,z)
  sidepaths=[]
  sidepaths.append([pos(.52-.031*((1.323-z)/.858)**2,z) for z in np.linspace(1.322,.469,29)])
  yr=1.935;sidepaths.append([pos(yr-.021*sin(pi*t),1.321-.537*t) for t in np.linspace(0,1,19)])
  sidepaths.append([pos(y,.47) for y in np.linspace(.488,1.207,25)])
  for y in [-1.678,1.675]:
   pts=[];pts2=[]
   for t in np.linspace(0,pi,69):
    yy=y-.469*cos(t);zz=.409+.472*sin(t)
    pts.append((sd*(half(yy)+.004),yy,zz));pts2.append((sd*(half(yy)+.009),yy,zz+.005))
   sidepaths.append(pts2)
   loom(c,'Wheel opening   /   rolled arch seat',[pts],bumperMat(),.014,parent=base)
  loom(c,'Cabin   /   sealed joint',sidepaths,gasket,.00324,parent=base)
  # Towing recess with lip.
  trim.plate(sd*.653,2.87,.62,.069,.011,.034,ironwork,.012,.0032,n=9)
  trim.plate(sd*.653,2.877,.62,.06,.005,.026,lap,.01,.002,n=7)
  trim.cyl(sd*.653,2.881,.622,.004,.006,al,'y',16,.00061)
 # Recessed fleet badge fixed to the top grille rib.
 trim.plate(0,2.908,1.043,.139,.016,.057,iron,.015,.004,9)
 trim.plate(0,2.918,1.043,.133,.006,.052,inox,.013,.002,8)
 trim.plate(0,2.922,1.043,.127,.004,.046,lap,.012,.0015,8)
 lettering(c,'07    /    SVC',(0,2.92415,1.043),.019,label,1,(pi/2,0,pi),parent=base,thick=.00045,width=.114)
 trim.emit(c,'Moulding   /   fleet trim',parent=base)
def bumperMat():return D.materials['16  |  Valance   •   graphite TPO']
def droplets(c,base,wind,roof,windows):
 # Water beads follow the curved glass. Keep the swept regions clear.
 water=mat('16  |  Rain beads',(.928,.957,.973),.067,.0,.05,0,1.333,.997)
 # Closed water geometry with straight-through visibility for incident shadow rays.
 t=water.node_tree;n=t.nodes.new;L=t.links.new;bp=bsdf(water)
 ray=n('ShaderNodeLightPath');ray.location=(127,-250)
 tr=n('ShaderNodeBsdfTransparent');tr.inputs[0].default_value=(.943,.972,.982,1);tr.location=(376,-221)
 m=n('ShaderNodeMixShader');m.location=(657,111)
 out=next(q for q in t.nodes if q.type=='OUTPUT_MATERIAL');out.location=(892,87)
 L(ray.outputs['Is Shadow Ray'],m.inputs[0]);L(bp.outputs[0],m.inputs[1]);L(tr.outputs[0],m.inputs[2]);L(m.outputs[0],out.inputs[0])
 from mathutils.bvhtree import BVHTree
 glass_index=BVHTree.FromPolygons(windows.V,windows.F)
 roof_index=BVHTree.FromObject(D.objects['Utility   /   pressed hood and roof'],b.context.evaluated_depsgraph_get(),deform=False,cage=False)
 R=random.Random(11841);n=12;a=Batch()
 def drop(pt,D1,D2,r,long=1):
  tangent=D1.normalized();N=D1.cross(D2).normalized()
  if N.z<0:N=-N
  v=N.cross(tangent)
  base=len(a.V)
  for j,(z,w) in enumerate([(-.11,.81),(.16,.89),(.32,.714),(.471,.449),(.539,.137)]):
   for k in range(n):
    ang=2*pi*k/n
    a.V.append(tuple(pt+r*(N*z+tangent*(cos(ang)*w)+v*(sin(ang)*w*long))))
   if j:
    for k in range(n):
     m=base+n*(j-1);q=(k+1)%n
     a.face((m+k,m+q,m+n+q,m+n+k),water,smooth=True)
  a.face(tuple(reversed(range(base,base+n))),water)
  a.face(tuple(range(base+4*n,base+5*n)),water,smooth=True)
 for j in range(3712):
  t=R.uniform(.014,.983);u=R.uniform(.019,.976)
  if t>.214 and .09<u<.853 and t<.906 and R.random()>.086:continue
  pt=wind(t,u);d1=wind(t,u+.001)-pt;d2=wind(t+.001,u)-pt
  q=glass_index.find_nearest(pt,.002)[0]
  if q is not None:drop(q,d1,d2,R.uniform(.00049,.00107)+.00134*R.random()**3.2,R.uniform(1,1.631))
 for j in range(1530):
  x=R.uniform(-.608,.608);y=R.uniform(2.262,2.729)
  def q(x,y):return Vector((x,y,roof(x,y)))
  pt=q(x,y)
  actual=roof_index.ray_cast(pt+Vector((0,0,.04)),Vector((0,0,-1)),.07)[0]
  if actual is not None:drop(actual,q(x+.001,y)-pt,q(x,y+.001)-pt,R.uniform(.00043,.00122)+.00068*R.random()**2)
 a.emit(c,'Weather   /   drops above sweep and on hood',parent=base)
