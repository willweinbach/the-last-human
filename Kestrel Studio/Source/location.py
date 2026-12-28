import os,sys,json,shutil,bpy as b
from pathlib import Path
import numpy as np
home=Path(__file__).resolve().parents[1];root=home.parent
os.chdir(root/'Cinema')
sys.path[:0]=[str(home/'Source'),str(root/'Cinema/src')]
sys.path.append(str(root/'.local/signal-studio/lib/python3.13/site-packages'))
os.environ['SITE']=str(home/'Work/Site')
import walk,stage,study,optics,extra
s=walk.base();study.film_setup(s,192,.023)
s.name='Kestrel 07  |  Facility'
doc=walk.doc
rooms=['lobby','spine','staff','ops','archive','compute','plant']
reg=walk.build(rooms)
raw=list(s.objects)
b.context.view_layer.update()
assert len(reg)==len(doc['actors'])
C={}
def folder(key,name):
 c=b.data.collections.new(name);s.collection.children.link(c);C[key]=c
def move(o,k):
 if o.name in C[k].objects:return
 C[k].objects.link(o);s.collection.objects.unlink(o)
folder('camera','08   |   Camera department')
for j,room in enumerate(rooms):
 folder(room,'%02d   |   '%(j+1)+['Intake','North hall','Shift office','Operations','Archive','Compute','Plant'][j])
for o in raw:
 if o.type=='LIGHT':
  i=int(o.name.split('   /   ')[1]);rec=doc['lamps'][i];room=rec['room']
  o['circuit']=rec['circuit'];o['nominal_power']=o.data.energy;o.name='%s · %s · %03d'%(room,rec['circuit'],i)
 elif o.type=='CAMERA':move(o,'camera');continue
 elif o.type=='EMPTY':
  i=int(o.name.split('   /   ')[-1]);a=doc['actors'][i];room=a['room'];o['mechanism']=json.dumps(a['spec'])
  for ch in o.children:
   if a['spec'].get('part')=='cassette' and a['spec']['id']!='tape':ch.hide_render=True
   move(ch,room)
 elif o.parent:continue
 else:room=o.name.split('   /   ')[0]
 move(o,room);o['room']=room
s['site']=doc['manifest'];s['source_triangles']=doc['nIndices']//3
s['pivots']=len(reg)
extra.add(optics.shots);first=True
for name in list(optics.shots):
 if not name.startswith(('F','G')):continue
 cam=optics.place(s,name,s.camera if first else None);cam.name=name;cam.data.name=name+'  •  36 mm';move(cam,'camera');cam.data.display_size=.16
 first=False
s.camera=b.data.objects['F01 North hall'];s.render.use_border=False;s.render.filepath='//Plates/Facility/'
s.frame_set(1);s.frame_end=2160
s.render.threads_mode='AUTO'
optics.gpu(s)
for im in b.data.images:
 if im.source!='FILE' or not im.filepath: continue
 f=Path(b.path.abspath(im.filepath));dest=home/'Media'/'Facility'/f.name
 if not dest.exists():dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(f,dest)
 im.filepath=str(dest)
b.ops.file.make_paths_relative() if b.data.filepath else None
print('SET',len(s.objects),'objects',len(b.data.images),'images',len(reg),'actuators',flush=True)
for im in b.data.images:
 if im.source=='FILE' and im.filepath:im.filepath='//../Media/Facility/'+Path(im.filepath).name
b.ops.wm.save_as_mainfile(filepath=str(home/'02 Stages'/'Facility v001.blend'),compress=True,relative_remap=False)
