"""Render the actual linked subassemblies one by one, as they would be inspected at the bench."""
import sys,bpy,os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from mill import *
from optics import gpu
source=s;version,folder,width,samples,*targets=sys.argv[sys.argv.index('--')+1:]
out=home/folder;out.mkdir(exist_ok=True,parents=True)
assert 'Incident' in bpy.data.filepath
s=D.scenes.new('Neutral inspection');b.context.window.scene=s
s.render.engine='CYCLES';s.render.resolution_x=int(width);s.render.resolution_y=int(int(width)*.5625);s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.image_settings.color_depth='8' if int(width)<2350 else '16'
s.render.image_settings.color_mode='RGB';s.render.image_settings.compression=14;s.render.use_persistent_data=True
gpu(s);cy=s.cycles;cy.samples=int(samples);cy.use_denoising=True;cy.denoising_use_gpu=False
cy.max_bounces=8;cy.diffuse_bounces=3;cy.glossy_bounces=5;cy.transmission_bounces=6
cy.use_adaptive_sampling=True;cy.adaptive_threshold=.029 if int(width)<1900 else .012;cy.adaptive_min_samples=6
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=.12
s.world=D.worlds.new('Flags');bg=s.world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.193,.215,.248,1);bg.inputs[1].default_value=.631
c=s.collection
a=Batch();a.box(0,.41,-.11297,4.,4.,.1,next(t for t in D.materials if 'Bio nitrile' in t.name));a.emit(c,'ESD work surface')
lamp(c,'Apron',(-.793,-.395,.503),(.01,.147,0),49,(.883,.932,1),.531,.827)
lamp(c,'Blade',(1.12,.134,.256),(0,.3,.02),28.4,(.991,.836,.699),.117,1.003)
lamp(c,'Return',(-.12,1.392,.68),(0.,.11,0),43,(.733,.862,1.),.731,.361)
lamp(c,'Cove',(.049,.061,1.96),(0.,.18,0),26.,(.921,.976,1),1.182,.427)
s.camera=camera(c,'Bench',(.3,-.18,.61),(0.,.29,0),48)
assemblies={}
for o in source.objects:
 if o.type!='MESH' or not o.data.name.startswith('Shelf  /  '):continue
 if o.data.name in assemblies:continue
 top=link(c,o.name,o.data)
 bank=next(i for i in o.children if 'A + B' in i.name)
 rear=link(c,bank.name,bank.data,bank.location,bank.rotation_euler,top)
 assemblies[o.data.name]=top,rear
print('Loaded',len(assemblies),flush=True)
base=['Nearline','Hot swap','Fibre','Spine','GPU','Rectifier','Service','Air handler']
def shot(moniker,k,v,p,q,lens):
 dst=out/(moniker+'.png')
 if dst.exists() or targets and moniker.split(' ')[0] not in targets:return
 tag='Shelf  /  '+base[k]+'   •   '+str(v)
 assert tag in assemblies,tag
 for nm,row in assemblies.items():
  for o in row:o.hide_render=nm!=tag
 cam=s.camera;cam.rotation_euler=(Vector(q)-Vector(p)).to_track_quat('-Z','Y').to_euler()
 cam.location=p;cam.data.lens=lens;s.render.filepath=str(dst)
 print('PULL',moniker,tag,flush=True)
 b.ops.render.render(write_still=True,scene=s.name)
for k,name in enumerate(base):
 for j,(title,p,q,lens) in enumerate([('Pans',(.687,-.775,.626),(.0,.382,.011),49),('Label',(.061,.079,.296),(0,.213,.064),63),('Inlet',(-.161,-.484,.086),(0,-.016,.001),31),('Rear',(.181,1.326,.102),(.017,.871,.012),31)]):
  shot('W%02d %s  %s'%(8*j+k+1,name,title),k,1+(k+j)%3,p,q,lens)

