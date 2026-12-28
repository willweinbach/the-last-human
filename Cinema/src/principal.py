"""Locked reverse angles for the opening film. Run from Cinema with Blender.
blender -b -t 6 -P src/principal.py -- hall decision listen outside
Set PROOF=1 for small lighting studies. No changes are saved to source scenes.
"""
import os
import sys
from math import pi
from pathlib import Path

import bpy
from mathutils import Vector

PROOF = bool(os.getenv('PROOF'))
HERE = Path('work/principal').resolve()


def load_stage(name, frame, position, turn=0):
    bpy.ops.wm.open_mainfile(filepath=str(Path('work/stages', name + '.blend').resolve()))
    scene = bpy.context.scene
    scene.frame_set(frame)
    for obj in scene.objects:
        if obj.type == 'LIGHT':
            obj.data.animation_data_clear()
            obj.data.energy *= .25
            if obj.name.startswith('house'):
                obj.data.color = (.44, .69, 1)
    # Bring the operator's real rig onto the set. The root transform is in
    # metres, measured at the belt. Keep the original rig and constraints.
    with bpy.data.libraries.load(str(Path('work/stages/operator.blend').resolve())) as (src, dst):
        dst.objects = src.objects
    mark = bpy.data.objects.new('Operator mark', None)
    scene.collection.objects.link(mark)
    mark.location = position
    mark.rotation_euler.z = turn
    for obj in dst.objects:
        if obj.type not in ('CAMERA', 'LIGHT'):
            scene.collection.objects.link(obj)
            if not obj.parent:
                obj.parent = mark
    scene.frame_set(frame)
    for im in bpy.data.images:
        if im.users and im.source in ('FILE', 'SEQUENCE') and not im.packed_file:
            path = Path(bpy.path.abspath(im.filepath))
            if not path.exists():
                raise FileNotFoundError(path)
    return scene


def light(name, loc, aim, rgb, watts, w, h):
    data = bpy.data.lights.new(name, 'AREA')
    data.color, data.energy = rgb, watts
    data.shape = 'RECTANGLE'
    data.size, data.size_y = w, h
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return data


def lens(scene, loc, aim, focal, focus, fstop):
    cam = scene.camera
    cam.animation_data_clear()
    cam.data.animation_data_clear()
    cam.location = loc
    cam.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = focal
    cam.data.sensor_width = 36
    cam.data.sensor_fit = 'HORIZONTAL'
    d = cam.data.dof
    d.use_dof = True
    d.focus_distance = focus
    d.aperture_blades = 9
    d.aperture_fstop = fstop


def expose(s, name):
    pref = bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type = 'METAL'
    pref.get_devices()
    for dev in pref.devices:
        dev.use = dev.type == 'METAL'
    s.cycles.device = 'GPU' if any(d.use for d in pref.devices) else 'CPU'
    s.render.use_border = False
    s.render.film_transparent = False
    s.render.resolution_x, s.render.resolution_y = (1024, 540) if PROOF else (4096, 2160)
    s.render.resolution_percentage = 100
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGB'
    s.render.image_settings.color_depth = '16'
    s.render.use_persistent_data = True
    s.render.threads_mode = 'FIXED'
    s.render.threads = 6
    s.cycles.samples = 8 if PROOF else 144
    s.cycles.adaptive_min_samples = 3 if PROOF else 8
    s.cycles.adaptive_threshold = .22 if PROOF else .082
    s.cycles.use_auto_tile = False
    s.cycles.use_denoising = True
    s.cycles.denoising_use_gpu = True
    s.cycles.use_animated_seed = False
    s.view_settings.exposure = -.25
    s.render.filepath = str(HERE / (name + ('-test' if PROOF else '') + '.png'))
    bpy.ops.render.render(write_still=True)


COLD = (.39, .68, 1)
RED = (1, .012, .006)


def hall_stage():
    s = load_stage('takeover', 38, (0, -8.45, 1.08))
    lens(s, (0, -11.62, 1.425), (0, -8.45, 1.37), 43, 3.105, 2.4)
    light('Worklight', (-.87, -9.4, 1.16), (0, -8.5, 1.4), COLD, 4.6, .07, .7)
    key = light('Intake', (-.46, -7.4, 2.4), (0, -8.5, 1.51), COLD, 125, .29, .88)
    light('Back wall', (0, 10.6, 2.65), (0, 13, 1), COLD, 148, 1.2, .4)
    alarm = light('Lockdown', (1.16, -8.1, 1.55), (0, -8.43, 1.4), RED, 3, .08, 1.4)
    relay = light('Beacon', (-1.25, -6.55, 2.55), (0, -7.34, .7), RED, 1, .7, .12)
    return s, key, alarm, relay


def hall():
    s, key, alarm, relay = hall_stage()
    expose(s, 'hall-0')
    key.energy = 72
    alarm.energy, relay.energy = 65, 156
    expose(s, 'hall-1')


def decision_stage():
    s = load_stage('breaker', 99, (19.025, -6.01, 1.08), -pi/2)
    lens(s, (18.02, -6.445, 1.562), (19.86, -6.106, 1.50), 41, 1.755, 3.1)
    rim = light('Rim', (19.49, -6.84, 2.16), (19.025, -6.03, 1.56), RED, 26, .12, .77)
    light('Panel wash', (19.26, -5.55, 2.24), (19.9, -6.26, 1.43), COLD, 23, .68, .25)
    return s, rim


def decision():
    s, rim = decision_stage()
    expose(s, 'decision-1')
    rim.energy = 4
    expose(s, 'decision-0')


def listen():
    s = load_stage('nightshift', 55, (.54, 17.36, 1.08))
    lens(s, (.1, 16.52, 1.62), (.23, 17.37, 1.49), 43, 2.75, 3.8)
    light('Cool side', (.25, 17.75, 2.22), (.52, 17.37, 1.56), COLD, 15, .65, .13)
    light('CRT', (.04, 18.6, 1.27), (.52, 17.37, 1.56), RED, 21, .34, .44)
    expose(s, 'listen')


def outside():
    bpy.ops.wm.open_mainfile(filepath=str(Path('Kestrel Exterior.blend').resolve()))
    s = bpy.context.scene
    s.frame_set(83)
    lamp = bpy.data.objects['Repeater · obstruction lamp'].data
    lamp.animation_data_clear()
    lens(s, (-21.3, -5.6, 12.4), (-24.85, 13.68, 18.84), 52, 20, 4)
    light('Moonlight', (-30.4, 14.9, 19.3), (-26.97, 13.86, 18), COLD, 480, 2, 4)
    lamp.energy = 1
    expose(s, 'mast-0')
    lamp.energy = 325
    expose(s, 'mast-1')
    lens(s, (.058, -23.486, .226), (0, -5, 1.68), 46, 22.6, 3.2)
    expose(s, 'threshold-0')
    light('Truck brake', (-5.3, -10.2, .95), (-5.0, -5.3, .45), RED, 245, .9, .4)
    expose(s, 'threshold-1')


if __name__ == '__main__':
    HERE.mkdir(exist_ok=True, parents=True)
    for shot in sys.argv[sys.argv.index('--')+1:]:
        {'hall': hall, 'decision': decision, 'listen': listen, 'outside': outside}[shot]()
