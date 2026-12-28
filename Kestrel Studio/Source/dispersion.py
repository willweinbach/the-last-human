"""Bench measurements on the archive, with live polishing layers and parallel glass."""
import sys,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from mill import *
import optics
def tune(name,scale1=.0125):
 t=D.materials[name].node_tree;p=bsdf(D.materials[name]);r=p.inputs['Roughness']
 if r.is_linked:print(name,'roughness from',r.links[0].from_node.label,flush=True)
 for n in t.nodes:
  if n.label=='Bounded roughness':n.inputs[1].default_value=.0047;n.inputs[2].default_value=.028
  if n.label=='Relative spread of specular reflections':
   n.inputs[3].default_value=.0074;n.inputs[4].default_value=-.00647
  if n.label=='Base roughness + handling' and not n.inputs[0].is_linked:
   n.inputs[0].default_value=scale1
  if n.type=='BUMP':n.inputs['Distance'].default_value=.000012;n.inputs['Strength'].default_value=.032
 p.inputs['Coat Weight'].default_value=.007
 p.inputs['Coat Roughness'].default_value=.071
def test():
 p=D.materials['Window   /   glass'];t=p.node_tree;bs=bsdf(p)
 print('roughness links',bs.inputs['Roughness'].is_linked,'clamp',s.cycles.sample_clamp_indirect,s.cycles.blur_glossy,flush=True)
 for i in [7,8,9,10,11]:
  keys=['P01'];samples=26;width=1112
  if i==7:tune('Window   /   glass')
  if i==8:
   s.cycles.blur_glossy=.084;keys+=['P05','K10','Q26','Q29','Q30','Q33','Q35']
  if i==9:
   samples=120;os.environ.update(K_MIN='36',K_NOISE='.012')
  if i==10:
   os.environ.update(K_MIN='6',K_NOISE='.041')
   for name in ['Normal','Roughness']:
    for k in list(bs.inputs[name].links):t.links.remove(k)
   bs.inputs['Roughness'].default_value=.00002;bs.inputs['Coat Weight'].default_value=.0;s.cycles.blur_glossy=0.
  if i==11:
   n=t.nodes.new('ShaderNodeBsdfGlass');n.inputs['IOR'].default_value=1.518;n.inputs['Roughness'].default_value=0.
   n.inputs[0].default_value=(.956,.978,.991,1)
   m=next(l for l in t.nodes if l.type=='MIX_SHADER')
   t.links.new(n.outputs[0],m.inputs[1]);keys+=['P05','K10']
  sys.argv=['blender','--','Work/diopter-'+str(i),str(width),str(samples),*keys]
  optics.run()
if __name__=='__main__':test()
