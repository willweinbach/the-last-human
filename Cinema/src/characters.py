"""Native 24 fps Cycles photography of the three title sculptures. Clear
background for registered type behind the sculpture and an adjustable end card."""
from pathlib import Path
import stage,os,time,sys
from stage import b,math,sin,cos,pi
from materials import library,skin,pack
from finish import second
# One data photograph for each surface treatment apart from the color scan.
FINISH={
 'obsidianPorcelain':('swirls',.354,.083),
 'archiveIron':('induction',.27,.096),'parianCeramic':('pearlCeramic',.247,.071),
 'chrome':('fingerprint',.227,.076),'frost':('optical',.108,.042),
 'lead':('rubberBoot',.209,.075),'titan':('swirls',.312,.084),
 'charcoal':('ventDust',.447,.055),'drawnCopper':('varnish',.248,.077)
}
SURF={'Ada':'obsidianPorcelain','Eve':'parianCeramic','Atlas':'archiveIron'}
def session(brand):
 b.ops.wm.open_mainfile(filepath=str(Path(brand+'.blend').resolve()))
 s=stage.s=b.context.scene
 # The production library supersedes every embedded look-development bitmap.
 # Leaving old images packed would alias re-used file names after take changes.
 for im in list(b.data.images):
  if im.source=='FILE':b.data.images.remove(im,do_unlink=True)
 for surf in b.data.materials:
  if surf.users==0 or surf.name.startswith('Portrait'):continue
  source=surf['physical_source']
  skin(surf,source,surf['surface_size'],.32 if source in ['iron','lead'] else .19,.094,.0028,.37)
  for n in surf.node_tree.nodes:
   if n.type=='VECT_MATH' and n.operation=='SCALE' and n.inputs[0].is_linked and n.inputs[0].links[0].from_node.type=='TEX_COORD':
    scale=1/surf['surface_size']
    n.operation='MULTIPLY';n.inputs[1].default_value=(scale,scale,scale*16/9)
 stage.device()
 s.render.resolution_x=int(os.getenv('W','4096'))
 s.render.resolution_y=round(s.render.resolution_x*2160/4096)
 s.render.resolution_percentage=100;s.render.fps=24
 s.render.image_settings.color_depth='16'
 s.render.image_settings.file_format='PNG'
 s.render.image_settings.color_mode='RGBA';s.render.film_transparent=True
 s.render.image_settings.compression=13
 s.render.threads_mode='FIXED';s.render.threads=int(os.getenv('THREADS','6'))
 s.cycles.samples=int(os.getenv('SPP','512'))
 s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_min_samples=int(os.getenv('MIN_SPP','6'))
 s.cycles.adaptive_threshold=float(os.getenv('NOISE','.074'))
 s.cycles.denoising_quality='HIGH';s.cycles.denoising_use_gpu=False
 s.cycles.denoising_prefilter=os.getenv('PREFILTER','FAST')
 s.render.use_motion_blur=False;s.render.use_persistent_data=True
 s.cycles.max_bounces=6;s.cycles.diffuse_bounces=2;s.cycles.glossy_bounces=4
 s.view_settings.view_transform='AgX'
 s.view_settings.look='AgX - Medium High Contrast'
 s.view_settings.exposure=float(os.getenv('EV','.15'))
 # The pilot models use a small field. Replace the collector surface when
 # available, keeping true microscopic ceramic relief and directional roughness.
 target=library/(SURF[brand]+'.png')
 m=b.data.materials['Portrait   /   '+brand.lower()]
 if target.exists():
  mat=m.node_tree.nodes.get('Principled BSDF')
  skin(m,SURF[brand],.962 if brand!='Atlas' else 1.33,.235 if brand!='Atlas' else .33,.119,.00165,.36)
  mat.inputs['IOR'].default_value={'Eve':1.52,'Ada':2.07,'Atlas':1.55}[brand]
  mat.inputs['Metallic'].default_value=.875 if brand=='Atlas' else 0.
  mat.inputs['Coat Weight'].default_value={'Eve':.025,'Ada':.165,'Atlas':.082}[brand]
  if brand=='Ada':
   for node in m.node_tree.nodes:
    if node.label=='Microroughness':
     node.inputs[3].default_value=.393;node.inputs[4].default_value=.139
  if brand=='Eve':
   mat.inputs['Subsurface Weight'].default_value=.088
   mat.inputs['Subsurface Scale'].default_value=.0021
   mat.inputs['Subsurface Radius'].default_value=(1.,.8,.7)
  for node in m.node_tree.nodes:
   if node.type=='VECT_MATH' and node.operation=='SCALE' and node.inputs[0].is_linked:
    # Preserve the lateral grain by fitting its horizontal and vertical field.
    if node.inputs[0].links[0].from_node.type=='TEX_COORD':
     node.operation='MULTIPLY';node.inputs[1].default_value=(.79,.79,1.404)
 elif not os.getenv('PILOT'):raise RuntimeError('Expected native 4K source '+str(target))
 for surf in b.data.materials:
  if surf.users==0:continue
  second(surf,*FINISH[surf['physical_source']])
 for im in b.data.images:
  if im.source=='FILE' and sorted(im.size)!=[2160,3840]:
   raise ValueError('Expected native image '+str(im.name)+' got '+str(im.size[:]))
 print('All native 4K surfaces',brand,len([im for im in b.data.images if im.source=='FILE']),flush=True)
 # Clamp the lens channel itself. Cycles re-evaluates curves on shutter subframes.
 data=s.camera.data
 if data.animation_data:
  for layer in data.animation_data.action.layers:
   for strip in layer.strips:
    for bag in strip.channelbags:
     if bag.slot_handle != data.animation_data.action_slot_handle: continue
     for curve in bag.fcurves:
      if curve.data_path=='lens':
       for k in curve.keyframe_points:
        k.co[1]=min(85,k.co[1])
       curve.update()
 lights={o.name:(o.data,o.data.energy) for o in s.objects if o.type=='LIGHT'}
 s.camera.data.sensor_fit='HORIZONTAL'
 s.camera.data.sensor_width=36
 # Deep focus from the nearest glass fragment to the rear of the cable loom.
 s.camera.data.dof.use_dof=False
 if os.getenv('SAVE'):
  # Keep camera movement and the physical light cues in the portable set.
  s.frame_end=299 if brand=='Eve' else 145
  for f in [*range(1,146),*(range(180,300) if brand=='Eve' else [])]:
   project(s,lights,brand,f)
   for d,_ in lights.values():d.keyframe_insert(data_path='energy',frame=f)
  s.frame_set(70)
  pack()
  b.ops.wm.save_as_mainfile(filepath=str(Path('work/4k/'+brand+'.blend').resolve()),compress=True)
 return s,lights
def project(s,lights,brand,i):
 s.frame_set(i)
 close=i>=160
 if s.camera.data.dof.use_dof or s.render.use_motion_blur:
  raise ValueError('The master cameras require deep focus')
 if s.camera.data.lens>85.002:raise ValueError('Camera lens out of range')
 for k,(d,w) in lights.items():
  # Soft broad boxes light the contours of a small sculpture on a turntable.
  # The modest red reflection comes from the practical emergency light below.
  lamp={'Sky':1.17,'Edge':.55,'Rim':.566,'Reflection':1.34,'Slash':.63,'Scarlet':.49}
  a=w*lamp.get(k,1)
  if not close:
   reveal=min(1,.19+(i-1)/19)
   if k=='Rim':a*=.86+.28*abs(sin(i/108*pi))**2
   if k=='Sky':a*=(.98+.125*sin(i/73*pi))*reveal
   if k=='Reflection':a*=1+.147*sin(i/97*pi)
  elif brand=='Eve':
   t=max(0.,min(1.,(i-217)/80))
   a*=1-(3*t*t-2*t**3)*(.9 if k!='Edge' else .36)
  d.energy=a
def expose(brand,start,end,folder):
 dest=Path('work')/folder/brand.lower()
 dest.mkdir(exist_ok=True,parents=True)
 s,lights=session(brand)
 # Outside the subject on the title stage there is only transparent film,
 # measured across all poses by frame-edge.py. Leave full resolution and all
 # vertical overscan available to the compositor and in-world display.
 if brand in ('Atlas','Eve') and end<160 and not os.getenv('FULL'):
  s.render.use_border=True;s.render.use_crop_to_border=False
  s.render.border_min_x=.50;s.render.border_max_x=1
  s.render.border_min_y=0;s.render.border_max_y=1
 if os.getenv('GPU_DENOISE'):s.cycles.denoising_use_gpu=True
 print('Starting',brand,s.render.resolution_x,s.render.resolution_y,s.cycles.samples,'adaptive',s.cycles.adaptive_threshold,flush=True)
 for i in range(start,end+1):
  if Path('work/hold').exists():
   print('Paused before',brand,i,flush=True);sys.exit(23)
  path=dest/f'{i:04d}.png'
  if path.exists() and path.stat().st_size>2048:continue
  project(s,lights,brand,i)
  pathTemp=dest/f'work-{os.getpid()}.png'
  s.render.filepath=str(pathTemp.resolve())
  t=time.monotonic()
  b.ops.render.render(write_still=True)
  os.replace(pathTemp,path)
  print(brand,i,round(time.monotonic()-t,3),flush=True)
if __name__=='__main__':
 for arg in sys.argv[1:]:
  name,a,z=arg.split(':')
  expose(name,int(a),int(z),os.getenv('OUT','master'))
