
from weatherkit import *
from groves import begin
Z=Vector((0,0,1))
def stone(a,rng,x,y,z,r,m,n=23,layers=15):
 # Rounded intersections of irregular cleavage planes. A soft union of radial supports
 # keeps the split facets on a common weathered shell.
 from mathutils.noise import noise as sample
 ratio=rng.uniform(.459,.961);h=rng.uniform(.343,.811)
 angle=axis(rng.uniform(.13,6.28));seed=Vector([rng.uniform(-6,12) for _ in range(3)])
 planes=[]
 for i in range(11):
  theta=rng.uniform(.06,2*pi);z1=rng.uniform(-.921,.881);s1=sqrt(1-z1*z1)
  planes.append((Vector((cos(theta)*s1,sin(theta)*s1,z1)),rng.uniform(.67,1.08)))
 base=len(a.V)
 for i in range(layers):
  theta=pi*((i+.25)/(layers-.5)-.5)
  for j in range(n):
   phi=(j+.287*(i%2))*2*pi/n
   d=Vector((cos(phi)*cos(theta),sin(phi)*cos(theta),sin(theta)))
   k=(.59+sum(max(0.,normal.dot(d)/dis)**17 for normal,dis in planes))**(-1./17)
   fine=.107*sample(seed+d*1.97)+.052*sample(d*5.31+seed)+.031*sample(d*9.87+seed)
   p=angle@Vector((d.x,d.y*ratio,d.z*h))*(r*(k+fine))
   a.V.append((x+p.x,y+p.y,z+p.z))
   if i:
    u=base+(i-1)*n+j;v=base+(i-1)*n+(j+1)%n
    a.face((u,v,v+n),m,smooth=True);a.face((u,v+n,u+n),m,smooth=True)
 a.face(tuple(reversed(range(base,base+n))),m,smooth=True)
 a.face(tuple(range(len(a.V)-n,len(a.V))),m,smooth=True)
@lru_cache(None)
def granite(k):
 m=mat('13  |  Granite   •   '+str(k+1),[(.093,.101,.114),(.056,.06,.057),(.116,.097,.069),(.103,.106,.094),(.071,.061,.055)][k],.613 if k!=1 else .47,.012,.187,stock='groundSlate' if k%2 else 'pebble',span=.281 if k%2 else .337,bump=.00156,amp=.718,variation=.213,polish=.164,fine=True)
 import scans
 scans.rock(m,k)
 return m
@lru_cache(None)
def clover(k):
 base=[(.048,.071,.013),(.088,.088,.014),(.074,.099,.024),(.029,.058,.013),(.125,.079,.023)][k]
 m=mat('13  |  Basal growth   •   '+str(k+1),base,.566,.004,.031,stock='firNeedles',span=.0367,bump=.000871,amp=.749,variation=.209,fine=True)
 import scans
 tree=m.node_tree;p=bsdf(m);tex=next(z for z in tree.nodes if z.type=='TEX_COORD')
 noise=tree.nodes.new('ShaderNodeTexImage');noise.image=scans.scan('forest_leaves_02','diff');noise.projection='BOX';noise.projection_blend=.337;noise.location=(-1269,1151)
 tree.links.new(tex.outputs['Object'],noise.inputs[0])
 mix=tree.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.location=(-181,962);mix.inputs[0].default_value=.54
 tree.links.new(p.inputs[0].links[0].from_socket,mix.inputs[1]);tree.links.new(noise.outputs[0],mix.inputs[2]);tree.links.new(mix.outputs[0],p.inputs[0])
 return m
@lru_cache(None)
def dead(k):
 return mat('13  |  Fallen litter   •   '+str(k+1),[(.103,.042,.012),(.186,.106,.039),(.064,.031,.013),(.131,.08,.039),(.046,.036,.011)][k],.671,.001,.126,stock='ventDust',span=.096,bump=.00023,amp=.494,variation=.18)
def tuft(a,rng,x,y,height,n,grass=0):
 # Flattened tapered blades rise almost together, spread and sag with rain.
 from canopy import stem
 base=Vector((x,y,-.068));rootsize=min(.084,height*.156)
 for j in range(n):
  ang=j*2.3987+rng.uniform(-.213,.24)
  r=Vector((cos(ang),sin(ang),0));across=Z.cross(r)
  f=rng.uniform(.021,1.);q=base+r*rootsize*f
  h=height*rng.uniform(.531,1.386);k=rng.uniform(.13,.69)
  bend=rng.uniform(.42,1.62)*f
  w=rng.uniform(.0021,.0054)*min(1.,height*9)
  roll=rng.uniform(-1.183,1.478)
  base1=len(a.V)
  m=clover(rng.randrange(4)) if grass and rng.random()<.78 else W('moss') if rng.random()<.813 else dead(1)
  layers=10 if height>.186 else 6
  for l in range(layers):
   t=l/(layers-1)
   p=q+Z*(h*((1.6-.32*f)*t-k*f*t*t*t)+.068*t)+r*h*(.182*t+bend*t*t)+across*.082*h*sin(t*3.792+f)
   tan=(Z*(h*((1.6-.32*f)-3*k*f*t*t)+.068)+r*h*(.182+2*bend*t)+across*.082*h*3.792*cos(t*3.792+f)).normalized()
   b=Quaternion(tan,t*roll)@tan.cross(r if abs(tan.z)>.23 else Z).normalized()
   c=tan.cross(b)
   width=w*(1.003-.979*t**1.856);depth=.28*width
   a.V.extend([p+b*width,p+c*depth,p-b*width,p-c*depth*.346])
   if l:
    for u in range(4):
     j0=base1+4*(l-1)+u;j1=base1+4*(l-1)+(u+1)%4
     a.face((j0,j1,j1+4,j0+4),m,smooth=True)
  a.face(tuple(reversed(range(base1,base1+4))),m)
  a.face(tuple(range(len(a.V)-4,len(a.V))),m)
def scree(k):
 rng=random.Random(693+68*k);a=Batch();items=[]
 for i in range(17):
  r=rng.uniform(.113,.237) if i<3 else rng.uniform(.051,.12)
  for _ in range(20):
   x=rng.uniform(-.512,.504);y=rng.uniform(-.482,.487)
   if not any((x-u)**2+(y-v)**2<(.857*(r+rad))**2 for u,v,rad in items):break
  else:continue
  stone(a,rng,x,y,.009,r,granite(rng.randrange(5)),33 if i<4 else 21,22 if i<4 else 14)
  items.append((x,y,r))
 for j in range(8):
  for _ in range(10):
   x=rng.uniform(-.567,.559);y=rng.uniform(-.57,.581)
   if not any((x-u)**2+(y-v)**2<rad*rad*.81 for u,v,rad in items):break
  else:continue
  tuft(a,rng,x,y,rng.uniform(.133,.33),rng.randrange(14,42),1)
 return a.make('Rounded scree and sedge   %02d'%k)
def lean(x,y,angle,level,step=.29):
 v=Vector((level(x-step,y)-level(x+step,y),level(x,y-step)-level(x,y+step),2*step)).normalized()
 return (Z.rotation_difference(v)@Quaternion(Z,angle)).to_euler()

