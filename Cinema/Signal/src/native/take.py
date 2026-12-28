"""Render the Signal cut or its in-world monitor loops from the saved 3D stages.
Pass --shots after Blender's '--'. No scene file is saved. Sequence numbers are
local to the original scene so the same edit and caption files still apply.
"""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import sys
import time

import bpy

HERE = Path(__file__).resolve().parent
CINEMA = HERE.parents[2]
STUDIO = CINEMA / 'work/Signal-v002'
CUT = json.loads((CINEMA / 'Signal/edit.json').read_text())
PLANS = json.loads((HERE / 'cameras.json').read_text())
SHOTS = {s['name']: s for s in CUT['shots']}
assert list(SHOTS) == list(PLANS)
# Last frame, width and top edge of the 16:9 crop. All three start at frame 1.
# The camera still writes a DCI frame with transparent overscan.
SCREENS = {'ada': (120, 2624, 154), 'atlas': (132, 2752, 160), 'eve': (132, 2688, 220)}
RENDER = list(PLANS)


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def configure(scene, screen, settings, cpu):
    r = scene.render
    c = scene.cycles
    assert r.engine == 'CYCLES' and scene.camera
    assert r.film_transparent == bool(screen)
    assert (r.resolution_x, r.resolution_y, r.resolution_percentage) == (4096, 2160, 100)
    assert r.fps == 24 and r.fps_base == 1 and r.pixel_aspect_x == r.pixel_aspect_y
    r.use_border = True
    r.use_crop_to_border = False
    r.border_max_x = 1
    if screen:
        _, w, top = screen
        r.border_min_x = (4096 - w - 40) / 4096
        r.border_min_y = 1 - (top + w * 9 // 16 + 40) / 2160
        r.border_max_y = 1 - (top - 40) / 2160
        r.use_motion_blur = False
        scene.camera.data.dof.use_dof = False
    else:
        # The active 1,844 lines have 46 extra rows at each edge for
        # denoising and highlight scatter. No pixel inside the matte is scaled.
        r.border_min_x = 0
        r.border_min_y, r.border_max_y = 112 / 2160, 2048 / 2160
        r.use_motion_blur = True
        # Keep camera motion and focus distance animation. The shot's new
        # aperture must persist during Cycles' subframe motion samples.
        action = getattr(scene.camera.data.animation_data, 'action', None)
        if action:
            for layer in action.layers:
                for strip in layer.strips:
                    for bag in strip.channelbags:
                        for curve in bag.fcurves:
                            if curve.data_path == 'dof.aperture_fstop':
                                curve.mute = True
    r.use_persistent_data = True
    r.use_sequencer = r.use_stamp = r.use_multiview = False
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGBA' if screen else 'RGB'
    r.image_settings.color_depth = '16'
    r.image_settings.compression = 14 if screen else 8
    r.filter_size = 1.25 if screen else 1.22
    c.tile_size = 4096
    c.use_animated_seed = False
    c.use_adaptive_sampling = True
    c.samples = settings['samples']
    c.adaptive_threshold = settings.get('noise', .048)
    c.adaptive_min_samples = settings.get('minimum', 6)
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.denoising_quality = 'HIGH'
    c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.denoising_prefilter = 'ACCURATE'
    c.denoising_use_gpu = not cpu
    c.device = 'CPU' if cpu else 'GPU'
    if cpu:
        return ['CPU']
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'METAL'
    cards = [d.name for d in prefs.devices if d.use]
    if not cards:
        raise RuntimeError('No Cycles Metal device. Pass --cpu for host rendering.')
    return cards


def take(name, options):
    screen = SCREENS.get(name)
    if screen:
        src = CINEMA / 'work/4k' / (name.capitalize() + '.blend')
        frames = range(1, screen[0] + 1)
        profile = {'samples': 48, 'noise': .055}
    else:
        shot, profile = SHOTS[name], PLANS[name]
        src = STUDIO / 'Stages' / name / f"{name}-{profile['stage']}.blend"
        frames = range(shot['first'], shot['first'] + shot['count'])
    out = options.output / name
    out.mkdir(exist_ok=True, parents=True)
    requested = options.frames or frames
    if not set(requested).issubset(frames):
        raise ValueError(f'Frame outside edit range for {name}')
    source_hash = digest(src)
    bpy.ops.wm.open_mainfile(filepath=str(src), use_scripts=False)
    scene = bpy.context.scene
    r, cam = scene.render, scene.camera
    cards = configure(scene, screen, profile, options.cpu)
    print('CAMERA', name, source_hash, cards, flush=True)
    for n in requested:
        if (out / 'hold').exists() or (out.parent / 'hold').exists():
            return False
        if shutil.disk_usage(out).free < 100 * 1024**3:
            raise RuntimeError('Low disk space. Free space before resuming the render.')
        dest = out / f'{n:04d}.png'
        side = dest.with_suffix('.json')
        if dest.exists():
            info = json.loads(side.read_text())
            if info['scene'] != source_hash or info['frame'] != n or info['sha256'] != digest(dest):
                raise ValueError(f'Camera or original changed at {dest}')
            if info['samples'] != profile['samples'] or (not screen and
                    (abs(info['aperture'] - profile['stop']) > .001 or
                     abs(info['shutter'] - profile['shutter']) > .001)):
                raise ValueError(f'Different settings in {out}, use a fresh output directory')
            if (info.get('minimum', 6) != scene.cycles.adaptive_min_samples or
                    abs(info.get('noise', scene.cycles.adaptive_threshold) - scene.cycles.adaptive_threshold) > .00001):
                raise ValueError(f'Different sampling in {out}, use a fresh output directory')
            continue
        start = time.monotonic()
        scene.frame_set(n)
        if not screen:
            r.motion_blur_shutter = profile['shutter']
            cam.data.dof.aperture_fstop = profile['stop']
        temp = dest.with_suffix('.pending.png')
        r.filepath = str(temp)
        bpy.ops.render.render(write_still=True)
        if not screen:
            assert abs(cam.data.dof.aperture_fstop - profile['stop']) < .001
            assert abs(r.motion_blur_shutter - profile['shutter']) < .001
        data = dict(source=src.name, scene=source_hash, camera=cam.name, frame=n,
                    sha256=digest(temp), device=cards, focus=cam.data.dof.focus_distance,
                    aperture=cam.data.dof.aperture_fstop if not screen else None,
                    shutter=r.motion_blur_shutter if r.use_motion_blur else 0,
                    filter=r.filter_size, samples=scene.cycles.samples,
                    minimum=scene.cycles.adaptive_min_samples, noise=scene.cycles.adaptive_threshold,
                    time=round(time.monotonic() - start, 2))
        side.write_text(json.dumps(data) + '\n')
        temp.replace(dest)
        print('TAKE', name, n, data['time'], data['aperture'], data['shutter'], flush=True)
    return True


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=CINEMA / 'work/signal-native')
    parser.add_argument('--shots', nargs='+', choices=[*RENDER, *SCREENS])
    parser.add_argument('--frames', nargs='+', type=int)
    parser.add_argument('--cpu', action='store_true')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    args.output = args.output.resolve()
    if args.frames and len(args.shots or []) != 1:
        parser.error('Choose one shot to render a list of frames')
    for name in args.shots or RENDER:
        if not take(name, args):
            break
