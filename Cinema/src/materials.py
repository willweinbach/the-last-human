"""Reusable physical image materials in Blender. Asset paths point to original GPT-Image 2.6 scans."""
from pathlib import Path
import bpy as b
import numpy as np
from PIL import Image
from functools import lru_cache
library=Path('../output/imagegen')
sources={
 'Portrait   /   ada':('blackCeramic',1.2),
 'Portrait   /   atlas':('iron',1.8),
 'Portrait   /   eve':('pearlCeramic',1.2),
 'Silver':('chrome',.8),
 'Fibre   /   Live':('frost',1.5),
 'Carbon':('lead',1.2),
 'Gunmetal':('titan',1.4),
 'Void':('charcoal',1.0),
 'Medical copper':('drawnCopper',1.2)
}
@lru_cache
def stats(name):
 data=np.asarray(Image.open(library/(name+'.png')).convert('L'))/255.
 return float(data.mean()), max(.014,float(data.std()))
def skin(m,base,scale=1.,relief=.145,rough_variation=.11,bump_depth=.00085,amount=.65,coords='Object',flat=False):
 bs=m.node_tree.nodes.get('Principled BSDF')
 if not bs:raise ValueError('Expecting Principled material')
 m['physical_source']=base;m['surface_size']=scale
 height=bs.inputs['Normal'];rough=bs.inputs['Roughness'];color=bs.inputs['Base Color']
 rgb=tuple(color.default_value);r0=rough.default_value
 # prune any temporary lookdev nodes
 for n in list(m.node_tree.nodes):
  if n.type not in ['OUTPUT_MATERIAL','BSDF_PRINCIPLED']:m.node_tree.nodes.remove(n)
 new=m.node_tree.nodes.new;link=m.node_tree.links.new
 image=b.data.images.load(str((library/(base+'.png')).resolve()),check_existing=True)
 image.colorspace_settings.name='Non-Color'
 co=new('ShaderNodeTexCoord');co.location=(-1670,-20)
 mapping=new('ShaderNodeVectorMath');mapping.operation='SCALE';mapping.location=(-1460,0);mapping.inputs[3].default_value=1./scale
 link(co.outputs[coords],mapping.inputs[0])
 im=new('ShaderNodeTexImage');im.location=(-1210,0);im.image=image;im.label=base+'     /     GPT Image 2.6'
 im.projection='FLAT' if flat else 'BOX';im.projection_blend=.295
 link(mapping.outputs['Vector'],im.inputs['Vector'])
 mean,sd=stats(base)
 gray=new('ShaderNodeRGBToBW');gray.location=(-923,20);link(im.outputs[0],gray.inputs[0])
 def remap(name,x,y,a,b):
  value=new('ShaderNodeMapRange');value.location=(x,y);value.label=name
  value.inputs[1].default_value=mean-2.95*sd;value.inputs[2].default_value=mean+2.95*sd
  value.inputs[3].default_value=a;value.inputs[4].default_value=b
  link(gray.outputs[0],value.inputs[0]);return value
 mult=new('ShaderNodeVectorMath');mult.operation='SCALE';mult.location=(-408,286);mult.inputs[0].default_value=rgb[:3]
 signal=remap('Pigment   /   reflectance variation',-703,376,max(.06,1-amount),1+amount)
 link(signal.outputs[0],mult.inputs[3]);link(mult.outputs[0],color)
 if bs.inputs['Emission Strength'].default_value:
  link(mult.outputs[0],bs.inputs['Emission Color'])
 ro=remap('Microroughness',-678,66,min(.99,r0+rough_variation),max(.04,r0-rough_variation));link(ro.outputs[0],rough)
 h=remap('Surface relief',-722,-228,0,1)
 bump=new('ShaderNodeBump');bump.location=(-393,-144);bump.inputs['Strength'].default_value=relief;bump.inputs['Distance'].default_value=bump_depth
 link(h.outputs[0],bump.inputs['Height']);link(bump.outputs['Normal'],height)
 return m
def finish_faces():
 for m in b.data.materials:
  if m.users==0:continue
  if m.name not in sources:raise ValueError('Unmapped '+m.name)
  name,scale=sources[m.name]
  skin(m,name,scale,.32 if name in ['iron','lead'] else .19,.094,.0028,.37)
def pack():
 for im in b.data.images:
  if im.source=='FILE' and not im.packed_file: im.pack()
