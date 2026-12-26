"""A 48 kHz, frame-addressed session for the Kestrel opening.

All sources are internal to the game. The original mix is never an input to
the effects graph. The smoothed actor level from Intro supplies a control
signal and is used only on the new stem.
"""
from pathlib import Path
from functools import lru_cache
import json
import re
import numpy as np
import scipy.signal as sig
from scipy.ndimage import maximum_filter1d, gaussian_filter1d
import soundfile as sf

ROOT=Path(__file__).resolve().parents[3]
WORK=ROOT/'.local/sound'
FILM=ROOT/'Cinema'
INTRO=ROOT/'Intro/production'
EDIT=json.loads((FILM/'edit.json').read_text())
FPS=EDIT['rate']
CUT={s['name']:s for s in EDIT['shots']}
F=48000
FRAME=F//FPS
N=EDIT['shots'][-1]['end']*FRAME
assert (FPS,FRAME,N)==(24,2000,4320000)
assert all(a['end']==b['start'] for a,b in zip(EDIT['shots'],EDIT['shots'][1:]))
CUTS=json.loads((ROOT/'src/audio/cuts.ts').read_text().split('export const cuts=')[1].split(' as const')[0])
SITE=json.loads((ROOT/'.local/reels/assembly9/site.json').read_text())
RNG=np.random.default_rng(41062026)
TAU=np.pi*2

def take_name(name):
    """Keep an audition separate from the sound print and its QC log."""
    if name.lower()=='sound' or not re.fullmatch('[a-zA-Z0-9][a-zA-Z0-9_-]*',name):
        raise ValueError('Use a simple take name other than sound')
    return name

def tc(shot,i=1):
    """Camera frames are one-based. Cut boundaries are zero-based."""
    return (CUT[shot]['start']+i-1)/FPS

def span(shot):
    s=CUT[shot]
    return (s['end']-s['start'])/FPS

def ease(q):
    q=np.clip(q,0.,1.)
    return q*q*(3-2*q)

def axis(shot,t,point):
    """Return signed image abscissa and emitter distance. Matches unit.camera_at."""
    s=CUT[shot]
    q=np.clip((t-tc(shot))/(span(shot)-1/FPS),0.,1.)
    pos=np.array(s['from'])+(.64*q+.36*ease(q))*(np.array(s['to'])-s['from'])
    right=np.cross(pos[3:]-pos[:3],[0.,1.,0.])
    right/=np.linalg.norm(right)
    delta=np.asarray(point)-pos[:3]
    distance=np.linalg.norm(delta)
    angle=right@delta/max(distance,.2)
    return float(np.clip(angle*s['lens']/23,-.83,.83)),distance

def actor(kind,id,part=None,room=None):
    options=[a for a in SITE['actors'] if a['spec']['type']==kind and a['spec']['id']==id
             and (part is None or a['spec'].get('part')==part)
             and (not room or a['room']==room)]
    assert len(options)==1,(kind,id,part,room)
    return options[0]['p']

def db(x): return 10**(x/20)
def tvec(duration): return np.arange(round(F*duration))/F
def rms(x): return np.sqrt(np.mean(x*x)+1.e-18)
def unit(x): return x/rms(x)
def osc(t,hz,phase=0): return np.sin(t*TAU*hz+phase)

def filt(x,low=None,hi=None,n=2):
    if low is not None:
        x=sig.sosfilt(sig.butter(n,low,'highpass',fs=F,output='sos'),x,axis=0)
    if hi is not None:
        x=sig.sosfilt(sig.butter(n,hi,fs=F,output='sos'),x,axis=0)
    return x

def air(t,low,high,n=2):
    return unit(filt(RNG.standard_normal(len(t)),low,high,n))

def shape(x,attack=.002,release=.012):
    x=x.copy()
    for y,d in [(x,attack),(x[::-1],release)]:
        k=min(len(y),round(d*F))
        if k:y[:k]*=np.sin(np.linspace(0,np.pi/2,k))**2
    return x

def put(target,t,x,gain=1):
    i=round(t*F)
    a,b=max(0,i),min(len(target),i+len(x))
    if b>a:target[a:b]+=gain*x[a-i:b-i]

@lru_cache(maxsize=10)
def dry(name):
    if name in ('touch','plant'):
        path=WORK/(name+'.wav')
    else:
        assert name in ('rain','rails','coat','steps','switches')
        path=WORK/'sources'/(name+'.wav')
    x,rate=sf.read(path)
    if x.ndim==2:x=x.mean(axis=1)
    if rate!=F:x=sig.resample_poly(x,F,rate)
    return x

def sample(name,a=0,b=None):
    if name in ('rain','rails','coat','steps','switches'):
        return dry(name)[round(a*F):None if b is None else round(b*F)]
    bank='touch' if name in CUTS['touch'] else 'plant'
    offset,length=CUTS[bank][name]
    end=length if b is None else min(length,b)
    return dry(bank)[round((offset+a)*F):round((offset+end)*F)]

def impulse(freq,tail=.12,soft=.35):
    """A damped cluster of non-harmonic contact modes with a friction component."""
    t=tvec(tail*3.7)
    x=np.zeros_like(t)
    for i,f in enumerate(freq):
        x+=osc(t,f,RNG.uniform(-.8,.8))*np.exp(-t*(1+i*.27)/tail)/np.sqrt(1+i)
    x+=soft*air(t,140,5100)*np.exp(-t/min(.009,.7*tail))
    return shape(x,.00025,.008)

def level(x,secs=.1):
    # Strongest moving RMS window with a separate peak safety margin.
    k=min(len(x),round(F*secs))
    a=np.cumsum(np.r_[0.,np.square(x)])
    return max(np.sqrt((a[k:]-a[:-k]).max()/k),np.max(np.abs(x))*.18,1.e-10)

# Early reflections and dense late returns are unique to this 48 kHz print.
# Distinct arrival pairs keep the low-mid image stable when folded to mono.
ROOMS={
    'desk':(.36,[4.1,7.9,12.9,19.5,24.1],.21),
    'hall':(.88,[7.3,10.4,18.7,27.2,39.8],.25),
    'plant':(.97,[8.8,13.9,18.4,32.1,45.2],.33),
    'archive':(.62,[6.6,11.1,14.6,22.2,32.6],.23),
    'yard':(.73,[24.,57.,101.,169.,230.],.105),
    'shell':(.22,[1.3,2.6,5.1,8.6,15.],.108),
}

def returns(key,side):
    rt,early,lvl=ROOMS[key]
    rng=np.random.default_rng(275+list(ROOMS).index(key)*2+side)
    t=tvec(rt)
    field=rng.standard_normal(len(t))
    decay=6.91/rt
    a=t-early[2]*.001
    diffuse=(filt(field,110,3180)+.27*field*np.exp(-t*decay))*np.exp(-a*decay)*ease(a/.012)
    x=.54*diffuse/np.linalg.norm(diffuse)
    for ms,g in zip(early,[.57,-.43,.36,-.23,.15]):
        i=round(.001*F*(ms+rng.uniform(-.35,1.1)))
        x[i]+=g*rng.uniform(.76,1.11)
    return filt(x,74,7550)*lvl

class Session:
    def __init__(self):
        self.print=np.zeros((N,2),dtype=np.float32)
        self.wet={}
        self.events=[]

    def add(self,label,start,x,gain,pan=0,room=None,send=1):
        """Gain in dB of the hottest 100 ms of the mono source before panning."""
        if not np.isfinite(x).all() or not len(x):raise ValueError(label)
        x=x*(db(gain)/level(x))
        points=[pan,pan] if np.isscalar(pan) else pan
        p0,p1=points[0],points[-1]
        p=np.interp(np.linspace(0,1,len(x)),np.linspace(0,1,len(points)),points)
        # Mild head shadow at the far ear, no widening or phase inversion.
        dt=.086/343*(np.arcsin(p)+p)
        angle=np.pi*.25*(p+1)
        index=np.arange(len(x))
        muffled=filt(x,None,7900)
        for side,lane in enumerate([np.cos(angle),np.sin(angle)]):
            lag=np.maximum(0,dt if side==0 else -dt)
            src=x+(muffled-x)*np.minimum(1,lag/.00064)
            direct=np.interp(index-lag*F,index,src,left=0)
            put(self.print[:,side],start,direct*lane)
        if room:
            if room not in self.wet:self.wet[room]=np.zeros(N,dtype=np.float32)
            put(self.wet[room],start,x,send)
        self.events.append(dict(label=label,frame=round(start*FPS,3),time=round(start,5),
                                end=round(start+len(x)/F,5),pan=[round(p0,3),round(p1,3)],
                                db=round(gain,2),space=room))

    def bed(self,label,start,length,name,gain,pan,offset=0,attack=.15,release=.26,lo=45,hi=14300,curve=None):
        x=sample(name,offset,offset+length)
        if len(x)<round(length*F)-1:raise ValueError((name,offset,length,len(x)))
        x=filt(x,lo,hi)
        if curve is not None:x*=np.interp(np.arange(len(x))/F,*curve)
        self.add(label,start,shape(x,attack,release),gain,pan)

    def render(self):
        for space,src in self.wet.items():
            start,end=np.flatnonzero(src!=0)[[0,-1]]
            for side in [0,1]:
                taps=returns(space,side).astype('f')
                x=sig.oaconvolve(src[start:end+1],taps)
                put(self.print[:,side],start/F,x)
        self.wet.clear()
        # The source film is already mastered. Make room only on this stem,
        # with most of the attenuation in the range of intelligible speech.
        control=np.loadtxt(INTRO/'envelope')
        assert len(control)==N//FRAME
        busy=ease((control-.004)/.048)
        busy=gaussian_filter1d(maximum_filter1d(busy,7),2.17)
        fader=np.interp(np.arange(N)/FRAME,np.arange(len(control)),busy).astype('f')
        for c in [0,1]:
            x=filt(self.print[:,c],31,17500)
            # Zero-phase split keeps transients aligned with the cut.
            def lp(hz):
                return sig.sosfiltfilt(sig.butter(2,hz,fs=F,output='sos'),x)
            lo,body=lp(305),lp(4650)
            self.print[:,c]=lo*(1-.19*fader)+(body-lo)*(1-.51*fader)+(x-body)*(1-.31*fader)
        if not np.all(np.isfinite(self.print)):raise ValueError('non-finite Foley sample')
        return self.print

