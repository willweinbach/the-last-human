from pathlib import Path
import sys,os
sys.path.insert(0,str(Path(__file__).parent))
from finishes import *
import optics, extra
extra.add(optics.shots)
old={o.name:o for o in D.objects};cl={int(c.name[:2]):c for c in D.collections if c.name[:2].isdigit()}
version,areas=sys.argv[sys.argv.index('--')+1:]
tune(s);s.view_settings.exposure=.18;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.0024,.0042,.0072,1)
if 'B' in areas:
 import isolate
 isolate.build(cl[5],old)
if 'A' in areas:
 import north
 north.build(cl[1],old)
if 'C' in areas or 'D' in areas:
 import signalart
 signalart.build(cl,old)
fit_types()
lenses=col('71    Study cameras  ·  static',cl[7])
for name,sp in optics.shots.items():
 if name[0] in areas and len(sp)>1:camera(lenses,name,*sp[1:])
s.frame_set(49 if 'A' in areas else 1840)
for ob in list(D.objects):
 if ob.type=='CAMERA':ob.data.display_size=.12
view_setup(s,(0,5.9,1.42),(0,1,-.01),6.3)
s['release']=version;s['design_notes']='The Incident 041 camera remains bound to the original 2,160-frame performance. Other cameras are for independent inspection.'
save(home/'02 Stages'/('Incident '+version+'.blend'))
