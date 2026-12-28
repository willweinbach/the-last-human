"""Produce the moving inserts from the same stage as the locked close-ups.

From Cinema run blender -b -t 6 --python-exit-code 1 -P src/tracking.py
Optional -- --actors Ada Eve --first 1 --last 4 --width 2048 --samples 32
"""
import argparse
import math
from pathlib import Path
import sys
import time

import bpy
from mathutils import Vector, Matrix

sys.path.insert(0,str(Path(__file__).resolve().parent))
from closeups import SETUPS, ROOT, setup

def ease(q):
    q=max(0.,min(1.,q))
    return q*q*(3.-2.*q)

def expose(actor, args):
    scene, signal, key = setup(actor,args.width)
    scene.render.fps=24
    scene.render.image_settings.color_depth='16'
    scene.cycles.samples=args.samples
    scene.cycles.adaptive_min_samples=6
    scene.cycles.adaptive_threshold=.087
    scene.cycles.denoising_quality='BALANCED'
    scene.cycles.denoising_prefilter='FAST'
    scene.cycles.max_bounces=4
    scene.cycles.diffuse_bounces=1
    scene.cycles.glossy_bounces=3
    out=ROOT/'tracking'/actor.lower()
    out.mkdir(parents=True,exist_ok=True)
    left, right=[scene.objects[n].matrix_world.translation for n in ('Sphere','Sphere.001')]
    eyes=(left+right)*.5
    lateral=(right-left).normalized()
    front=lateral.cross(Vector((0,0,1))).normalized()
    up=front.cross(lateral).normalized()
    mm,span,side,elev,dx,dz,_,_=SETUPS[actor]
    travel={'Ada':-24,'Atlas':21,'Eve':25}[actor]
    rise={'Ada':-4,'Atlas':5,'Eve':-6}[actor]
    camera=scene.camera
    for frame in range(args.first,args.last+1):
        t=(frame-1)/47
        f=.76*t+.24*ease(t)-.5
        az=math.radians(side+travel*f)
        el=math.radians(elev+rise*f)
        sight=(math.sin(az)*lateral+math.cos(az)*front)*math.cos(el)+math.sin(el)*up
        right_axis=up.cross(sight).normalized()
        top=sight.cross(right_axis).normalized()
        center=eyes+dx*right_axis+dz*top
        camera.location=center+sight*(mm*span/36)*(1.-f*.142)
        basis=Matrix((right_axis,top,sight)).transposed()
        if actor=='Atlas':
            basis @= Matrix.Rotation(math.radians(-2.7),3,'Z')
        camera.rotation_euler=basis.to_euler()
        nearest=right if az>0 else left
        camera.data.dof.focus_distance=(camera.location-nearest).dot(sight)-.16
        signal.energy=1.+32*ease((t-.06)/.64)
        key.energy=10+62*ease((t-.17)/.81)
        start=time.monotonic()
        scratch=out/'rendering.png'
        scene.render.filepath=str(scratch)
        bpy.ops.render.render(write_still=True)
        scratch.replace(out/f'{frame:04}.png')
        print(actor,frame,round(time.monotonic()-start,3),flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--actors',nargs='+',choices=list(SETUPS),default=list(SETUPS))
    parser.add_argument('--width',type=int,default=2048)
    parser.add_argument('--samples',type=int,default=32)
    parser.add_argument('--first',type=int,default=1)
    parser.add_argument('--last',type=int,default=48)
    opt=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    for who in opt.actors:
        expose(who,opt)
