"""Grade the negative for each camera roll, never a previously encoded print."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
import sys

from cut import SIGNAL, SOURCE, picture
from picture import BYTES, FIRST

WORK = SIGNAL.parent / 'work'
NATIVE = WORK / 'signal-native'
ROLLS = {s['name']: s for s in SOURCE['shots']}
CAMERAS = ('voice-coil', 'memory', 'intercept', 'grid', 'room', 'proof', 'radio', 'title')


def inputs(work):
    rolls = {s['name'] for s in picture()} - {'black'}
    for name in sorted(rolls):
        src = ROLLS[name]
        if name in ('bay', 'june-empty'):
            root = 'bay' if name == 'bay' else 'empty'
            for key in (f'{root}-lit', f'{root}-shadow'):
                yield name, key, work/'renders'/key, 42, 1
            continue
        if name == 'june-call':
            directory = work/'renders'
        elif name in CAMERAS:
            directory = work/'camera'
        elif name in ('run-wide', 'run-close'):
            directory = NATIVE
        else:
            directory = WORK/'signal'
        begin = FIRST[name]
        end = max(s['first']+s['count'] for s in picture() if s['name'] == name)
        yield name, name, directory/name, begin-src['first'], end-begin


def grade(work, job):
    name, output, directory, skip, count = job
    shot = ROLLS[name]
    dest = work/'raw'/f'{output}.rgb'
    temp = dest.with_suffix('.next')
    args = [NATIVE/'negative/finish', directory, shot['grade'], shot['start'],
            shot['first'], shot['count'], skip, count]
    with temp.open('wb') as out:
        subprocess.run(list(map(str, args)), check=True, stdout=out)
    assert temp.stat().st_size == count*BYTES
    temp.replace(dest)
    print(output, count, flush=True)


if __name__ == '__main__':
    workspace = Path(sys.argv[1])
    (workspace/'raw').mkdir(exist_ok=True)
    jobs = [job for job in inputs(workspace) if not sys.argv[2:] or job[0] in sys.argv[2:]]
    assert jobs
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda job: grade(workspace, job), jobs))
