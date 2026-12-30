"""Prepare the uninterrupted performance shared by the film and the evidence."""
from pathlib import Path
import numpy as np
import scipy.signal as signal
import soundfile as sf

AUDIO=Path(__file__).resolve().parent/'audio'
RATE=44100
LENGTH=round(RATE*5.135465)


def recording(speed=1.112):
    take,sr=sf.read(AUDIO/'june.mp3',always_2d=True)
    line=take.mean(axis=1)
    # Tighten only the breath between "leg" and "please". Keep that last
    # plea intact past the red call-failed screen and preserve the bank cue.
    a,b,n=round(2.707*sr),round(2.889*sr),round(.034*sr)
    w=np.sin(np.linspace(0,np.pi/2,n))**2
    speech=np.r_[line[:a],line[a:a+n]*(1-w)+line[b:b+n]*w,line[b+n:]]
    speech=signal.resample_poly(speech,RATE,round(sr*speed))
    out=np.zeros(LENGTH)
    n=min(len(speech),LENGTH)
    out[:n]=speech[:n]
    out[:220]*=np.linspace(0,1,220)
    out[-2400:]*=np.linspace(1,0,2400)
    return out


if __name__=='__main__':
    sf.write(AUDIO/'call-041.flac',recording(),RATE,subtype='PCM_24')
