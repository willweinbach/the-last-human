import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
"""Controlled refractive-path and label tests. Images only."""
from mill import *
import optics
p=D.materials['Window   /   glass'];t=p.node_tree;bs=bsdf(p)
print('initial',s.cycles.blur_glossy,[(n.name,n.inputs[0].default_value) for n in t.nodes if n.type=='BUMP'],[o.name for o in s.objects if o.get('batch') in {36,37}],flush=True)
for i in [1,2,3,4,5,6]:
 keys=['P01']
 if i==2:s.cycles.blur_glossy=0.;keys+=['P05','Q26','K10']
 if i==3:
  for link in list(bs.inputs['Normal'].links):t.links.remove(link)
  bs.inputs['Roughness'].default_value=.002
 if i==4:os.environ['K_STRESS']='unfiltered'
 if i==5:
  del os.environ['K_STRESS']
  for o in s.objects:
   if o.get('domain')=='glass':o.hide_render=True
 if i==6:
  for o in s.objects:
   if o.get('domain')=='glass':o.hide_render=False
  s.cycles.blur_glossy=.112
  bs.inputs['Roughness'].default_value=.017
  keys+=['P05','K10','Q26']
 sys.argv=['blender','--','Work/diopter-'+str(i),'1048','23',*keys]
 optics.run()
