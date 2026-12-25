import numpy as np,soundfile as sf,scipy.signal as sig,subprocess
from pathlib import Path
F=48000
def take(name):
 a,f=sf.read(next(Path('production').glob(name+'/*.wav')))
 if f!=F:a=sig.resample_poly(a,F,f,axis=0)
 return a
score=take('score');room=take('room')
def lvl(a):return np.sqrt((a*a).mean()+1e-12)
def target(a,db):return a/lvl(a)*10**(db/20)
tim=np.arange(len(score))/F
bed=np.zeros_like(score)
for i in range(4):
 x=room.copy();u=F//2
 x[:u]*=np.linspace(0,1,u)[:,None];x[-u:]*=np.linspace(1,0,u)[:,None]
 k=i*(len(room)-u)
 bed[k:k+len(x)]+=x[:len(bed)-k]
voices=np.zeros_like(score)
edits=np.loadtxt('production/edits')
for i in range(15):
 a,s=sf.read('production/voices/%d.wav'%i)
 idx=np.flatnonzero(np.abs(a)>.002)
 a=a[max(0,idx[0]-1600):idx[-1]+3600]
 a=sig.resample_poly(a,2,1)
 if i==6:
  a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar','48000','-i','pipe:','-af','atempo=1.23','-f','f32le','pipe:'],input=a.astype('f').tobytes(),stdout=subprocess.PIPE,check=True).stdout,dtype='f')
 a=sig.sosfilt(sig.butter(2,85,'highpass',fs=F,output='sos'),a)
 a=np.tanh(target(a,-16)*1.6)*.56
 dur=len(a)/F; t=edits[i]+(edits[i+1]-edits[i]-dur)*.46
 if i==13:t=72.45
 if i==14:t=79.34
 print(i,round(t,2),round(t+dur,2));start=round(t*F)
 voices[start:start+len(a)]+=a[:,None]
 for c in range(2):
  for delay,gain in [(.033+c*.006,.054),(.061+c*.019,.035),(.13+c*.01,.028)]:
   j=start+int(F*delay)
   voices[j:j+len(a),c]+=a*gain*(1.9 if i in [5,7,9,14] else 1)
env=lambda x,y:np.interp(tim,x,y)[:,None]
sc=target(score,-26)
sc*=env([0,1,20,49,55,62,70,72,75,77,79,83,84,89.9],[0,1.25,1.35,1.35,1,.65,.45,.55,.53,.42,1,1,1.3,1])
amb=target(bed,-40)*env([0,1,9,11,20,21,53,60,71,77,79,83.7,84.7,89,90],[0,2,1.7,.6,.6,.4,.4,1.7,1.5,1,.04,.04,1,.65,0])
mix=voices+amb+sc
mix=np.tanh(mix*1.36)*.96
sf.write('production/mix.wav',mix,F,subtype='PCM_24')
rms=np.sqrt((voices[:,0].reshape(-1,2000)**2).mean(axis=1))
Path('production/envelope').write_text(' '.join(map(str,np.convolve(rms,[.15,.3,.35,.2],mode='same'))))
