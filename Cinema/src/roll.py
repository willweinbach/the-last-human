"""Sequential production renders, one Blender process per setup, from Cinema/.

    SITE=../.local/reels/assembly13 python src/roll.py mark human approach rooms
    SITE=../.local/reels/assembly13 python src/roll.py take dispatch nightshift
    python src/roll.py census

Mark takes the middle frame at full production settings. Take resumes from
the same, atomic, native 16-bit frames. A state change within a shot requires
a new negative. Move that shot aside before continuing. One session owns the
GPU at a time. Touch work/hold-unit, work/hold-human or work/pause-approach
for a clean break. The performer portraits are handled by take.py.
"""
import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
from time import monotonic, time

D = Path('work/master')
P = Path('work/slate')
EDIT = json.loads(Path('edit.json').read_text())
SHOTS = {s['name']: s for s in EDIT['shots']}
SCRIPT = {'title':'performer', 'room':'unit', 'exterior':'approach'}
PAUSE = {'title':'hold-human', 'room':'hold-unit', 'exterior':'pause-approach'}
DEFAULT = {
    'title': dict(NOISE='.097', MIN_SPP='5', SPP='1024', THREADS='6'),
    'room': dict(NOISE='.156', MIN_SPP='4', SPP='1024', THREADS='7'),
    'exterior': dict(NOISE='.153', MIN_SPP='4', SPP='768', THREADS='7')
}
COMMON = dict(GLOSS='3', DEPTH='5', DIFFUSE='2', GPU_DENOISE='1', PREFILTER='FAST')
assert (EDIT['width'], EDIT['height'], EDIT['rate']) == (4096, 2160, 24)
assert sum(s['end']-s['start'] for s in SHOTS.values())==2160


def kind(s):
    return s.get('stage', 'room')


def frames(s):
    start=s.get('in',1)
    return range(start, start+s['end']-s['start'])


def negative(s, i):
    return D/s.get('actor',s['name'])/f'{i:04}.png'


def present(s, i):
    file = negative(s, i)
    if not file.exists():
        return False
    with file.open('rb') as fp:
        head = fp.read(26)
        fp.seek(-12, 2)
        tail = fp.read()
    if not (head[:8]==b'\x89PNG\r\n\x1a\n' and head[12:16]==b'IHDR' and
            struct.unpack('>IIB',head[16:25])==(4096,2160,16) and
            head[25] in ((6,) if kind(s) in ('portrait','title') else (2,6)) and
            tail == b'\0\0\0\0IEND\xaeB\x60\x82'):
        raise ValueError('Invalid or incomplete native negative '+str(file))
    return True


def options(s):
    k=kind(s)
    settings={**COMMON, **DEFAULT[k]}
    # Looking through two edges of the raised guard and the enclosure
    # requires up to six clear interfaces before the metal support.
    if s['name']=='breaker':
        settings.update(DEPTH='8', TRANSMISSION='8')
    for key in settings:
        settings[key]=os.getenv(s['name'].upper()+'_'+key,os.getenv(k.upper()+'_'+key,settings[key]))
    if k in ('room','exterior'):
        tile=os.getenv(s['name'].upper()+'_TILE',os.getenv(k.upper()+'_TILE','2048'))
        if tile not in ('2048','4096'):
            raise ValueError('Expected 2048 or 4096 Cycles tile')
        if tile=='4096':
            settings['TILE']=tile
    if not 512<=int(settings['SPP'])<=2048 or not 0<float(settings['NOISE'])<.25:
        raise ValueError('Expected production sample ranges')
    return settings


def digest(s, settings, site):
    files=['stage.py',SCRIPT[kind(s)]+'.py']
    if kind(s)=='room':
        files+=['walk.py','study.py','materials.py','finish.py']
    else:
        folder={'title':'titlebody','exterior':'outside'}[kind(s)]
        files+=sorted(str(f.relative_to('src')) for f in (Path('src')/folder).rglob('*.py'))
    if 'TILE' in settings:
        files.append('tile_gate.py')
    contents={f:hashlib.sha256((Path('src')/f).read_bytes()).hexdigest() for f in files}
    doc={'edit':s,'settings':settings,'sources':contents}
    if kind(s)=='room':
        doc['reel']=json.loads((site/'site.json').read_text())['manifest']
    return doc


def hold(s):
    return Path('work/hold-roll').exists() or (Path('work')/PAUSE[kind(s)]).exists()


def record(s, mode, site, plan):
    k=kind(s)
    name=s['name']
    seq=frames(s)
    frames_wanted=[(seq.start+seq.stop-1)//2] if mode=='mark' else list(seq)
    todo=[f for f in frames_wanted if not present(s,f)]
    settings=options(s)
    slate=P/(name+'.json')
    doc=digest(s,settings,site)
    if not plan and any(present(s,f) for f in seq):
        if not slate.exists() or json.loads(slate.read_text())!=doc:
            raise ValueError('Existing frames have a different setup. Preserve and inspect before continuing: '+name)
    print(name, mode, len(todo),'of',len(seq), 'first',todo[:1], settings,flush=True)
    if not todo or plan:
        return
    if hold(s):
        sys.exit(23)
    if not slate.exists() or json.loads(slate.read_text())!=doc:
        slate.write_text(json.dumps(doc,indent=2,sort_keys=True)+'\n')
    # No test gate, exposure or preview path can leak into a production run.
    env=os.environ.copy()
    for key in ('FOLDER','CHECK','SAVE','SITE','FULL','WIDTH','HEIGHT','EV','LOOK','BOUNCES','ANTI_FIREFLY','MINIMUM'):
        env.pop(key,None)
    env.update(settings, SITE=str(site), SAVE='1', PYTHONUNBUFFERED='1')
    command=[sys.executable,'src/'+SCRIPT[k]+'.py']+([name] if k=='room' else [])+[str(i) for i in todo]
    if 'TILE' in settings:
        command=[sys.executable,'src/tile_gate.py',k,*command[2:]]
    t=monotonic()
    with (P/(name+'.log')).open('ab',buffering=0) as log:
        log.write(('\n'+json.dumps({'time':int(time()),'mode':mode,'settings':settings,'frames':todo})+'\n').encode())
        code=subprocess.run(command,env=env,stdout=log,stderr=subprocess.STDOUT).returncode
    dur=monotonic()-t
    n=sum(present(s,i) for i in todo)
    with (P/'timing.jsonl').open('a') as fp:
        fp.write(json.dumps(dict(name=name,mode=mode,finished=n,total=len(todo),seconds=round(dur,2),code=code,at=int(time())))+'\n')
    print(name, n, 'new,', round(dur,2), 'seconds, exit', code, flush=True)
    if code:
        print('Inspect',P/(name+'.log'),flush=True)
        sys.exit(code if code>0 else 128-code)
    if n!=len(todo):
        raise RuntimeError('Short take '+name)


def census():
    total=0
    for s in SHOTS.values():
        seq=frames(s)
        n=sum(present(s,i) for i in seq)
        print(s['name'],n,'/',len(seq))
        total+=n
    print('Native negatives:',total,'/ 2160')


def main():
    p=argparse.ArgumentParser()
    p.add_argument('mode',choices=['mark','take','census'])
    p.add_argument('shots',nargs='*')
    p.add_argument('--plan',action='store_true')
    args=p.parse_args()
    if args.mode=='census':
        census()
        return
    if not args.shots:
        p.error('Name at least one shot or use rooms')
    names={}
    for name in args.shots:
        if name=='rooms':
            names.update({n:s for n,s in SHOTS.items() if kind(s)=='room'})
        elif name in SHOTS and kind(SHOTS[name]) in SCRIPT:
            names[name]=SHOTS[name]
        else:
            p.error('Unknown unit shot '+name)
    site=Path(os.getenv('SITE','../.local/site'))
    P.mkdir(parents=True,exist_ok=True)
    with (P/'camera.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        for s in names.values():
            record(s,args.mode,site,args.plan)


if __name__=='__main__':
    main()
