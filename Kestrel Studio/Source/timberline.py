"""Branchlets on the upper hemlock stands and jointed talus models.
The same specimens are used in every view. All foliage is three dimensional.
"""
from weatherkit import *
from mathutils.noise import noise as N
from canopy import stem
Z=Vector((0,0,1));X=Vector((1,0,0))
def spine(g,p,q):
 t=(q-p).normalized();u=t.cross(Z if abs(t.z)<.937 else X).normalized()
 return t,u,t.cross(u)
def bud(g,p,q,w,m,turn,flat=.52):
 # Six-sided shoot envelope. A long tilted midrib gives an individual tuft its profile.
 k=len(g.V);t,u,v=spine(g,p,q)
 a=(cos(turn)*u+sin(turn)*v)*w
 b=(cos(turn)*v-sin(turn)*u)*w*flat
 mid=p.lerp(q,.376)
 g.V.extend((p,mid+a,mid+b*.866-a*.5,mid-b*.866-a*.5,q))
 for i in (1,2,3):
  j=1+i%3
  g.face((k,k+j,k+i),m,smooth=True)
  g.face((k+i,k+j,k+4),m,smooth=True)
def plume(g,p,mid,q,size,shade,sun,bark,rng,near,term=False):
 # Draw the flexible rachis first. Very short pairs at the insertion, quite
 # long at the shoulders, with length diminishing towards the new growth.
 r=rng.uniform
 thickness=min(.013,size*.159+.0019)
 stem(g,[p,mid,q],[thickness,thickness*.681,.0017],bark,4)
 n=int(max(6,min(36,(q-p).length*(26 if near else 18)+5.3)))
 rot=r(0,pi)
 for k in range(n):
  t=(k+r(.1,.879))/n;sg=-1 if k%2 else 1
  a,b=(p,mid) if t<.5 else (mid,q)
  origin=a.lerp(b,(2*t)%1)
  T,U,V=spine(g,a,b)
  phi=.783*rot+.76*r(-1.,1.)+sg*pi/2
  scale=(.67+.482*sin(pi*t))*(1-.45*t)
  h=r(.519,1.166)*(.037+min(.133,size)*.91)*scale
  radial=U*cos(phi)+V*sin(phi)
  offset=radial*.931+T*r(.286,1.603)-Z*r(-.341,.639)
  shoot=origin+offset*h
  folium=shade if rng.random()<.832 else sun
  bud(g,origin,shoot,min(.027,h*(.183 if near else .224)),folium,phi+.178)
  if near and (k%3==1 or term):
   c=origin.lerp(shoot,.519)
   side=shoot+(.457*V-radial*.683+T*.389)*h
   bud(g,c,side,.113*h,folium,phi+.975)
 bud(g,mid.lerp(q,.751),q+(q-mid).normalized()*.039,.016 if term else .012,shade,rot)
@lru_cache(None)
def stone_material(k):
 from scans import Field
 import scans
 base=[(.125,.118,.108),(.091,.092,.087),(.074,.081,.084),(.135,.136,.141),(.115,.103,.089)][k]
 m=mat('13  |  Bassin   •   cleaved granite '+str(k+1),base,.652)
 t=Field(m,base,.651,.061)
 pos=t.vec(t.point,(.753,.753,.723),-2074,87)
 tint=t.n('ObjectInfo',-1526,924,'Deposit')
 var=t.ran(tint.outputs['Random'],.07,.924,.767,1.18,-1289,915,'Bed')
 h=t.noise(pos,'Rhyolite',-1734,342,6.313,6.8,.623,.389).outputs[0]
 def plate(channel,x,y):
  n=t.n('TexImage',x,y,channel);n.image=scans.scan('marble_cliff_04',channel)
  n.projection='BOX';n.projection_blend=.25
  t.w(t.vec(pos,(.263,.263,.267),x-231,y),n.inputs[0]);return n.outputs[0]
 c=plate('diff',-1029,526)
 gray=t.n('RGBToBW',-677,531);t.w(c,gray.inputs[0])
 shadow=t.ran(gray.outputs[0],.031,.721,.375,2.081,-419,571,'Scale by mineral fraction')
 shadow=t.op(shadow,var,'MULTIPLY',-169,492)
 pore=t.ran(h,.291,.701,.731,1.169,-672,901)
 combined=t.op(shadow,pore,'MULTIPLY',83,657)
 color=t.n('VectorMath',306,541);color.operation='SCALE';color.inputs[0].default_value=base
 t.w(combined,color.inputs[3])
 height=plate('disp',-1004,-442)
 n=t.bump(height,.612,.236,-237,-511,'Split')
 n=t.bump(h,.418,.035,73,-529,'Fine stone',n)
 t.end(color.outputs[0],t.ran(h,.317,.721,.512,.828,111,-163,'Skin'),n)
 return m
def wedge(g,r,k,x,y,z,R,rot,n=31,rows=20):
 e=Vector([r.uniform(-10,10) for _ in range(3)])
 tall=r.uniform(.461,.925);width=r.uniform(.54,.861)
 drift=r.uniform(-.247,.247);pitch=r.uniform(-.276,.31)
 # Primary cleavage set with asymmetric caps. Chipped cross joints nick the four corners.
 planes=[]
 for u in sides:
  planes.extend([(Vector((u,.13*r.uniform(-1,1),.181*r.uniform(-1,1))),r.uniform(.657,.933)),
                 (Vector((.103*r.uniform(-1,1),u,.127*r.uniform(-1,1))),r.uniform(.612,.959)),
                 (Vector((drift,pitch,u)),r.uniform(.624,.793))])
 for h in range(12):
  a=r.uniform(.03,6.28);w=r.uniform(-.981,.973)
  planes.append((Vector((cos(a),sin(a),w)).normalized(),r.uniform(.71,1.046)))
 mat=stone_material(k%5);S=len(g.V)
 for row in range(rows):
  beta=-.5*pi+pi*(row+.276)/(rows-.448)
  for col in range(n):
   p=2*pi*(col+.223*(row%2))/n
   d=Vector((cos(beta)*cos(p),cos(beta)*sin(p),sin(beta)))
   extent=1./max(plane.dot(d)/span for plane,span in planes)
   e0=extent+.087*N(d*2.251+e)+.051*N(d*4.745+e)+.027*N(d*8.563+e)
   pt=Vector((d.x,d.y*width,d.z*tall))*R*e0
   g.V.append((x+cos(rot)*pt.x-sin(rot)*pt.y,y+sin(rot)*pt.x+cos(rot)*pt.y,z+pt.z))
   if row:
    i=S+(row-1)*n+col;j=S+(row-1)*n+(col+1)%n
    g.face((i,j,i+n),mat,smooth=True);g.face((j,j+n,i+n),mat,smooth=True)
 g.face(tuple(reversed(range(S,S+n))),mat)
 g.face(tuple(range(len(g.V)-n,len(g.V))),mat)
def moraine(i):
 r=random.Random(2347+i*649);g=Batch()
 # Broken slabs share a common dip and form a seated family rather than isolated balls.
 wedge(g,r,i,0.,0.,0.,1.,0.)
 if i%3!=1:
  for j in range(4+i%4):
   ang=j*2.4+.439;rad=r.uniform(.411,.778);size=r.uniform(.198,.642)
   wedge(g,r,i+j,rad*cos(ang),rad*sin(ang)*.783,-.121*size,size,r.uniform(-.511,.35),18,10)
 d=g.make('Talus   /   %02d'%(i+1));d.set_sharp_from_angle(angle=.467)
 return d

