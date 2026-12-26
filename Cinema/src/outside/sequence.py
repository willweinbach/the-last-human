"""Check linear camera proofs and assemble a silent H.264 viewing copy from rendered PNGs.

Use an explicit first and last frame for a partial test. Master images stay
in their original location. There is no frame synthesis, resampling or crop.
"""
from pathlib import Path
import argparse
import hashlib
import json
import subprocess
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[2]
WORK=ROOT/'work'/'outside'
LOOKS=ROOT/'looks'/'outside'

def name(index):
    return f'{index:04}.png'

def summary(values):
    if not values:return None
    return dict(zip(('minimum','median','p95','maximum'),np.round(np.percentile(values,[0,50,95,100]),6).tolist()))

def inspect(folder,start,end):
    paths=[folder/name(i) for i in range(start,end+1)]
    missing=[p.name for p in paths if not p.is_file()]
    if missing:raise ValueError('Missing frames '+', '.join(missing))
    prev=None
    size=None
    entries=[]
    means=[]
    changes=[]
    peaks=[]
    digests=set()
    for i,path in enumerate(paths,start):
        with path.open('rb') as data:
            head=data.read(26)
        if head[:8]!=b'\x89PNG\r\n\x1a\n' or head[24:26]!=bytes((16,2)):
            raise ValueError('Expected 16-bit RGB PNG '+str(path))
        with Image.open(path) as image:
            if size and size!=image.size:raise ValueError('Size changed at '+str(path))
            size=image.size
            rgb=np.asarray(image)
            digest=hashlib.sha256(rgb).hexdigest()
            if digest in digests:raise ValueError('Duplicate frame '+str(path))
            digests.add(digest)
            y=np.asarray(image.convert('L'),dtype=np.float32)
        if not y.max()>y.min():raise ValueError('Flat frame '+str(path))
        changes_per_frame=None
        if prev is not None:
            delta=np.abs(y-prev)
            changes_per_frame=float(delta.mean())
            changes.append(changes_per_frame)
            peaks.append(float(np.percentile(delta,99)))
        means.append(float(y.mean()))
        entries.append({'frame':i,'mean':round(means[-1],4),'white_fraction':round(float((y>=252).mean()),7),
                        'black_fraction':round(float((y<=2).mean()),7),'difference':changes_per_frame})
        prev=y
    return {'start':start,'end':end,'frames':len(paths),'size':size,'fps':24,'duration':len(entries)/24,
            'display_luma_8bit':summary(means),'mean_difference':summary(changes),
            'p99_difference':summary(peaks),'measured':entries}

def encode(folder,start,end,output):
    output=output.resolve()
    if LOOKS not in output.parents and WORK not in output.parents:
        raise ValueError('Viewing copies belong in the exterior proof or scratch folders')
    if output.exists():raise FileExistsError(output)
    output.parent.mkdir(exist_ok=True,parents=True)
    # BT.709 matrix for display RGB. H.264 4:2:0 requires even dimensions.
    cmd=['ffmpeg','-hide_banner','-loglevel','error','-n','-threads','2','-filter_threads','1',
         '-framerate','24','-start_number',str(start),'-i',str(folder/'%04d.png'),
         '-frames:v',str(end-start+1),'-an','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
         '-c:v','libx264','-preset','medium','-threads','2','-crf','13','-color_primaries','bt709',
         '-color_trc','iec61966-2-1','-colorspace','bt709','-color_range','tv','-movflags','+faststart',str(output)]
    subprocess.run(cmd,check=True)
    probe=subprocess.check_output(['ffprobe','-v','error','-count_frames','-select_streams','v:0',
        '-show_entries','stream=width,height,avg_frame_rate,duration,nb_read_frames','-of','json',str(output)])
    stream=json.loads(probe)['streams'][0]
    if stream['avg_frame_rate']!='24/1' or int(stream['nb_read_frames'])!=end-start+1:
        raise ValueError('Viewing copy does not match input timing')
    return stream

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('--start',type=int,default=1)
    parser.add_argument('--end',type=int,default=120)
    parser.add_argument('--movie',type=Path)
    args=parser.parse_args()
    folder=args.folder.resolve()
    if not 1<=args.start<=args.end<=120:raise ValueError('Unsupported frame range')
    if WORK not in folder.parents and LOOKS not in folder.parents:
        raise ValueError('Expected a local exterior frame folder')
    report=inspect(folder,args.start,args.end)
    if args.movie:
        if any(n%2 for n in report['size']):raise ValueError('Choose even dimensions for H.264')
        stream=encode(folder,args.start,args.end,args.movie)
        if (stream['width'],stream['height'])!=report['size']:raise ValueError('Unexpected resize')
        report['movie']=stream
    dest=WORK/f'{folder.name}-{args.start}-{args.end}.json'
    dest.write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps({k:v for k,v in report.items() if k!='measured'},indent=2))

