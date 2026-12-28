"""Pleurocarpous colonies with spreading shoots in the splash zone."""
from humus import *
from mathutils.noise import noise
@lru_cache(None)
def tips():
 return [mat('13  |  Moss   •   '+name,col,.511,.0,.079,stock='firNeedles',span=.047,bump=.000051,amp=.427,fine=True,variation=.13)
    for name,col in [('Sporophyte',(.061,.091,.019)),('Older leaf',(.043,.061,.014)),('Sun tip',(.094,.141,.034)),('Stem',(.041,.033,.012)),('New growth',(.066,.102,.028))]]
def spear(a,p,q,d,w,m):
 # A closed four-sided lance. Fine multifaceted picks on the edge of a carpet.
 i=len(a.V);b=(q-p).normalized()
 v=b.cross(d).normalized()*w
 u=v.cross(b).normalized()*(w*.42)
 mid=p.lerp(q,.424)
 a.V.extend((p,mid+u,mid+v,mid-u,mid-v,q))
 for j in range(4):
  x=i+1+j;y=i+1+(j+1)%4
  a.face((i,y,x),m,smooth=True);a.face((x,y,i+5),m,smooth=True)
def mossbed(f):
 r=random.Random(6798+f*179);choose=r.uniform;a=Batch()
 t=tips()
 for j in range(7):
  rad=choose(.087,.221)
  theta=2.399*j
  ctr=Vector((cos(theta),sin(theta),0))*(choose(.109,.277) if j else 0)
  base=len(a.V);n=89;K=38
  seed=Vector((choose(-3.,8.),choose(3.,17.),choose(-3.,7.)))
  xx=choose(.711,1.51);yy=choose(.579,1.21);roll=axis(choose(-pi,pi))
  height=choose(.174,.384)
  m=underfelt(r.randrange(4))
  def at(phi,b):
   u=Vector((cos(phi),sin(phi),0));v=u*b
   rim=1.+.263*noise(seed+u*1.37)+.136*noise(seed+u*3.21)
   h=1.-1.282*b**2+.357*noise(seed+v*2.91)+.172*noise(v*6.23+seed)+.071*noise(seed+v*14.946)
   return ctr+(roll@Vector((v.x*xx,v.y*yy,0)))*rad*rim+Z*(h*height*rad-.018+.00281*noise(seed+v*21.16)+.00182*noise(seed+v*38.36))
  a.V.append(at(0,0))
  for i in range(K+1):
   for k in range(n):
    x=k*2*pi/n
    p=at(x,min(1.,(i+1)/K))
    if i==K:p.z=-.174
    a.V.append(p)
    u=base+1+i*n+k;v=base+1+i*n+(k+1)%n
    if i==0:a.face((base,u,v),m,smooth=True)
    else:a.face((u-n,u,v,v-n),m,smooth=i<K)
  a.face(tuple(reversed(range(len(a.V)-n,len(a.V)))),m)
  # Each sporophyte grows from a point interpolated directly on the living mound.
  for l in range(round(rad*rad*43461)):
   k=r.randrange(n);i=max(1,min(K-1,int(sqrt(r.random())*K*.93)))
   u=base+1+i*n+k;v=base+1+i*n+(k+1)%n
   f1=r.random();f2=r.random()
   p=a.V[u].lerp(a.V[v],f1).lerp(a.V[u-n].lerp(a.V[v-n],f1),f2)-Z*.0021
   distribution=noise(seed+p*23.11)+.463*noise(seed+p*71.63)
   if p.z<-.026 or distribution<-.27:continue
   theta=choose(0,2*pi)
   side=Vector((cos(theta),sin(theta),0))
   normal=Z.cross(side)
   dir=(Z*choose(.0048,.0122)+side*choose(.001,.0078))*(.841+.317*distribution)
   color=r.choice([t[0],t[1],t[2],t[4],t[4]])
   spear(a,p,p+dir,normal,.00063,t[1])
   for n1 in range(5):
    q=p+dir*(.28+.126*n1)
    phi=n1*2.39996+choose(-.157,.131)
    e=normal*sin(phi)+side*cos(phi)
    end=q+e*choose(.0017,.0043)+Z*choose(.00123,.0048)
    spear(a,q,end,e,.00084 if n1!=4 else .00063,color if n1>=2 else t[1])
 d=a.make('Forest   /   bryophyte '+str(f))
 if 'sharp_edge' in d.attributes:d.attributes.remove(d.attributes['sharp_edge'])
 return d


@lru_cache(None)
def underfelt(k):
 from scans import Field
 m=mat('13  |  Spore mat   •   '+str(k+1),(.029,.041,.016),.577,.0,.062)
 t=Field(m,(.041,.057,.022),.583,.032)
 t.point.node.location=(-5173,965)
 co=t.vec(t.point,(2.167,2.216,2.272),-4931,899)
 co=t.vec(co,(.1831*k,.4771*k,.832*k),-4698,933,'ADD')
 (alb,r,h,nd),n=t.tangent(co,'Moss001')
 tint=[(.842,.893,.711),(.621,.689,.573),(.564,.644,.492),(.718,.824,.621),(.623,.551,.441)][k]
 spot=t.noise(t.point,'Darker at small depressions',-1473,1454,21.34,4.671,.573,.207)
 g=t.ran(spot.outputs[0],.256,.697,.421,1.133,-1085,1292)
 shade=t.ran(h,.331,.689,.593,1.132,-1228,764)
 depth=t.op(g,shade,'MULTIPLY',-799,1091)
 coat=t.ran(r,.387,.916,.427,.732,-1025,471)
 albedo=t.scale(t.vec(alb,tint,-872,702),depth,-308,737)
 t.finish(n,nd,h,.862,coat,albedo)
 t.p.inputs['Sheen Weight'].default_value=.134
 t.p.inputs['Subsurface Weight'].default_value=.025
 t.p.inputs['Subsurface Scale'].default_value=.00045
 m['survey_m']=.45;m['source']='https://ambientcg.com/view?id=Moss001'
 return m

