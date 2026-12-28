"""Check rescue negatives and play the takes using the current master edit."""
from pathlib import Path
import argparse
import json
import os
import struct
import subprocess

CINEMA=Path(__file__).resolve().parents[3]
SOURCES=CINEMA/'work'/'signal'
TEST=SOURCES/'.rescue'
N={'run-wide':100,'run-close':72,'bay':84}
FPS=24


def cut():
    edit=json.loads((CINEMA/'Signal'/'edit.json').read_text())
    if edit['rate']!=FPS or (edit['width'],edit['height'],edit['safe'])!=(4096,2160,1844):
        raise ValueError('Master frame specification changed')
    clips={item['name']:item for item in edit['shots'] if item['name'] in N}
    ranges={}
    for name,total in N.items():
        head=clips[name]['first']
        stop=head+clips[name]['count']
        if head<1 or stop>total+1 or stop<=head:raise ValueError('Invalid range in edit for '+name)
        ranges[name]=range(head,stop)
    return ranges


def png_ok(path,width):
    """Quick resume check. Staged files only become visible after IEND."""
    try:
        with path.open('rb') as stream:
            if stream.read(16)!=b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR':return False
            if stream.read(10)!=struct.pack('>IIBB',width,round(width*1080/2048),16,2):return False
            stream.seek(-12,os.SEEK_END)
            return stream.read()==b'\x00\x00\x00\x00IEND\xaeB\x60\x82'
    except OSError:
        return False


def stream(paths,target,video_filter,encoding):
    """A single decoder reads the selected frames without a second image cache."""
    cmd=['ffmpeg','-hide_banner','-nostdin','-v','error','-xerror','-y','-filter_threads','1',
         '-threads','1','-f','image2pipe','-framerate',str(FPS),'-vcodec','png','-i','pipe:0',
         '-vf',video_filter,'-an','-threads','1',*encoding,str(target)]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as writer:
        for path in paths:
            with path.open('rb') as src:
                for block in iter(lambda:src.read(1024*1024),b''):
                    writer.stdin.write(block)
        writer.stdin.close()
        if writer.wait():raise RuntimeError('Review render failed for '+str(target))


def review(args):
    shots=cut() if not args.full else {s:range(1,n+1) for s,n in N.items()}
    width=args.width if args.test_tag is not None else 4096
    if args.test_tag is None and args.width!=4096:raise ValueError('--width is for test material only')
    frames=[]
    stills=[]
    for name,subset in shots.items():
        def filename(f):
            if args.test_tag is not None:return TEST/f'{name}{args.test_tag}-{f:04d}.png'
            return SOURCES/name/f'{f:04d}.png'
        selected=list(map(filename,subset))
        missing=[p.name for p in selected if not png_ok(p,width)]
        if missing:raise SystemExit(f'{name} has {len(missing)} missing or incomplete frames, beginning with {missing[:4]}')
        print(f'{name}  {subset[0]}–{subset[-1]}   {len(subset)} frames',flush=True)
        frames+=selected
        stills.extend(selected[round(j*(len(selected)-1)/4)] for j in range(5))
    print(f'{len(frames)} frames at {FPS} fps, {len(frames)/FPS:.3f} seconds',flush=True)
    if args.preview:
        TEST.mkdir(exist_ok=True,parents=True)
        edition=(args.test_tag or 'negative')+('-full' if args.full else '-cut')
        base=TEST/('rescue-'+edition)
        crop='crop=iw:round(iw*461/2048)*2'
        w=min(width,1920)
        h=round(w*461/2048)*2
        stream(stills,base.with_suffix('.png'),crop+',scale=480:216:flags=lanczos,tile=5x3:padding=2:color=black',
               ['-frames:v','1','-vcodec','png','-pix_fmt','rgb24','-update','1'])
        stream(frames,base.with_suffix('.mp4'),crop+f',scale={w}:{h}:flags=lanczos,setsar=1',
               ['-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-crf','15','-movflags','+faststart'])
        print(base.with_suffix('.mp4'))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--test-tag')
    parser.add_argument('--width',type=int,default=4096)
    parser.add_argument('--full',action='store_true')
    parser.add_argument('--preview',action='store_true')
    review(parser.parse_args())

