"""Shorten review iterations. Start from a reopened stage and add supported layers once."""
import bpy as b,sys,os,json
os.environ['K_REVISIT']='1'
from pathlib import Path
from types import SimpleNamespace
home=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(home/'Source'))
from mill import *
import extra,optics,merge
version,steps=sys.argv[sys.argv.index('--')+1:]
from site_data import doc,points,indices
walk=SimpleNamespace(points=points,indices=indices,doc=doc,point=extra.pt)
reg={x['actuator_id']:x for x in s.objects if 'actuator_id' in x}
batches={x['batch']:x for x in s.objects if 'batch' in x}
lights={int(x.name.split(' · ')[-1]):x for x in s.objects if 'circuit' in x}
C={q:next(c for c in s.collection.children if c.name.startswith('%02d  '%j)) for j,q in enumerate(['lobby','spine','staff','ops','archive','compute','plant','camera'],1)}
print('Sources',len(batches),len(reg),len(lights),flush=True)
extra.add(optics.shots)
for name,sp in list(optics.shots.items()):
 if name.startswith(tuple('FGHJKLMNPQ')):
  old=s.objects.get(name);cam=optics.place(s,name,old,at_frame=False)
  if not old:
   cam.name=name;cam.data.name=name+'  •  36 mm';move(C['camera'],cam);cam.data.display_size=.16;cam.hide_set(True)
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
if 'O' in steps:
 import outer_revision
 outer_revision.build(s,reg,lights,batches,C,steps)
for o in s.objects:
 if o.type in ['CAMERA','LIGHT'] and o!=s.camera:o.hide_set(True)
s.frame_set(1);s['edition']=version;fit_types();b.context.view_layer.update();merge.collapse()
save(home/'02 Stages'/('Campus '+version+'.blend'))
