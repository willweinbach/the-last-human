"""Measure each print, the exact null, dialogue windows and a web transcode."""
import argparse
import json
import re
import subprocess
import numpy as np
import soundfile as sf
import scipy.signal as sig

from session import F,INTRO,WORK,FILM,FRAME,N,FPS,CUT,take_name


def db(x):
    return np.round(20*np.log10(np.maximum(1.e-8,x)),3)

def rms(x,axis=None):
    return np.sqrt(np.mean(x*x,axis=axis))

def loudness(src):
    output=subprocess.run(['ffmpeg','-hide_banner','-nostats','-threads','1','-i',str(src),
        '-af','ebur128=peak=true:framelog=verbose','-f','null','-'],capture_output=True,
        check=True,text=True).stderr.split('Summary:')[-1]
    return dict(zip(['integrated_LUFS','LRA_LU','dBTP'],[float(re.search(k+r':\s+([-0-9.]+)',output)[1])
                                                   for k in ['I','LRA','Peak']]))

def check_file(path):
    info=sf.info(path)
    assert (info.samplerate,info.frames,info.channels,info.subtype)==(F,N,2,'PCM_24')
    x,_=sf.read(path,dtype='int32')
    x//=256
    r=loudness(path)
    r['max_dBFS']=db(np.max(np.abs(x))/8388608)
    r['peak_time']=round(np.abs(x).argmax()//2/F,5)
    r['saturated_samples']=int(np.sum(np.abs(x)>=8388607))
    assert r['saturated_samples']==0 and r['dBTP']<0
    print(path.name,r)
    return x,r

def qc(dest,web):
    private=WORK/'film'
    private.mkdir(parents=True,exist_ok=True)
    base,a=check_file(INTRO/'mix.wav')
    stem,b=check_file(dest/'foley.wav')
    mix,c=check_file(dest/'proposal.wav')
    delta=int(abs(mix-base-stem).max())
    print('Maximum residual',delta,'LSB')
    assert delta==0
    assert not np.any(stem[round(F*77.75):F*79])
    assert not np.any(stem[F*84:])
    summary=dict(frames=N,original=a,foley=b,combined=c,null_lsb=delta)
    if web:
        # Use the release codec and rate on the listening copy only.
        name=private/(dest.name+'-web.m4a')
        subprocess.run(['ffmpeg','-v','error','-y','-threads','1','-i',str(dest/'proposal.wav'),
            '-c:a','aac','-b:a','256k',str(name)],check=True)
        summary['web']=loudness(name)
        assert summary['web']['dBTP']<0
        print('Web',summary['web'])

    # Speech margin uses the actor-only RMS envelope written by Intro. Compare
    # against the hotter Foley channel in each frame. It is a proxy, not an
    # intelligibility score. No portion of the voice recording is resynthesized.
    voice=np.loadtxt(INTRO/'envelope')
    assert len(voice)==N//FRAME
    stem=stem.astype('f')/8388608
    base=base.astype('f')/8388608
    mix=mix.astype('f')/8388608
    levels=rms(stem.reshape(-1,FRAME,2),1).max(axis=1)
    # Separately measure the change in the centre of the actual mix inside
    # the dialogue band. This includes the existing music and room.
    def speech(x):
        filtered=sig.sosfilt(sig.butter(3,(300,4500),fs=F,btype='bandpass',output='sos'),x.mean(axis=1))
        return rms(filtered.reshape(-1,FRAME),1)
    old=speech(base)
    new=speech(mix)
    active=voice>.04
    change=db(new[active]/old[active])
    summary['centre_band_change']={
        'active_frames':int(active.sum()),
        'p95_absolute_dB':round(float(np.percentile(abs(change),95)),4),
        'max_absolute_dB':round(float(np.max(abs(change))),4),
        'combined_dB':float(db(rms(new[active])/rms(old[active])))}
    print('Dialogue-band change',summary['centre_band_change'])
    lines=[]
    edits=np.loadtxt(INTRO/'edits')
    for i,(start,end) in enumerate(zip(edits[:-2],edits[1:-1])):
        ix=active & (np.arange(len(active))>=start*FPS)&(np.arange(len(active))<end*FPS)
        margin=db(rms(voice[ix]))-db(rms(levels[ix])) if levels[ix].max()>1.e-7 else None
        lines.append({'take':i,'start':float(start),'end':float(end),'active_frames':int(ix.sum()),
            'voice_to_foley_dB':None if margin is None else float(np.round(margin,1))})
    summary['voices']=lines
    print('Voice margin dB',[i['voice_to_foley_dB'] for i in lines])
    assert len(lines)==15
    seconds=[]
    for sec in range(N//F):
        reg=slice(sec*F,(sec+1)*F)
        x=stem[reg]
        peak=float(np.max(abs(x)))
        corr=round(float(np.corrcoef(x.T)[0,1]),4) if peak>1.e-6 else None
        seconds.append(dict(second=sec,stem_channels=db(rms(x,0)).tolist(),
            stem_peak=float(db(peak)),stem_correlation=corr,
            original=float(db(rms(base[reg]))),proposal=float(db(rms(mix[reg])))))
    summary['seconds']=seconds
    # Derive independently from the picture edit so a stale print or cue
    # log can be caught even when the overall run time hasn't changed.
    vote,guard=CUT['withdraw'],CUT['breaker']
    contacts={name+' seated':vote['start']+release+10-1
              for name,release in zip(('ada','atlas'),vote['breaks'])}
    contacts['Glazed guard against stop']=guard['start']+guard['release']-1
    cue_file=private/(dest.name+'-cues.json')
    logged={cue['label']:cue['frame'] for cue in json.loads(cue_file.read_text())} if cue_file.exists() else {}
    summary['contacts']=[]
    for label,frame in contacts.items():
        if logged:assert logged.get(label)==frame,('Stale cue',label,frame)
        center=frame*FRAME
        window=np.abs(stem[center-3*FRAME:center+3*FRAME])
        peak=int(window.argmax()//2-3*FRAME)
        ms=round(1000*peak/F,1)
        print(label,frame,'peak offset',ms,'ms')
        assert abs(peak)<FRAME,('Contact over one frame from picture',label,ms)
        summary['contacts'].append(dict(label=label,frame=frame,sample_offset=peak,ms=ms))
    out=private/(dest.name+'-checks.json')
    out.write_text(json.dumps(summary,indent=2,allow_nan=False,default=float)+'\n')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--take',type=take_name)
    parser.add_argument('--web',action='store_true')
    args=parser.parse_args()
    qc(WORK/'film'/args.take if args.take else FILM/'work/sound',args.web)

