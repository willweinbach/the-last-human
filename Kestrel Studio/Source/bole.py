"""Furrowed Douglas fir. Closed flared trunk with a continuous skirt of asymmetric buttresses.
A loop unwrap places the survey in the same coordinates as the real radial relief.
"""
from weatherkit import *
from mathutils.noise import noise as grain
Z=Vector((0,0,1))
import scans

@lru_cache(None)
def relief():
 im=scans.scan('pine_bark','disp')
 n,m=im.size
 raw=np.empty(n*m*4,'f')
 im.pixels.foreach_get(raw)
 # Preserve the fine detail for the shader. Filter only the mesh frequencies.
 q=raw.reshape(m//8,8,n//8,8,4)[:,:,:,:,0].mean(axis=(1,3))
 q=(q*4+np.roll(q,1,0)+np.roll(q,-1,0)+np.roll(q,1,1)+np.roll(q,-1,1))/8.
 return q

def veneer(m):
 t=scans.Field(m,(.068,.045,.027),.702,.093)
 t.point.node.location=(-2372,542)
 uv=t.n('UVMap',-2412,1178,'Bark circumference')
 uv.uv_map='Growth'
 alb,r,h,no=t.lookup('pine_bark',uv.outputs[0],-2112,1443)
 # Cool, bleached outer cambium over dark russet clefts. Retain the colour
 # variation, seat the lichen in wet, sheltered pockets around the root flare.
 co=t.point
 rough=t.noise(co,'Peeling scales',-2111,-56,182.7,5,.632,.354).outputs[0]
 fine=t.noise(co,'Sporulation',-2091,-514,47.67,5,.685,.317).outputs[0]
 rot=t.noise(co,'Wet patches',-2089,-981,3.4,8,.713,.188)
 low=t.ran(t.coords(co,-2247,-1460)[2],-.05,1.133,1.,0.,-2027,-1443,'Ground moisture')
 factor=t.op(t.op(fine,.33,'MULTIPLY',-1799,-489),rot.outputs[0],'ADD',-1583,-746)
 mask=t.ran(t.op(t.op(low,.069,'MULTIPLY',-1736,-1176),factor,'ADD',-1344,-747),.721,.861,0,.841,-1088,-733,'Lichen islands')
 tints=t.ran(h,.525,.731,.209,.872,-1756,981,'Recess and scale')
 open1=t.ran(h,.557,.74,.0,.727,-1758,698)
 pigment=t.mix(open1,(.527,.452,.382),(.603,.733,.78),-1438,1073,'Ageing, silver flake')
 c=t.scale(t.vec(alb,pigment,-1182,1186),tints,-939,1194)
 dark=t.ran(rough,.269,.713,.497,1.463,-1838,-14)
 c=t.scale(c,dark,-698,1151)
 green=t.mix(t.ran(fine,.46,.716,.0,1.,-1358,-391),(.027,.035,.008),(.162,.178,.084),-1046,-385,'Pale lichen')
 c=t.mix(mask,c,green,-365,1023,'Mineral fringe')
 c=t.scale(c,t.ran(low,.09,.951,1.,.514,-1107,-1213),-88,991)
 norm=t.n('NormalMap',-1493,377,'Scanned slivers');norm.space='TANGENT';norm.uv_map='Growth'
 norm.inputs['Strength'].default_value=.938
 t.w(no,norm.inputs['Color'])
 n=t.bump(h,.472,.0129,-999,275,'Clefts',norm.outputs[0])
 n=t.bump(rough,.471,.00143,-713,187,'Outer grain',n)
 n=t.bump(mask,.43,.00184,-408,97,'Moss',n)
 wet=t.ran(r,.163,.921,.337,.879,-598,571,'Resin and silvering')
 t.end(c,wet,n)
 m['source']='https://polyhaven.com/a/pine_bark';m['mapping']='Circumferential UV, 2 repeats. Relief from displacement scan and growth function.'
 m['survey_m']=2.
 return m
def trunk(a,k,base,center,radius,r0,stream):
 # Keep the drawing stream of the original leaders identical to the six crowns.
 for j in range(11):stream(1.044,1.89)
 R=random.Random(8586+k*77);rnd=R.uniform
 ns=256;layers=198;phase=Vector((.79*k,2.776*k,1.431*k))
 flutes=7+(k%3)
 buttress=[((i+rnd(-.217,.214))*2*pi/flutes,rnd(.37,.824),rnd(.122,.264),rnd(-.161,.221),rnd(.317,.641)) for i in range(flutes)]
 angle=np.arange(ns)*2*pi/ns
 cw=np.cos(angle);sw=np.sin(angle)
 # Keep most rings in the zone where the dead wood flares and splits.
 zz=np.r_[[-.564,-.319,-.166,-.086,-.037],np.linspace(0.,.516,37),np.linspace(.536,1.992,70),1.993+18.007*np.linspace(.012,1.,layers-112)**1.42]
 rr=np.array([radius(max(0,z)) for z in zz])
 scale=np.minimum(1.,rr/r0)**.87
 p=rnd(.0,6.28);shift=rnd(-.4,.4)
 z=zz[:,None];phi=angle[None,:]
 root=np.zeros((len(zz),ns))
 for ax,arm,width,slope,fall in buttress:
  tilt=ax+slope*np.exp(-np.maximum(z,-.08)*1.49)+.037*np.sin(7.8*z+ax)
  diff=np.cos(phi-tilt)
  strength=arm*np.exp(-np.maximum(z,-.036)*2.613/fall)
  root+=strength*np.exp(-(1.-diff)/(width*.891)**2)
 # Cyclic, low-amplitude deviations keep the vertical grain following the cambium.
 dist=.155*np.sin(5*phi+.761*z+p)+.411*np.sin(3*phi-.291*z-1.577*p)+.19*np.cos(2*phi+1.4*z)
 u=phi/pi+.046*dist+shift
 v=z*.883+(.065*np.sin(phi*2+p)+.061*np.sin(phi*3+.27*z)+.018*np.cos(6*phi-.41*z))-.274*root
 # Preserve the scan seam exactly at the final quad.
 field=relief();sy,sx=field.shape
 xx=(u*sx-.5)%sx;yy=(v*sy-.5)%sy
 ii=xx.astype(int);jj=yy.astype(int);dx=xx-ii;dy=yy-jj
 h=sum(field[(jj+b)%sy,(ii+a0)%sx]*(dy if b else 1-dy)*(dx if a0 else 1-dx) for b in range(2) for a0 in range(2))
 # Older trees split down the growing axis. A 13–19 mm fall inwards is real relief.
 seams=1-np.abs(np.sin(phi*11+.775*np.sin(7*phi-.356*z)+.43*np.sin(13*phi+.417*z)+p))
 rim=rr[:,None]*(1+.017*np.cos(9*phi-.41*z)+.021*np.sin(4*phi+.49*z+p))
 corr=(h-.645)*.074+(.0028-.0144*seams**3.44)
 rim+=scale[:,None]*corr+root
 for j,z0 in enumerate(zz):
  ctr=center(float(z0))
  for i in range(ns):
   st=Vector((cw[i],sw[i],z0*.179))
   y0=0.045*grain(phase+st*2.342)+.019*grain(phase+st*6.383)
   r=float(rim[j,i])+rr[j]*y0
   a.V.append((ctr.x+r*cw[i],ctr.y+r*sw[i],z0))
   if j:
    q=(i+1)%ns;idx=(j-1)*ns
    wrap=2. if not q else 0.
    a.face((idx+i,idx+q,idx+ns+q,idx+ns+i),base,uv=((u[j-1,i],v[j-1,i]),(u[j-1,q]+wrap,v[j-1,q]),(u[j,q]+wrap,v[j,q]),(u[j,i],v[j,i])),smooth=True)
 a.face(tuple(reversed(range(ns))),W('bark'));a.face(tuple(range(len(a.V)-ns,len(a.V))),W('bark'))
 assert len(zz)==layers and np.isfinite(rim).all() and rim.min()>.001
 return layers*ns

def dress(a,name,limit):
 d=a.make(name)
 # The trunk is a single sheet of live wood, including the edges of the furrows.
 # Retain hard torn tips on the short broken limbs.
 d.uv_layers.active.name='Growth'
 sharp=d.attributes.get('sharp_edge')
 if sharp:
  edges=np.empty(len(d.edges)*2,'i');d.edges.foreach_get('vertices',edges)
  mask=edges.reshape(-1,2).max(axis=1)<limit
  v=np.empty(len(d.edges),bool);sharp.data.foreach_get('value',v)
  v[mask]=False;sharp.data.foreach_set('value',v)
 d.update()
 return d


def mantle(a,limit):
 # Cast against the formed mesh at the actual attachment, including all radial relief.
 from mathutils.bvhtree import BVHTree
 branches=BVHTree.FromPolygons(a.V[:limit],a.F)
 def rim(pt,axis):
  q,n,index,w=branches.ray_cast(pt+axis*.752,-axis,1.424)
  if q is None:raise ValueError('missing bole contact')
  return q
 return rim

@lru_cache(None)
def knot_stock():
 m=mat('13  |  Radial break   •   branch bark',(.088,.047,.026),.704,.004,.076,stock='wood',span=.132,bump=.000479,amp=.474,variation=.172,fine=True)
 t=m.node_tree;p=bsdf(m)
 co=next(n for n in t.nodes if n.type=='TEX_COORD')
 uv=t.nodes.new('ShaderNodeVectorMath');uv.operation='SCALE';uv.inputs[3].default_value=3.921;uv.location=(-1621,1323);t.links.new(co.outputs['Object'],uv.inputs[0])
 im=t.nodes.new('ShaderNodeTexImage');im.image=scans.scan('pine_bark','diff');im.projection='BOX';im.projection_blend=.58
 im.location=(-1331,1323);t.links.new(uv.outputs[0],im.inputs[0])
 k=t.nodes.new('ShaderNodeVectorMath');k.operation='MULTIPLY';k.inputs[1].default_value=(.47,.567,.582);k.location=(-991,1138);t.links.new(im.outputs[0],k.inputs[0])
 v=t.nodes.new('ShaderNodeMixRGB');v.inputs[0].default_value=.812;v.location=(-441,1138)
 t.links.new(p.inputs[0].links[0].from_socket,v.inputs[1]);t.links.new(k.outputs[0],v.inputs[2]);t.links.new(v.outputs[0],p.inputs[0])
 n=t.nodes.new('ShaderNodeBump');n.inputs['Distance'].default_value=.0054;n.inputs['Strength'].default_value=.578;n.location=(-283,-1209)
 t.links.new(im.outputs[0],n.inputs['Height']);t.links.new(p.inputs['Normal'].links[0].from_socket,n.inputs['Normal']);t.links.new(n.outputs[0],p.inputs['Normal'])
 return m

def twig(a,rim,pt,r,extent,d,up,index):
 from winter import split
 old,lip=split();stock=knot_stock()
 rng=random.Random(1218+index*653)
 n=36;base=len(a.V)
 edge=rim(pt,r);t=Z.cross(r);h=Z
 phase=rng.uniform(-pi,pi)
 # Buttress flows down into the trunk. The crease, scab and aged end are separate rings.
 vec=r*extent+h*max(-extent*.737,min(extent*.917,up))*.918
 u=vec.normalized();high=u.cross(t)
 shapes=[(0.,2.114,-.012),(0.,1.916,.00096),(0.,1.63,.00341),(.066,1.342,.004),
         (.156,1.129,.0012),(.291,.975,0),(.453,.883,0),(.593,.801,0),(.753,.743,0),(.896,.666,0),
         (.983,.642,0),(1.,.538,0),(.978,.419,0),(.94,.303,0),(.95,.146,0)]
 for k,(w,R,e) in enumerate(shapes):
  for j in range(n):
   q=j*2*pi/n
   flake=sin(9*q-phase)+.751*cos(13*q+.718)+.823*cos(3*q+phase)
   base_flare=(.079*sin(6*q+phase)+.04*cos(q*3+.937)+.025*sin(13*q+1.039*w))
   size=d*R*(1+base_flare+.026*flake*w)
   stem=t*(size*cos(q))+high*(size*sin(q))
   skew=h*(-d*.461)*max(0.,-sin(q))**2
   branch=edge+vec*w+stem+t*(d*.153*sin(w*5.217))
   if k<6:
    other=rim(pt+t*(size*cos(q))+h*(size*sin(q))+skew,r)
    branch=other.lerp(branch,[0.,0.,.097,.349,.692,.903][k])+r*e
   if k>=8:branch+=u*(flake*min(d*.183,extent*.103)*[.091,.44,.84,1.,.84,.57,.223][k-8])
   a.V.append(tuple(branch))
   if k:
    i=base+k*n+j;l=base+k*n+(j+1)%n
    m=stock if k<10 else lip if k==10 else old
    a.face((i-n,l-n,l,i),m,smooth=k<10)
 # Retain the fractured concavity at the old break.
 a.face(tuple(reversed(range(base,base+n))),stock)
 center=len(a.V);a.V.append(edge+vec*.924+t*(d*.153*sin(.95*5.217)))
 for i in range(n):a.face((center-n+i,center-n+(i+1)%n,center),lip)

