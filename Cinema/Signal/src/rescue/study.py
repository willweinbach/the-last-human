"""One-thread CPU camera tests. Usage in README. Negative and Camera files are immutable."""
import argparse
from pathlib import Path
import sys
import time
import bpy

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from rescue_edit import FPS,N,TEST


def configure(args):
    if args.approved:
        source=TEST/'approved-20261226'/(args.shot+'.blend')
        # The archived first pass stores macOS font references relative to
        # its original project folder. Open a link beside the originals.
        import os
        probe=TEST/('.reference-'+str(os.getpid())+'.blend')
        os.link(source,probe)
        try:bpy.ops.wm.open_mainfile(filepath=str(probe),load_ui=False,use_scripts=False)
        finally:probe.unlink()
        s=bpy.context.scene
    else:
        from unit import stagezero,palette
        from rescue_vehicle import ambulance
        s=stagezero(args.shot,args.width,args.samples,False)
        mat=palette(args.shot!='bay')
        road,_=ambulance(mat,args.shot)
        if args.shot=='bay':
            import depot
            depot.make(mat)
        else:
            import boulevard
            boulevard.make(mat,args.shot,road)
    s.render.threads_mode='FIXED'
    s.render.threads=1
    s.render.resolution_x=args.width
    s.render.resolution_y=round(args.width*2160/4096)
    s.render.resolution_percentage=100
    s.render.image_settings.color_depth='8'
    s.cycles.device='CPU'
    s.cycles.denoising_use_gpu=False
    s.cycles.samples=args.samples
    s.cycles.use_adaptive_sampling=False
    s.render.compositor_device='CPU'
    return s


def expose(args):
    s=configure(args)
    w,h=s.render.resolution_x,s.render.resolution_y
    root=TEST/'studies'
    root.mkdir(exist_ok=True,parents=True)
    for region in args.regions:
        numbers=[int(z) for z in region.split(',')]
        if len(numbers)==1:numbers.extend((0,0,w,h))
        frame,x,y,a,b=numbers
        if not (0<=x<x+a<=w and 0<=y<y+b<=h and 1<=frame<=N[args.shot]):
            raise ValueError(region)
        name=f'{args.label}-{args.shot}-{frame:04d}.png'
        s.frame_set(frame)
        s.render.use_border=not (w==a and h==b)
        s.render.use_crop_to_border=True
        s.render.border_min_x=x/w
        s.render.border_max_x=(x+a)/w
        s.render.border_min_y=(h-y-b)/h
        s.render.border_max_y=(h-y)/h
        s.render.filepath=str(root/name)
        start=time.monotonic()
        print('Exposing',name,region,w,h,'pixels',flush=True)
        bpy.ops.render.render(write_still=True)
        print('Saved',name,round(time.monotonic()-start,2),'s',flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('shot',choices=N)
    p.add_argument('label')
    p.add_argument('regions',nargs='+',help='Frame or frame,x,y,width,height counting from the top left')
    p.add_argument('--approved',action='store_true')
    p.add_argument('--width',type=int,default=4096)
    p.add_argument('--samples',type=int,default=4)
    expose(p.parse_args(sys.argv[sys.argv.index('--')+1:]))

