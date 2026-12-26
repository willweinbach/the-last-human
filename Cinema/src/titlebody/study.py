"""Isolated CPU look studies. No global jobs, hardware selection, or GPU denoising.
Run with PYTHONPATH=src ../Intro/production/blender/bin/python -m titlebody.study.
"""
from pathlib import Path
import argparse
import json
import time
import re
import bpy
from mathutils import Vector
from . import build, inspect


def hit(s,x,y,graph):
    c=s.camera
    # Pattern coordinates recover the original camera drawing for the
    # production view. Primary rays test fit between interacting pieces.
    nx=(x-512.)/(2400.*1536./918.)
    ny=(455.12-y)/(2400.*1536./918.)
    q=c.matrix_world.to_quaternion() @ Vector((nx*.036,ny*.036,-c.data.lens*.001))
    ok,p,n,k,obj,mtx=s.ray_cast(graph,c.matrix_world.translation,q)
    if not ok:
        return None
    return [obj.name,round(float(p.y)/.000666667,2)]


def sample(s):
    graph = bpy.context.evaluated_depsgraph_get()
    for v in range(436,561,4):
        group=[]
        for x in range(650,735,2):
            h=hit(s,x,v,graph)
            name = h[0].split('.')[0] if h else ''
            if not group or group[-1][0]!=name:
                group.append([name,x])
        print(v,' '.join('%s:%s'%(k,name) for name,k in group))
    for y in range(230,300,4):
        print(y,' '.join(str(hit(s,x,y,graph)) for x in range(494,579,4)))


def main():
    arg=argparse.ArgumentParser(description=__doc__)
    arg.add_argument('tag')
    arg.add_argument('frames',nargs='*',type=int,default=[69])
    arg.add_argument('--native',action='store_true')
    arg.add_argument('--head',action='store_true')
    arg.add_argument('--full',action='store_true')
    arg.add_argument('--raw',action='store_true')
    arg.add_argument('--inspect',action='store_true')
    arg.add_argument('--check',action='store_true')
    arg.add_argument('--hits',action='store_true')
    arg.add_argument('--crop-region',nargs=4,type=float,metavar=('x0','y0','x1','y1'))
    arg.add_argument('--width',type=int,default=2048)
    arg.add_argument('--spp',type=int,default=16)
    arg.add_argument('--hair',type=float,default=.66)
    arg.add_argument('--threads',type=int,choices=[2,3,4],default=3)
    arg.add_argument('--red',type=float,default=1.)
    arg.add_argument('--ev',type=float,default=.10)
    arg.add_argument('--threshold',type=float,default=.081)
    opt=arg.parse_args()
    if not re.fullmatch('[a-zA-Z0-9_-]+',opt.tag):
        raise ValueError('Use a distinct alphanumeric proof tag')
    if any(not 1<=n<=144 for n in opt.frames):
        raise ValueError('Use frames 1 through 144')
    out=Path('work/titlebody')
    out.mkdir(parents=True,exist_ok=True)
    t=time.monotonic()
    if opt.check:
        opt.width=4096
        opt.native=True
        opt.spp=1024
        opt.threshold=.035
        opt.head=False
        opt.hair=1.
        opt.full=True
    s = build(width=opt.width, samples=opt.spp, threshold=opt.threshold, threads=opt.threads,
              quick=not opt.native,crop=not opt.full,head=opt.head,exposure=opt.ev,
              detail=opt.hair,red=opt.red,frame=opt.frames[0])
    s.cycles.use_denoising = not opt.raw
    s.cycles.device = 'CPU'
    report = inspect(s,strict=opt.check)
    path = out / (opt.tag+'-checks.json')
    path.write_text(json.dumps(report,indent=2)+'\n')
    print('Assembly',round(time.monotonic()-t,3),
          {k:v for k,v in report.items() if k not in ['surfaces','source_dimensions']},flush=True)
    if opt.hits:
        sample(s)
    if opt.check or opt.inspect:
        return
    if opt.crop_region:
        x0,y0,x1,y1=opt.crop_region
        width=2400.*1536./918.
        height=width*2160./4096.
        s.render.border_min_x=.5 + (x0-512.)/width
        s.render.border_max_x=.5 + (x1-512.)/width
        s.render.border_min_y=.5 + (455.12-y1)/height
        s.render.border_max_y=.5 + (455.12-y0)/height
        s.render.use_crop_to_border=True
    for frame in opt.frames:
        t=time.monotonic()
        dest=out/(opt.tag+'-'+str(frame)+'.png')
        s.frame_set(frame)
        s.render.filepath=str(dest.resolve())
        bpy.ops.render.render(write_still=True)
        print('Proof',dest,round(time.monotonic()-t,3),flush=True)


if __name__=='__main__':
    main()
