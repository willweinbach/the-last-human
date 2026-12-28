"""Pixel witnesses on the actual sample path. Measurement outputs never enter beauty path."""
import bpy as b,numpy as np,json,time
from pathlib import Path
def enable(s,dst):
 v=s.view_layers[0];v.use_pass_object_index=True;v.use_pass_material_index=True
 d=dst/'Indices';d.mkdir(exist_ok=True)
 objs=sorted(s.objects,key=lambda x:x.name)
 mats=sorted([m for m in b.data.materials if hasattr(m,'pass_index')],key=lambda m:m.name)
 for i,o in enumerate(objs,1):o.pass_index=i
 for i,m in enumerate(mats,1):m.pass_index=i
 print('COVERAGE',len(objs),len(mats),flush=True)
 (d/'Map.json').write_text(json.dumps({'objects':['']+[x.name for x in objs],'materials':['']+[m.name for m in mats]},ensure_ascii=False,indent=1))
 g=b.data.node_groups.new('Survey   /   pixel inventory','CompositorNodeTree');s.compositing_node_group=g;s.render.use_compositing=True
 l=g.nodes.new('CompositorNodeRLayers');l.scene=s;l.layer=v.name
 print('PASSES',[v.name for v in l.outputs])
 links=g.links.new
 g.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
 out=g.nodes.new('NodeGroupOutput');links(l.outputs['Image'],out.inputs['Image'])
 pack=g.nodes.new('CompositorNodeCombineColor');pack.mode='RGB'
 for i,name in enumerate(('Object Index','Material Index')):links(l.outputs[name],pack.inputs[i])
 pack.inputs[3].default_value=1
 f=g.nodes.new('CompositorNodeOutputFile');f.file_output_items.clear()
 f.directory=str(d);f.file_name='Path';f.format.media_type='IMAGE';f.format.file_format='OPEN_EXR';f.format.color_depth='32';f.format.color_mode='RGB'
 f.save_as_render=False;f.file_output_items.new('RGBA','Witness')
 links(pack.outputs[0],f.inputs[0])
 return d,f
def read(d,name,instances=None):
 paths=list(d.glob('*.exr'))
 assert len(paths)==1,paths
 im=b.data.images.load(str(paths[0]),check_existing=False)
 print('WITNESS',paths[0],im.size[:],flush=True)
 v=np.empty(len(im.pixels),'f')
 im.pixels.foreach_get(v)
 pix=v.reshape(-1,4)
 counts={'pixels':len(pix)}
 for i,key in enumerate(['objects','materials']):
  ix,n=np.unique(np.rint(pix[:,i]).astype('i'),return_counts=True)
  counts[key]=dict(zip(ix.tolist(),n.tolist()))
 # Instances in a Geometry Nodes forest can report the unlinked master (ID zero)
 # in Cycles. Measure the individual, isolated cell by actual material-hit pixels.
 # Preserve all raw indices, and never substitute this count for a scene picture.
 if instances:
  p2=pix.reshape(im.size[1],im.size[0],4)[::-1]
  samples={}
  for key,(line,column,span,pid) in instances.items():
   r0,c0=line*span,column*span;g=max(1,round(.032*span))
   im0=p2[r0+g:r0+span-g,c0+g:c0+span-g]
   hit=(im0[:,:,1]>.5)&((im0[:,:,0]<.5)|(abs(im0[:,:,0]-pid)<.5))
   samples[key]=int(hit.sum())
  counts['isolatedNodesByMaterial']=samples
 b.data.images.remove(im);paths[0].unlink()
 (d/(name+'.json')).write_text(json.dumps(counts))
 print('VISIBLE',name,len(set(counts['objects'])-{0}),len(set(counts['materials'])-{0}),flush=True)
 return counts
if __name__=='__main__':
 s=b.context.scene;s.render.engine='CYCLES';s.cycles.samples=2;s.render.resolution_percentage=7
 d,f=enable(s,Path(__file__).resolve().parents[1]/'Work')
 b.ops.render.render()
 print(read(d,'test'))
