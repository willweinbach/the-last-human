import bpy as b, collections, json, sys, time
from pathlib import Path
home=Path(__file__).resolve().parents[1]
s=b.context.scene;dep=b.context.evaluated_depsgraph_get()
stamp=sys.argv[-1];out=home/'01 Audit/Branch study';out.mkdir(exist_ok=True)
masters={ob.name:ob for ob in s.objects if ob.get('nursery')};src={ob.name:ob for ob in s.objects if ob.get('bough_count')}
targets=sum(ob['bough_count'] for ob in src.values())
print('Stand',stamp,'masters',len(masters),'lattices',len(src),'expect',targets,flush=True)
tree=collections.Counter();instances=collections.Counter()
for inst in dep.object_instances:
 if inst.is_instance and inst.object and inst.object.name in masters:
  obj=inst.object.name;instances[obj]+=1
  if inst.parent:tree[inst.parent.name]+=1
print('Instanced',sum(instances.values()),'over',len(tree),'hosts',instances,flush=True)
for name,o in list(src.items())[:2]:
 print(name,o.data.name,[round(x,2) for x in o.dimensions],len(o.data.vertices),o.modifiers[0].show_render)
print('Miscounts',len([o for o in src.values() if o['bough_count']!=tree[o.name]]))
(out/(stamp+'.json')).write_text(json.dumps(dict(expected=targets,instances=sum(instances.values()),sources=dict(instances),tree={n:dict(expected=o['bough_count'],measured=tree[n],model=o.data.name) for n,o in src.items()}),indent=1))
assert targets==sum(instances.values()) and len(src)==len(tree)
