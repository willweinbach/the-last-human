"""Test the ladder and gate stops and clearances at all heights as installed."""
import sys,bpy as b,numpy as np,json,math,itertools,collections
from pathlib import Path
from mathutils import Matrix,Vector
from mathutils.bvhtree import BVHTree
s=b.context.scene;D=s.objects;graph=b.context.evaluated_depsgraph_get()
dest=Path(__file__).resolve().parents[1]/'01 Audit'/'Mechanisms'/(sys.argv[-1]+'-stairs.json')
def cloud(o):
 box=np.array(o.bound_box);M=np.array(o.matrix_world)
 return box@M[:3,:3].T+M[:3,3]
def geo(o,p):
 e=o.evaluated_get(graph);m=e.to_mesh();m.calc_loop_triangles();M=np.array(p.inverted()@o.matrix_world)
 v=np.empty(len(m.vertices)*3,'f');m.vertices.foreach_get('co',v)
 f=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('vertices',f)
 e.to_mesh_clear();return v.reshape(-1,3)@M[:3,:3].T+M[:3,3],f.reshape(-1,3)
class P:
 def __init__(self,v,f,obj):
  self.v=v;self.f=f;self.refs=obj
  self.tree=BVHTree.FromPolygons(v,f,all_triangles=True)
  self.lo=v.min(0);self.hi=v.max(0)
 def shift(self,x,t):
  M=np.array(Matrix.Rotation(t,3,'Z'))
  return P((self.v-x)@M.T+x,self.f,self.refs)
def gather(objects,M):
 V=[];F=[];L=[];cut=0
 for o in objects:
  if o.type not in ('MESH','CURVE','FONT'):continue
  v,f=geo(o,M)
  if not len(f):continue
  inside=(abs(v[:,0])<2.4)&(abs(v[:,1])<2.12)&(v[:,2]<2.94)&(v[:,2]>-.5)
  # Keep spanning faces as well as small fixtures.
  a=v[f]
  sel=((a.min(1)<[.621,2.11,15.12])&(a.max(1)>[-.621,-.87,-.22])).all(1)
  if not sel.any():continue
  f=f[sel];vi,rev=np.unique(f.ravel(),return_inverse=True)
  V.append(v[vi]);F.append(rev.reshape(-1,3)+cut)
  cut+=len(vi);L.extend([o.name]*len(f))
 return P(np.concatenate(V),np.concatenate(F),L)
def pairs(p,q):
 if (p.lo>q.hi).any() or (p.hi<q.lo).any():return {}
 hits=p.tree.overlap(q.tree)
 return collections.Counter((p.refs[i],q.refs[j]) for i,j in hits)
data={}
for d in D:
 if d.get('ladder_motion')!='guard':continue
 k=d.name.split('|')[1].split('•')[0].strip()
 base=d.parent;m=base.matrix_world;drop=next(o for o in base.children if o.get('ladder_motion')=='extension')
 fixed=[];external=[]
 movable=set(d.children_recursive+drop.children_recursive)
 for o in D:
  if o in movable or o.type not in ('MESH','CURVE','FONT') or o.hide_render or o.name.startswith(('Marine layer','Wind driven','Rain in','Cooling ·','Return air ·','Storm','Watershed','Canyon road','Mountain','Filter media')) or o.get('bough_count') or o.get('patch_count'):continue
  box=cloud(o);pt=np.array(m.translation)
  if np.all(box.max(0)>pt-[.622,.87,.19]) and np.all(box.min(0)<pt+[.622,2.11,15.15]):
   fixed.append(o)
   if o.parent!=base and not (o.type=='CURVE' and o.data.bevel_depth<.0031 and o.data.bevel_depth>.00298):external.append(o)
 L=gather(d.children_recursive,m)
 R=gather(drop.children_recursive,m)
 F=gather(fixed,m);stats=collections.defaultdict(list)
 for i in range(161):
  p=L.shift(np.array(d.location),d['gate_radians']*i/160)
  q=P(R.v-[0,0,i/160*drop['lift_m']],R.f,R.refs)
  for u,v in [(p,F),(q,F)]:
   for pair,n in pairs(u,v).items():stats[' × '.join(pair)].append((i,n))
 print(k,'Moving',len(movable),'fixed',len(fixed),'pairs',len(stats),flush=True)
 for name,events in sorted(stats.items()):print(k,name,len(events),events[0],events[-1],flush=True)
 adj=gather(external,m)
 inner=gather([o for o in fixed if o not in external],m)
 X=inner.tree.overlap(adj.tree)
 h=collections.defaultdict(list)
 for i,j in X:h[inner.refs[i]+' × '+adj.refs[j]].extend(inner.v[inner.f[i]])
 for key,v in sorted(h.items()):
  pts=np.array(v)
  print('Seat',k,key,len(v)//3,pts.min(0).round(3),pts.max(0).round(3))
 data[k]={'moving':len(movable),'fixed':len(fixed),'steps':161,'events':dict(stats),'interfaces':{q:len(v)//3 for q,v in h.items()}}
assert len(data)==2
dest.write_text(json.dumps(data,ensure_ascii=False,indent=1))
