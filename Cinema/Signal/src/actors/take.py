"""Rebuild an individual performance from the original, packed Blender bust.

From Cinema:
blender -b -t 3 --python-exit-code 1 -P Signal/src/actors/take.py -- --gpu ada-birth
blender -b -t 3 --python-exit-code 1 -P Signal/src/actors/take.py -- --gpu --width 960 --study ada-birth --marks 1 36 72
"""
from pathlib import Path
import argparse,sys,time
import bpy as b
from mathutils import Vector as V, Matrix as M
from math import sin, cos, radians
sys.path.insert(0,str(Path(__file__).resolve().parent))
from optics import Performer
from dock import Room
from performance import animate
ROOT=Path(__file__).resolve().parents[3]
SOURCE=ROOT/'work'/'4k'
OUT=ROOT/'work'/'signal'
SHOTS={'ada-birth':72,'atlas-birth':72,'eve-birth':72,'ada-plan':72,
       'atlas-plan':72,'eve-plan':84,'eve-final':126}

def studio(actor,opt):
    b.ops.wm.open_mainfile(filepath=str(SOURCE/(actor+'.blend')))
    s=b.context.scene
    s.frame_set(60)
    for o in list(s.objects):
        if o.type=='LIGHT':
            b.data.objects.remove(o,do_unlink=True)
    s.camera.animation_data_clear()
    s.camera.data.animation_data_clear()
    s.camera.data.sensor_width=36
    s.camera.data.sensor_fit='HORIZONTAL'
    s.camera.data.shift_x=s.camera.data.shift_y=0.
    s.world=b.data.worlds.new('Void')
    s.world.node_tree.nodes['Background'].inputs['Strength'].default_value=0
    s.render.film_transparent=False
    s.render.engine='CYCLES'
    s.render.threads_mode='FIXED'
    s.render.threads=3
    s.render.use_border=False
    s.render.use_persistent_data=True
    # Keep the 2160-line gate together through sampling and denoising.
    s.cycles.tile_size=4096
    s.render.resolution_percentage=100
    s.render.resolution_x=opt.width
    s.render.resolution_y=round(opt.width*2160/4096)
    s.render.fps=24
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_mode='RGB'
    s.render.image_settings.color_depth='16' if opt.width>=2048 else '8'
    s.render.image_settings.compression=8
    if opt.gpu:
        prefs=b.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type='METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use=d.type=='METAL'
    s.cycles.device='GPU' if opt.gpu else 'CPU'
    s.cycles.samples=opt.samples
    s.cycles.adaptive_min_samples=min(6,max(2,opt.samples//5))
    s.cycles.use_adaptive_sampling=True
    s.cycles.adaptive_threshold=.082
    s.cycles.use_animated_seed=False
    s.cycles.use_denoising=True
    s.cycles.denoising_use_gpu=opt.gpu
    s.cycles.denoising_quality='BALANCED'
    s.cycles.denoising_prefilter='FAST'
    s.cycles.max_bounces=4
    s.cycles.diffuse_bounces=1
    s.cycles.glossy_bounces=3
    s.view_settings.exposure=-.25 if actor!='Eve' else -.76
    return s

def camera(c,focus,mm,width,azimuth,elevation,x,z,stop,roll=0):
    az=radians(azimuth)
    el=radians(elevation)
    sight=V((sin(az)*cos(el),-cos(az)*cos(el),sin(el)))
    right=V((cos(az),sin(az),0))
    top=sight.cross(right).normalized()
    target=V((x,0,z))
    c.location=target+sight*(width*mm/36)
    c.rotation_euler=(M((right,top,sight)).transposed()@M.Rotation(radians(roll),3,'Z')).to_euler()
    c.data.lens=mm
    lens=c.data.dof
    lens.use_dof=True
    lens.focus_object=None
    lens.focus_distance=(c.location-focus).dot(sight)
    lens.aperture_fstop=stop
    lens.aperture_blades=9
    lens.aperture_ratio=1.45

def roll(name,opt):
    who,kind=name.split('-')
    actor=who.title()
    lab=kind=='birth'
    s=studio(actor,opt)
    talent=Performer(actor,lab)
    room=Room(actor,kind)
    dest=OUT / ('actors-study' if opt.study else '') / name
    dest.mkdir(parents=True,exist_ok=True)
    for f in opt.marks or range(1,SHOTS[name]+1):
        if f>SHOTS[name]:continue
        path=dest/f'{f:04}.png'
        t=(f-1)/(SHOTS[name]-1)
        animate(name,t,talent,room,camera,s.camera)
        s.render.filepath=str(dest/'scratch.png')
        start=time.monotonic()
        b.ops.render.render(write_still=True)
        (dest/'scratch.png').replace(path)
        print(name,f,round(time.monotonic()-start,3),flush=True)

if __name__=='__main__':
    parse=argparse.ArgumentParser()
    parse.add_argument('shots',nargs='+',choices=list(SHOTS))
    parse.add_argument('--width',type=int,default=4096)
    parse.add_argument('--samples',type=int,default=24)
    parse.add_argument('--gpu',action='store_true')
    parse.add_argument('--study',action='store_true')
    parse.add_argument('--marks',type=int,nargs='+')
    args=parse.parse_args(sys.argv[sys.argv.index('--')+1:])
    if args.width<1 or args.samples<1:
        parse.error('Width and samples must be positive')
    if args.width!=4096 and not args.study:
        parse.error('Use --study for other resolutions to keep the DCI sequence intact')
    if args.marks and min(args.marks)<1:
        parse.error('Frame numbers start at one')
    for shot in args.shots:
        roll(shot,args)
