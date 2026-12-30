"""Light the return to June's room for the length of a single passing car."""
from pathlib import Path
import argparse
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
import expose
from scene import scene


def nightlight(opts, name, stage, start, length):
    s, source = scene(opts, name, stage, start, length)
    # The room's original window was animated on every frame. A lamp may
    # share its Blender Action with its fixture. Removing its animation
    # data alone can reconnect it to all the old keys on the next insert.
    # Keep the five light cues and leave the moving fixture untouched.
    stops = {9, 35, 53, 78, 97}
    for lamp in ('Rainy side light', 'Window edge', 'Street reflection', 'Side of the window'):
        light = s.objects[lamp].data
        anim = light.animation_data
        curves = [c for layer in anim.action.layers for strip in layer.strips
                  for bag in strip.channelbags if bag.slot_handle == anim.action_slot_handle
                  for c in bag.fcurves if c.data_path == 'energy']
        curve, = curves
        keys = curve.keyframe_points
        for i in reversed(range(len(keys))):
            if keys[i].co.x not in stops:
                keys.remove(keys[i], fast=True)
        curve.update()
        assert {k.co.x for k in keys} == stops
    s.frame_set(start)
    return s, source


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('roll', choices=['waiting'])
    p.add_argument('--out', type=Path, default=expose.ROOT/'negative')
    p.add_argument('--stages', type=Path, default=expose.ROOT/'Originals')
    p.add_argument('--width', type=int, default=2560)
    p.add_argument('--samples', type=int, default=48)
    p.add_argument('--frames', type=int, nargs='+')
    p.add_argument('--proofs', action='store_true')
    p.add_argument('--save', action='store_true')
    p.add_argument('--cpu', action='store_true')
    args = p.parse_args(sys.argv[sys.argv.index('--')+1:])
    expose.prepare = nightlight
    expose.expose(args, args.roll)
