"""Print with Intro/production/venv/bin/python -B tools/audio/film/render.py"""
import argparse
import json
import numpy as np
import soundfile as sf

from session import (Session,F,N,FILM,INTRO,WORK,CUT,RNG,shape,take_name,
                     sample,air,osc,impulse,ease,tvec,axis,actor,tc,span,filt)
from props import phone,seat,house,reels,archive,contactors,guard
from yard import weather

def office(s):
    phone(s)
    seat(s,'unanswered','shift-1',-43)
    house(s)
    weather(s)
    reels(s)
    # Widen the audible pane at the paper close-up as the recorder leaves
    # frame. No additional voice, ambulance or story action on these shots.
    s.bed('Rain at the drawing',tc('june')-.06,2.81,'rain',-42.,-.53,
          offset=9.9,attack=.28,release=.36,lo=260,hi=6400)
    s.bed('Operations return',tc('failed')-.04,2.21,'vent',-41.,-.38,
          offset=1.15,attack=.093,release=.32,lo=56,hi=2320)
    s.bed('Validation monitor',tc('failed'),2.05,'supply',-44.,.31,offset=1.71)
    s.bed('Office glass',tc('buried')-.09,3.68,'rain',-41.9,.58,
          offset=13.27,attack=.26,release=.43,lo=138,hi=5107)
    s.add('Clipped page edge',tc('buried',21),shape(filt(sample('paper',.212,.54),321,3690),.038,.074),
          -40.2,-.17,'desk')

def intelligence(s):
    # Leave Ada's portrait to the music. The microphone and room gain
    # physical presence only with the cut back to the dispatch desk.
    t=tvec(3.34)
    loop=air(t,330,5510)*.33+osc(t,180.3)*.11+air(t,131,444)*.4
    s.add('Dispatch mic floor',tc('dispatch')-.084,shape(loop,.109,.41),-42.5,-.34,'desk')
    s.add('Dispatch line relay',tc('dispatch',3),shape(sample('plug',.01,.198),.003,.036),-35.8,-.31,'desk')
    s.bed('Dispatch glass',tc('dispatch'),5.93,'rain',-39.3,(.33,-.43),
          offset=6.62,attack=.64,release=.26,lo=310,hi=6280)
    seat(s,'nightshift','shift-7',-32.7)
    s.bed('Night return',tc('nightshift')-.08,3.14,'vent',-40.4,.54,
          offset=2.18,attack=.36,release=.46)
    # The existing soundtrack already has audible ticking through Atlas.
    s.bed('Consent cabinet',tc('consent')-.126,2.4,'vent',-41.9,-.42,offset=3.29)
    s.add('Leaves against binder',tc('consent',3),shape(filt(sample('paper',.188,.549),260,4310),.045,.106),
          -36.6,-.12,'archive')
    archive(s)
    # Fragmented dielectric shell, tiny contacts only. No synthetic glitch.
    for j,frame in enumerate([5,7,12,78,81,84,88]):
        x=impulse(np.array([1284,2056,3674,5911])*RNG.uniform(.68,1.67),.007 if j%2 else .015,2.2)
        s.add('Shell under strain',tc('eve',frame)+RNG.uniform(0,.024),x,
              -49.-RNG.uniform(0,5),RNG.uniform(.32,.75),'shell')
    s.bed('Continuity supply',tc('echo')-.21,4.61,'supply',-44.,(.52,.25),
          offset=.153,attack=.41,release=.43)
    s.bed('Compute air',tc('echo')-.11,3.01,'rack',-40.5,-.38,
          offset=2.2,attack=.19,release=.47)
    for k,direction in enumerate([-1,1]):
        ident='eve-turbine-'+str(direction)
        pos=actor('fan',ident)
        pan=tuple(axis('copy',t,pos)[0] for t in [tc('copy'),tc('clock')])
        t=tvec(2.54)
        flow=sample('rack',1.74+k*3.66,1.74+k*3.66+2.54)
        flow*=1+.075*np.sin(8.24*(t+tc('copy'))*direction)
        s.add('Compute blower',tc('copy')-.087,shape(flow,.17,.27),-38.9,pan,'archive',.49)

def operator(s):
    # The panel still reads ten minutes. No added countdown or warning.
    s.bed('Clock supply',tc('clock')-.055,3.42,'supply',-41.5,.18,offset=.64)
    s.bed('Uplink air',tc('clock')+.061,5.83,'rack',-39.,(-.64,.12),
          offset=1.24,attack=.42,release=.32)
    s.bed('Optics cabinet',tc('foreign')-.073,3.987,'vent',-37.6,(.69,-.17),
          offset=1.36,attack=.18,release=.19,lo=125,hi=5108)
    s.bed('Witness rack',tc('carry')-.036,5.99,'rack',-38.9,(.47,.29),
          offset=.71,attack=.184,release=.41)
    s.bed('Aisle return',tc('carry')+.03,6.39,'vent',-43.1,-.73,offset=.317,attack=.51,release=.49)
    # Cartridge remains in its slot. Only fabric and a change of stance.
    s.add('Sleeve at rack',tc('carry',69),shape(filt(sample('coat',1.05,1.68),225,6111),.088,.126),
          -35.1,.11,'hall',.48)
    s.add('Sole settles',tc('carry',122),shape(sample('brush'),.034,.122),-37.3,-.23,'hall',.64)
    s.bed('Vote cabinet',tc('withdraw')-.22,6.44,'rack',-40.2,-.32,offset=2.52,attack=.256,release=.45)
    contactors(s)
    s.bed('Plant piping',tc('breaker')-.16,5.8,'pump',-36.9,-.57,
          offset=1.51,attack=.36,release=.54,hi=4130)
    s.bed('Safety supply',tc('breaker')-.08,4.72,'supply',-39.,.48,offset=.21,
          attack=.31,release=.65)
    guard(s)
    s.add('Cuff at the guard',tc('breaker',115),shape(filt(sample('coat',.41,.947),190,4170),.037,.118),
          -38.7,.18,'plant',.61)

def stay(s):
    # The close portrait maps frame 180 to the first frame of stay. Follow
    # the reduction in practical light in characters.project, frames 217–297.
    # Leave the gap before Eve intact. No added sound on the title hit.
    first=CUT['stay']['in']
    t=tvec(span('stay'))
    light=1-.90*ease((first+t*24-217)/80)
    cooling=air(t,74,281)*.46+air(t,412,1260)*.13
    filament=osc(t,120.13)*.49+osc(t,362.2)*.13+osc(t,737.8)*.045
    s.add('Eve practical dying away',tc('stay'),shape((filament+cooling)*light,.34,.41),-47.7,.27)

def print_mix(dest):
    base,rate=sf.read(INTRO/'mix.wav',dtype='int32')
    assert rate==F and base.shape==(N,2) and not np.any(base%256)
    s=Session()
    office(s)
    intelligence(s)
    operator(s)
    stay(s)
    stem=s.render()
    stem[round(77.75*F):round(tc('stay')*F)]=0
    stem[round(tc('human')*F):]=0
    assert np.max(abs(stem))<.5
    # Quantize the new stem once and add integer words to preserve the
    # original stereo program exactly. No limiter, normalization or dither
    # on the existing mix. Keep complete silence in blank intervals.
    words=np.zeros_like(base)
    for i in range(0,N,F):
        x=stem[i:i+F].astype(float)*8388608
        noise=RNG.uniform(-.5,.5,x.shape)+RNG.uniform(-.5,.5,x.shape)
        words[i:i+F]=np.rint(x+noise*np.minimum(1.,np.abs(x))).astype(np.int32)
    result=(base//256)+words
    assert np.max(np.abs(result))<8388607
    dest.mkdir(parents=True,exist_ok=True)
    for name,data in [('foley',words),('proposal',result)]:
        temp=dest/(name+'-work.wav')
        sf.write(temp,data*256,F,subtype='PCM_24')
        assert sf.info(temp).frames==N
        temp.replace(dest/(name+'.wav'))
        print(name,'peak',round(20*np.log10(abs(data).max()/8388608),3),'dBFS')
    out=WORK/'film'
    out.mkdir(exist_ok=True)
    (out/(dest.name+'-cues.json')).write_text(json.dumps(sorted(s.events,key=lambda x:x['time']),indent=2)+'\n')
    print(len(s.events),'layers')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    target=parser.add_mutually_exclusive_group()
    target.add_argument('--print',action='store_true',help='Write stem and proposal to Cinema/work/sound')
    target.add_argument('--take',type=take_name,default='trial')
    args=parser.parse_args()
    print_mix(FILM/'work/sound' if args.print else WORK/'film'/args.take)

