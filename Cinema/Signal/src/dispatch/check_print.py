"""Validate every delivered picture, its matte-safe region and motion.

All analysis works on in-memory low-resolution samples of the finished
render. The source images remain unchanged.
"""
from pathlib import Path
import argparse
import statistics
import struct
import subprocess
import json

ROOT=Path(__file__).resolve().parents[3]/'work'/'signal'
COUNTS={'intercept':70,'proof':68,'radio':76,'room':100}
W,H=152,68


def decode_frames(folder,count,mode):
    names=sorted(f.name for f in folder.glob('????.png') if f.stem.isdecimal())
    expected=[f'{n:04}.png' for n in range(1,count+1)]
    if names!=expected:
        raise ValueError(f'{folder} wrong picture set: {set(expected)^set(names)}')
    width,height,depth=(640,338,8) if mode=='review' else (4096,2160,16)
    for name in names:
        with (folder/name).open('rb') as stream:
            header=stream.read(26)
            fmt=struct.unpack('>IIBB',header[16:26])
            if header[:8]!=b'\x89PNG\r\n\x1a\n' or fmt!=(width,height,depth,2):
                raise ValueError(f'Unexpected image format {name}: {fmt}')
    # Crop to the active matte before computing frame differences and levels.
    crop=288 if mode=='review' else 1844
    proc=subprocess.run(['ffmpeg','-hide_banner','-nostdin','-xerror','-loglevel','error',
        '-threads','1','-filter_threads','1','-framerate','24','-start_number','1',
        '-i',str(folder/'%04d.png'),'-vf',f'crop=iw:{crop}:0:(ih-{crop})/2,scale={W}:{H}:flags=area',
        '-pix_fmt','rgb24','-f','rawvideo','-threads','1','pipe:1'],stdout=subprocess.PIPE,check=True)
    stride=W*H*3
    if len(proc.stdout)!=stride*count:
        raise ValueError(f'Decode failed at {folder}')
    return [proc.stdout[i*stride:(i+1)*stride] for i in range(count)]


def region(raw,box):
    x0,y0,x1,y1=box
    return (raw[i:i+3] for y in range(round(y0*H),round(y1*H))
            for i in range((W*y+round(x0*W))*3,(W*y+round(x1*W))*3,3))


def chroma(raw,box):
    colors=list(region(raw,box))
    return sum(max(0,r-max(g,b)) for r,g,b in colors)/len(colors)


def check_channels(frames):
    # Sample each meter during the arc. Coordinates follow the dolly in
    # active-picture space, normalized so the check also runs on the master.
    checkpoints={
        21:((309,166),(352,216),(382,267)),
        31:((298,165),(319,217),(340,273)),
        45:((270,155),(273,212),(275,275)),
    }
    signal={}
    for count,(frame,positions) in enumerate(checkpoints.items(),1):
        readings=[]
        for x,y in positions:
            patch=((x-7)/640,(y-25-5)/288,(x+7)/640,(y-25+5)/288)
            rgb=list(region(frames[frame-1],patch))
            readings.append(round(sum(max(pixel) for pixel in rgb)/len(rgb),1))
        if any(v<75 for v in readings[:count]) or any(v>65 for v in readings[count:]):
            raise ValueError(f'Unexpected LED levels in radio frame {frame}: {readings}')
        signal[frame]=readings
    return signal


def levels(shot,mode):
    folder=ROOT/shot if mode=='master' else ROOT/shot/mode
    count=COUNTS[shot]
    frames=decode_frames(folder,count,mode)
    diffs=[sum(abs(a-b) for a,b in zip(p,q))/len(p) for p,q in zip(frames,frames[1:])]
    means=[sum(f)/len(f) for f in frames]
    highs=[sum(a>252 for a in f)/len(f) for f in frames]
    if min(diffs)<.01:
        raise ValueError(f'{shot}: near-static adjacent frames {diffs.index(min(diffs))+1}')
    if min(means)<6 or max(means)>226 or max(highs)>.15:
        raise ValueError(f'{shot}: suspect exposure or clipped frame')
    median=statistics.median(diffs)
    result={'frames':count,'seconds':round(count/24,4),
        'motion_min':round(min(diffs),4),'motion_median':round(median,4),
        'motion_peak':round(max(diffs),4),'peak_frame':diffs.index(max(diffs))+2,
        'average_signal_range':[round(min(means),2),round(max(means),2)],
        'max_clipped_fraction':round(max(highs),5)}
    if shot=='intercept':
        values=[chroma(f,(.24,.62,.75,.82)) for f in frames]
        lower=min(values[24:]);upper=max(values[:24])
        if upper>=lower:
            raise ValueError(f'Unexpected call interruption timing: {upper} >= {lower}')
        result.update(block_frame=25,blocked_red_margin=round(lower-upper,3))
    if shot=='radio':
        result['channel_levels']=check_channels(frames)
    if mode=='review':
        movie=folder.parent/'dispatch-review.mp4'
        stream=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0',
            '-show_entries','stream=width,height,nb_frames,r_frame_rate','-of','json',str(movie)]))['streams'][0]
        assert (int(stream['nb_frames']),stream['r_frame_rate'],stream['width'],stream['height'])==(count,'24/1',640,288)
    print(shot,json.dumps(result),flush=True)
    return result


def check_editable(shot):
    """Confirm scene playback, including rendered lights and moving textures."""
    frames=[1,COUNTS[shot]//2,COUNTS[shot]]
    if shot=='intercept':
        frames.extend([24,25])
    base=ROOT/shot
    def pixels(folder,n):
        return subprocess.check_output(['ffmpeg','-nostdin','-xerror','-v','error','-threads','1',
            '-filter_threads','1','-i',str(base/folder/f'{n:04}.png'),'-vf','crop=640:288:0:25',
            '-pix_fmt','rgb24','-f','rawvideo','-threads','1','pipe:1'])
    result={}
    for n in sorted(frames):
        a,b=pixels('review',n),pixels('reopen',n)
        assert len(a)==len(b)==640*288*3
        errors=bytes(abs(x-y) for x,y in zip(a,b))
        error=sum(errors)/len(a)
        # Converted text meshes and path-tracing noise can differ by a few
        # code values. A lost key, shifted waveform or missing map cannot.
        severe=sum(v>48 for v in errors)/len(a)
        if error>2.5 or severe>.003:
            raise ValueError(f'{shot} frame {n} differs after reopening, MAE {error:.3f}, outliers {severe:.4f}')
        result[n]={'error_8bit':round(error,3),'outlier_fraction':round(severe,6)}
    print('Reopened',shot,json.dumps(result),flush=True)
    return result


def run():
    p=argparse.ArgumentParser()
    p.add_argument('mode',choices=('review','master','verify'))
    p.add_argument('shots',nargs='*')
    ns=p.parse_args()
    for shot in ns.shots or COUNTS:
        if shot not in COUNTS:p.error('Unknown shot '+shot)
        result=check_editable(shot) if ns.mode=='verify' else levels(shot,ns.mode)
        target=ROOT/shot/f'dispatch-{ns.mode}.json'
        target.write_text(json.dumps(result,indent=2)+'\n')


if __name__=='__main__':run()
