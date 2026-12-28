"""Dolly and focus-pull takes. From Cinema, use:
blender -b -t 6 --python-exit-code 1 -P src/operator_moves.py -- hall decision
"""
from pathlib import Path
from time import monotonic
from math import pi, cos
import sys
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from principal import hall_stage, decision_stage, lens


def ease(t, start, duration):
    q = max(0, min(1, (t - start) / duration))
    return (1 - cos(pi * q)) / 2


def hall():
    scene, key, alarm, relay = hall_stage()
    def step(t):
        # Track the eye line with the physical camera rather than changing FOV.
        position = (0, -12.26 + 1.56*t, 1.32 + .15*t)
        lens(scene, position, (0, -8.45, 1.442 + .01*t), 43, -8.515-position[1], 2.55)
        latch = ease(t, .24, .19)
        key.energy = 125 - 53*latch
        alarm.energy = 3 + 62*latch
        relay.energy = 1 + 155*ease(t, .31, .25)
    return scene, step, 60


def decision():
    scene, rim = decision_stage()
    def step(t):
        position = Vector((17.98 + .08*t, -6.279 - .407*t, 1.541 + .051*t))
        target = Vector((19.86, -6.153 - .182*t, 1.511 - .016*t))
        axis = (target - position).normalized()
        pull = ease(t, .20, .54)
        actor = Vector((19.012, -6.073, 1.595))
        handle = Vector((19.744, -6.6, 1.499))
        focus = (actor.lerp(handle, pull) - position).dot(axis)
        lens(scene, position, target, 41, focus, 2.6)
        rim.energy = 4 + 22*ease(t, .09, .52)
    return scene, step, 44


def shoot(name):
    scene, step, count = {'hall': hall, 'decision': decision}[name]()
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for dev in prefs.devices:
        dev.use = dev.type == 'METAL'
    render = scene.render
    render.use_border = False
    render.film_transparent = False
    render.resolution_x, render.resolution_y = 2048, 1080
    render.resolution_percentage = 100
    render.image_settings.file_format = 'PNG'
    render.image_settings.color_mode = 'RGB'
    render.image_settings.color_depth = '16'
    render.image_settings.compression = 10
    render.use_persistent_data = True
    render.threads_mode, render.threads = 'FIXED', 6
    c = scene.cycles
    c.device = 'GPU'
    c.samples = 5
    c.use_adaptive_sampling = True
    c.adaptive_min_samples = 2
    c.adaptive_threshold = .35
    c.use_auto_tile = False
    c.texture_limit_render = "2048"
    render.use_simplify = True
    c.use_denoising = c.denoising_use_gpu = True
    c.denoising_quality = 'BALANCED'
    c.denoising_prefilter = 'FAST'
    c.use_animated_seed = False
    c.max_bounces = 2
    c.diffuse_bounces = 1
    c.glossy_bounces = 1
    scene.view_settings.exposure = -.25
    folder = Path('work/tracking', name).resolve()
    folder.mkdir(parents=True, exist_ok=True)
    for i in range(1, count+1):
        dest = folder / f'{i:04d}.png'
        if dest.is_file():
            continue
        start = monotonic()
        t = (i-1)/(count-1)
        step(.75*t + .25*ease(t, 0, 1))
        temp = folder / 'current.png'
        render.filepath = str(temp)
        bpy.ops.render.render(write_still=True)
        temp.replace(dest)
        print(name, i, round(monotonic()-start, 3), flush=True)


for name in sys.argv[sys.argv.index('--')+1:]:
    shoot(name)
