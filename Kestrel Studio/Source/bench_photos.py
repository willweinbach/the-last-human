"""Isolated, neutral-light QC of actual kit. Camera/lighting remain in a disposable scene.
Read-only Blender library links. Preserves placement and the original material and modifier stacks."""
import bpy as b,sys,os,json,math,time
from pathlib import Path
from mathutils import Vector
home=Path(__file__).resolve().parents[1]
out=home/'Work'/os.getenv('KIT_ROOM','Details')
out.mkdir(parents=True,exist_ok=True)
D=b.data
A='Approach v045'
C='Campus v005'
I='Incident v040'
b.ops.wm.read_factory_settings(use_empty=True)
src={}
for unit,prev in ((A,'Approach v043'),(C,'Campus v004'),(I,'Incident v039')):
 s=json.loads((home/'01 Audit'/'Release'/('Kestrel Studio__02 Stages__'+prev+'.blend.json')).read_text())
 src[unit]=s['objects']
def select(unit,fn):
 return {o['name'].replace('F07–F012','F07–F12') for o in src[unit] if fn(o['name'],o['parent'] or '')}
items=[]
def study(title,unit,objects,eye,target,mm,radius):
 items.append((title,unit,objects,eye,target,mm,radius))
for k,sg,x,y,z in (('E',1,11.868,-.687,10.071),('W',-1,-11.24,-1.017,13.764)):
 pick=select(A,lambda n,p:n.startswith(('Gate '+k+'   /','Landing '+k+'   /')))
 study(('01' if k=='E' else '02')+' Roof guard '+k,A,pick,(x+sg*.079,y-.045,z+.905),(x+sg*.363,y+.334,z+1.053),77,.53)
cup=select(A,lambda n,p:n.startswith('Intake · suspended ceiling') and n.partition('counter · ')[2] and not n.endswith(('dry_graphite','dry_graphite.001','dry_glass')))
study('03 Counter cup',A,cup,(1.509,3.074,1.337),(1.353,3.371,1.193),49,.364)
handle=select(A,lambda n,p:p.startswith(('Intake   /   Right door','Intake   /   Left door')) or n.endswith('   /   Hinge')and n.startswith(('Right','Left')))
study('04 Entrance grip',A,handle,(.578,-.677,1.768),(.222,-.133,1.617),62,.727)
fan=select(A,lambda n,p:p=='Wheel   /   01' or n=='HV   /   Air path and motor cradles')
study('05 Inlet',A,fan,(-16.573,26.417,10.498),(-17.054,28.157,10.132),34,1.85)
study('06 Bearing spider',A,fan,(-17.439,29.901,9.774),(-17.047,28.484,10.185),27,1.516)
links=select(C,lambda n,p:p=='Break panel   /   04')
study('07 Fuses',C,links,(14.987,7.615,1.548),(14.262,7.485,1.221),29,.82)
drop=select(I,lambda n,p:n.startswith(('Overhead drop  /  cast boot','Strut hangers and cross rails','Gland blocks and stabilisers','Cable ladder and folded returns','Flanged unions and pipe bands','Bus conductors  /  flow and return pipes')))
study('08 Drops',I,drop,(-1.851,-6.026,2.758),(-1.476,-5.116,3.06),43,1.05)
collections={}
shots={}
for unit in (A,C,I):
 path=home/'02 Stages'/(unit+'.blend')
 requested=set().union(*(p[2] for p in items if p[1]==unit))
 with D.libraries.load(str(path),link=True,relative=False) as (source,dest):
  assert not requested-set(source.objects),requested-set(source.objects)
  dest.objects=sorted(requested)
 collections[unit]={o.name:o for o in dest.objects}
 print('SOURCES',unit,len(requested),flush=True)
s=b.context.scene
s.world=D.worlds.new('Photometric tent')
bg=s.world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.203,.248,.321,1);bg.inputs[1].default_value=.692
r=s.render;r.engine='CYCLES'
r.resolution_x=int(os.getenv('BENCH_WIDTH',1456));r.resolution_y=round(r.resolution_x*9/16);r.resolution_percentage=100
r.image_settings.file_format='PNG';r.image_settings.color_mode='RGB';r.image_settings.color_depth='16'
r.use_persistent_data=False
s.cycles.device='CPU';s.cycles.use_denoising=True;s.cycles.denoising_use_gpu=False;s.cycles.samples=int(os.getenv('BENCH_SPP',18))
s.cycles.adaptive_threshold=.043;s.cycles.adaptive_min_samples=5;s.cycles.max_bounces=6;s.cycles.transmission_bounces=5
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
def point(o,x,p):
 o.location=x;o.rotation_euler=(Vector(p)-Vector(x)).to_track_quat('-Z','Y').to_euler()
def add(name,d):
 o=D.objects.new(name,d);s.collection.objects.link(o);return o
s.camera=cam=add('Alignment',D.cameras.new('Inspection lens'));cam.data.sensor_width=36;cam.data.clip_start=.002
lights=[]
for j,(rgb,offset,px,py,power) in enumerate([((1,.911,.782),(-.863,-.637,1.194),1.52,.821,36),((.807,.89,1),(.845,.653,.248),.434,1.4,22),((1,.975,.959),(.311,-1.187,.218),.119,.875,8)]):
 l=add('Softbox '+str(j),D.lights.new('Panel','AREA'));l.data.color=rgb;l.data.shape='RECTANGLE'
 lights.append((l,Vector(offset),px,py,power))
for name,unit,subset,x,p,lens,span in items:
 if len(sys.argv)>1 and '--' in sys.argv and name[:2] not in sys.argv[sys.argv.index('--')+1:]:continue
 assert subset
 links=set()
 for ident in subset:
  ob=collections[unit][ident]
  while ob:
   if ob not in links:links.add(ob);s.collection.objects.link(ob)
   ob=ob.parent
 cam.data.lens=lens;point(cam,x,p)
 for o,offset,w,h,power in lights:
  point(o,Vector(p)+offset*span,p);o.data.energy=power*span**2;o.data.size=w*span;o.data.size_y=h*span
 b.context.view_layer.update()
 r.filepath=str(out/(name+'.png'))
 print('SHOT',name,len(subset),flush=True)
 t=time.monotonic()
 b.ops.render.render(write_still=True)
 record=dict(name=name,stage=unit,objects=sorted(subset),eye=x,target=p,lens=lens,lighting='three softboxes, neutral world',samples=s.cycles.samples,width=r.resolution_x,seconds=round(time.monotonic()-t,2))
 (out/(name+'.json')).write_text(json.dumps(record,indent=1,ensure_ascii=False))
 print('FINISH',name,record['seconds'],flush=True)
 for o in links:s.collection.objects.unlink(o)

