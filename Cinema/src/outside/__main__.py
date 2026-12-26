"""Local stills and ranges. Executed with PYTHONPATH=src python -m outside."""
import argparse
from pathlib import Path
import stage
from . import build, ROOT, STEAM, WAVES, SQUALL
from .inspection import STUDIES,choose
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('frames',nargs='*',default=['60'],help='frame number or a:b[:stride], inclusive')
p.add_argument('--width',type=int,default=800)
p.add_argument('--samples',type=int,default=6)
p.add_argument('--dci',action='store_true')
p.add_argument('--native',action='store_true',default=True,help='Review available staged 4K images')
p.add_argument('--require-4k',action='store_true',default=True,help='Use staged 4K and reject smaller inputs')
p.add_argument('--gpu',action='store_true')
p.add_argument('--threads',type=int,default=3)
p.add_argument('--density',type=float,default=.0045)
p.add_argument('--squall',type=float,default=SQUALL)
p.add_argument('--waves',type=float,default=WAVES)
p.add_argument('--steam',type=float,default=STEAM)
p.add_argument('--rain',type=float,default=1.)
p.add_argument('--ev',type=float,default=0)
p.add_argument('--folder',type=Path,default=ROOT/'looks'/'outside'/'proof')
p.add_argument('--study',action='append',choices=STUDIES)
p.add_argument('--raw',action='store_true')
shutter=p.add_mutually_exclusive_group()
shutter.add_argument('--motion',action='store_true',help='Use a 0.438-frame shutter for comparison')
shutter.add_argument('--no-motion',action='store_true',help='Keep the production shutter setting')
args=p.parse_args()
s=build(args.width,args.samples,aspect=4096/2160 if args.dci else 20/9,density=args.density,rain=args.rain,steam=args.steam,waves=args.waves,squall=args.squall,threads=args.threads,gpu=args.gpu,native=args.native,require_4k=args.require_4k,motion=args.motion)
s.view_settings.exposure+=args.ev
s.cycles.use_denoising=not args.raw
args.folder.mkdir(exist_ok=True,parents=True)
for selector in args.frames:
    a,*other=map(int,selector.split(':'))
    b=other[0] if other else a
    step=other[1] if len(other)>1 else 1
    if not 1<=a<=b<=120 or step<1:raise ValueError(selector)
    for f in range(a,b+1,step):
        if args.study:
            for study in args.study:
                choose(s,study)
                stage.render(f,args.folder/f'{study}-{f:04}.png')
        else:
            stage.render(f,args.folder/f'{f:04}.png')

