"""Kestrel interiors. Film the actual room solids with 36 mm optics in Cycles.
Use one process per setup so the BVH and texture cache are released on a cut.

    SITE=../.local/reels/assembly9 python src/unit.py rewind 1 35 68
    SITE=../.local/reels/assembly9 SAVE=1 python src/unit.py rewind

A numbered frame is local to its shot and starts at one. EDIT holds the exclusive
cut points, in frames, of the 24 fps master. All transforms are in metres.
"""
import walk
from walk import *
from study import film_setup
from time import monotonic

EDIT=json.loads(Path('edit.json').read_text())
NAME={x['name']:x for x in EDIT['shots'] if 'room' in x}
FPS=EDIT['rate']
def ease(q):
 v=min(1,max(0,q))
 return v*v*(3-2*v)
def camera_at(shot,i):
 q=(i-1)/(shot['end']-shot['start']-1)
 u=.64*q+.36*ease(q)
 return [a+u*(b-a) for a,b in zip(shot['from'],shot['to'])]
def animate(shot,obs,s):
 name=shot['name']
 pivots={j:o.location.copy() for j,o in obs.items()}
 for j,o in obs.items():
  act=doc['actors'][j];sp=act['spec']
  if sp.get('part')=='cassette' and sp['id']!='tape':
   for sub in o.children:sub.hide_render=True
 for i in range(1,s.frame_end+1):
  xyz=camera_at(shot,i)
  cam(point(xyz[:3]),point(xyz[3:]),shot['lens'],frame=i)
  t=(i-1)/FPS
  age=(shot['start']+i-1)/FPS
  for j,o in obs.items():
   act=doc['actors'][j];sp=act['spec']
   kind=sp['type'];part=sp.get('part');id=sp['id']
   # Convert the game basis (x, y, z) to (x, -z, y). Rotations use
   # the identical pivots as the moving components in the browser.
   dx=dy=dz=ax=ay=az=0
   if kind=='station':
    if part=='spool' and name in ['rewind','june']:
     ax=.1905*((shot['start']-240)/FPS+t+.28)/sp.get('packRadius',.093)
    elif part=='cover' and name=='breaker':
     ay=1.96*ease((i-shot['release']+26)/26)
    elif part=='needle':ax=-.94
    else:continue
   elif kind=='uplink' and name=='withdraw' and id in ('ada','atlas'):
    # Show the mechanical threshold in the briefing. No live votes are cast.
    at=shot['breaks'][int(id=='atlas')]
    dy=-.22*ease((i-at)/10)
   elif kind=='camera':az=sin(age*.3+j*.784)*.51
   elif kind=='fan':
    # On the memory pod the nine-blade rotors coast in opposite directions.
    # At full speed they advance almost exactly half a blade between exposures,
    # making the silhouette alternate at 12 Hz. Keep each vane sharply resolved.
    rate=sp['rate']
    if name in ('echo','copy') and id.startswith('eve-turbine-'):
     rate=3.2 if rate>0 else -3.2
    angle=age*rate
    if sp['axis']=='x':ax=angle
    elif sp['axis']=='z':ay=-angle
    else:az=angle
   elif kind=='droid':
    north=id.endswith('north')
    tick=age*(.239 if north else .182)+(.2 if north else 2.2)
    dx=1.614*(ease(.5+.69*sin(tick))*2-1)
    if part!='chassis':dy=.627*(ease(.5+.69*sin(tick*1.87+.49))*2-1)
   elif kind=='beacon':az=age*sp['rate']+(j%20)*1.7
   elif kind=='chair' and name in ['nightshift','unanswered']:
    az=cos(t*1.34)*math.exp(-t*.882)*sp['angle']
   else:continue
   if kind in ('droid','uplink'):
    key(o,'location',i,pivots[j]+Vector(point((dx,dy,dz))))
   else:key(o,'rotation_euler',i,(ax,ay,az))
 # Include the gentle relay dip of the strip lights as the building changes hands.
 # Follow the actual practical circuits. Egress and battery-backed lamps remain up.
 if name=='takeover':
  for o in tuple(s.objects):
   if o.type!='LIGHT' or not o.name.startswith('house '):continue
   w=o.data.energy
   phase=max(0,round((12+o.location.y)*.93))
   for f,a in [(1,1.),(10+phase,1.),(12+phase,.48),(15+phase,.58),(18+phase,.9),(21+phase,.83),(s.frame_end,.83)]:
    key(o.data,'energy',f,a*w)
 s.frame_set(1)
def session(name):
 shot=NAME[name];t=monotonic()
 production=os.getenv('FOLDER','work/master')=='work/master'
 n=int(os.getenv('SPP','768'))
 noise=float(os.getenv('NOISE','.129'))
 s=base()
 film_setup(s,n,noise)
 if production and (n<512 or n>2048 or (s.render.resolution_x,s.render.resolution_y)!=(4096,2160)):
  raise ValueError('Master must be DCI 4K with adaptive sampling limit 512–2048')
 if not 24<=shot['lens']<=85:raise ValueError('Optics outside brief')
 if s.camera.data.dof.use_dof or s.render.use_motion_blur:raise ValueError('Deep focus expected')
 s.render.fps=FPS
 s.frame_end=shot['end']-shot['start']
 s.render.image_settings.compression=12
 s.render.filepath='//../master/'+name+'/'
 s.cycles.adaptive_min_samples=int(os.getenv('MIN_SPP','6'))
 s.cycles.denoising_prefilter=os.getenv('PREFILTER','FAST')
 s.cycles.denoising_use_gpu=os.getenv('GPU_DENOISE')=='1'
 s.cycles.diffuse_bounces=int(os.getenv('DIFFUSE','2'))
 s.cycles.glossy_bounces=int(os.getenv('GLOSS','3'))
 s.cycles.max_bounces=int(os.getenv('DEPTH','8' if name=='breaker' else '6'))
 s.cycles.transmission_bounces=int(os.getenv('TRANSMISSION','8')) if name=='breaker' else 5
 s.cycles.use_animated_seed=False
 s.camera.data.clip_start=.006
 if not os.getenv('FULL'):
  # Extra overscan outside the film gate is for the denoiser. Preserve full
  # DCI dimensions and a safe 4096 x 1844 active picture in every delivered frame.
  s.render.use_border=True;s.render.use_crop_to_border=False
  s.render.border_min_y=.0575;s.render.border_max_y=.9425
 folder=Path('work/panels')/name
 bind_display(folder if folder.exists() else None)
 if shot.get('live'):
  screen=Path('work/live')/name
  if production and not screen.exists():raise RuntimeError('Run node tools/direct-live.mjs after the character shoot')
  bind_performer(screen if screen.exists() else None)
 rooms=shot.get('rooms',[shot['room']])
 registry=build(rooms)
 if walk.performer and (walk.performer['faces']<2 or walk.performer['frames']!=s.frame_end):
  raise RuntimeError('Portrait setup or duration mismatch')
 if walk.panel is not None:
  if walk.panel['faces']<2:raise RuntimeError('Active display missing for '+name)
  if walk.panel['frames'] not in (1,s.frame_end):raise RuntimeError('Rebuild instrument sequence')
  print('On set',walk.panel,flush=True)
 animate(shot,registry,s)
 device()
 s['edit_in']=shot['start'];s['edit_out']=shot['end']
 s['negative']=str(D);s['room']=shot['room']
 s.view_settings.exposure+=shot.get('exposure',0)
 print('Set',name,rooms,len(s.objects),'objects',len(b.data.images),'images',round(monotonic()-t,3),'s',n,'max',noise,'threshold',flush=True)
 if os.getenv('SAVE'):
  path=Path('work/stages')/(name+'.blend')
  path.parent.mkdir(exist_ok=True,parents=True)
  b.ops.wm.save_as_mainfile(filepath=str(path.resolve()),compress=True,relative_remap=True)
 return s
def take(name,frames):
 s=session(name)
 if os.getenv('CHECK'):return
 folder=Path(os.getenv('FOLDER','work/master'))/name
 folder.mkdir(exist_ok=True,parents=True)
 for i in frames or range(1,s.frame_end+1):
  if Path('work/hold-unit').exists():
   print('Hold',name,i,flush=True);sys.exit(23)
  if not (1<=i<=s.frame_end):raise ValueError('Frame outside cut')
  dst=folder/f'{i:04}.png'
  if dst.exists() and dst.stat().st_size>8192:continue
  tmp=folder/f'work-{os.getpid()}.png'
  t=monotonic()
  render(i,tmp);os.replace(tmp,dst)
  print('Gate',name,i,round(monotonic()-t,3),flush=True)
if __name__=='__main__':
 take(sys.argv[1],[int(x) for x in sys.argv[2:]])
