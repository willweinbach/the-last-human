"""Shoot one moving angle in the dispatch room.

From Cinema: blender -b -t 2 --factory-startup --python-exit-code 1 \
   -P Signal/src/dispatch/plot.py -- --shot proof --frames 1 34 68 --preview
"""
import argparse, os, sys, time
from pathlib import Path
import bpy
sys.path.insert(0,str(Path(__file__).resolve().parent))
from setkit import ROOT

lengths={'proof':68, 'radio':76, 'intercept':70, 'room':100}

def settings(s,ns):
    s.render.engine='CYCLES'
    s.cycles.device='CPU'
    if ns.gpu:
        opts=bpy.context.preferences.addons['cycles'].preferences
        opts.compute_device_type='METAL'
        opts.get_devices()
        for dev in opts.devices:
            dev.use=dev.type=='METAL'
        assert any(dev.use for dev in opts.devices)
        s.cycles.device='GPU'
    s.render.use_persistent_data=True
    s.render.threads_mode='FIXED';s.render.threads=2
    s.render.resolution_x=ns.width or (1024 if ns.preview else 2048)
    s.render.resolution_y=2*round(s.render.resolution_x*540/2048)
    s.render.resolution_percentage=100
    s.render.fps=24
    # A 10 ms exposure softens rapid foreground travel while leaving the
    # timestamp and channel legends readable on the compact displays.
    s.render.use_motion_blur=True
    s.render.motion_blur_shutter=.010*s.render.fps
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_mode='RGB'
    s.render.image_settings.color_depth='8' if ns.preview else '16'
    s.render.image_settings.compression=12
    s.render.film_transparent=False
    s.cycles.samples=ns.samples or (8 if ns.preview else 32)
    s.cycles.adaptive_threshold=.14 if ns.preview else .067
    s.cycles.adaptive_min_samples=3 if ns.preview else 8
    s.cycles.use_auto_tile=False
    s.cycles.use_denoising=True
    s.cycles.denoising_quality='BALANCED' if ns.preview else 'HIGH'
    s.cycles.denoising_prefilter='FAST' if ns.preview else 'ACCURATE'
    s.cycles.use_animated_seed=False
    s.cycles.max_bounces=4
    s.cycles.diffuse_bounces=1 if ns.preview else 2
    s.cycles.glossy_bounces=3
    s.cycles.transmission_bounces=3
    s.cycles.caustics_reflective=False
    s.cycles.caustics_refractive=False
    s.cycles.seed=847
    s.cycles.sample_clamp_indirect=3
    s.view_settings.view_transform='AgX'
    s.view_settings.look='AgX - Medium High Contrast'
    s.view_settings.exposure=-.55

def init(ns):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene
    settings(s,ns)
    world=s.world=bpy.data.worlds.new('Storm / 01:12')
    if not world.node_tree:world.use_nodes=True
    bg=world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.055,.122,.223,1)
    bg.inputs[1].default_value=.46
    camera=bpy.data.cameras.new('Kestrel full-frame')
    s.camera=bpy.data.objects.new('Dolly and geared head',camera)
    s.collection.objects.link(s.camera)
    return s

def run():
    p=argparse.ArgumentParser()
    p.add_argument('--shot',choices=lengths,required=True)
    p.add_argument('--preview',action='store_true')
    p.add_argument('--frames',type=int,nargs='*')
    p.add_argument('--first',type=int,default=1)
    p.add_argument('--last',type=int)
    p.add_argument('--samples',type=int)
    p.add_argument('--crop',type=int,nargs=4,metavar=('LEFT','TOP','WIDTH','HEIGHT'),
                   help='Render a full-density detail study in a separate scratch folder.')
    p.add_argument('--width',type=int)
    p.add_argument('--gpu',action='store_true')
    p.add_argument('--camera-test',action='store_true')
    p.add_argument('--scratch',default='')
    p.add_argument('--resume',action='store_true')
    p.add_argument('--save-blend',action='store_true')
    p.add_argument('--reopen',action='store_true')
    ns=p.parse_args(sys.argv[sys.argv.index('--')+1:])
    t=time.monotonic()
    folder=ROOT/ns.shot
    length=lengths[ns.shot]
    if ns.reopen:
        if ns.save_blend or not ns.scratch:
            p.error('--reopen needs a separate --scratch folder for verification frames.')
        bpy.ops.wm.open_mainfile(filepath=str(folder/(ns.shot+'-camera.blend')),load_ui=False)
        s=bpy.context.scene
        assert s.frame_start==1 and s.frame_end==length
        settings(s,ns)
        shoot=None
    else:
        s=init(ns)
        s.frame_start=1;s.frame_end=length
        from stage import build
        shoot=build(ns.shot)
    report=lambda *args:print('DISPATCH',ns.shot,*args,flush=True)
    report('construction',round(time.monotonic()-t,2),'sec',len(s.objects),'objects')
    if ns.crop:
        if not ns.scratch or ns.save_blend:p.error('A test crop requires --scratch')
        x,y,w,h=ns.crop
        r=s.render
        if min(x,y)<0 or min(w,h)<1 or x+w>r.resolution_x or y+h>r.resolution_y:
            p.error('Test crop lies outside the sensor')
        r.use_border=True;r.use_crop_to_border=True
        r.border_min_x=x/r.resolution_x;r.border_max_x=(x+w)/r.resolution_x
        r.border_min_y=1-(y+h)/r.resolution_y;r.border_max_y=1-y/r.resolution_y
    if ns.preview or ns.scratch:
        folder=folder/(ns.scratch or 'tests')
    folder.mkdir(exist_ok=True,parents=True)
    if ns.save_blend:
        from bake import bake
        bake(s,shoot,folder,ns.shot)
        return
    if shoot is not None and not ns.camera_test:
        # Cycles evaluates the physical camera at subframes during exposure.
        # Use the same curves as the editable scene, even for a single print.
        from bake import keyframes
        keyframes(s,shoot)
    frames=ns.frames or range(ns.first,(ns.last or length)+1)
    times=[]
    for n in frames:
        assert 1<=n<=length
        path=folder/f'{n:04d}.png'
        if ns.resume and path.exists():continue
        started=time.monotonic()
        s.frame_set(n)
        if shoot is not None:
            shoot(n,(n-1)/(length-1))
        if ns.camera_test:continue
        work=folder/f'.rendering-{os.getpid()}.png'
        s.render.filepath=str(work)
        bpy.ops.render.render(write_still=True)
        work.replace(path)
        times.append(time.monotonic()-started)
        recent=times[-8:]
        report(n,round(times[-1],3),'s, avg',round(sum(recent)/len(recent),3),'s')
    report('Finished',round(time.monotonic()-t,2))

if __name__=='__main__':run()
