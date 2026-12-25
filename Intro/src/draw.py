import bpy as b,time,sys,os
s=b.context.scene
def go():
 p=b.context.preferences.addons['cycles'].preferences
 if 'CPU' not in os.environ:
  p.compute_device_type='METAL';p.get_devices()
  for x in p.devices:x.use=x.type=='METAL'
  s.cycles.device='GPU'
 else:s.cycles.device='CPU'
 s.render.resolution_x=int(os.getenv('W',1280));s.render.resolution_y=s.render.resolution_x*9//16;s.cycles.samples=int(os.getenv('SPP',2))
 s.render.use_persistent_data=True
 for t in sys.argv[1:]:
  for f in (range(*map(int,t.split(':'))) if ':' in t else [int(24*float(t))]):
   tt=time.time();s.frame_set(f+1);s.cycles.use_denoising=bool(f<240 or 1440<=f<1896 or f>=2016);s.cycles.denoising_use_gpu=True;s.cycles.denoising_prefilter='FAST';s.cycles.denoising_quality='FAST';s.render.filepath=os.path.abspath(f'production/frames/{f:04d}.jpg')
   b.ops.render.render(write_still=True);print('T',f,round(time.time()-tt,3),flush=True)
if __name__=='__main__' and not 'batch' in globals():
 b.ops.wm.open_mainfile(filepath=os.path.abspath('Kestrel.blend'));s=b.context.scene;go()
