"""Offline Foley, air handlers & instrument bank. Run from game root.

Uses numpy, scipy, soundfile and ffmpeg. No network or device I/O.
All source recordings are local to this production.
"""
from pathlib import Path
import subprocess, json, sys
import numpy as np
import scipy.signal as sig
import soundfile as sf

F = 44100
TAU = np.pi*2
prod = Path('Intro/production')
tmp = Path('.local/sound')
out = Path('public/audio')
tmp.mkdir(exist_ok=True, parents=True)
out.mkdir(exist_ok=True, parents=True)
rng = np.random.default_rng(41691)
rand = rng.uniform

def seconds(duration):
    return np.arange(round(F*duration))/F

def rms(x):
    return np.sqrt((x*x).mean()+1e-15)

def normal(x, db=0):
    return x*(10**(db/20)/rms(x))

def filt(x, lo, hi, order=2):
    if lo: x = sig.sosfilt(sig.butter(order, lo, btype='high', output='sos', fs=F), x, axis=0)
    if hi: x = sig.sosfilt(sig.butter(order, hi, output='sos', fs=F), x, axis=0)
    return x

def noise(t, lo, hi, order=2):
    return normal(filt(rng.normal(size=len(t)), lo, hi, order))

def sin(t, hz, phase=0):
    return np.sin(TAU*t*hz+phase)

def oscillator(freq):
    return np.sin(TAU*np.cumsum(freq)/F)

def drift(t, hz):
    n = max(2,round(hz*t[-1]))
    return np.interp(t,np.linspace(0,t[-1],n),rng.normal(size=n))

def env(t, *points):
    return np.interp(t,points[::2],points[1::2])

def fade(x, attack=.001, release=.008):
    n = min(len(x)//2,round(attack*F))
    m = min(len(x)//2,round(release*F))
    w = np.ones(len(x))
    w[:n]=np.sin(np.linspace(0,np.pi*.5,n))**2
    if m: w[-m:]=np.cos(np.linspace(0,np.pi*.5,m))**2
    return x*(w if x.ndim==1 else w[:,None])

def add(x, at, layer, gain=1):
    i = round(at*F)
    if i>=len(x): return
    n = min(len(layer),len(x)-i)
    x[i:i+n] += layer[:n]*gain

def take(path):
    x,s = sf.read(path,always_2d=True)
    if s!=F: x=sig.resample_poly(x,F,s,axis=0)
    return x

# Impact models. Envelope decay is a time constant. Modal groups share a
# resonating body while their individual contact points vary from hit to hit.
def hit(modes, d=.04, timbre=2200, knock=.34, rate=1, attack=.00035, fall=.03):
    t = seconds(d*6.8)
    modes = np.array(modes)*rate
    x = np.zeros(len(t))
    for i,f in enumerate(modes):
        decay=d*rand(.68,1.25)*(modes[0]/f)**.24
        x += rand(.58,1.18)*oscillator(f*(1+fall*np.exp(-t/.009)))*np.exp(-t/decay)/(i+1)**.54
    x += noise(t,max(30,timbre*.22),timbre)*np.exp(-t/(d*.12))*knock
    return fade(x,attack,d*.15)

def click(modes,d,brightness,crackle,rate=1):
    x=hit(modes,d,brightness,crackle,rate)
    add(x,rand(.005,.011),hit(modes,d*.64,brightness*1.1,crackle*.8,rate),.37)
    return x

def material(t,lo,hi):
    # Uneven normal pressure across fabric, zipper teeth and scuffed rubber.
    return noise(t,lo,hi)*np.clip(.83+.26*drift(t,54)+.17*drift(t,665),.05,1.5)

def fabric():
    t=seconds(.35)
    mid=rand(.075,.144)
    return material(t,220,rand(1450,2600))*env(t,0,0,mid,1,mid+.025,.58,.25,.1,.35,0)**1.4+\
           material(t,2900,8000)*env(t,0,0,.088,.15,.18,.2,.32,0)

surfaces = {
    'tile':([96,138,325,478,690,1337],.044,1.0),
    'alloy':([115,205,309,586,809,1606,3840],.061,1.45),
    'resin':([78,111,155,312,577],.035,.85),
    'vinyl':([91,155,228,356,522],.026,.58),
}

def foot(kind):
    # Heel edge, compression, forefoot and small debris lost under the sole.
    modes,d,k=surfaces[kind]
    t=seconds(.41)
    x=np.zeros_like(t)
    x+=material(t,240,3400*k)*env(t,0,0,.01,.12,.021,.01,.036,0)
    add(x,.012,hit(modes,d,2450*k,.45*k,rand(.94,1.03),.00087,.087),.82)
    add(x,.014,hit([62,105,154],.043,500,.4,.94,.004,.38),1.1)
    x+=noise(t,62,193)*env(t,0,0,.018,.25,.048,.36,.14,.007,.23,0)
    toe=rand(.05,.109)
    add(x,toe,hit(modes,d*.74,1300*k,.77*k,1.08,.002),rand(.35,.76))
    x+=material(t,310,1450*k)*env(t,0,0,.016,.13,.042,.08,toe+.026,.25,toe+.079,.05,.31,0)
    for _ in range(rng.integers(18,50)):
        add(x,rand(.005,toe+.05),hit([970,2477,4212],rand(.001,.004),7500,1,rand(.85,1.3)),rand(.013,.095)*k)
    if kind=='alloy':
        add(x,.016,hit([316,655,1021,1316,3666],.086,2300,.35),.21)
    add(x,toe+rand(.012,.053),fabric(),.072)
    return x

metal=[298,580,1150,1435,2319,3310]
plastic=[432,717,944,1848,2640]
bolt=[156,250,418,749,1061,1893]
glass=[461,1012,1286,1846,3137,4090,6345]
beam=[73,105,167,281,496,722,1175]
def mechanical(events, duration):
    x=np.zeros_like(seconds(duration))
    for at,modes,decay,brightness,rate,volume in events:
        add(x,at,click(modes,decay,brightness,.83,rate),volume)
    return x

def slide():
    t=seconds(1)
    pressure=env(t,0,0,.028,.8,.091,.71,.43,.23,.71,.18,.91,.55,1,0)
    speed=np.minimum(1,t*7)*np.minimum(1,(1-t)*4.7)
    ripple=drift(t,30)
    blade=oscillator(312*speed+95+3.4*ripple)
    x=(noise(t,75,460)*.85+noise(t,321,1158)*.33+noise(t,930,6800)*.077)*speed**.5
    x+=pressure*material(t,900,6500)*.38
    x+=speed*(.42*blade+.12*oscillator(1160*speed+495+8*ripple)+.59*oscillator(135*speed+40))
    for at in [.041,.165,.528,.572,.821,.89]:
        add(x,at,hit(bolt,.035,1300,.65,rand(.9,1.13)),rand(.28,.65))
    return x

def rattle(duration=1.9):
    t=seconds(duration)
    x=material(t,55,329)*.25
    for at in np.arange(.02,duration,.075):
        add(x,at+rand(0,.025),hit(beam,.023,569,.5,1.62),rand(.12,.56))
        for _ in range(rng.integers(1,5)):
            add(x,at+rand(0,.062),hit(metal,.048,3300,.78,rand(.87,1.26)),rand(.04,.31))
    return x*env(t,0,0,.22,.98,.52,.52,1.11,1,1.7,.34,1.9,0)

def radio():
    t=seconds(.21)
    gate=env(t,0,0,.003,1,.014,.31,.029,.22,.033,.82,.051,.14,.08,.31,.1,.12,.21,0)
    return np.tanh((noise(t,540,3600,4)+.14*sin(t,978))*gate*1.4)

def switch():
    x=mechanical([(0,bolt,.049,3200,1,.64),(.055,beam,.11,870,.91,1.18),
        (.062,metal,.07,5211,.77,.56),(.102,bolt,.053,2116,.75,.4),
        (.29,bolt,.025,2211,1.5,.18),(.32,metal,.051,784,.78,.13)],1.06)
    t=seconds(.42)
    add(x,.058,np.tanh(2*sin(t,60)+sin(t,120)+noise(t,650,1210))*np.exp(-t/.073),.75)
    return x

def cassette():
    x=mechanical([(0,plastic,.022,5240,1,.6),(.045,bolt,.03,2100,1.31,1),
      (.071,plastic,.019,3400,.86,.88),(.13,metal,.03,4412,1.3,.34),
      (.31,plastic,.021,5320,1,.39),(.337,bolt,.022,3800,1.04,.47)],.58)
    t=seconds(.36)
    add(x,.009,material(t,340,3150)*env(t,0,0,.1,.16,.22,.23,.3,.38,.36,0))
    return x

def paper():
    x=np.zeros_like(seconds(.67))
    for at in [0,.054,.139,.25,.32,.36,.4]:
        dur=rand(.099,.28)
        t=seconds(dur)
        add(x,at,material(t,450,5100)*env(t,0,0,dur*.19,.61,dur,.0),rand(.16,.5))
        for _ in range(34):
            add(x,at+rand(.001,.104),hit([337,1210,2177],.004,5821,1.4,rand(.8,1.45)),rand(.014,.16))
    return x

def write_head():
    t=seconds(1.2)
    speed=env(t,0,0,.17,1,.22,.97,.81,1,1.12,.01,1.2,0)
    x=material(t,81,930)*.3+material(t,2241,4528)*.073+oscillator(233*speed+53+drift(t,125)*3)*.19
    for at in np.arange(.15,.84,.056):
        add(x,at,hit(plastic,.009,2801,.44),rand(.06,.34))
    return x*speed

def window():
    t=seconds(2.4)
    x=noise(t,50,214)
    x+=.49*sin(t,117.9)+.37*sin(t,118.8)
    clatter=np.maximum(0,x-1.35)
    x+=filt(clatter,1300,4110)*.44
    for f in glass[:4]:
        x+=normal(sig.lfilter(*sig.iirpeak(f,154,fs=F),clatter))*.083
    return x*env(t,0,0,.41,.5,.87,.96,1.04,.58,1.28,.95,1.64,.29,2.4,0)

def coast():
    t=seconds(4.7)
    speed=np.exp(-t*.66)
    x=(.56*noise(t,48,214)+.31*noise(t,290,1020)+.064*noise(t,1402,5400))*speed
    for f in [78,105.5,236,252,507,734,932]:
        x+=oscillator(f*speed**.75+drift(t,20)*.87)*rand(.1,.37)*speed**.77
    for j in range(4):
        add(x,.045+.095*j,hit(beam,.088,1610,.74,rand(.91,1.3)),rand(.51,.98))
    return fade(x,.034,.73)

def air(kind,duration):
    t=seconds(duration)
    x=noise(t,34,280)*.41+noise(t,211,1312)*.25+noise(t,1341,5690)*.049
    if kind=='pane':
        x=x*.34+noise(t,551,2830)*.12+noise(t,1330,7210)*.04
        for _ in range(690):
            add(x,rand(0,duration),hit([477,1720,3910],rand(.002,.018),5350,.74,rand(.61,1.68)),rand(.02,.25))
    if kind=='rack':
        x+=noise(t,340,3129)*.23+noise(t,780,1130)*.13+noise(t,56,176)*.086
    if kind=='pump':
        x+=noise(t,45,113)*.54+noise(t,510,950)*.091
        x*=.87+.11*sin(t,7.24)+.09*sin(t,6.98)
    if kind=='vent':
        x=x*.55+noise(t,104,434)*.5+noise(t,710,1360)*.13
    if kind=='supply':
        x*=.23
        x+=filt(np.tanh(1.4*sin(t,60)+.45*sin(t,183)),65,330)*.67
    if kind=='capstan':
        x=x*.42+noise(t,1411,4950)*.12
        for time in np.arange(.13,duration,.273):
            add(x,time,hit(plastic,.009,2620,.57),rand(.07,.138))
    specs={
      'rack':[107,165,257,514,709,808,1031,1540],
      'vent':[89,118,180,226,455],
      'pump':[55,60,114,120,165,234,357,464],
      'pane':[73,125,166,516],
      'supply':[60,120,122,180,241,324,480,1441],
      'capstan':[86,192,288,574,822],
    }
    for i,hz in enumerate(specs[kind]):
        p=rand(.18,.35)*(1 if kind!='pane' else .2)/(1+i)**.6
        x+=p*oscillator(hz+drift(t,2.56)*.21+sin(t,.25)*.54)*(1+drift(t,.75)*.1)
    return x*(1+drift(t,2.1)*.047)

def loop(x,secs=.6):
    n=round(secs*F)
    t=np.linspace(0,np.pi*.5,n)
    if x.ndim==2:t=t[:,None]
    y=x[n:].copy()
    y[-n:]=y[-n:]*np.cos(t)+x[:n]*np.sin(t)
    return y


def note(hz, length, bloom=.01, decay=.82, felt=1):
    # Felted metal tines, sympathetic string pair and soundboard rail.
    t=seconds(length)
    x=np.zeros_like(t)
    for n,w in enumerate([1,.38,.21,.071,.046,.067,.024,.051],1):
        f=hz*n*(1+.00014*n*n)
        x+=w*np.exp(-t*n**.51/decay)*(sin(t,f)+.61*sin(t,f*1.0028)+.31*sin(t,f*.9956))
    x*=1-np.exp(-t/bloom)
    x+=.09*felt*noise(t,225,1350)*np.exp(-t/.024)
    x+=.08*felt*hit_layer(t, hz)
    return fade(x,.001,.19)

def hit_layer(t,hz):
    x=np.zeros_like(t)
    add(x,0,hit([115,183,285,549,1187,hz*4.57],.046,3200,.6))
    return x

def string(hz):
    t=seconds(7.8)
    x=np.zeros_like(t)
    for _ in range(4):
        freq=hz*(1+drift(t,4)*.0019+sin(t,rand(4.1,5.9),rand(0,6))*.004+rand(-.006,.006))
        p=TAU*np.cumsum(freq)/F
        a=sum(np.sin(p*n+rand(0,6))/n**1.4 for n in range(1,12))
        x+=a*(.65+drift(t,1.2)*.12)
    x+=.18*noise(t,135,578)+.03*noise(t,1350,4340)
    return fade(x*env(t,0,0,1,.33,2.75,1,4.2,.86,6.66,.2,7.8,0),.25,.74)

def throb():
    t=seconds(.84)
    x=np.zeros_like(t)
    for delay,w in [(0,1),(.226,.44)]:
        pulse=(sin(t,73.416)+.34*sin(t,146.83)+.27*sin(t,55)+.16*noise(t,72,248))
        add(x,delay,fade(pulse*np.exp(-t/.145),.025,.08),w)
    return x

def bank(title, clips, bitrate='112k', expected=None):
    # An isolated sync pop compensates for browser differences in decoder lead-in.
    channels=clips[0][1].ndim
    def pad(dt):
        return np.zeros((round(dt*F),) if channels==1 else (round(dt*F),2))
    sync=pad(.125)
    a,b=round(.04*F),round(.052*F)
    tone=sin(np.arange(b-a)/F,1000)*.78
    sync[a:b]=tone if channels==1 else tone[:,None]
    reel=[sync]
    size=len(sync)
    table={}
    for name,x,*mode in clips:
        assert channels==x.ndim and name not in table
        x=filt(x,26,None) if not mode else x
        if not mode:
            x=fade(x)
            mono=x.mean(axis=1) if channels==2 else x
            # Normalize around the strongest 100 ms. Preserve transient headroom.
            w=min(round(F*.10),len(x)-1)
            power=np.cumsum(mono**2)
            energy=np.sqrt((power[w:]-power[:-w]).max()/w)
            x=x*(.18/max(energy,1e-6))
        elif mode!=['mastered']:
            x=normal(x,-16)
        if mode!=['mastered']:
            x=.92*np.tanh(x/.92)
        if not np.isfinite(x).all():raise ValueError(name)
        table[name]=[round(size/F,6),round(len(x)/F,6)]
        gap=pad(.088)
        reel.extend([x,gap])
        size+=len(x)+len(gap)
    if expected is not None and table!=expected:
        raise ValueError('The revised reel would move the existing cut points')
    filename=tmp/(title+'.wav')
    sf.write(filename,np.concatenate(reel),F,subtype='PCM_24')
    path=out/(title+'.mp3')
    pending=tmp/path.name
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(filename),'-map_metadata','-1',
                    '-c:a','libmp3lame','-b:a',bitrate,str(pending)],check=True)
    pending.replace(path)
    print(title,len(table),'cuts',round(size/F,2),'s',round(path.stat().st_size/1024),'KiB')
    return table

def raw_foley():
    for name in surfaces:
        for i in range(6): yield (name+str(i),foot(name))
    for i in range(4): yield ('coat'+str(i),fabric())
    for i in range(3): yield ('key'+str(i),click(plastic,.017,4612,.66,rand(.95,1.14)))
    yield 'lamp',mechanical([(0,metal,.015,3232,1.29,.81),(.041,plastic,.019,3116,1.12,1)],.18)
    yield 'plug',click(bolt,.029,3950,.6,1.1)
    yield 'latch',mechanical([(0,bolt,.048,1805,1,1),(.054,metal,.068,2705,1,.64)],.43)
    yield 'seal',mechanical([(0,beam,.094,1591,.89,1.23),(.018,bolt,.049,3540,.88,.63),(.089,metal,.054,1249,1,.21)],.64)
    yield 'glass',hit(glass,.142,5241,.64)
    yield 'rail',slide()
    yield 'gear',switch()
    yield 'rattle',rattle()
    yield 'vibration',window()
    yield 'paper',paper()
    yield 'catch',cassette()
    yield 'drive',write_head()
    yield 'radio',radio()
    yield 'stop',coast()
    for i,hz in enumerate([293.665,440,587.33,880]): yield ('tone'+str(i),note(hz,1.24,.007,.32))
    yield 'low',note(146.83,3.46,.027,.89)
    yield 'high',note(880,3.41,.019,1.1,.2)
    yield 'beat',throb()

def rooms():
    for n,d in [('pump',8.54),('vent',8.05),('supply',5.67),('pane',9.035),('capstan',4.35),('rack',10.2)]:
        bed=loop(air(n,d))
        if n=='pane':
            rain=take(tmp/'sources/rain.wav').mean(1)
            glass_rain=loop(filt(rain[3*F:20*F],85,8900),1.1)
            patter=loop(air(n,16.5))
            bed=normal(glass_rain)+.34*normal(patter)
        yield n,bed,True

def orchestra():
    score=take(next((prod/'score').glob('*.wav')))
    strings=take(tmp/'sources/strings.wav')
    room=take(next((prod/'room').glob('*.wav')))
    yield 'floor',loop(room[:F*17],1.73),True
    for name,start,end,att,tail in [('init',.12,8.9,.39,1.74),('memory',8.9,18.27,1.7,2.21),
        ('trust',20.62,29.94,.89,1.93),('inside',36.9,55.5,2.1,4.2),
        ('link',57.44,72.17,1.65,1.4),('release',72.18,82.8,.033,1.6),('shock',83.43,90,.09,.87)]:
        x=score[round(F*start):round(F*end)]
        yield name,fade(filt(x,32,None),att,tail)
    for name,a,b in [('question',0,12.4),('bow',15.1,26.7),('ostinato',31.47,46.55)]:
        motion=filt(strings[round(a*F):round(b*F)],42,14800)
        yield name,fade(motion,.145,.54)
    for name,hz in [('cello',73.416),('viola',220)]:
        yield name,np.column_stack([string(hz),string(hz)])


def trim(x, floor=34, lead=.014, tail=.09):
    idx=np.flatnonzero(np.abs(x)>np.max(np.abs(x))*10**(-floor/20))
    return fade(x[max(0,idx[0]-round(F*lead)):idx[-1]+round(F*tail)],.001,.019)

def close(x,start,end,floor=31):
    return trim(x[round(F*start):round(F*end)],floor)

def layers(direct,body,gain=.14,delay=.004):
    x=np.zeros(max(len(direct),len(body)+round(F*delay)))
    add(x,0,normal(direct))
    add(x,delay,normal(body),gain)
    return fade(x,.001,.02)

def foley():
    raw=dict(raw_foley())
    contacts=take(tmp/'sources/switches.wav').mean(1)
    stride=take(tmp/'sources/steps.wav').mean(1)
    step={
        'tile':[.775,1.945,3.135,4.335,5.605,7.85],
        'alloy':[11.09,12.73,13.4,14.625,15.745,17.905],
        'resin':[20.515,20.955,21.845,22.905,24.63,25.605],
        'vinyl':[22.33,23.37,24.2,26.6,27.525,28.615],
    }
    nylon=take(tmp/'sources/coat.wav').mean(1)
    for i,(a,b) in enumerate([(.35,.97),(1.04,1.69),(3.11,3.86),(6.11,7.08)]):
        clip=close(nylon,a,b,30)
        raw['coat'+str(i)]=layers(clip,raw['coat'+str(i)],.41)
    raw['pivot']=close(nylon,16.2,17.88)
    raw['grip']=close(nylon,24.17,25.41)
    raw['gripback']=close(nylon,27.7,28.85)
    raw['scuff']=close(nylon,9.38,9.97)
    raw['brush']=close(nylon,10.05,10.58)
    raw['grit']=close(nylon,12.26,13.28)
    toe=close(nylon,13.07,13.78)
    for surface,times in step.items():
        for i,time in enumerate(times):
            direct=close(stride,time-.115,time+.29,28)
            if surface=='vinyl':direct=filt(direct,68,2670)
            if surface=='alloy':direct+=filt(direct,590,4710)*.82
            k=surface+str(i)
            body=layers(direct,raw[k],.28 if surface=='alloy' else .192)
            # Slightly late pressure on the ball of the shoe. Direct-only
            # ceramic transients sound too much like a knock without this.
            raw[k]=layers(body,toe,.197 if surface=='tile' else .085,.012+.007*(i%3))
    for name,a,b,k in [
      ('key0',.44,.95,.09),('key1',1.94,2.45,.085),('key2',3.59,4.23,.14),
      ('lamp',4.84,5.56,.12),('plug',23.59,24.1,.1),('latch',7,7.99,.35),
      ('seal',17,18,.27),('gear',15.21,16.55,.47),('catch',23.2,23.99,.16)]:
        raw[name]=layers(close(contacts,a,b),raw[name],k)
    raw['unlock']=close(contacts,10.37,11.46)
    raw['lock']=close(contacts,11.91,12.93)
    raw['cover']=close(contacts,14.14,15.06)
    raw['breaker']=close(contacts,19.37,20.52)
    raw['deck']=close(contacts,24.98,25.47)
    raw['eject']=close(contacts,29.5,30.36)
    raw['detent']=close(contacts,23.25,23.52)
    rail=take(tmp/'sources/rails.wav').mean(1)
    raw['dog']=close(rail,.27,1.91)
    raw['rattle']=layers(close(rail,10.12,12.89),raw['rattle'],.26)
    raw['cart']=close(rail,14.92,17.94)
    raw['servo']=close(rail,19,20.5)
    raw['sweep']=close(rail,24.24,25.74)
    raw['stop']=layers(close(rail,27.0,33.5,43),raw['stop'],1.06)
    yield from raw.items()

def emergency_call():
    # Use the same three sentences as the film. Shorten only the two
    # pauses, leaving her pitch, breaths and the length of the reel intact.
    source=take(Path('Cinema/Signal/audio/june.mp3')).mean(1)
    line=np.zeros(round(F*5.135465))
    for first,last,at,gain in [(0,1.89,0,1.),(2.23,3.70,1.89,.94),(3.80,5.28,3.36,.91)]:
        phrase=source[round(first*F):round(last*F)]
        add(line,at,normal(fade(phrase,.012,.015)),gain)
    wire=normal(filt(line,290,4200,4))
    voice=.50*normal(filt(line,120,7700))+.57*wire
    add(voice,.068,wire,.045)
    # A separate noise stream makes the tape identical in a standalone
    # remaster and a complete build of all the sound banks.
    air=np.random.default_rng(41).normal(size=len(line))
    voice+=.008*normal(filt(air,310,3900))+.003*sin(np.arange(len(line))/F,180.2)
    return fade(np.tanh(voice*.25),.018,.14)

def witness():
    yield 'june',emergency_call()
    # The archived performance comes from the original game's witness bank.
    # Retain its printed levels when the unprocessed take is unavailable.
    if not (tmp/'echo.wav').exists():
        yield 'echo',take(Path(__file__).with_name('earlier-eve.flac'))[:,0],'mastered'
        return
    line=trim(take(tmp/'echo.wav').mean(1),43,.098,.22)
    voice=normal(filt(line,114,8000))
    add(voice,.094,normal(line),.081)
    add(voice,.156,normal(line),.042)
    yield 'echo',fade(np.tanh(voice*.28),.039,.14)

if __name__=='__main__':
    if sys.argv[1:]==['--witness']:
        text=Path('src/audio/cuts.ts').read_text()
        expected=json.loads(text.split('export const cuts=')[1].split(' as const')[0])
        bank('witness',list(witness()),'192k',expected['witness'])
        subprocess.run(['node','tools/waveform.ts'],check=True)
        sys.exit(0)
    if sys.argv[1:]:
        sys.exit('Usage: press.py [--witness]')
    cuts={'touch':bank('touch',list(foley())),'plant':bank('plant',list(rooms()),'96k'),
          'score':bank('score',list(orchestra()),'160k'),'witness':bank('witness',list(witness()),'192k')}
    data='// Generated by tools/audio/press.py. Seconds relative to the sync mark.\n'
    data+='export const cuts='+json.dumps(cuts,indent=1)+' as const\n'
    Path('src/audio/cuts.ts').write_text(data)
