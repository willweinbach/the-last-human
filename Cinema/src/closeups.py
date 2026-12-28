"""Film the three speakers with locked cameras and two lighting states.

Run from Cinema with 'blender -b -t 6 -P src/closeups.py'. For tests:
'blender -b -t 6 -P src/closeups.py -- --width 800 --actors Ada Eve'.
The only change between exposures is the brightness of the window and
the red emergency bar. The face, optics and focal plane stay registered.
"""
import argparse
import math
from pathlib import Path
import sys
import time

import bpy
from mathutils import Vector, Quaternion, Matrix

ROOT=Path(__file__).resolve().parents[1] / 'work'
STAGE=ROOT / '4k'
OUT=ROOT / 'closeups'
SETUPS={
    # lens, width of frame at eyes, angle, elevation, horizontal bias, vertical bias, aperture, exposure
    'Ada': (112,2.88,35,5,.11,-.21,2.,-.35),
    'Atlas':(135,2.25,0,-8,0.,.01,1.7,-.1),
    'Eve':(105,2.9,-53,11,-.17,-.18,1.35,-.85),
}

def setup(actor, width):
    bpy.ops.wm.open_mainfile(filepath=str(STAGE / (actor + '.blend')))
    scene=bpy.context.scene
    scene.frame_set(60)
    # Place the rig in the character's own coordinate system.
    left, right=[scene.objects[n].matrix_world.translation for n in ('Sphere','Sphere.001')]
    eyes=(left+right)*.5
    lateral=(right-left).normalized()
    front=lateral.cross(Vector((0,0,1))).normalized()
    up=front.cross(lateral).normalized()
    def at(x,y,z):
        return eyes+x*lateral+y*front+z*up

    mm,span,side,elev,dx,dz,fstop,ev=SETUPS[actor]
    az=math.radians(side)
    el=math.radians(elev)
    sight=(math.sin(az)*lateral+math.cos(az)*front)*math.cos(el)+math.sin(el)*up
    screen_x=up.cross(sight).normalized()
    screen_y=sight.cross(screen_x).normalized()
    center=eyes+dx*screen_x+dz*screen_y
    camera=scene.camera
    camera.animation_data_clear()
    camera.data.animation_data_clear()
    camera.location=center+sight*(mm*span/36)
    basis=Matrix((screen_x,screen_y,sight)).transposed()
    if actor=='Atlas':
        # Keep the machined seams level across the scope frame.
        basis @= Matrix.Rotation(math.radians(-2.7),3,'Z')
    camera.rotation_euler=basis.to_euler()
    camera.data.shift_x=camera.data.shift_y=0
    camera.data.sensor_fit='HORIZONTAL'
    camera.data.sensor_width=36
    camera.data.lens=mm
    plane=camera.data.dof
    plane.use_dof=True
    plane.focus_object=None
    # The focus is the visible surface of the nearer eyelid.
    plane.focus_distance=(camera.location-(right if side>0 else left)).dot(sight)-.16
    plane.aperture_fstop=fstop
    plane.aperture_blades=9
    plane.aperture_ratio=1.65

    for o in list(scene.objects):
        if o.type=='LIGHT': bpy.data.objects.remove(o,do_unlink=True)
    def softbox(name,xyz,color,power,w,h,roll=0):
        lamp=bpy.data.lights.new(name,'AREA')
        lamp.color=color
        lamp.shape='RECTANGLE'
        lamp.size=w
        lamp.size_y=h
        lamp.energy=power
        obj=bpy.data.objects.new(name,lamp)
        scene.collection.objects.link(obj)
        obj.location=at(*xyz)
        obj.rotation_euler=((eyes-obj.location).to_track_quat('-Z','Y')@Quaternion((0,0,1),math.radians(roll))).to_euler()
        return lamp

    sign=1 if side>0 else -1
    softbox('Cool bounce',(-2*sign,1,2.5),(.63,.76,1),128,1.2,2.4,-13)
    softbox('Silver rim',(1.45*sign,-1.7,1.6),(.75,.88,1),173,.35,2.4,9)
    softbox('Veil',(-2.55*sign,-.9,.2),(.8,.95,1),56,.2,1.95)
    softbox('Red console',(1*sign,0,-2.1),(1,.003,.018),45,2,.42)
    softbox('Catchlight',(.1,3.5,.32),(.84,.96,1),27,1.35,.11,2)
    signal=softbox('Emergency bar',(-1.2*sign,2.1,-.22),(1,.003,.019),0,1.7,.058,5)
    key=softbox('Window',(2.4*sign,1.45,.94),(.64,.76,1),0,.55,2.8,14)

    scene.world=bpy.data.worlds.new('Black stage')
    scene.world.color=(0,0,0)
    scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=0
    scene.render.film_transparent=False
    scene.render.engine='CYCLES'
    pref=bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type='METAL'
    pref.get_devices()
    for device in pref.devices:
        device.use=device.type=='METAL'
    scene.cycles.device='GPU'
    scene.cycles.samples=192 if width==4096 else 12
    scene.cycles.adaptive_min_samples=12 if width==4096 else 3
    scene.cycles.adaptive_threshold=.045 if width==4096 else .14
    scene.cycles.use_adaptive_sampling=True
    scene.cycles.use_denoising=True
    scene.cycles.denoising_use_gpu=True
    scene.cycles.use_animated_seed=False
    scene.cycles.max_bounces=5
    scene.cycles.diffuse_bounces=2
    scene.cycles.glossy_bounces=3
    scene.render.use_persistent_data=True
    scene.render.use_border=False
    scene.render.resolution_percentage=100
    scene.render.resolution_x=width
    scene.render.resolution_y=round(width*2160/4096)
    scene.render.image_settings.file_format='PNG'
    scene.render.image_settings.color_mode='RGB'
    scene.render.image_settings.color_depth='16' if width==4096 else '8'
    scene.render.image_settings.compression=10
    scene.view_settings.exposure=ev
    return scene,signal,key

def record(actor, width, states):
    scene,signal,key=setup(actor,width)
    path=OUT if width==4096 else OUT / str(width)
    path.mkdir(parents=True,exist_ok=True)
    for phase in states:
        signal.energy=[1.,33][phase]
        key.energy=[10,72][phase]
        filename=f'{actor.lower()}-{phase}.png'
        scratch=path/('rendering-'+filename)
        scene.render.filepath=str(scratch)
        start=time.monotonic()
        bpy.ops.render.render(write_still=True)
        scratch.replace(path/filename)
        print(f'{filename} in {time.monotonic()-start:.3f} seconds',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--actors',nargs='+',choices=list(SETUPS),default=list(SETUPS))
    parser.add_argument('--width',type=int,default=4096)
    parser.add_argument('--states',type=int,nargs='+',choices=[0,1],default=[0,1])
    options=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    for actor in options.actors:
        record(actor, options.width, options.states)
