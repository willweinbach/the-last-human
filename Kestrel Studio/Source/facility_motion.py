"""The game and shot rig have the same pivots. Evaluate each degree of freedom in Blender space.
Report triangle contact, not necessarily error. Joint faces, inserts, light guides and seals can touch.
Rows identify the fixed owner, the two materials and representative coordinates at first contact."""
from pathlib import Path
import sys,os,bpy as b,numpy as np,json,collections,math,time
from functools import lru_cache
from mathutils.bvhtree import BVHTree
from mathutils import Matrix,Vector
home=Path(__file__).resolve().parents[1];sys.path.insert(0,str(home/'Source'))
from site_data import doc
from extra import pt
s=next(q for q in b.data.scenes if q.get('campus'));b.context.window.scene=s
graph=b.context.evaluated_depsgraph_get()
actor={i:q for i,q in enumerate(doc['actors'])};vp={i:Vector(pt(q['p'])) for i,q in actor.items()}
reg={o['actuator_id']:o for o in s.objects if 'actuator_id' in o};assert len(reg)==117
T=Matrix.Translation
def rot(j,a,axis):return T(vp[j])@Matrix.Rotation(a,4,axis)@T(-vp[j])
def frac(x):return x*x*(3-2*x)
def frame(j,u,mode='full'):
 sp=actor[j]['spec'];k=sp['type'];code=sp['id'];part=sp.get('part')
 if k=='gate':
  other=vp[j+1 if sp['side']==-1 else j-1]
  return T((vp[j]-other)*(2*.508*u))
 if k=='camera':return rot(j,(u*2-1)*1.3,'Z')
 if k=='chair':return rot(j,(u*1.16-.16)*sp['angle'],'Z')
 if k=='uplink':return T((0,0,-.22*u))
 if k=='key':return T((-.006*u*(1 if code=='recorder' else -1),0,0))
 if k=='fan':return rot(j,2*math.pi*u,{'x':'X','y':'Z','z':'Y'}[sp['axis']])
 if k=='beacon':return rot(j,2*math.pi*u,'Z')
 if k=='station':
  if part=='cassette':
   a=1 if code!='cradle' else -1
   turn=max(0.,min(1.,(u-.384)/.616));lift=.0022*min(1.,6*u)
   travel=.098*min(1.,u/.45)+.101*frac(u)+.052*turn*turn
   return T((a*travel,-.088*turn**2,lift-.423*turn**3))@rot(j,-a*.65*turn**2,'Y')
  if part=='cover':return rot(j,1.96*u,'Y')
  if part=='lever':return rot(j,-1.36*u,'Y')
  if part=='spool':return rot(j,2*math.pi*u,'X')
  if part=='needle':return rot(j,-.94+1.512*u,'X')
  if part=='toggle':return rot(j,-.48+.97*u,'X')
  if part=='paper':return T((0,-.155*u,0))
 if k=='droid':
  if mode=='rail':return T((1.614*(2*u-1),0,0))
  if mode=='lift':return T((0,0,.627*(2*u-1) if part!='chassis' else 0))
  t=u*2*math.pi;motion=lambda t:frac(max(0.,min(1.,.5+.69*math.sin(t))))*2-1
  return T((1.614*motion(t),0,.627*motion(t*1.87+.49) if part!='chassis' else 0))
 return Matrix.Identity(4)
def mul(v,m):
 m=np.asarray(m,dtype='f')
 return v@m[:3,:3].T+m[:3,3]
def span(v):return np.array([v.min(0),v.max(0)])
def common(a,b):return np.minimum(a[1],b[1])-np.maximum(a[0],b[0])
def tree(v,f):return BVHTree.FromPolygons(v,f,all_triangles=True,epsilon=0.)
def pivot(o):
 while o:
  if 'actuator_id' in o:return o['actuator_id']
  o=o.parent
 return -1
class Part:
 def __init__(self,o):
  self.o=o;self.batch=o.get('batch',None);j=pivot(o);self.j=j
  self.name=o.name
  e=o.evaluated_get(graph);m=e.matrix_world.copy()
  if j!=-1:m=T(vp[j])@reg[j].evaluated_get(graph).matrix_world.inverted()@m
  self.m=m
  self.box=mul(np.asarray(e.bound_box,'f'),m)
  self.span=span(self.box)
 def label(self,ix):return self.mat[int(ix)] or 'unnamed'
 def geometry(self):
  e=self.o.evaluated_get(graph);d=e.to_mesh()
  v=np.empty((len(d.vertices),3),'f');d.vertices.foreach_get('co',v.ravel())
  f=np.empty((len(d.loop_triangles),3),'i');d.loop_triangles.foreach_get('vertices',f.ravel())
  tags=np.empty(len(f),'i');d.loop_triangles.foreach_get('material_index',tags)
  self.mat=[m.name if m else '' for m in d.materials] or ['']
  e.to_mesh_clear()
  return mul(v,self.m),f,tags
def clip(v,f,tags,region):
 c=v[f];keep=np.all((c.min(1)<=region[1])&(c.max(1)>=region[0]),axis=1)
 if not keep.any():return None
 f=f[keep];p,idx=np.unique(f,return_inverse=True);g=idx.reshape(-1,3).astype('i')
 return v[p],g,tags[keep]
def examine(holder,j,mode,number):
 sp=actor[j]['spec'];u=np.linspace(0,1,number)
 seq=[frame(j,float(q),mode) for q in u];label=sp['id'];k=sp['type'];part=sp.get('part')
 stats=dict(actor=j,rig=sp,mode=mode,poses=number,moving=[],fixed={},contacts=[])
 for live in holder:
  if live.j!=j:continue
  v,f,m=live.geometry()
  stats['moving'].append(live.name)
  if not len(f):continue
  bounds=[span(mul(live.box,t)) for t in seq]
  envelope=span(np.concatenate(bounds))
  candidates=[]
  for other in holder:
   if j==other.j or (common(envelope,other.span)<-.000004).any():continue
   if other.j!=-1:
    ospec=actor[other.j]['spec']
    if k=='gate' and ospec['type']==k and ospec['id']==label:continue
    if k=='droid' and ospec['type']==k and ospec['id']==label:
     if mode!='lift' or ospec['part']!='chassis':continue
   data=other.geometry()
   v2,f2,m2=data
   if not len(f2):continue
   # When the trip handle turns, the hood has already been lifted.
   if part=='lever' and other.j==77:v2=mul(v2,frame(77,1))
   if part=='lever' and other.j in [72,73,74,76]:continue
   tst=clip(v2,f2,m2,envelope+np.array([[-.00004]*3,[.00004]*3],'f'))
   if not tst:continue
   v2,f2,m2=tst
   stats['fixed'][other.name]=len(f2)
   candidates.append((other,span(v2),tree(v2,f2),v2,f2,m2))
  hits={}
  for r,(t,box1) in enumerate(zip(seq,bounds)):
   obj=None
   for other,box2,bvh,v2,f2,m2 in candidates:
    if (common(box1,box2)<-.000001).any():continue
    if obj is None:
     v1=mul(v,t);obj=tree(v1,f)
    overlaps=obj.overlap(bvh)
    if not overlaps:continue
    by=collections.Counter((int(m[h]),int(m2[l])) for h,l in overlaps)
    rep={}
    for h,l in overlaps:rep.setdefault((int(m[h]),int(m2[l])),(h,l))
    for pair,n in by.items():
     key=other.name,pair
     if key not in hits:
      h,l=rep[pair]
      p,q=span(v1[f[h]]),span(v2[f2[l]])
      center=(np.maximum(p[0],q[0])+np.minimum(p[1],q[1]))*.5
      hits[key]=dict(mover=live.name,batch=live.batch,material=live.label(pair[0]),fixed=other.name,other=other.batch,surface=other.label(pair[1]),samples=[],at=[round(float(x),6) for x in center],triangles=[h,l],peak=0)
     ob=hits[key];ob['samples'].append(r);ob['peak']=max(ob['peak'],n)
  stats['contacts'].extend(hits.values())
 return stats
def run():
 dst=sys.argv[sys.argv.index('--')+1]
 names=sys.argv[sys.argv.index('--')+2:]
 study=(home/'01 Audit/Mechanisms'/dst);study.mkdir(parents=True,exist_ok=True)
 objs={o for q in s.collection.children if q.name[:2] in ['01','02','03','04','05','06','07'] for o in q.all_objects}
 holder=[Part(o) for o in sorted(objs,key=lambda x:x.name) if o.type in ('MESH','FONT','CURVE') and (not o.hide_render or pivot(o) in (93,110))]
 print('scoped',len(holder),collections.Counter(q.j for q in holder).most_common(3),flush=True)
 for j,a in actor.items():
  specs=a['spec'];kind=specs['type'];part=specs.get('part');key=part or kind
  if kind=='reader' or (names and kind not in names and key not in names and str(j) not in names):continue
  parts=[q for q in holder if q.j==j]
  if not parts:
   print('off',j,specs,flush=True);continue
  n=95 if kind=='droid' else {'cassette':83,'lever':79,'cover':113,'gate':65,'camera':53,'uplink':45,'toggle':52,'needle':53,'droid':95,'key':11,'chair':23,'fan':37,'spool':51}.get(key,28)
  for mode in (['full','rail','lift'] if kind=='droid' and part!='chassis' else ['full']):
   path=study/('%03d %s.json'%(j,mode))
   if path.exists() and not os.getenv('RECHECK'):continue
   start=time.time();stats=examine(holder,j,mode,n)
   stats['seconds']=round(time.time()-start,3)
   path.write_text(json.dumps(stats))
   print(j,mode,specs['id'],key,'moving',len(parts),'static',len(stats['fixed']),'contacts',len(stats['contacts']),stats['seconds'],flush=True)
if __name__=='__main__':run()

