"""Plantings in the shallow drainage folds of the high road."""
from weatherkit import *
import itertools
from collections import defaultdict,Counter
from mathutils.noise import noise as N
from landscape import place,inverse,smooth
from canopy import branch_lattice
Z=Vector((0,0,1))
def verge(c,spores,bed,fits):
 ng,bounds=spores;r=random.Random(4136156)
 sample=r.uniform;coin=r.random
 banks=defaultdict(list);counts=Counter()
 # Plan clearances use the planted specimen's furthest corner including the tilt.
 radii=[max(q.length for q in box) for box in bounds]
 def sew(x,y,f):
  t,u=inverse(x,y)
  if t<132 or t>581.62 or abs(u)<6.88:return
  if coin()>.092+.908*smooth((t-134.)/63.):return
  z,n=bed(x,y)
  if z is None or n.z<.699 or z>66:return
  close=abs(u)<8.417
  damp=N(Vector((x*.088,y*.097,1.751)))+.611*N(Vector((x*.039,y*.031,.814)))
  if damp<-.21-coin()*.46:return
  if f==4 and (n.z<.936 or close):return
  if close and f==5:f=1
  i=r.randrange(4 if f<4 else (3 if f==4 else 5))+(4*f if f<5 else 19)
  scale=sample(.598,1.381)*(1.+.23*damp)
  if f==5:scale*=sample(.351,1.186)
  if f==1:scale*=sample(.793,1.293)
  if close:scale*=.821
  width=scale*sample(.895,1.147);height=scale*sample(.816,1.27)
  depth=[.0071,.012,.016,.004,.037,.031][f]*scale
  radius=radii[i]*max(width,scale,height)
  if abs(u)<6.756+radius or not fits(x,y,.14*scale):return
  # Follow each triangle. Stiffer stems grow back against gravity.
  up=n.lerp(Z,.514 if f==5 else .012).normalized()
  ang=up.to_track_quat('Z','Y')@Quaternion(Z,sample(-pi,pi))
  p=Vector((x,y,z-depth))
  banks[math.floor(x/33),math.floor(y/33)].append((p,i,tuple(ang.to_euler()),(scale,width,height)))
  counts[f]+=1
 for i in range(6778):
  t=sample(132.,581.1)
  off=r.choice(sides)*(7.125+coin()**1.823*22.31)
  x,y=place(t,off)
  f=r.choices(range(6),weights=[18,37,3,11,1,30])[0]
  sew(x,y,f)
  for j in range(r.randrange(3,11)):
   phi=sample(-pi,pi);dist=sample(.268,3.173)
   sew(x+dist*cos(phi),y+dist*sin(phi),f if coin()<.643 else r.choice((0,1,1,3,5)))
 sub=col('13.13   |   Regrowth at the shoulder',c)
 for (x,y),items in sorted(banks.items()):
  center=Vector((x*33+16.5,y*33+16.5,0))
  local=[(p-center,i,r,t) for p,i,r,t in items]
  d=branch_lattice('Cutting   /   %d %d'%(x,y),local,bounds)
  attr=d.attributes.new('detail','BOOLEAN','POINT')
  attr.data.foreach_set('value',(np.arange(len(local))%8!=0))
  o=link(sub,'Cutting   /   %d • %d'%(x,y),d,center)
  mod=o.modifiers.new('Shoulder succession','NODES');mod.node_group=ng
  o['patch_count']=len(local);o['verge']=True
 print('REGENERATION',dict(counts),len(banks),'sectors',flush=True)

