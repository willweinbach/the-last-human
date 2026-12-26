"""Principal photography of the exterior. All material sources are 4K originals.
Coordinates, rain paths, service lights and camera are in outside/."""
from pathlib import Path
from time import monotonic
import os,sys
import outside, stage
import bpy
def take(frames,folder):
 t=monotonic()
 n=int(os.environ.get('SPP','768'))
 if not (512<=n<=2048):raise ValueError('Use adaptive production sample limit 512 to 2048')
 s=outside.build(width=4096,samples=n,aspect=4096/2160,gpu=True,native=True,require_4k=True)
 s.camera.data.dof.use_dof=False
 s.render.use_motion_blur=False
 s.render.use_persistent_data=True
 s.render.threads_mode='FIXED';s.render.threads=int(os.getenv('THREADS','5'))
 s.cycles.use_adaptive_sampling=True
 s.cycles.adaptive_min_samples=int(os.getenv('MIN_SPP','6'))
 s.cycles.adaptive_threshold=float(os.getenv('NOISE','.115'))
 s.cycles.denoising_prefilter=os.getenv('PREFILTER','FAST')
 s.cycles.denoising_quality='HIGH';s.cycles.denoising_use_gpu=os.getenv('GPU_DENOISE')=='1'
 s.cycles.max_bounces=int(os.getenv('DEPTH','6'))
 s.cycles.diffuse_bounces=int(os.getenv('DIFFUSE','2'))
 s.cycles.glossy_bounces=int(os.getenv('GLOSS','3'))
 s.cycles.use_light_tree=True
 s.render.image_settings.compression=13
 s.render.resolution_percentage=100
 if not os.getenv('FULL'):
  s.render.use_border=True;s.render.use_crop_to_border=False
  s.render.border_min_y=.0575;s.render.border_max_y=.9425
 s.cycles.use_animated_seed=False
 s.view_settings.view_transform='AgX'
 s.view_settings.exposure+=float(os.getenv('EV','0'))
 s.render.filepath='//work/master/approach/'
 folder.mkdir(parents=True,exist_ok=True)
 print('Ready',round(monotonic()-t,3),'s',n,'samples limit, adaptive',s.cycles.adaptive_threshold,'minimum',s.cycles.adaptive_min_samples,'AgX',s.view_settings.look,flush=True)
 if os.getenv('SAVE'):
  s.frame_set(60)
  bpy.ops.wm.save_as_mainfile(filepath=str(Path('Kestrel Exterior.blend').resolve()),compress=True,relative_remap=True)
 for frame in frames:
  if Path('work/pause-approach').exists():sys.exit(23)
  dest=folder/f'{frame:04}.png'
  if dest.exists() and dest.stat().st_size>50000:continue
  temp=folder/f'work-{os.getpid()}.png'
  stage.render(frame,temp)
  os.replace(temp,dest)
 print('Total',round(monotonic()-t,3),flush=True)
if __name__=='__main__':
 take([int(x) for x in sys.argv[1:]] or range(1,121),Path(os.getenv('FOLDER','work/master/approach')))
