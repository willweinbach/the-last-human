"""Make an offline comparison player beside the three local screening copies."""
import argparse
import base64
import json
from pathlib import Path
import subprocess
import zipfile
from production import HERE, ROOT, CUT, digest

TITLES = {'first-call':'First Call', 'daybreak':'Daybreak', 'blackout':'Blackout'}
LABELS = json.loads((HERE/'chapters.json').read_text())
COVERS = [29, 485, 661]


def frame(path, at, width):
    height = round(width*.45)
    rgb = subprocess.check_output([
        'ffmpeg','-nostdin','-v','error','-threads','2','-ss',str(at/24),'-i',str(path),
        '-an','-frames:v','1','-vf',f'scale={width}:-2:flags=lanczos,crop={width}:{height}',
        '-q:v','3','-c:v','mjpeg','-f','image2pipe','-'])
    assert rgb.startswith(b'\xff\xd8')
    return 'data:image/jpeg;base64,'+base64.b64encode(rgb).decode()


def seconds(timecode):
    hh,mm,ss=timecode.split(':')
    return int(hh)*3600+int(mm)*60+float(ss)


def screening(movies, destination):
    program=[]
    for i,(film,shots) in enumerate(CUT.items()):
        movie=movies[film]
        assert movie.parent==destination.parent
        chapters=[]
        at=0
        for (shot,_,first,duration),name in zip(shots,LABELS[film],strict=True):
            thumb=frame(movie,at+duration//2,320)
            chapters.append(dict(name=name,start=at,count=duration,picture=thumb))
            at+=duration
        assert at==720
        captions=[]
        for cue in (HERE/(film+'.vtt')).read_text().strip().split('\n\n')[1:]:
            times,text=cue.split('\n',1)
            a,b=map(seconds,times.split(' --> '))
            captions.append([a,b,text])
        poster=frame(movie,COVERS[i],1600)
        program.append(dict(id=film,title=TITLES[film],path=movie.name,
                            poster=poster,shots=chapters,cues=captions))
    text=(HERE/'viewer.html').read_text()
    assert text.count('/*PROGRAM*/[]')==1
    text=text.replace('/*PROGRAM*/[]',json.dumps(program,ensure_ascii=False).replace('</','<\\/'))
    destination.write_text(text)
    print('Screening room',destination.name,len(text),'bytes')


def travel_copy(movies, page):
    # A portable screening carries finished films, captions and credits.
    # Leave the masters, provenance, source recordings and game out.
    destination=ROOT/'Packages'/'afterlight-screening.zip'
    destination.parent.mkdir(exist_ok=True)
    temp=destination.with_suffix('.part')
    files=[page, *movies.values(), HERE/'CREDITS.md']
    with zipfile.ZipFile(temp,'w') as z:
        for source in files:
            z.write(source,'Films/'+source.name)
    with zipfile.ZipFile(temp) as z:
        assert z.testzip() is None
        assert sorted(z.namelist())==sorted('Films/'+source.name for source in files)
    temp.replace(destination)
    print(destination.name,destination.stat().st_size,digest(destination))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--archive',action='store_true')
    args=parser.parse_args()
    sources={}
    for film,name in TITLES.items():
        path=ROOT/'Films'/(name+'.mp4')
        record=json.loads(path.with_name(film+'.json').read_text())
        assert record['edition']==film and record['frames']==720 and record['fps']==24
        assert digest(path)==record['prints'][path.name]
        assert digest(HERE/(film+'.vtt'))==record['prints'][film+'.vtt']
        sources[film]=path
    page=ROOT/'Films/Watch.html'
    screening(sources,page)
    if args.archive:travel_copy(sources,page)
