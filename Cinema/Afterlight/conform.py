"""Conform camera frames to a 10-bit mezzanine, screening copy and the game.
Keep proof renders and partial files outside the publish directory.
"""
import argparse, json, subprocess, shutil, tempfile, time
from pathlib import Path
from production import check as check_roll
from delivery import TITLES, files
from grade import HERE,ROOT,ROLLS,digest,frames,negative,develop

FPS=24
COLOR=['-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-color_range','tv']
FFMPEG=['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-xerror','-y']



def probe(path):
    info=subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',path])
    return json.loads(info)


def audit(file,width,height,count=720):
    result=probe(file)
    video,audio=result['streams'][:2]
    assert video['codec_type']=='video' and audio['codec_type']=='audio'
    assert video['codec_name']==('prores' if file.suffix=='.mov' else 'h264')
    assert video['color_space']==video['color_transfer']==video['color_primaries']=='bt709'
    assert int(video['nb_frames'])==count and video['avg_frame_rate']=='24/1'
    assert (video['width'],video['height'])==(width,height)
    assert audio['channels']==2 and int(audio['sample_rate'])==48000
    for stream in [video,audio,result['format']]:
        assert abs(float(stream['duration'])-count/FPS)<.001,(file,stream['duration'])
    if file.suffix=='.mov':
        assert video['profile']=='HQ' and video['pix_fmt']=='yuv422p10le'
        assert audio['codec_name']=='pcm_s24le'
    if file.suffix=='.mp4':
        with file.open('rb') as f: header=f.read(65536)
        assert 0<header.find(b'moov') and (b'mdat' not in header or header.find(b'moov')<header.find(b'mdat'))
        assert video['pix_fmt']=='yuv420p' and audio['codec_name']=='aac'
        if width<=1920: assert video['level']==40 and video['profile']=='High'
        elif count==720:
            subtitle=result['streams'][2]
            assert subtitle['codec_name']=='mov_text' and subtitle['tags']['language']=='eng'
    subprocess.run([*FFMPEG,'-threads','3','-i',file,'-map','0:v:0','-map','0:a:0','-f','null','-'],check=True)
    print('Verified',file.name,width,height,count,round(file.stat().st_size/1e6,2),'MB',flush=True)
    return digest(file)


def cuts(film):
    return [at for name,n,at,t in frames(film) if t==0]


def master(film,dst,raw,width,height,sequence):
    count=len(sequence)
    audio=ROOT/'mix'/film/'print.wav'
    cmd=[*FFMPEG,'-f','rawvideo','-s',f'{width}x{height}','-pixel_format','bgr48le','-framerate','24','-i','-',
         '-i',audio,'-map','0:v:0','-map','1:a:0','-vf',
         'scale=iw:ih:in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv422p10le,setsar=1,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709',
         '-c:v','prores_ks','-profile:v','3','-threads','4',*COLOR,
         '-bsf:v','prores_metadata=color_primaries=bt709:color_trc=bt709:colorspace=bt709','-movflags','+write_colr','-c:a','pcm_s24le',
         '-metadata','title=The Last Human • '+TITLES[film],'-t',str(count/FPS),dst]
    start=time.monotonic()
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as job:
        assert job.stdin
        for name,n,at,t in sequence:
            camera=negative(raw/name/f'{n:04}.png')
            assert camera.shape==(height,width,3),name
            picture=develop(camera,name,at,t)
            job.stdin.write(memoryview(picture))
            if t==0 or at%96==95:print('Printed',at+1,name,n,round(time.monotonic()-start,1),'s',flush=True)
        job.stdin.close()
        assert job.wait()==0
    return audit(dst,width,height,count)


def compress(film,source,dst,width,height,quality,ceiling,count,subs=False):
    keys=','.join(str(at/FPS) for at in cuts(film) if at<count)
    video=f'scale={width}:{height}:flags=lanczos+accurate_rnd+full_chroma_int:in_range=tv:out_range=tv:in_color_matrix=bt709:out_color_matrix=bt709,format=yuv420p,setsar=1'
    caption=HERE/(film+'.vtt')
    cmd=[*FFMPEG,'-threads','3','-i',source]
    if subs:cmd+=['-i',caption]
    cmd+=['-map','0:v:0','-map','0:a:0','-vf',video,'-c:v','libx264','-threads','5','-preset','slow',
          '-profile:v','high','-level:v','4.0' if width<=1920 else '5.0','-refs','4','-crf',str(quality),
          '-maxrate',str(ceiling)+'k','-bufsize',str(ceiling*2)+'k','-g','36','-force_key_frames',keys,*COLOR,
          '-c:a','aac','-b:a','256k' if subs else '192k','-ar','48000','-metadata:s:a:0','language=eng',
          '-metadata','title=The Last Human • '+TITLES[film],'-movflags','+faststart']
    if subs:cmd+=['-map','1:s:0','-c:s','mov_text','-metadata:s:s:0','language=eng','-disposition:s:0','0']
    subprocess.run([*cmd,dst],check=True)
    return audit(dst,width,height,count)


def conform(film,folder,raw):
    folder.mkdir(parents=True,exist_ok=True)
    names=files(film)
    sequence=list(frames(film))
    assert len(sequence)==720 and sequence[-1][2]==719
    cameras={}
    size=set()
    for name,stage,first,count in ROLLS[film]:
        camera=json.loads((raw/name/'camera.json').read_text())
        assert camera['shot']==name and camera['samples']>=24
        camera['inputs']=check_roll(name,raw)
        camera['timeline']=[first,count]
        camera['frames']=[(raw/name/f'{n:04}.sha256').read_text() for n in range(first,first+count)]
        assert len(set(camera['frames']))==count,'Repeated frame '+name
        cameras[name]=camera
        size.add(camera['width'])
    assert len(size)==1
    width=size.pop();height=round(width*135/256)
    assert width>=1920 and height%2==0
    source=ROOT/'mix'/film/'print.wav'
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        dest=Path(tmp)
        mov=dest/names.master
        screen=dest/names.screen
        check={mov.name:master(film,mov,raw,width,height,sequence)}
        check[screen.name]=compress(film,mov,screen,width,height,12,35800,720,True)
        check[names.game]=compress(film,mov,dest/names.game,1920,1012,16,8310,720)
        check[names.hd]=compress(film,mov,dest/names.hd,1280,676,18,3696,720)
        subtitles=dest/names.vtt
        shutil.copyfile(HERE/subtitles.name,subtitles)
        check[subtitles.name]=digest(subtitles)
        report=dict(edition=film,fps=FPS,frames=720,width=width,height=height,cuts=cuts(film),
                    cameras=cameras,stereo=digest(source),prints=check,
                    finishing={p:digest(HERE/p) for p in ['print.cpp','grade.py','conform.py','delivery.py','cut.json']})
        proof=dest/names.report
        proof.write_text(json.dumps(report,indent=2)+'\n')
        for name,expected in check.items():
            if digest(dest/name)!=expected: raise ValueError('Export changed: '+name)
        for name in [*check,proof.name]: (dest/name).replace(folder/name)
    print('Complete',film,flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('titles',nargs='+',choices=list(ROLLS))
    p.add_argument('--out',type=Path,default=ROOT/'Films')
    p.add_argument('--negative',type=Path,default=ROOT/'negative')
    args=p.parse_args()
    for title in args.titles:conform(title,args.out,args.negative)
