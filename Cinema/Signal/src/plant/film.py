"""Render independent 24 fps shots of the Plant.

blender -b --factory-startup -t 2 --python-exit-code 1 -P film.py -- code --frame 25 --width 1024 --samples 5
"""
import sys, time, argparse, os
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
from craft import CACHE, OUT, make_obj, rgb
from station import setup_station, camera_station
from poses import animate

def unit(shot,width,samples,metal=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene
    s.render.engine='CYCLES';s.render.fps=24
    s.render.threads_mode='FIXED';s.render.threads=2
    s.cycles.device='CPU'
    if metal:
        prefs=bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type='METAL'
        prefs.get_devices()
        for device in prefs.devices: device.use=device.type=='METAL'
        if not any(d.use for d in prefs.devices):raise RuntimeError('No compatible Metal render device')
        s.cycles.device='GPU'
    s.cycles.denoising_use_gpu=metal
    s.cycles.tile_size=4096
    s.render.use_motion_blur=True
    s.render.motion_blur_shutter=.38 if shot=='grid' else .42
    s.render.motion_blur_position='CENTER'
    s.render.resolution_x=width;s.render.resolution_y=round(width*1080/2048)
    s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_depth='16'
    s.render.image_settings.color_mode='RGB'
    s.render.image_settings.compression=0 if width>=4096 else 21
    s.render.use_persistent_data=True
    s.cycles.samples=samples;s.cycles.use_adaptive_sampling=True
    s.cycles.adaptive_min_samples=min(4,samples)
    s.cycles.adaptive_threshold=.087
    s.cycles.max_bounces=4
    s.cycles.diffuse_bounces=1
    s.cycles.glossy_bounces=3
    s.cycles.transparent_max_bounces=6
    s.cycles.transmission_bounces=4
    s.cycles.sample_clamp_indirect=3.5
    s.cycles.use_denoising=True
    s.cycles.denoiser='OPENIMAGEDENOISE'
    s.cycles.denoising_quality='HIGH' if width>=2048 else 'BALANCED'
    s.cycles.denoising_prefilter='ACCURATE' if width>=2048 else 'FAST'
    s.cycles.use_animated_seed=False
    s.view_settings.view_transform='AgX'
    s.view_settings.look='AgX - Medium High Contrast'
    s.view_settings.exposure=-.86
    s.world=bpy.data.worlds.new('Night at Kestrel')
    bg=s.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value=(*rgb('abd4ff'),1)
    bg.inputs['Strength'].default_value=.042
    cam=make_obj('S35 • '+shot,bpy.data.cameras.new('Kestrel prime'))
    cam.data.clip_start=.02;cam.data.clip_end=68.
    cam.data.dof.use_dof=True
    cam.data.dof.aperture_blades=9
    cam.data.dof.aperture_ratio=1.38
    s.camera=cam
    if shot=='grid':
        from relay import setup_grid,camera_grid
        return s,cam,setup_grid(),camera_grid
    return s,cam,setup_station(),camera_station

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('shot',choices=['code','switch','grid'])
    parser.add_argument('--width',type=int,default=2048)
    parser.add_argument('--samples',type=int,default=18)
    parser.add_argument('--frame',type=int,nargs='+')
    parser.add_argument('--first',type=int,default=1)
    parser.add_argument('--last',type=int)
    parser.add_argument('--metal',action='store_true')
    parser.add_argument('--stage',action='store_true',help='Save a packed Blender scene in the local cache')
    parser.add_argument('--only-stage',action='store_true')
    parser.add_argument('--draft',action='store_true')
    parser.add_argument('--final',action='store_true')
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    qty={'code':80,'switch':88,'grid':72}[args.shot]
    frames=args.frame or range(args.first,(args.last if args.last is not None else qty)+1)
    if not frames or min(frames)<1 or max(frames)>qty:
        parser.error(f'{args.shot} frames are 1 through {qty}.')
    if args.samples<1 or args.width<16:
        parser.error('Width must be at least 16 pixels and samples must be positive.')
    where=(OUT if args.final else CACHE/'draft' if args.draft else CACHE)/args.shot
    if args.final and (args.width<2048 or args.samples<8 or args.draft):
        raise ValueError('Use full-resolution settings for final frames.')
    where.mkdir(exist_ok=True,parents=True)
    s,c,rig,direct=unit(args.shot,args.width,args.samples,args.metal)
    s.frame_end=qty
    animate(s,c,rig,direct,args.shot)
    if args.stage or args.only_stage:
        s.render.filepath='//renders/'+args.shot+'/'
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=str(CACHE/(args.shot+'.blend')),compress=True)
        if args.only_stage: sys.exit(0)
    for f in frames:
        dest=where/f'{f:04d}.png'
        if args.final and dest.exists():
            # Resume a partial render, but never silently mix different formats.
            with dest.open('rb') as src:
                head=src.read(26)
            if (head[:8]!=b'\x89PNG\r\n\x1a\n' or head[24:]!=bytes([16,2]) or
                int.from_bytes(head[16:20],'big')!=s.render.resolution_x or
                int.from_bytes(head[20:24],'big')!=s.render.resolution_y):
                raise ValueError(f'Incompatible existing delivery frame {dest}')
            continue
        t=time.monotonic()
        s.frame_set(f)
        tmp=where/f'work-{os.getpid()}.png'
        s.render.filepath=str(tmp)
        try:
            bpy.ops.render.render(write_still=True)
            tmp.replace(dest)
        finally:
            tmp.unlink(missing_ok=True)
        print('exposed',args.shot,f,round(time.monotonic()-t,3),flush=True)
