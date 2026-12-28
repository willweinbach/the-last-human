"""Continuous wall projections. Maintain runoff direction through each vertical repeat.
Crossfade a second, offset survey near each joint instead of reversing gravity every period.
All material channels are derived from this same continuous reading of the source plate.
"""
import sys,re,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy as b

def tensor(im,name):
 g=b.data.node_groups.new(name,'ShaderNodeTree')
 g.interface.new_socket(name='Survey',in_out='INPUT',socket_type='NodeSocketVector')
 g.interface.new_socket(name='Pigment',in_out='OUTPUT',socket_type='NodeSocketColor')
 def node(code,x,y,label):
  n=g.nodes.new(code);n.location=(x,y);n.label=label;return n
 w=g.links.new
 inp=node('NodeGroupInput',-1140,65,'Survey in metres')
 out=node('NodeGroupOutput',635,116,'Common signal')
 c=node('ShaderNodeSeparateXYZ',-902,63,'Height');w(inp.outputs[0],c.inputs[0])
 def math(op,a,x,y,constant=None):
  n=node('ShaderNodeMath',x,y,'');n.operation=op
  w(a,n.inputs[0])
  if constant!=None:n.inputs[1].default_value=constant
  return n.outputs[0]
 dist=math('PINGPONG',c.outputs[2],-639,408,.5)
 ratio=node('ShaderNodeMapRange',-376,414,'Crossfade at the joint')
 ratio.interpolation_type='SMOOTHERSTEP';ratio.clamp=True
 w(dist,ratio.inputs[0])
 for k,v in enumerate((.0015,.127,1.,0.)):ratio.inputs[k+1].default_value=v
 cross=node('ShaderNodeMixRGB',396,120,'Vertical phase')
 w(ratio.outputs[0],cross.inputs[0])
 for i in range(2):
  z=c.outputs['Z']
  if i:z=math('ADD',z,-711,-448,.4138)
  z=math('FRACT',z,-438,45-i*505)
  coord=node('ShaderNodeCombineXYZ',-180,77-i*467,'Unreversed runoff')
  w(c.outputs['X'],coord.inputs['X']);w(c.outputs['Y'],coord.inputs['Y']);w(z,coord.inputs['Z'])
  n=node('ShaderNodeTexImage',40,104-i*476,'Transfer' if i else 'Original')
  n.image=im.image;n.projection=im.projection;n.projection_blend=im.projection_blend;n.extension='MIRROR'
  n.interpolation=im.interpolation
  w(coord.outputs[0],n.inputs['Vector']);w(n.outputs['Color'],cross.inputs[i+1])
 w(cross.outputs[0],out.inputs[0])
 return g
def apply():
 groups={};uses=0;switched=0;stack=[]
 for m in b.data.materials:
  if not re.fullmatch('EXT · cast[0-4](?:[.][0-9]+)?',m.name):continue
  g=m.node_tree
  if m.get('continuous runoff'):continue
  stack.append(m.name)
  for im in list(g.nodes):
   if im.type!='TEX_IMAGE' or not im.image or im.projection!='BOX' or not im.inputs[0].is_linked:continue
   # Leave other maps independent. Correct the three directional concrete layers.
   kind=Path(im.image.filepath).stem
   if kind not in ('rainCrete','concrete','grime'):continue
   key=(im.image,im.projection,im.projection_blend,im.interpolation)
   if key not in groups:groups[key]=tensor(im,'Runoff   /   '+kind)
   q=g.nodes.new('ShaderNodeGroup');q.node_tree=groups[key];q.location=im.location
   q.label='Weathering   /   '+kind;q.width=218
   assert not im.outputs['Alpha'].is_linked
   g.links.new(im.inputs[0].links[0].from_socket,q.inputs[0])
   for socket in [l.to_socket for l in im.outputs[0].links]:
    g.links.new(q.outputs[0],socket);switched+=1
   g.nodes.remove(im);uses+=1
  m['continuous runoff']=True
 print('Seam-free survey',stack,uses,switched,len(groups),flush=True)
 assert len(stack)>=5 and uses>=len(stack)*2
 return uses
if __name__=='__main__':
 apply()
 import optics
 optics.run()

