"""Eight-second title loop. Shoot the same operations room as Dispatch.

Use the menu command in README.md. Nothing in the original animation,
including the texture strip and the camera curves, is overwritten.
"""
import argparse
import math
from pathlib import Path
import random
import sys
import time

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from plot import init
import setkit
from setkit import area, lens, update_tex
from stage import finishes, room_set

FRAMES = 192


def booth():
    random.seed(411)
    finishes()
    weather, screen, meter, sweep = room_set()
    for light in bpy.data.lights:
        if light.name in ('Radio body fill', 'Booth key'):
            light.energy *= 1.6
        if light.name == 'Amber edge':
            light.energy *= 1.5
    siren = area('Street reflection', (.934, .143, 1.73), (.307, -.337, .84),
                 'ff0a12', 1.384, .76, .027)
    edge = area('Crimson edge', (.826, -.875, .977), (.029, -.11, .933),
                'ff1028', .163, .155, .08)
    area('Rain bounce', (-.283, -.343, 1.852), (.306, -.334, .935),
         '2e9bff', 1.91, .472, .058)

    def lights(index):
        t = (index % FRAMES) / FRAMES
        phase = math.tau * t
        wave = .5 - .5 * math.cos(phase)
        # The dispatch monitor is photographed through the lens. The talk
        # switch, patch lamps and the VU strips are all separate emitters.
        weather(1, t)
        update_tex(screen, 'shift-%04d' % (index % FRAMES + 1))
        meter(index, .856 + .092 * math.sin(phase * 2) + .022 * math.sin(phase * 7))
        sweep.location.x = -1.54 + 3.31 * wave
        sweep.data.energy = 2.4 + 35 * math.sin(phase) ** 4
        reflection = (.5 + .5 * math.cos(phase * 2 - 2)) ** 7
        siren.location.x = .872 + .265 * math.sin(phase * 2)
        siren.data.energy = .845 + 4.3 * reflection
        edge.data.energy = .104 + .55 * reflection
        return math.sin(phase), wave

    return lights


def operator(s, vertical, sway, drift):
    # Leave the title clear by shifting the lens off axis. For portrait
    # the operator steps back, looking down across all three channel keys.
    if vertical:
        pos = (.004 + .035 * sway, -.788 + .027 * drift, 1.204 + .009 * sway)
        target = (.358, -.19, 1.043 + .006 * drift)
        focal, shift, roll = 44, -.006, -1.45
    else:
        pos = (-.036 + .038 * sway, -.826 + .046 * drift, 1.16 + .014 * sway)
        target = (.333, -.213, .994 + .005 * drift)
        focal, shift, roll = 29, -.159, -2.6
    focus = Vector((.382, -.224, .893)) + Vector((-.018, .021, .02)) * drift
    lens(pos, target, focal, focus, 3.65, roll + .35 * sway)
    s.camera.data.shift_x = shift


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--vertical', action='store_true')
    parser.add_argument('--gpu', action='store_true')
    parser.add_argument('--preview', action='store_true')
    parser.add_argument('--width', type=int)
    parser.add_argument('--samples', type=int)
    parser.add_argument('--frames', type=int, nargs='+')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    args.width = args.width or (1080 if args.vertical else 1920)
    s = init(args)
    s.frame_end = FRAMES
    s.render.resolution_y = 2 * round(args.width * (8/9 if args.vertical else 9/32))
    s.render.image_settings.color_depth = '8'
    s.render.use_motion_blur = False
    s.view_settings.exposure = -.49
    setkit.ART = setkit.ROOT / 'shift' / 'art'
    lights = booth()
    args.out.mkdir(parents=True, exist_ok=True)
    for n in args.frames or range(FRAMES):
        dest = args.out / ('%04d.png' % n)
        if dest.exists():
            continue
        start = time.monotonic()
        s.frame_set(n % FRAMES + 1)
        operator(s, args.vertical, *lights(n))
        s.render.filepath = str(dest.resolve())
        bpy.ops.render.render(write_still=True)
        print('SHIFT', n, round(time.monotonic() - start, 2), flush=True)


if __name__ == '__main__':
    main()
