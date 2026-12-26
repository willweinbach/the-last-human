"""The last operator. A 24 fps shoulder move on the 80 mm camera.
Film the character on alpha for the type running behind her jacket.
"""
from pathlib import Path
from time import monotonic
import sys,os
import bpy
import titlebody,stage

def shoot(frames):
 n=int(os.getenv('SPP','1024'))
 if not 512<=n<=2048:raise ValueError('Use an adaptive limit from 512 to 2048')
 s=stage.s=titlebody.build(width=4096,samples=n,threshold=float(os.getenv('NOISE','.092')),threads=int(os.getenv('THREADS','6')))
 s.cycles.adaptive_min_samples=int(os.getenv('MIN_SPP','6'))
 s.cycles.denoising_prefilter=os.getenv('PREFILTER','FAST')
 s.cycles.denoising_quality='HIGH';s.cycles.denoising_use_gpu=os.getenv('GPU_DENOISE')=='1'
 s.cycles.use_animated_seed=False
 s.render.use_persistent_data=True
 s.render.image_settings.compression=13
 s.render.use_motion_blur=False
 s.camera.data.dof.use_dof=False
 s.render.filepath='//../master/human/'
 stage.device()
 audit=titlebody.inspect(s)
 print('Operator',len(s.objects),s.render.resolution_x,s.render.resolution_y,s.cycles.samples,s.render.fps,flush=True)
 if os.getenv('SAVE'):
  path=Path('work/stages/operator.blend')
  path.parent.mkdir(exist_ok=True,parents=True)
  s.frame_set(72)
  bpy.context.preferences.filepaths.save_version=0
  bpy.ops.wm.save_as_mainfile(filepath=str(path.resolve()),compress=True,relative_remap=True)
 if os.getenv('CHECK'):return
 folder=Path(os.getenv('FOLDER','work/master/human'))
 folder.mkdir(exist_ok=True,parents=True)
 for i in frames or range(1,145):
  if Path('work/hold-human').exists():sys.exit(23)
  dst=folder/f'{i:04}.png'
  if dst.exists() and dst.stat().st_size>2048:continue
  tmp=folder/f'work-{os.getpid()}.png'
  t=monotonic()
  stage.render(i,tmp)
  os.replace(tmp,dst)
  print('Operator',i,round(monotonic()-t,3),flush=True)
if __name__=='__main__':shoot([int(x) for x in sys.argv[1:]])
