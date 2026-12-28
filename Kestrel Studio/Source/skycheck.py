"""Test weather paths through the actual scene world. Isolate the outer medium and sky."""
from pathlib import Path
import bpy as b,sys,os
sys.path.insert(0,str(Path(__file__).parent))
from mill import *
from optics import gpu
tag=sys.argv[-1]
out=home/'Work'/tag;out.mkdir(exist_ok=True)
s.frame_set(60)
cam=D.objects['E41 North wall']
s.camera=cam
fog=D.objects['Marine layer · fog']
for o in s.objects:
 if o!=fog and o.type not in ('CAMERA','LIGHT'):o.hide_render=True
 if o.type=='LIGHT' and o.data.type!='SUN':o.hide_render=True
print('Sea box',np.asarray([fog.matrix_world@Vector(v) for v in fog.bound_box]).round(2),flush=True)
s.render.use_persistent_data=True;s.render.use_motion_blur=False
s.render.resolution_x=688;s.render.resolution_y=387;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB';s.render.image_settings.color_depth='8'
s.render.use_border=True;s.render.use_crop_to_border=True;s.render.border_min_y=.719;s.render.border_max_y=1.;s.render.border_min_x=0.;s.render.border_max_x=1.
gpu(s);cy=s.cycles;cy.samples=14;cy.volume_bounces=1;cy.max_bounces=3;cy.use_denoising=True;cy.denoising_use_gpu=False;cy.adaptive_min_samples=6;cy.adaptive_threshold=.046
for n,camname,far,dry in [('Z01','E41',560,False),('Z02','E41',1660,False),('Z03','E41',560,True),('Z04','Unit A',1660,False),('Z05','Unit A',550,False)]:
 cam=next(o for o in s.objects if o.type=='CAMERA' and o.name.startswith(camname))
 s.camera=cam;cam.data.clip_end=far
 fog.hide_render=dry
 s.render.filepath=str(out/(n+' '+camname+'.png'))
 b.ops.render.render(write_still=True)

