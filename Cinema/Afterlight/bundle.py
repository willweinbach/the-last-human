"""Create the two private release assets from an explicit inventory.
No downloads, publication, Blender backup files, or machine paths.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import tarfile

HERE=Path(__file__).resolve().parent
GAME=HERE.parents[1]
LAB=Path('Cinema/work/afterlight')
ROOT=GAME/LAB
PACKAGE=ROOT/'Packages'
FILMS=json.loads((HERE/'cut.json').read_text())


def sha(path):
    with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()


def pack(name,files):
    PACKAGE.mkdir(parents=True,exist_ok=True)
    temp=PACKAGE/(name+'.part')
    with tarfile.open(temp,'w',format=tarfile.USTAR_FORMAT) as archive:
        for rel,path in sorted(files.items()):
            assert re.fullmatch(r'[A-Za-z0-9_./-]+',str(rel))
            assert '..' not in rel.parts and not rel.is_absolute()
            assert path.is_file() and not path.is_symlink(),path
            info=tarfile.TarInfo(str(rel))
            info.size=path.stat().st_size
            with path.open('rb') as f:archive.addfile(info,f)
    assert temp.stat().st_size<2**31
    dst=PACKAGE/name
    temp.replace(dst)
    print(name,len(files),dst.stat().st_size,sha(dst),flush=True)


def sources(stages):
    plans=json.loads((HERE.parent/'Signal/src/native/cameras.json').read_text())
    originals={entry[1] for film in FILMS.values() for entry in film}&plans.keys()
    include={}
    for stage in sorted(originals):
        name=stage+'-'+plans[stage]['stage']+'.blend'
        include[LAB/'Originals'/stage/name]=stages/stage/name
    # Two cameras have an external sequence. The intercept monitor must
    # carry June's new take. Everything else is packed into the stage.
    for stage,folder,prefix in [('room','Images-v002','night'),('intercept','Images-v004','intercept')]:
        directory=stages/stage/folder
        if stage=='intercept' and (ROOT/'replay'/stage/folder).is_dir():
            directory=ROOT/'replay'/stage/folder
        images=sorted(directory.glob(prefix+'-????.png'))
        needed=max(first+count-1 for film in FILMS.values() for _,key,first,count in film if key==stage)
        assert len(images)>=needed
        for idx,image in enumerate(images,1):
            assert image.name==f'{prefix}-{idx:04}.png'
            include[LAB/'Originals'/stage/folder/image.name]=image
    for row in (HERE/'assets.sha256').read_text().splitlines():
        checksum,name=row.split()
        path=ROOT/'assets'/name
        assert sha(path)==checksum
        include[LAB/'assets'/name]=path
    pack('afterlight-stages.tar',include)


def game():
    audio=Path('public/audio/witness.mp3')
    include={audio:GAME/audio}
    for film in FILMS:
        report=json.loads((ROOT/'Films'/(film+'.json')).read_text())
        assert report['edition']==film and report['frames']==720 and report['fps']==24
        assert report['stereo']==sha(ROOT/'mix'/film/'print.wav')
        for name,expected in report['finishing'].items():
            assert sha(HERE/name)==expected,'Source changed: '+name
        for ext in ['.mp4','-hd.mp4','.vtt']:
            file=film+ext
            path=ROOT/'Films'/file
            assert sha(path)==report['prints'][file]
            if ext=='.vtt':assert sha(HERE/file)==report['prints'][file]
            include[Path('public/film')/file]=path
    pack('runtime-04.tar',include)
    stamps={str(path):sha(source) for path,source in include.items()}
    for file in ['runtime-04.tar','afterlight-stages.tar']:
        stamps[file]=sha(PACKAGE/file)
    stamp=''.join(f'{checksum}  {key}\n' for key,checksum in sorted(stamps.items()))
    (PACKAGE/'game-04.sha256').write_text(stamp)
    index=(GAME/'index.html').read_text()
    for rel,checksum in stamps.items():
        if not rel.startswith('public/film/'):continue
        index,n=re.subn(r'(/'+re.escape(rel[7:])+r'\?cut=)[0-9a-f]{16}',r'\g<1>'+checksum[:16],index)
        assert n==1,rel
    (PACKAGE/'index.html').write_text(index)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('package',choices=['sources','game'])
    parser.add_argument('--stages',type=Path,default=Path(os.getenv('SRC',ROOT/'Originals')))
    args=parser.parse_args()
    if args.package=='sources':sources(args.stages)
    else:game()
