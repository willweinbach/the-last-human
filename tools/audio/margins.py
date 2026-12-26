"""Compare pairs of deterministic offline Web Audio renders by subtraction."""
import argparse
from pathlib import Path
import numpy as np
import soundfile as sf
import json

def db(x):
    return float(np.round(20*np.log10(max(1.e-8,x)),2))

def level(x):
    return db(np.sqrt(np.mean(np.square(x))))

def measure(root,engine):
    # cue, local start in the scenario, length to search for the strongest
    # 100 ms. Report the residual over the same window, never an idle floor.
    cases={
      'urgent':{'clock':[('60',9,.98),('30',39,.98),('10',59,.98)]},
      'priority':{'clock':[('60',26.065,1.1),('30',56.065,1.1)],
                  'power':[('60',26,.95),('30',56,.95)]},
      'slam':{'door':[('open',4,.46),('lock',6,.46)],
              'motor':[('seal',6.65,.52),('reverse',9.3,.85)]},
      'late':{'power':[('last',25.9,.84)]}
    }
    for location in ['slamEast','slamWest','slamNorthwest']:
        cases[location]={'door':cases['slam']['door'],'motor':[('seal',6.65,.52)]}
    results=[]
    for case,layers in cases.items():
        fname=engine+'-'+case+'.wav'
        base,rate=sf.read(root/fname)
        n=round(.1*rate)
        spoken=None
        if case=='priority':
            muted,_=sf.read(Path(str(root)+'-speech')/fname)
            spoken=base-muted
        for layer,intervals in layers.items():
            minus,hz=sf.read(Path(str(root)+'-'+layer)/fname)
            assert hz==rate and minus.shape==base.shape
            for mark,start,duration in intervals:
                a=round(start*rate)
                b=a+round(duration*rate)
                signal=base[a:b]-minus[a:b]
                energy=np.cumsum(np.r_[0,np.mean(signal**2,axis=1)])
                i=int(np.argmax(energy[n:]-energy[:-n]))
                hit=signal[i:i+n]
                window=slice(a+i,a+i+n)
                total=level(base[window])
                background=level(minus[window])
                result=dict(case=case,event=layer,mark=mark,start=round((a+i)/rate,4),
                  peak=db(np.abs(signal).max()),rms=level(hit),other=background,total=total,
                  margin=round(level(hit)-background,2))
                if spoken is not None:
                    # Compare voice with both alerts over the same interval.
                    rng=slice(a,b)
                    result['speech']=level(spoken[rng])
                    result['voice_margin']=round(level(spoken[rng])-level(signal),2)
                print(case,layer,mark,'peak',result['peak'],'100ms',result['rms'],'over rest',result['margin'],
                      'voice above cue',result.get('voice_margin','—'))
                results.append(result)
    (root/(engine+'-margins.json')).write_text(json.dumps(results,indent=2)+'\n')

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('tag')
    p.add_argument('--engine',default='chromium')
    args=p.parse_args()
    measure(Path(__file__).resolve().parents[2]/'.local/sound'/args.tag,args.engine)
