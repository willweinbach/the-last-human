"""4K camera and transport study for North Hall, shot on the same built set."""
from walk import *
from time import perf_counter
def film_setup(s,samples=512,threshold=.045):
 s.render.resolution_x=int(os.getenv('WIDTH','4096'))
 s.render.resolution_y=int(os.getenv('HEIGHT','2160'))
 s.render.resolution_percentage=100
 s.render.use_motion_blur=False
 s.camera.data.dof.use_dof=False
 s.render.pixel_aspect_x=s.render.pixel_aspect_y=1.0
 s.render.image_settings.color_depth='16'
 s.cycles.samples=samples
 s.cycles.use_adaptive_sampling=True
 s.cycles.adaptive_threshold=threshold
 s.cycles.adaptive_min_samples=int(os.getenv('MINIMUM','4'))
 s.cycles.denoising_quality='HIGH'
 s.cycles.denoising_prefilter=os.getenv('PREFILTER','ACCURATE')
 s.cycles.denoising_use_gpu=False
 s.cycles.sample_clamp_indirect=5.25
 s.cycles.max_bounces=8;s.cycles.diffuse_bounces=3;s.cycles.glossy_bounces=4;s.cycles.transmission_bounces=5
 s.cycles.use_light_tree=True
 s.cycles.diffuse_bounces=int(os.getenv('DIFFUSE',str(s.cycles.diffuse_bounces)))
 s.cycles.glossy_bounces=int(os.getenv('GLOSS',str(s.cycles.glossy_bounces)))
 s.cycles.max_bounces=int(os.getenv('BOUNCES',str(s.cycles.max_bounces)))
 s.cycles.blur_glossy=float(os.getenv('ANTI_FIREFLY','.93'))
 s.view_settings.view_transform='AgX'
 s.view_settings.look=os.getenv('LOOK','AgX - Medium High Contrast')
 s.view_settings.exposure=float(os.getenv('EV','0.04'))
 s.render.threads_mode='FIXED';s.render.threads=int(os.getenv('THREADS','5'))
 s.camera.data.sensor_fit='HORIZONTAL';s.camera.data.sensor_width=36
 s.render.use_persistent_data=True
if __name__=='__main__':
 s=base()
 film_setup(s,int(os.getenv('SPP','512')),float(os.getenv('NOISE','.045')))
 registry=build(os.getenv('ROOMS','spine,staff').split(','))
 print('Set',s.render.resolution_x,s.render.resolution_y,'samples',s.cycles.samples,'noise',s.cycles.adaptive_threshold,'bounces',s.cycles.max_bounces,flush=True)
 device()
 for name,p,t,lens,fstop in [
  ('aisle',(-.184,1.545,11.847),(.165,1.786,-6.85),24,8.),
  ('plaque',(-1.37,1.715,7.7),(-2.26,1.57,4.955),48,5.6),
  ('register',(-.417,1.687,10.25),(-1.577,2.121,8.737),46,6.3),
  ('mechanism',(-.065,1.614,5.945),(.056,2.741,1.96),58,6.3)]:
  if sys.argv[1:] and name not in sys.argv[1:]:continue
  cam(point(p),point(t),lens,fstop,frame=1,focus=6.42 if name=='aisle' else None)
  render(1,'work/4k/'+os.getenv('TAG','study')+'-'+name+'.png')
