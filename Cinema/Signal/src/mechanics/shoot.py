"""Render 64 frames at 24 fps for each of the three workshop inserts.

Run from Cinema with Blender 5.3. Use one Blender process per take.

    blender -b -t 2 --factory-startup --python-exit-code 1 -P Signal/src/mechanics/shoot.py -- voice-coil --probe early --frames 1 32 64 --width 896 --samples 8
    blender -b -t 2 --factory-startup --python-exit-code 1 -P Signal/src/mechanics/shoot.py -- route --gpu --resume

The production directory is work/signal/<shot>. The native 4096 x 2160
RGB16 PNG frames include the extra headroom for the final scope crop.
Use --probe NAME for separate experiments, --save for an editable Blender
file, and --gpu for Metal. Resume only skips frames of the correct size
and format. Omit it after changing the lighting, geometry or sample count.
"""
import argparse
import bpy
import importlib
import struct
import sys
from pathlib import Path
from time import monotonic
BASE=Path(__file__).resolve().parent
sys.path.insert(0,str(BASE))
import shop


def finished(path,width):
    """Only resume frames with the expected RGB16 dimensions and a full PNG tail."""
    if not path.exists() or path.stat().st_size<45:
        return False
    with path.open('rb') as image:
        header=image.read(26)
        image.seek(-12,2)
        trailer=image.read()
    return (header[:16]==b'\x89PNG\r\n\x1a\n\0\0\0\rIHDR'
            and struct.unpack('>IIBB',header[16:])==(width,round(width*1080/2048),16,2)
            and trailer==b'\0\0\0\0IEND\xaeB\x60\x82')


def shoot():
    parser=argparse.ArgumentParser()
    parser.add_argument('shot',choices=['voice-coil','route','memory'])
    parser.add_argument('--width',type=int,default=4096)
    parser.add_argument('--samples',type=int,default=36)
    parser.add_argument('--threads',type=int,default=2)
    parser.add_argument('--motion',type=float,default=.41)
    parser.add_argument('--gpu',action='store_true')
    parser.add_argument('--frames',type=int,nargs='+')
    parser.add_argument('--probe')
    parser.add_argument('--save',action='store_true')
    parser.add_argument('--resume',action='store_true')
    opt=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    start=monotonic()
    base=BASE.parents[2]/'work'/'signal'
    out=base/'proofs'/'mechanics'/opt.probe/opt.shot if opt.probe else base/opt.shot
    if not opt.probe and (opt.width!=4096 or opt.samples<16):
        parser.error('Use --probe NAME for test frames or reduced quality.')
    out.mkdir(exist_ok=True,parents=True)
    scene=shop.studio(opt)
    shop.metals()
    shot=importlib.import_module(opt.shot.replace('-','_'))
    shot.stage(scene)
    scene.frame_set(1)
    if opt.save:
        bpy.ops.wm.save_as_mainfile(filepath=str(out/(opt.shot+'.blend')),compress=True)
    print('STAGE',opt.shot, 'objects',len(scene.objects), 'build seconds',round(monotonic()-start,2),flush=True)
    for i in opt.frames or range(1,65):
        target=out/f'{i:04}.png'
        if opt.resume and finished(target,opt.width):
            continue
        t=monotonic()
        scene.frame_set(i)
        tmp=out/'exposing.png'
        scene.render.filepath=str(tmp)
        bpy.ops.render.render(write_still=True)
        if not finished(tmp,opt.width):
            raise RuntimeError(f'Incomplete frame {i} for {opt.shot}')
        tmp.replace(target)
        print('SHOT',opt.shot,i,f'{monotonic()-t:.2f}s','elapsed',round(monotonic()-start),flush=True)


if __name__=='__main__':
    shoot()

