"""Read-only comparison of the approved FLAC, local WAVs and available rushes."""
import json
from pathlib import Path
import subprocess
import numpy as np
import scipy.signal as sig
import soundfile as sf

ROOT=Path(__file__).resolve().parents[3]
CINEMA=ROOT/'Cinema'
RATE=48000
CUT=json.loads((CINEMA/'edit.json').read_text())
SAMPLES=RATE//CUT['rate']
LENGTH=CUT['shots'][-1]['end']*SAMPLES

def compare(master,name):
    path=CINEMA/'sound'/(master+'.flac')
    print_info=sf.info(path)
    assert (print_info.channels,print_info.samplerate,print_info.frames,print_info.subtype)==(2,RATE,LENGTH,'PCM_24')
    wav=CINEMA/'work/sound'/(name+'.wav')
    if wav.exists():
        with sf.SoundFile(wav) as a,sf.SoundFile(path) as b:
            assert len(a)==len(b)
            for x in a.blocks(blocksize=RATE,dtype='int32'):
                assert np.array_equal(x,b.read(len(x),dtype='int32')),(path,a.tell())
        print(name,'identical',LENGTH,'stereo samples')
    return path

def review(source,shot,rush):
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(rush)]))
    video,= (x for x in info['streams'] if x['codec_type']=='video')
    audio,= (x for x in info['streams'] if x['codec_type']=='audio')
    frames=shot['end']-shot['start']
    assert int(video['nb_frames'])==frames and video['r_frame_rate']==str(CUT['rate'])+'/1'
    assert float(audio['start_time'])==float(video['start_time'])==0
    assert int(audio['channels'])==2 and int(audio['sample_rate'])==RATE
    assert abs(float(audio['duration'])*RATE-frames*SAMPLES)<RATE*.001
    raw=subprocess.check_output(['ffmpeg','-v','error','-threads','1','-i',str(rush),
        '-map','0:a:0','-vn','-f','f32le','-'])
    decoded=np.frombuffer(raw,dtype='<f4').reshape(-1,2)[:frames*SAMPLES]
    source.seek(shot['start']*SAMPLES)
    expected=source.read(frames*SAMPLES,dtype='float32')
    assert decoded.shape==expected.shape
    for speaker in range(2):
        x,y=expected[:,speaker],decoded[:,speaker]
        lag=int(np.abs(sig.correlate(y,x,method='fft')).argmax())-len(x)+1
        # A full-scale silent print has no unique correlation peak.
        if not np.any(x):
            assert np.max(abs(y))<1e-5
            continue
        similarity=float(np.dot(x,y)/(np.linalg.norm(x)*np.linalg.norm(y)))
        print(rush.stem,'LR'[speaker],frames,'frames',lag,'samples',round(similarity,6),'correlation')
        assert abs(lag)<=1 and similarity>.98,(rush.stem,speaker)

if __name__=='__main__':
    print_file=compare('print','proposal')
    compare('foley','foley')
    with sf.SoundFile(print_file) as source:
        for shot in CUT['shots']:
            path=CINEMA/'work/conform/review'/(shot['name']+'.mp4')
            if path.is_file():review(source,shot,path)

