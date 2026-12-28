"""Fresh secondary xylem, broken leader ends, recurved pinnules and fine venation."""
from weatherkit import *
Z=Vector((0,0,1))
@lru_cache(None)
def split():
 return (mat('13  |  Old break   •   sapwood',(.147,.066,.023),.649,0.,.083,stock='wood',span=.105,bump=.000321,amp=.347,fine=True),
         mat('13  |  Old break   •   callus',(.068,.031,.017),.617,0.,.116,stock='wood',span=.076,bump=.000416,amp=.412,fine=True))
def knot(a,p,rad,length,d,up,index):
 # Torn outer bark, broken sapwood ridges and one unevenly recessed heart.
 old,callus=split()
 rng=random.Random(84913+index*164)
 u=rad.cross(Z);v=Vector(rad)
 line=(v*length+up*Z)
 b=line.normalized();hi=b.cross(u).normalized();n=25
 wax=[(.0,d*1.618),(.41,d*1.14),(.558,d*.888),(.884,d*.706),(.981,d*.654),(1.,d*.519),(.962,d*.437),(.978,d*.232)]
 off=len(a.V);phase=rng.uniform(0,6.28)
 for k,(s,r) in enumerate(wax):
  for j in range(n):
   x=2*pi*j/n
   v1=1+.131*sin(7*x+phase)+.054*sin(11*x-phase)
   offset=(.46*sin(4*x+phase)+.246*cos(9*x)+rng.uniform(-.21,.27))*min(d*.474,length*.25)
   axis=p+line*s+b*offset*s**2+u*(d*.271*sin(3.35*s))
   rim=axis+(cos(x)*u+sin(x)*hi)*(r*v1)
   a.V.append(rim)
   if k:
    l=off+k*n+j;i=off+k*n+(j+1)%n
    a.face((l-n,i-n,i,l),W('bark') if k<4 else callus if k==4 else old,smooth=k<5)
 a.face(tuple(reversed(range(off,off+n))),W('bark'))
 a.V.append(p+line*.944+u*(d*.271*sin(3.35)))
 for j in range(n):
  i=off+7*n
  a.face((i+j,i+(j+1)%n,len(a.V)-1),callus)
@lru_cache(None)
def veins():
 return mat('13  |  Rachis   •   central rib',(.067,.113,.037),.423,.007,.169,stock='firNeedles',span=.084,bump=.000034,amp=.243,fine=True,variation=.118)
@lru_cache(None)
def cuticle(key):
 # A UV coordinate field follows actual leaf growth. Diagonal secondary veins
 # taper between the crest and the edge on both the top and the undersurface.
 source=W(key);m=source.copy();m.name='13  |  Pinnule   •   '+key.title()
 tree=m.node_tree;w=tree.links.new;p=bsdf(m)
 def node(t,x,y):
  v=tree.nodes.new(t);v.location=x,y;return v
 def op(kind,u,v,x,y):
  o=node('ShaderNodeMath',x,y);o.operation=kind;w(u,o.inputs[0])
  if type(v)==float:o.inputs[1].default_value=v
  else:w(v,o.inputs[1])
  return o.outputs[0]
 uv=node('ShaderNodeUVMap',-2458,-1511)
 uv.uv_map='Print register';sep=node('ShaderNodeSeparateXYZ',-2219,-1511);w(uv.outputs[0],sep.inputs[0])
 l,r,_=sep.outputs
 distance=op('ABSOLUTE',r,0.,-2021,-1551)
 curvature=op('POWER',distance,.872,-1871,-1542)
 f=op('MULTIPLY',curvature,.0981,-1695,-1627)
 t=op('SUBTRACT',l,f,-1493,-1441)
 phase=op('MULTIPLY',t,19.87,-1293,-1405)
 blade=op('PINGPONG',phase,.5,-1117,-1537)
 line=op('MULTIPLY',blade,2.,-954,-1431)
 fade=op('POWER',line,8.,-737,-1491)
 amount=op('MULTIPLY',fade,.391,-467,-1222)
 # Midtone chlorophyll shift and a ca. 45 micron per-side ridge.
 mix=node('ShaderNodeMixRGB',-69,-1137);mix.blend_type='MIX'
 if p.inputs[0].is_linked:w(p.inputs[0].links[0].from_socket,mix.inputs[1])
 else:mix.inputs[1].default_value=p.inputs[0].default_value
 mix.inputs[2].default_value=(.128,.181,.062,1);w(amount,mix.inputs[0]);w(mix.outputs[0],p.inputs[0])
 b=node('ShaderNodeBump',248,-1509);b.inputs['Distance'].default_value=.000068;b.inputs['Strength'].default_value=.597
 w(fade,b.inputs['Height'])
 if p.inputs['Normal'].is_linked:w(p.inputs['Normal'].links[0].from_socket,b.inputs['Normal'])
 w(b.outputs[0],p.inputs['Normal'])
 return m
def foliate(a,off,first,N,delta,width):
 from canopy import stem
 def tex(j):
  k=(j-off)%delta
  if k>=3*N:return (1.,0.)
  return (k//3/N,float(k%3-1))
 for i in range(first,len(a.F)):a.U[i]=tuple(tex(j) for j in a.F[i])
 path=[a.V[off+i*3+1] for i in range(N)]
 r=[width*(.044-.037*i/N) for i in range(N)]
 stem(a,path,r,veins(),6)

