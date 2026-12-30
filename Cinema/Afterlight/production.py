"""Run a repeatable camera order in individual Blender processes.

The raw 16-bit files can be resumed mid-roll. The development pass is
separate so the colour, caption or sound can change after photography.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent / 'work/afterlight'
NATIVE = HERE.parent / 'Signal/src/native'
RAW = ROOT/'negative'
STAGES = ROOT/'Originals'
CUT = json.loads((HERE/'cut.json').read_text())
PLANS = json.loads((NATIVE/'cameras.json').read_text())
ROLLS = {r[0]: r for shots in CUT.values() for r in shots}
# Maximum samples. Cycles also applies the per-pixel adaptive threshold.
OPENING = {row[0] for row in CUT['first-call']}
CLOSE = {'heard', 'breath', 'upstairs', 'waiting', 'on-pair', 'on-gift', 'out-tap', 'out-vigil'}
TERRACE = {'garden','horizon','pair','gift','line','tap','vigil'}


def program(shot):
    stage = ROLLS[shot][1]
    if shot=='waiting':return HERE/'nightlight.py'
    if shot in OPENING:return HERE/'scene.py'
    if stage in TERRACE or shot=='out-bed':return HERE/'future.py'
    return HERE/'expose.py'


def scans(name):
    paths = sorted((ROOT/'assets').glob(name+'_*.jpg'))
    assert len(paths)==3, name
    return paths


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()


def sources(shot, stages=STAGES):
    _, stage, first, count = ROLLS[shot]
    record = [HERE/'expose.py', HERE/'photography.py', NATIVE/'take.py', NATIVE/'cameras.json']
    if shot in OPENING:
        record.extend([HERE/'scene.py', HERE/'sets.py', HERE/'crane.py'])
        if stage.startswith('june-') or shot=='breath':
            record.append(HERE/'fabrics.py')
            textiles=['white_oak_veneer','rough_linen'] if stage.startswith('june-') else ['cotton_jersey','rough_linen']
            for cloth in textiles:
                record.extend(scans(cloth))
        if stage.startswith('june-'):
            record.append(HERE/'folds.py')
        if shot=='waiting':record.append(HERE/'nightlight.py')
        if shot=='heard':record.append(HERE/'portrait.py')
        if shot=='breath':
            record.extend((HERE/'bedside.py', HERE/'cast.py', ROOT/'assets/woman-in-sweater.glb'))
        if shot in ('two-blocks','ten-minutes'):
            record.append(HERE/'weather.py')
    if stage in TERRACE:
        record.extend([HERE/'future.py',HERE/'petals.py',HERE/'fabrics.py',HERE/'patina.py'])
        record.extend(scans('white_oak_veneer')+scans('concrete_floor_01'))
        if shot.startswith('on-') or stage=='vigil':
            record.append(HERE/'folds.py')
        if stage=='vigil':
            record.append(stages/'june-call/june-call-v002.blend')
            record.extend(scans('rough_linen'))
        elif shot.startswith('out-'):
            record.extend(scans('rust_coarse_01'))
    if shot=='out-bed':
        record.extend([HERE/(m+'.py') for m in ['future','sets','crane','cast','fabrics','bedside']])
        record.extend(scans('rough_linen')+scans('cotton_jersey'))
        record.append(ROOT/'assets/woman-in-sweater.glb')
    if stage in PLANS:
        name = stage+'-'+PLANS[stage]['stage']+'.blend'
        record.append(stages/stage/name)
        if stage.startswith('june-'):
            record.append(HERE/'crane.py')
        if shot.startswith(('on-','out-')):
            record.append(HERE/'futures.py')
        if stage in ('intercept','room'):
            display = sorted((stages/stage).glob('Images-*/*.png'))
            assert len(display)>=first+count-1
            record.extend(display)
    else:
        record.extend([HERE/(m+'.py') for m in ['sets','crane','city','cast']])
        if stage=='orbit':
            record.extend([HERE/'limb.py',ROOT/'assets/april.jpg',ROOT/'assets/nocturne.jpg'])
        if stage in TERRACE:
            record.append(HERE/'groom.py')
            if shot.startswith('out-'):
                record.append(HERE/'relief.py')
            record.extend((ROOT/'assets').glob('*.glb'))
            record.append(ROOT/'assets/qwantani_dusk_2_puresky.hdr')
            record.append(stages/'ada-plan/ada-plan-v006.blend')
            record.extend(HERE.parents[1]/'public/materials'/(t+'.color.webp') for t in ('wood','concrete'))
    def relative(path):
        if path.is_relative_to(stages):return 'Originals/'+path.relative_to(stages).as_posix()
        return path.relative_to(HERE.parents[1]).as_posix()
    return {relative(p):digest(p) for p in sorted(record)}


def lock(shot, folder=RAW, stages=STAGES):
    output = folder/shot
    output.mkdir(parents=True, exist_ok=True)
    slate = output/'slate.json'
    data = dict(roll=ROLLS[shot],inputs=sources(shot,stages))
    if slate.exists():
        assert data==json.loads(slate.read_text()), 'Source change on '+shot+'. Use a fresh roll.'
    else:
        with slate.open('x') as file:
            json.dump(data, file, indent=2)
    return data


def check(shot, folder=RAW, stages=STAGES, verify_frames=False):
    base = folder/shot
    data = json.loads((base/'slate.json').read_text())
    assert data==lock(shot,folder,stages)
    _,stage,first,count = ROLLS[shot]
    camera = json.loads((base/'camera.json').read_text())
    assert camera['shot']==shot and camera['width']==2560 and camera['samples']>=24
    if stage in PLANS:
        assert camera['source']==data['inputs']['Originals/'+stage+'/'+stage+'-'+PLANS[stage]['stage']+'.blend']
    for script,sha in camera['scripts'].items():
        assert sha==data['inputs']['Cinema/Afterlight/'+script]
    assert (folder/'Stages'/(shot+'.blend')).stat().st_size>0
    if verify_frames:
        checks=[]
        for i in range(first,first+count):
            frame=base/f'{i:04}.png'
            value=digest(frame)
            assert value==frame.with_suffix('.sha256').read_text(), frame
            checks.append(value)
        assert len(set(checks))==count, 'Repeated frame '+shot
    return data['inputs']


def expose(shot,args):
    _,_,first,count = ROLLS[shot]
    stage = args.out/'Stages'/(shot+'.blend')
    lock(shot,args.out,args.stages)
    complete = stage.is_file() and all((args.out/shot/f'{i:04}.sha256').is_file() for i in range(first,first+count))
    if not complete:
        print('Shooting',shot,flush=True)
        cmd=[args.blender,'-b','--factory-startup','--disable-autoexec','-t',str(args.threads),
             '--python-exit-code','1','-P',str(program(shot)),'--',shot,
             '--stages',str(args.stages),'--out',str(args.out),'--width','2560',
             '--samples','48' if shot in CLOSE else '36']
        if not stage.is_file():cmd.append('--save')
        if args.cpu:cmd.append('--cpu')
        subprocess.run(cmd,check=True,env={**os.environ,'SRC':str(args.stages)})
    check(shot,args.out,args.stages,True)
    print('Checked',shot,count,'frames',flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('action',choices=['prepare','shoot','check'])
    p.add_argument('--out',type=Path,default=RAW)
    p.add_argument('--stages',type=Path,default=STAGES)
    p.add_argument('--threads',type=int,default=6)
    p.add_argument('--cpu',action='store_true')
    p.add_argument('--blender',default=shutil.which('blender') or 'blender')
    g=p.add_mutually_exclusive_group()
    g.add_argument('--shots',nargs='+',choices=list(ROLLS))
    g.add_argument('--film',choices=list(CUT))
    args=p.parse_args()
    args.out,args.stages=args.out.resolve(),args.stages.resolve()
    rolls=args.shots or ([r[0] for r in CUT[args.film]] if args.film else ROLLS)
    if args.action!='check':
        for row in (HERE/'assets.sha256').read_text().splitlines():
            sha,filename=row.split()
            assert digest(ROOT/'assets'/filename)==sha, filename
    for shot in rolls:
        if args.action=='prepare':lock(shot,args.out,args.stages)
        if args.action=='shoot':expose(shot,args)
        if args.action=='check':check(shot,args.out,args.stages,True)
        print(args.action,shot,flush=True)
