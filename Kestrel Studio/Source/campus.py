"""Non-destructive assembly. Camera and actuator coordinates remain local to Unit B."""
import os,sys,json,shutil,bpy as b
from pathlib import Path
import numpy as np
home=Path(__file__).resolve().parents[1];root=home.parent
version,shell,steps=sys.argv[sys.argv.index('--')+1:]
os.chdir(root/'Cinema')
sys.path[:0]=[str(home/'Source'),str(root/'Cinema/src')]
sys.path.append(str(root/'.local/signal-studio/lib/python3.13/site-packages'))
os.environ['SITE']=str(home/'Work/Site')
import walk,stage,study,optics,extra
s=walk.base();study.film_setup(s,288,.018)
s.name='Kestrel 07  |  Campus'
import mill,finish_sets,merge
doc=walk.doc
rooms=['lobby','spine','staff','ops','archive','compute','plant']
exclude={226,227,228,229,230,258,259,260,318,319,320,481,482,483,527,528,529,530}
original=walk.addmesh
src=doc['batches'];names={d['start']:i for i,d in enumerate(src)}
doc['batches']=[k for i,k in enumerate(src) if i not in exclude]
batches={};removed=0
def import_unit(title,ix,face,glass):
 global removed
 index=names[ix.start]
 used,remap=np.unique(face,return_inverse=True)
 removed+=int(ix.stop-ix.start-len(used))
 pts=used.astype(np.int64)+ix.start
 o=original(title,pts,remap.reshape(-1,3),glass)
 o['batch']=index;o['source_vertices']=ix.stop-ix.start;o['source_room']=src[index]['room']
 batches[index]=o
 return o
walk.addmesh=import_unit
reg=walk.build(rooms)
doc["batches"]=src
raw=list(s.objects)
b.context.view_layer.update()
assert len(reg)==len(doc['actors']) and len(batches)==513
print('Clean source meshes',len(batches),'trimmed unreferenced vertices',removed,flush=True)
if 'M' in steps:
 for (name,glass,_),mat in walk.cache.items():finish_sets.refine(name,mat,glass)
C={};lights={}
def folder(key,name):C[key]=mill.col(name)
def move(o,k):mill.move(C[k],o)
folder('camera','08   |   Camera department')
for j,room in enumerate(rooms):
 folder(room,'%02d   |   '%(j+1)+['Intake','North hall','Shift office','Operations','Archive','Compute','Plant'][j])
for o in raw:
 if o.type=='LIGHT':
  i=int(o.name.split('   /   ')[1]);rec=doc['lamps'][i];room=rec['room']
  lights[i]=o;o['circuit']=rec['circuit'];o['nominal_power']=o.data.energy;o.name='%s · %s · %03d'%(room,rec['circuit'],i)
  if 'L' in steps:finish_sets.light(o,rec,i)
 elif o.type=='CAMERA':move(o,'camera');continue
 elif o.type=='EMPTY':
  i=int(o.name.split('   /   ')[-1]);a=doc['actors'][i];room=a['room'];o['mechanism']=json.dumps(a['spec']);o['actuator_id']=i
  for ch in o.children:
   if a['spec'].get('part')=='cassette' and a['spec']['id']!='tape':ch.hide_render=True
   move(ch,room)
 elif o.parent:continue
 else:room=o.name.split('   /   ')[0]
 move(o,room);o['room']=room
for i,o in batches.items():
 if not o.parent:
  lead=max(o.data.materials,key=lambda m:1).name.split('   /   ')[-1]
  o.name='%03d   /   %s   •   %s'%(i,src[i]['room'],lead)
  o.data.name=o.name
s['site']=doc['manifest'];s['source_triangles']=doc['nIndices']//3
s['pivots']=len(reg);s['campus']=True;s['edition']=version
for im in list(b.data.images):
 if im.source!='FILE' or not im.filepath:continue
 f=Path(b.path.abspath(im.filepath));dest=home/'Media/Facility'/f.name
 if not dest.exists():dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(f,dest)
 im.filepath=str(dest)
if 'E' in steps:datum=merge.annex(home/'02 Stages'/('Approach shell-'+shell+'.blend'))
extra.add(optics.shots);first=True
for name in list(optics.shots):
 if not name.startswith(('F','G','H','J','K','L','M','N','P')):continue
 cam=optics.place(s,name,s.camera if first else None);cam.name=name;cam.data.name=name+'  •  36 mm';move(cam,'camera');cam.data.display_size=.16
 first=False
s.camera=b.data.objects['F01 North hall']
s.frame_set(1);s.frame_end=2160
mill.tune(s);s.render.resolution_x=4096;s.render.fps=24;s.render.filepath='//Output/Campus/'
s.cycles.volume_bounces=2;s.cycles.adaptive_threshold=.016;s.cycles.samples=320;s.cycles.transmission_bounces=10;s.cycles.max_bounces=12
s.view_settings.exposure=.126
optics.gpu(s)
if 'A' in steps:
 import takes
 takes.build(s,reg,lights,batches,C,walk,steps)
if 'J' in steps:
 import organized
 organized.arrange(batches,C);organized.thicken(batches)
if 'P' in steps:
 import interiors
 interiors.build(s,reg,lights,batches,C,steps)
if 'Q' in steps:
 import site_qc
 site_qc.build(s,reg,lights,batches,C,steps)
for o in s.objects:
 if o.type in ['CAMERA','LIGHT'] and o!=s.camera:o.hide_set(True)
s.frame_set(1);mill.fit_types();b.context.view_layer.update();merge.collapse()
mill.view_setup(s,(0.,-.247,1.58),(0,.96,.07),8.5)
mill.save(home/'02 Stages'/('Campus '+version+'.blend'))
