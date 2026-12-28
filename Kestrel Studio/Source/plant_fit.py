"""Independent post-load grove survey. BVH uses real transformed trunks, including cut branches and roots."""
import json,sys,math,collections
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
import bpy as b,numpy as np
home=Path(__file__).resolve().parents[1];s=b.context.scene
out=home/'01 Audit'/'Branch study';out.mkdir(exist_ok=True)
tag=sys.argv[-1]
def group_key(o):return tuple(round(t,4) for t in o.matrix_world.translation)
def response(o,flag):
 m=o.modifiers[0];sock=next(k for k in m.node_group.interface.items_tree if k.socket_type=='NodeSocketBool')
 getattr(m.properties.inputs,sock.identifier).value=flag;o.update_tag()
hosts=[o for o in s.objects if o.get('bough_count')]
floor=[o for o in s.objects if o.get('patch_count')]
trunks=[o for o in s.objects if o.type=='MESH' and 'bark and leaders' in o.data.name]
lookup=collections.defaultdict(list)
for o in hosts:lookup[group_key(o)].append(o)
lost={}
for a in trunks:
 compare=lookup[group_key(a)]
 if len(compare)!=2 or any(np.max(abs(np.array(a.matrix_world)-np.array(g.matrix_world)))>.0002 for g in compare):lost[a.name]=[o.name for o in compare]
print('STAND',len(trunks),len(hosts),len(lost),'host faults',flush=True)
# Reuse immutable mesh lists across the entire stand. Reject pairs by actual world bounds first.
memo={};pos=[]
for a in trunks:
 if a.data not in memo:
  v=np.empty(len(a.data.vertices)*3,'f');a.data.vertices.foreach_get('co',v)
  memo[a.data]=v.reshape(-1,3).astype('d'),[tuple(f.vertices) for f in a.data.polygons]
 t=np.asarray(a.matrix_world);v=memo[a.data][0]
 co=v@t[:3,:3].T+t[:3,3]
 pos.append([co.min(0),co.max(0)])
box=np.asarray(pos)
mask=np.all(box[None,:,1,:]>box[:,None,0,:],axis=2);pairs=list(zip(*np.where(np.triu(mask&mask.T,1))))
def tree(k):
 a=trunks[k];v,f=memo[a.data];t=np.asarray(a.matrix_world)
 return BVHTree.FromPolygons(v@t[:3,:3].T+t[:3,3],f)
hits={}
for i,j in pairs:
 x=tree(i).overlap(tree(j))
 if x:hits[trunks[i].name+' vs '+trunks[j].name]=len(x)
st=np.array([group_key(q) for q in trunks]);gap=np.linalg.norm(st[None,:,:2]-st[:,None,:2],axis=2)+np.eye(len(st))*1e6
print('STAND',len(pairs),'tested',len(hits),'contacts',round(gap.min(),3),'m min plan distance',flush=True)
measure={}
for flag in [False,True]:
 for o in hosts+floor:response(o,flag)
 b.context.view_layer.update()
 dep=b.context.evaluated_depsgraph_get()
 counts=collections.Counter();masters=collections.Counter()
 for inst in dep.object_instances:
  if inst.is_instance and inst.object and inst.parent and (inst.object.get('nursery') or inst.object.get('provenance')=='Ground library'):
   counts[inst.parent.name]+=1;masters[inst.object.name]+=1
 missing={o.name:(o['bough_count'],counts[o.name]) for o in hosts if o['bough_count']!=counts[o.name]}
 for o in floor:
  n=o['patch_count'] if flag else math.ceil(o['patch_count']/8)
  if n!=counts[o.name]:missing[o.name]=(n,counts[o.name])
 rec=dict(branches=sum(counts[o.name] for o in hosts),patches=sum(counts[o.name] for o in floor),errors=missing,masters=dict(masters))
 print('LOAD',flag,rec['branches'],rec['patches'],len(missing),'count faults',flush=True)
 measure[str(flag)]=rec
(out/(tag+' stands.json')).write_text(json.dumps(dict(file=b.data.filepath,trunks=len(trunks),all_pairs=len(trunks)*(len(trunks)-1)//2,overlapping_bounds=len(pairs),bvh_hits=hits,closest_origins_m=float(gap.min()),transform_errors=lost,settings=measure),indent=2,ensure_ascii=False))
assert not lost and not hits and all(not r['errors'] for r in measure.values())

