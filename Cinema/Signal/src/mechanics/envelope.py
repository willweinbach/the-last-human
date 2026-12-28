"""Capture the level of June's actual recorded dialogue for the two machines.

Run this file with Python to refresh the curves after changing the performance.
Only the level for each half-frame survives in the animation source, so building
the shots in Blender needs neither the recording nor an audio library.
"""
import array
import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys

BASE=Path(__file__).resolve().parent
CURVE=BASE/'june-energy.json'


def capture(take):
    rate=24000
    frequency=48
    pcm=subprocess.check_output([
        'ffmpeg','-loglevel','error','-threads','1','-filter_threads','1','-i',str(take),
        '-af','highpass=f=90,lowpass=f=4400','-ac','1','-ar',str(rate),'-f','f32le','-'
    ])
    sound=array.array('f',pcm)
    if sys.byteorder=='big':
        sound.byteswap()
    step=rate//frequency
    rms=[]
    for index in range(0,len(sound),step):
        samples=sound[index:index+step]
        rms.append(math.sqrt(sum(s*s for s in samples)/len(samples)))
    peak=sorted(rms)[int(len(rms)*.96)]
    data={
        'source':take.name, 'sha256':hashlib.sha256(take.read_bytes()).hexdigest(),
        'frequency':frequency, 'levels':[round(255*min(1.,v/peak)**.68) for v in rms]
    }
    CURVE.write_text(json.dumps(data)+'\n')


def at(seconds):
    # Peak hold for transients shorter than a film frame.
    index=int(seconds*FREQUENCY)
    if index<0 or index>=len(LEVELS):
        return 0.
    return max(LEVELS[index:index+2])/255.


def voiceprint(count):
    # Two distinct calls separated by a held breath.
    start=round(2.2*FREQUENCY)
    bounds=[start+round((len(LEVELS)-start)*k/count) for k in range(count+1)]
    peak=max(LEVELS[start:])
    return [max(LEVELS[a:b])/peak for a,b in zip(bounds,bounds[1:])]


if __name__=='__main__':
    capture(BASE.parents[1]/'audio'/'june.mp3')
else:
    DATA=json.loads(CURVE.read_text())
    FREQUENCY=DATA['frequency']
    LEVELS=DATA['levels']
