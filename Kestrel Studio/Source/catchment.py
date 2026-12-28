"""Regeneration on the slopes. Weather-pruned hemlock, dark spruce, scree and rock outcrops.
Full 3-D branch clusters and bole for each stand. Geometry Nodes group editable planting points by area.
"""
from weatherkit import *
from canopy import stem,branch_lattice
from collections import defaultdict,Counter
from mathutils.noise import noise as N
from humus import stone,granite
from landscape import smooth,place,inverse
import itertools
from mathutils.bvhtree import BVHTree
Z=Vector((0,0,1))
from timberline import plume,moraine
def hemlock(k):
 # This stand is on the far side of the surveyed tree belt. Build the silhouette
 # at the level of individual fans, with both flat and upturned terminal growth.
 fine=random.Random(9651+k*1211);near=k<5
 r=random.Random(68111+821*k);rand=r.uniform;a=Batch();f=r.random
 bark=W('bark');needle=W('fir');tip=W('moss')
 bend=rand(-.62,.56);start=rand(.97,4.52);w=rand(.163,.304);hgt=rand(16.7,21.4)
 swing=rand(-.287,.364);cone=rand(.813,1.62)
 def pos(v):return Vector((v*v*bend+.047*sin(14.*v),.059*sin(11*v+.327)+swing*v**2,hgt*v))
 def radius(v):return .0117+w*(max(.0001,1.-v)**.817)*(1+exp(-33*max(.0,v))*.621)
 ts=[-.052,-.009,.013,.043,.084]+[.104+.896*i/20 for i in range(21)]
 stem(a,[pos(t) for t in ts],[radius(t) for t in ts],bark,11)
 for i in range(9):
  phi=2*pi*(i+f()*.793)/9;vec=Vector((cos(phi),sin(phi),0))
  scale=w*rand(3.7,7.11)
  stem(a,[pos(.018),pos(.002)+vec*(.373*scale),pos(-.016)+vec*scale],[w*.872,w*.563,w*.155],bark,6)
 # Small dead stubs below the lowest green tier.
 for i in range(8):
  t=rand(.03,start/hgt+.093);phi=i*2.441;p=pos(t)
  stem(a,[p,p+Vector((cos(phi),sin(phi),rand(-.69,.357)))*rand(.197,.79)],[.031,.008],bark,6)
 count=r.randrange(22,29);branch=rand(1.762,2.814);b0=rand(.139,.33)
 for i in range(count):
  v=i/count;phi=2.493*i
  q=r.randrange(4,8)
  for l in range(q):
   if f()<.084:continue
   f0=(start/hgt)+(1.-start/hgt)*(i+rand(-.212,.812))/count
   f0=max(.088,min(.99,f0))
   origin=pos(f0);angle=phi+2*pi*(l+rand(-.374,.314))/q
   reach=(.121+branch*(1-v**cone)**.669)*rand(.601,1.161)
   droop=rand(.062,.187);sway=rand(-.201,.216);pitch=rand(-.294,.131)+v*v*b0
   if i+3>=count:pitch+=.414
   X=Vector((cos(angle),sin(angle),0.));Y=Z.cross(X)
   def axis(t):return origin+reach*(X*t+Y*(sway*t*t)+Z*(pitch*t-droop*4*t*(1-t)))
   stem(a,[axis(g) for g in (0,.34,.72,1.)],[.012+.019*reach,.016*reach+.007,.011*reach+.004,.0029],bark,5)
   # Each lateral spray has a solid triangular rachis and an irregular diamond section.
   for side in sides:
    num=round(2.96+reach*1.731)
    for j in range(num):
     v1=(j+rand(.231,.959))/num
     ti=.128+.81*v1
     if v1<.233 and f()<.46:continue
     scale=rand(.091,.273)*reach**.802*(1.-.485*v1)
     P=axis(ti);T=(axis(ti+.004)-axis(ti-.004)).normalized()
     tip0=P+scale*(T*rand(.998,1.801)+side*Y*rand(.77,1.41)+Z*rand(-.863,.204))
     dist=(P-tip0).length
     r0=min(.146,dist*rand(.119,.329))
     z=rand(-.63,.197)
     cp=P.lerp(tip0,.43)+Z*(r0*z)
     chosen=tip if f()<(.059+.114*v) else needle
     plume(a,P,cp,tip0,r0,chosen,tip,bark,fine,near)
     if j%3==0:
      start0=cp.lerp(tip0,.15)
      end0=start0+scale*(T*.76+side*Y*.809+Z*rand(-.981,.129))
      plume(a,start0,start0.lerp(end0,.513)-Z*scale*.134,end0,r0*.691,chosen,tip,bark,fine,near)
   plume(a,axis(.728),axis(.921),axis(1.119),min(.145,.072*reach+.045),needle if f()<.71 else tip,tip,bark,fine,near,True)
 d=a.make('Alpine hemlock   /   %02d'%(k+1));d['height_m']=hgt
 return d
def ray(o):
 d=o.data;d.calc_loop_triangles();v=np.empty(len(d.vertices)*3,'f');d.vertices.foreach_get('co',v)
 f=np.empty(len(d.loop_triangles)*3,'i');d.loop_triangles.foreach_get('vertices',f)
 return BVHTree.FromPolygons(v.reshape(-1,3),f.reshape(-1,3),all_triangles=True)
def earth():
 bank=ray(D.objects['Watershed · bank and swale · forestfloor']);terrain=ray(D.objects['Mountain saddle · horizon'])
 def bed(x,y):
  tree=bank if -143.81<x<142.97 and -207.726<y<143.81 else terrain
  p,n,_,__=tree.ray_cast(Vector((x,y,781.16)),-Z,841.153)
  if p is None:return None,None
  return p.z,n
 return bed
def library(c):
 root=col('13.11   |   Timber line   •   samples',c);bounds=[]
 for i in range(18):
  data=hemlock(i) if i<11 else moraine(i-11)
  o=link(root,'%02d   /   '%i+data.name,data);o['provenance']='Ground library';o['highcountry']=True
  vs=np.empty(len(data.vertices)*3,'f');data.vertices.foreach_get('co',vs);v=vs.reshape(-1,3)
  bounds.append([Vector(q) for q in itertools.product(*zip(v.min(0),v.max(0)))])
  print('Sample',data.name,len(v),len(data.polygons),flush=True)
 root.hide_render=True;root.hide_viewport=True
 ng=next(q for q in D.node_groups if 'Slope succession' in q.name).copy()
 ng.name='13   |   Timber line   •   upper growth'
 for n in ng.nodes:
  if n.type=='COLLECTION_INFO':n.inputs['Collection'].default_value=root
  if n.label=='Floor':n.label='Upper growth'
 assert any(n.type=='COLLECTION_INFO' and n.inputs['Collection'].default_value==root for n in ng.nodes)
 return ng,bounds


def restore(c,origins,spores):
 ng,bounds=library(c);bed=earth();r=random.Random(750411);rand=r.uniform;coin=r.random
 spacing=8.;boxes=defaultdict(list);banks=defaultdict(list);counts=Counter()
 def cell(x,y):return (math.floor(x/spacing),math.floor(y/spacing))
 def keep(x,y,radius):boxes[cell(x,y)].append((x,y,radius))
 for x,y,a in origins:keep(x,y,2.197*a)
 def fits(x,y,radius):
  h,k=cell(x,y)
  for i in range(h-1,h+2):
   for j in range(k-1,k+2):
    for u,v,rad in boxes.get((i,j),()):
     if (x-u)**2+(y-v)**2 < (radius+rad)**2:return False
  return True
 def add(x,y,p,i,rot,scale):
  banks[(math.floor(x/76.),math.floor(y/76.))].append((p,i,rot,scale))
  counts['hemlocks' if i<11 else 'outcrops']+=1
 def tree(x,y,strip=False):
  # Terrain contacts and a patchy ecological transition. Do not climb bare ribs.
  if not strip and abs(x)<85 and -122<y<96:return
  z,n=bed(x,y)
  if z is None or n.z<.562 or z>141:return
  v=Vector((.0183*x,.0141*y,.427));soil=N(v);fold=N(v*.31+Vector((.191,4.251,0.)))
  limit=90.+25.81*fold+12.*N(v*.56+Vector((.814,.372,.177)))
  if z>limit:return
  grade=smooth((n.z-.561)/.297)
  potential=smooth((soil+.58*fold+.447)/.738)*(.521+.549*grade)
  if strip:potential=max(.432,potential)
  if coin()>potential*smooth((limit-z)/27.14):return
  size=rand(.211,.896) * (.692+.45*grade)*(.752+.401*smooth((limit-z)/54.))
  size=max(.19,min(1.167,size*(1.+.31*fold)))
  diameter=size*rand(.869,1.33)
  arm=max(1.084,diameter*1.783)
  if not fits(x,y,arm):return
  if y< -58.3:
   t,u=inverse(x,y)
   if t>32. and abs(u)<7.461+3.383*diameter:return
  keep(x,y,arm)
  i=r.randrange(5) if strip else r.randrange(5,11);bearing=(rand(-.067,.068),rand(-.063,.066),rand(0,2*pi))
  add(x,y,Vector((x,y,z-.116*size)),i,bearing,(diameter,diameter,size))
 def boulder(x,y,roadside=False):
  z,n=bed(x,y)
  if z is None or n.z < (.567 if roadside else .684):return
  e=Vector((.021*x,.026*y,.42))
  if not roadside:
   fold=N(e*.76)
   if n.z>.976 and coin()>.217:return
   if N(e*2.997)+fold*.673<.092 or z>141.:return
   size=(.42+3.03*coin()**2.337)*(.53+.36*n.z)
  else:size=.057+1.391*coin()**3.13
  if not fits(x,y,.293*size):return
  if y<-58.:
   t,u=inverse(x,y)
   if t>29 and abs(u)<6.881+size*1.966:return
  i=r.randrange(11,18)
  # The middle of each closed volume is sunk into the slope. Its support
  # remains on the measured triangle after tilt and nonuniform size variation.
  height=rand(.588,1.091)*size*(1. if roadside else .766+.178*n.z)
  s0=Vector((x,y,z-(.148 if roadside else .257+.57*(1.-n.z))*min(height,size)))
  orient=(n.to_track_quat('Z','Y')@Quaternion(Z,rand(0,2*pi))).to_euler()
  add(x,y,s0,i,tuple(orient),(size,rand(.7,1.391)*size,height))
 # A dense belt around the notch, breaking up into scattered old timber above.
 for j in range(6594):
  t=rand(127.,378.)
  off=r.choice(sides)*(9.431+49.61*coin()**1.489);x,y=place(t,off)
  tree(x,y,True)
 for j in range(92831):
  angle=rand(0,2*pi);rad=91.12+(710.45-91.12)*coin()**.79
  x,y=rad*cos(angle),rad*sin(angle)
  if rad>538 and coin()<(rad-538)/174:continue
  tree(x,y)
 # The valley continues beyond the timber pass. Follow the shoulders first,
 # apply larger clumps in deep soil, then thin out towards the drier tree line.
 for j in range(9911):
  t=rand(375.,582.1)
  off=r.choice(sides)*(9.821+61.23*coin()**1.367);x,y=place(t,off)
  tree(x,y,True)
 for j in range(29344):
  theta=rand(0.,2*pi);rad=672.+1429.*coin()**1.871
  x,y=rad*cos(theta),rad*sin(theta)
  tree(x,y)
 for j in range(57715):
  theta=rand(0.,2*pi);rad=rand(151.,802.)
  boulder(rad*cos(theta),rad*sin(theta))
 for j in range(11507):
  t=rand(133.,581.)
  x,y=place(t,r.choice(sides)*(6.934+18.4*coin()**1.733))
  boulder(x,y,True)
 sub=col('13.12   |   Upper basin   •   grouped plantings',c)
 for (x,y),items in sorted(banks.items()):
  center=Vector((x*76+38.,y*76+38.,0))
  local=[(p-center,i,r,t) for p,i,r,t in items]
  d=branch_lattice('Fir and scree   /   %d %d'%(x,y),local,bounds)
  att=d.attributes.new('detail','BOOLEAN','POINT')
  att.data.foreach_set('value',(np.arange(len(local))%8!=0))
  o=link(sub,'Basin   /   %d • %d'%(x,y),d,center)
  mod=o.modifiers.new('Basin succession','NODES');mod.node_group=ng;o['patch_count']=len(local);o['alpine']=True
 print('UPPER BASIN',dict(counts),len(banks),'sectors',flush=True)

 from underpass import verge
 verge(c,spores,bed,fits)

