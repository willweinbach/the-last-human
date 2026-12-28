"""Re-open and evaluate every editorial strip at entry, quarter points, last and identified story events."""
import bpy as b,sys,json,numpy as np, math,hashlib
from pathlib import Path
from mathutils import Vector
home=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(home/'Source'))
from takes import timing
D=b.data
dst=sys.argv[sys.argv.index('--')+1]
s=next(q for q in D.scenes if q.get('campus'))
if b.context.window:b.context.window.scene=s
DGT=b.context.evaluated_depsgraph_get()
def curves(action,slot):
 for layer in action.layers:
  for st in layer.strips:
   for bag in st.channelbags:
    if slot and bag.slot_handle!=slot.handle:continue
    for f in bag.fcurves:yield f
def checksum(a):
 h=hashlib.sha256()
 for fc in curves(a,None):
  h.update(str((fc.data_path,fc.array_index)).encode())
  x=np.empty(2*len(fc.keyframe_points),dtype=np.float32);fc.keyframe_points.foreach_get('co',x);h.update(x.tobytes())
 return h.hexdigest()
registered=[a for a in D.actions if a.get('source_take')]
links={}
for o in list(s.objects)+[q.data for q in s.objects if q.type in ['CAMERA','LIGHT']]:
 ad=o.animation_data
 if not ad:continue
 for tr in ad.nla_tracks:
  for st in tr.strips:
   a=st.action
   if not a or not a.get('source_take'):continue
   links.setdefault(a,[]).append((st,o))
errors=[];records=[];tol=2e-4;total=0
for name,item in timing.items():
 sh=item['shot']
 ref=json.load(open(home/'01 Audit/Original'/('Cinema__work__stages__'+name+'.blend.json')))
 actions={a['source_action']:a for a in registered if a['source_take']==name}
 checks=[dict(curve=raw,count=num,matched=(raw in actions and checksum(actions[raw])==digest)) for raw,num,digest in ref['actions']]
 if not all(k['matched'] for k in checks):errors.append(('curve',name))
 samples=[]
 frames={int(1+(sh['end']-sh['start']-1)*f) for f in [0,.25,.5,.75,1]}
 if name=='breaker':frames.update([sh['release']-20,sh['release']])
 if name=='withdraw':frames.update(sh['breaks'][:2])
 for i in sorted(frames):
  f=i+sh['start'];s.frame_set(f)
  worst=0.;wname='';num=0;ok=True
  for raw,a in actions.items():
   if a not in links:errors.append(('not bound',name,raw));continue
   for strip,o in links[a]:
    if strip.action_slot is None:errors.append(('no slot',name,raw));continue
    if strip.frame_start!=sh['start']+1 or strip.frame_end!=sh['end']:errors.append(('time',name,raw))
    for fc in curves(a,strip.action_slot):
     expected=fc.evaluate(i)
     actual=o.path_resolve(fc.data_path)
     if hasattr(actual,'__len__'):actual=actual[fc.array_index]
     e=abs(actual-expected)
     if e>worst:worst=e;wname=raw
     if e>tol*max(1,abs(expected)):errors.append(('delta',name,i,raw,fc.data_path,fc.array_index,expected,actual));ok=False
     num+=1
  total+=num
  cues=[]
  for m in D.materials:
   if not m.get('cues'):continue
   for q in m.node_tree.nodes:
    if q.type!='MIX_RGB' or not q.label.startswith('Cue   /   '):continue
    take=q.label.split('   /   ')[-1];value=q.inputs[0].default_value
    if value>.9:cues.append((m.name,take))
    if abs(value-float(take==name))>.0001:errors.append(('cue',name,f,m.name,take,value))
  if len(cues)!=len(item)-1:errors.append(('cue count',name,f,cues))
  samples.append(dict(frame=f,relative=i,channels=num,largest_delta=worst,item=wname,pass_numeric=ok,plates=cues))
 records.append(dict(take=name,actions=checks,samples=samples))
 print(name,len(actions),'actions',len(samples),'times',len(errors),'cumulative exceptions',flush=True)
r=dict(source=b.data.filepath,scene=s.name,actions=len(registered),targets=sum(len(v) for v in links.values()),values=total,errors=errors,takes=records)
(home/'01 Audit'/(dst+' motion.json')).write_text(json.dumps(r,indent=1))
print('TOTAL',len(registered),total,len(errors),errors[:4],flush=True)
if errors:raise ValueError('Check evaluated samples.')
