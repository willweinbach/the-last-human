"""Render native Blender passes from the saved cameras. Run inside Cinema/."""
import bpy as b, os, sys, time
from pathlib import Path
from math import sin,pi
import stage
os.makedirs('work/negative',exist_ok=True)
def shoot(brand,first=1,last=145,route='',width=2400,spp=32):
 path=Path(brand+'.blend').resolve()
 b.ops.wm.open_mainfile(filepath=str(path))
 s=stage.s=b.context.scene;stage.device()
 s.render.resolution_x=width;s.render.resolution_y=int(width*9/20)
 s.cycles.samples=spp;s.cycles.denoising_quality='HIGH'
 s.render.use_motion_blur=False;s.camera.data.dof.use_dof=False
 s.render.use_persistent_data=True
 s.render.image_settings.color_mode='RGBA' if s.render.film_transparent else 'RGB'
 s.render.image_settings.file_format='PNG';s.render.image_settings.compression=16
 out=Path('work/negative')/(route or brand.lower())
 out.mkdir(exist_ok=True)
 lights={o.name:(o.data,o.data.energy) for o in s.objects if o.type=='LIGHT'}
 portrait=brand in ('Eve','Atlas','Ada')
 for i in range(first,last+1):
  dest=out/f'{i:04d}.png'
  if dest.exists() and dest.stat().st_size>512:continue
  t=time.monotonic()
  s.frame_set(i)
  if portrait:
   # streak of light over the archival face, let the only practical die in the last question
   for k,(d,w) in lights.items():
    if i<160:
     exposure=min(1,.11+(i-1)/17)
     if k=='Rim':d.energy=w*(.48+1.65*abs(sin(i/94*pi))**2)
     if k=='Sky':d.energy=w*(1+.28*sin(i/49*pi))*exposure
     if k=='Slash':d.energy=w*(.78+.6*sin(i/103*pi))
     if k=='Reflection':d.energy=w*(1+.7*sin(i/97*pi))
    elif brand=='Eve':
     t0=max(.0,min(1,(i-232)/63))
     d.energy=w*(1-t0**2*(.91 if k!='Edge' else .19))
  temp=str((out/f'working-{os.getpid()}.png').resolve())
  s.render.filepath=temp;b.ops.render.render(write_still=True)
  os.replace(temp,dest)
  print(brand,i,round(time.monotonic()-t,3),flush=True)
if __name__=='__main__':
 for req in sys.argv[1:]:
  name,start,end,*opts=req.split(':')
  shoot(name,int(start),int(end),*opts,width=int(os.getenv('WIDTH','2400')),spp=int(os.getenv('SPP','32')))
