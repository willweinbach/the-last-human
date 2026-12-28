from pathlib import Path
import bpy, sys, time, os, json, ast, math
from mathutils import Vector
home=Path(__file__).resolve().parents[1]
root=home.parent
# Slates with frame numbers only always use the original animated lens.
shots={
 'A01 Entrance':(49,), 'A02 Badge':(192,), 'A03 Witness':(1500,), 'A04 Last human':(2080,),
 'A05 Return':(220,(.81,14.83,1.59),(-.24,1.48,1.56),25),
 'A06 Lower tray':(65,(-.69,-.08,.127),(-1.28,2.08,.66),29),
 'A07 Cable loft':(71,(-.3,7.55,2.506),(.81,4.8,2.91),33),
 'A08 Storage':(1443,(.81,-.87,1.52),(1.48,-1.29,1.58),52),
 'A09 Service':(97,(-.62,2.33,1.84),(-1.45,2.12,1.62),40),
 'A10 Outbound':(107,(-.18,-3.36,1.46),(0,-6.3,1.3),28),
 'A11 Threshold':(127,(.51,13.35,.76),(.77,15.7,.84),45),
 'A12 Index':(121,(.53,2.46,2.44),(1.55,2.17,2.53),52),
 'B01 Emergency':(1840,), 'B02 Lever':(1821,(240.454,-1.043,.45),(240.131,-.35,.083),52),
 'B03 Housing':(1753,(239.025,-1.48,-.321),(240,-.114,.013),44),
 'B04 Grip':(1859,(239.689,-.99,.341),(239.88,-.486,.196),64),
 'B05 Reverse':(1771,(241.746,-2.28,.762),(240.21,-.12,.12),41),
 'C01 Trace':(331,), 'C02 Dispatch':(458,), 'C03 Close':(410,(40.97,-1.01,.82),(40,.08,.285),41),
 'D01 Ada':(622,), 'D02 Atlas':(905,), 'D03 Eve':(1149,), 'D04 Transmission':(1337,), 'D05 Operator':(1969,),
 'E01 Approach':(60,),'E02 Arrival':(112,),'E03 Gate':(2,),
}
def getext():
 src=ast.parse((root/'Cinema/src/outside/inspection.py').read_text())
 return ast.literal_eval(next(i.value for i in src.body if isinstance(i,ast.Assign) and i.targets[0].id=='STUDIES'))
for j,(name,w) in enumerate(getext().items(),start=4):shots['E%02d '%j+name.capitalize()]=(60,*w)
def named(key):
 return next(n for n in shots if n.partition(' ')[0]==key)
def place(s,name,cam=None,at_frame=True):
 v=shots[name]
 if at_frame:s.frame_set(v[0])
 if len(v)==1:return cam or s.camera
 if not cam:
  cam=bpy.data.objects.new(name,bpy.data.cameras.new(name));s.collection.objects.link(cam)
 cam.data.lens=v[3];cam.data.sensor_width=36;cam.data.clip_start=.009;cam.data.clip_end=1680;cam.data.dof.use_dof=False
 cam.location=v[1];cam.rotation_euler=(Vector(v[2])-Vector(v[1])).to_track_quat('-Z','Y').to_euler()
 return cam
def gpu(s):
 p=bpy.context.preferences.addons['cycles'].preferences
 try:p.compute_device_type='METAL';p.refresh_devices()
 except:pass
 if os.environ.get('K_KERNEL') and hasattr(p,'kernel_optimization_level'):
  p.kernel_optimization_level=os.environ['K_KERNEL']
 for d in p.devices:d.use=d.type=='METAL'
 s.cycles.device='GPU' if any(d.use for d in p.devices) and not os.environ.get('K_CPU') else 'CPU'
def run():
 s=bpy.data.scenes[os.environ['K_SCENE']] if os.getenv('K_SCENE') else bpy.context.scene
 if bpy.context.window and bpy.context.scene!=s:bpy.context.window.scene=s
 folder,width,spp,*lst=sys.argv[sys.argv.index('--')+1:];spp=int(spp);width=int(width);folder=(home/folder).resolve();folder.mkdir(parents=True,exist_ok=True)
 r=s.render;r.engine='CYCLES'
 ratio=float(os.getenv('K_ASPECT','1.77777778'))
 r.resolution_x=width;r.resolution_y=round(width/ratio);r.resolution_percentage=100;r.use_border=False;r.use_crop_to_border=False
 if os.getenv('K_REGION'):
  x,y,dx,dy=map(int,os.environ['K_REGION'].split(','))
  assert x>=0 and y>=0 and x+dx<=r.resolution_x and y+dy<=r.resolution_y
  r.use_border=True;r.use_crop_to_border=True
  r.border_min_x=x/r.resolution_x;r.border_max_x=(x+dx)/r.resolution_x
  r.border_min_y=1-(y+dy)/r.resolution_y;r.border_max_y=1-y/r.resolution_y
 r.use_persistent_data=True;r.use_sequencer=False;r.image_settings.file_format='PNG';r.image_settings.color_mode='RGB';r.image_settings.color_depth='16' if width>1800 else '8';r.image_settings.compression=20
 cy=s.cycles;cy.samples=spp;cy.use_denoising=True;cy.denoising_prefilter='ACCURATE';cy.denoising_quality='HIGH';cy.denoising_use_gpu=False
 cy.adaptive_min_samples=min(spp,int(os.getenv('K_MIN',4 if width<1400 else 12)));cy.adaptive_threshold=float(os.getenv('K_NOISE','.024' if width>=1800 else '.065'));cy.use_adaptive_sampling=True
 if os.getenv('K_LIMIT'):
  r.use_simplify=True;cy.texture_limit_render=os.environ['K_LIMIT']
 gpu(s);main=s.camera
 if (home/'Source/extra.py').exists():
  sys.path.insert(0,str(home/'Source'));from extra import add;add(shots)
 if s.get('campus'):
  titles=json.loads((home/'Source/timing.json').read_text())
  for j,(nm,it) in enumerate(titles.items(),1):
   sh=it['shot'];shots['T%02d '%j+nm]=((sh['start']+sh['end']+1)//2,)
   shots['U%02d '%j+nm]=(sh['end'],)
   shots['V%02d '%j+nm]=(sh['start']+1,)
 if os.getenv('K_BOUNCES'):cy.max_bounces=int(os.environ['K_BOUNCES'])
 if os.getenv('K_EV'):s.view_settings.exposure+=float(os.environ['K_EV'])
 if os.getenv('K_CLEAN'):
  for o in s.objects:
   if o.type=='CAMERA' and o.data:o.data.dof.use_dof=False
  s.render.use_motion_blur=False
 if os.getenv('K_STRESS'):
  sys.path.insert(0,str(home/'Source'))
  from stress import apply
  apply(s,os.environ['K_STRESS'])
 
 coverage=None
 if os.getenv('K_INDEX'):
  sys.path.insert(0,str(home/'Source'))
  import exposure
  coverage,writer=exposure.enable(s,folder)
 for key in lst:
  # Stop between frames if this run has a user-defined latest start.
  if os.getenv("K_PRINT_UNTIL") and time.time()>=float(os.environ["K_PRINT_UNTIL"]):
   print("END OF PRINT WINDOW",key,flush=True)
   break
  if key.startswith('@'):
   name=key[1:];cam=s.objects[name];s.frame_set(int(os.getenv('K_FRAME',s.frame_current)))
  elif s.get('campus') and key[:1] in ('T','U','V'):
   name=named(key);s.frame_set(shots[name][0]);cam=next(q for q in s.objects if q.name.startswith('Unit B   /   Interior cuts'))
  else:
   name=named(key);cam=place(s,name,main if len(shots[name])==1 else s.objects.get(name) or next((x for x in s.objects if x.type=='CAMERA' and x.name.startswith(name+'.')),None))
  if name[0] in 'ERS' or s.get('campus'):cam.data.clip_end=max(6200,cam.data.clip_end)
  path=folder/(name+'.png')
  if path.exists() and (coverage is None or (coverage/(name+'.json')).exists()) and not os.getenv('K_REDRAW'):continue
  if os.getenv('K_STAGE_OVERRIDE'):
   sys.path.insert(0,str(home/'Source'))
   import pose
   pose.configure(s,os.environ['K_STAGE_OVERRIDE'],name)
  s.camera=cam;s.render.filepath=str(path)
  t=time.monotonic();print('SLATE',name,s.frame_current,cam.name,cy.device,flush=True)
  bpy.ops.render.render(write_still=True,scene=s.name)
  if coverage is not None:exposure.read(coverage,name)
  print('DONE',path.name,round(time.monotonic()-t,2),flush=True)
  with (folder/'render.jsonl').open('a') as f:f.write(json.dumps(dict(name=name,scene=s.name,file=bpy.data.filepath,frame=s.frame_current,region=os.getenv('K_REGION'),origin=list(cam.matrix_world.translation),rotation=list(cam.matrix_world.to_euler()),lens=cam.data.lens,samples=spp,condition=os.getenv('K_STRESS','scene'),stage_override=os.getenv('K_STAGE_OVERRIDE'),index=coverage is not None,limit=os.getenv('K_LIMIT'),exposure=s.view_settings.exposure,threshold=cy.adaptive_threshold,width=width,seconds=round(time.monotonic()-t,3)))+'\n')
if __name__=='__main__':run()
