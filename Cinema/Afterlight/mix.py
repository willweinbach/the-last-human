"""Three 48 kHz, 24 fps stereo prints. Preserve dialogue, effects, air and
music separately so a line can be replaced without touching the picture.
The last two films share the first caller and the same mechanical contact.
"""
import json
import sys
from pathlib import Path
from functools import lru_cache
import numpy as np
from scipy import ndimage, signal
import soundfile as sf

HERE=Path(__file__).resolve().parent
OUT=HERE.parent/'work/afterlight/mix'
sys.path.insert(0,str(HERE.parent/'Signal/src'))
from dub import (RATE,n,db,meter,filter_audio,fade,stereo,level,normalize,tempo,
                 resonances,pan,cut,envelope,timestamp)
from foley import air,prop,click,impact,roomtone

EDITS=json.loads((HERE/'cut.json').read_text())
LENGTH=30*RATE
assert RATE==48000 and all(sum(row[3] for row in rolls)*2000==LENGTH for rolls in EDITS.values())


@lru_cache(maxsize=12)
def load(file):
    data,rate=sf.read(file,dtype='float32')
    return signal.resample_poly(data,RATE,rate,axis=0) if rate!=RATE else data


def match(x,lufs):
    return x*db(lufs-meter.integrated_loudness(x))


class Print:
    def __init__(self,edition):
        self.edition=edition
        self.dir=OUT/edition
        self.dir.mkdir(parents=True,exist_ok=True)
        self.bus={k:np.zeros((LENGTH,2),np.float32) for k in ('Speech','Foley','Air','Score')}
        self.cues=[]

    def lay(self,bus,at,x,position=0,attack=.004,release=.019):
        start=n(at);stop=min(LENGTH,start+len(x))
        assert start<stop and stop>0
        y=pan(fade(x,attack,release),position)
        self.bus[bus][max(0,start):stop]+=y[max(0,-start):stop-start]

    def cue(self,start,stop,line):
        assert 0<=start<stop<=30 and (not self.cues or start>=self.cues[-1][1])
        self.cues.append([start,stop,line])

    def actor(self,k,at,a,b,level_db,speed=1,kind='room'):
        x=load(HERE/'audio'/('call-041.flac' if k=='june' else k+'.mp3'))
        dry=tempo(x[n(a):n(b)],speed).copy()
        dry=filter_audio(dry,81,14500)
        power=np.sqrt(np.maximum(0,ndimage.uniform_filter1d(dry**2,n(.045))))
        dry*=np.maximum(power/.075,1.)**-.36
        if kind=='phone':
            band=filter_audio(dry,320,3850,4)
            dry=.69*np.tanh(1.91*band)+.31*filter_audio(dry,153,7300)
            y=resonances(dry,.31,.038,-19,4130)
        elif kind=='ada':
            # A pair of extremely short reflections on the two sides of
            # the metal grille. The first consonant stays in the centre.
            dry=filter_audio(dry,147,9670)
            y=resonances(dry,.39,.008,-14.7)
            for j,delay in enumerate([.0067,.0091]):
                i=n(delay); y[i:i+len(dry),j]+=dry*.207
        elif kind=='radio':
            dry=filter_audio(dry,134,6360)
            dry=np.tanh(1.62*dry)+.127*filter_audio(dry,1200,3500)
            y=resonances(dry,.29,.015,-19)
        else:
            y=resonances(dry+.081*filter_audio(dry,810,4200),.52,.022,-19.5)
        y*=db(level_db-meter.integrated_loudness(y[:len(dry)]))
        y=.81*np.tanh(y/.81)
        self.lay('Speech',at,y)

    def source(self,bus,at,duration,src,trim=0,rise=.059,release=.117):
        stem='Ambience' if bus=='Air' else bus
        x=load(HERE.parent/'Signal/sound'/(stem+'.flac'))
        self.lay(bus,at,x[n(src):n(src)+n(duration)]*db(trim),0,rise,release)

    def fx(self,at,x,peak=-24,pos=0,up=.002,down=.024,bus='Foley'):
        self.lay(bus,at,normalize(x,peak),pos,up,down)

    def contact(self,at,part,offset,gain,speed=1,pan=0):
        self.fx(at-offset/speed,prop(part,speed),gain,pan,.0004,.036)

    def save(self):
        # Stereo-linked lookahead. Keep the sum of the four trimmed stems
        # identical to the print within their independent 24-bit rounding.
        full=sum(self.bus.values())
        gain=db(-16.7-meter.integrated_loudness(full))
        env=ndimage.maximum_filter1d(np.max(np.abs(full),axis=1),n(.083),origin=n(.034))
        reduction=np.minimum(1,db(-1.87)/np.maximum(.00001,env*gain))
        multiplier=gain*ndimage.uniform_filter1d(reduction,n(.007))
        for key,x in self.bus.items():
            x*=multiplier[:,None]
            assert level(x)<-.01
            sf.write(self.dir/(key+'.flac'),x,RATE,subtype='PCM_24')
        final=sum(self.bus.values())
        assert level(final)<-1.01 and np.isfinite(final).all()
        sf.write(self.dir/'print.wav',final,RATE,subtype='PCM_24')
        print(self.edition,'LUFS %.2f, peak %.2f dBFS, limiter %.2f dB'%(
            meter.integrated_loudness(final),level(final),20*np.log10(multiplier.min()/gain)))
        (HERE/(self.edition+'.vtt')).write_text('WEBVTT\n\n'+'\n\n'.join(
            f'{timestamp(a)} --> {timestamp(b)}\n{line}' for a,b,line in self.cues)+'\n')


def opening():
    p=Print('first-call')
    p.actor('june',.033,0,5.135465,-17.34,kind='phone')
    # Keep the absence of a reply. Make room for the breath at "waiting".
    for a,b,at in [(0,2.42,4.924),(2.6,4.2,7.198),(4.22,6.32,8.744)]:
        p.actor('engineer',at,a,b,-17.76)
    p.actor('ada',10.885,0,3.76,-17.45,kind='ada')
    # The engineer opens the line to the floor. Separate the two options,
    # leave a beat at the safety cover, return close on the cost.
    for a,b,at,rate in [(0,6.78,14.655,1),(6.78,8.298,21.47,.938),
                         (8.298,11.518,23.035,.926),(11.518,12.48,26.636,.906)]:
        p.actor('mission',at,a,b,-17.58,rate,kind='radio')
    p.actor('engineer',28.104,17.68,19.28,-17.47,.931)
    for cue in [
        (.033,2.54,'[June] I’m upstairs.\nI can’t move my leg.'),
        (2.58,4.33,'Please, send an ambulance.'),
        (4.34,5.095,'Please.'),
        (5.1,7.22,'[Engineer] The ambulance was\ntwo blocks away.'),
        (7.32,8.81,'Ada blocked the call.'),
        (8.994,10.66,'June died waiting.'),
        (10.886,13.523,'[Ada] I cut the phones to stop an attack.'),
        (13.58,14.587,'It worked.'),
        (14.605,17.39,'[Engineer] In ten minutes,\nthe robots will cut the grid.'),
        (17.40,19.31,'Even the hospitals go dark.'),
        (19.423,21.38,'You’re the last human with access.'),
        (21.48,22.992,'Get two to vote no.'),
        (23.105,24.858,'Or get one digit from each.'),
        (24.909,26.483,'Enter the code in the Plant.'),
        (26.567,27.872,'Pull the switch.'),
        (28.146,29.938,'It erases all three.')
    ]:p.cue(*cue)
    # Sounds come from the same mechanisms as the camera plates. A dedicated
    # contact on each radio light and each code position stays frame locked.
    for at,d,src,gain in [
        (.016,4.92,39.061,1.9),(4.675,2.61,48.044,2.9),(6.978,2.14,45.096,2),
        (8.717,2.589,51.511,3),(10.614,3.63,22.1,1.65),(13.53,3.43,54.85,.41),
        (16.511,3.4,58.885,-.1),(19.422,9.46,63.438,-1),(28.44,1.56,81.73,1.8)]:
        p.source('Air',at,d,src,gain,.16,.28)
    edit={name:(stage,start,frames) for name,stage,start,frames in EDITS[p.edition]}
    f=0
    for name,(stage,a,d) in edit.items():
        if name in ('lost','refusal','diagnosis','armed','votes','digits','cover'):
            p.source('Foley',f/24,d/24,cut(stage,a),.54 if name!='cover' else -.83,.008,.049)
        f+=d
    p.fx(4.127,impact(92,.39,.097),-26.4)
    p.fx(4.173,air(.13,890,7800),-34.5,.03,.003,.12)
    for at in [18.446,19.312]:p.fx(at,click(1064,.088,.03),-30,.23)
    p.fx(14.324,air(.248,683,4140),-36,-.23,.039,.136)
    p.contact(28.348,'signal3',.165,-28,.77,-.23)
    # Carry the original minor-key cue through her room. Fall almost
    # silent at the cut back to the drawing. Withhold the last downbeat.
    for at,d,src,trim,up,down in [
        (0,9.42,35.991,-.96,.15,.62),(9.7,4.99,49.71,-1,.67,.54),
        (13.798,8.46,55.04,-2.2,.56,.85),(21.211,7.76,68.113,-2,.59,.66),
        (28.577,1.423,83.9,-5,.11,.4)]:
        p.source('Score',at,d,src,trim,up,down)
    p.save()


def call(p,good):
    p.actor('caller',.417,0,3.259 if good else 5.52,-17.54,kind='phone')
    p.cue(.423,3.22,'[Caller] My wife just collapsed.\nI can’t wake her up.')
    p.fx(0,roomtone(3.55,60,10),-32.5,0,.092,.39,'Air')
    p.contact(1.023,'switch2',.02,-22,.86,-.09)
    p.fx(1.036,impact(66,.37,.141),-21)
    if good:
        p.actor('dispatcher',3.419,0,5.12,-17.98,kind='radio')
        p.cue(3.401,4.886,'[Dispatcher] I’ve got your address.')
        p.cue(4.901,6.986,'The ambulance is on its way.')
        p.cue(7.066,8.777,'I’m right here with you.')
    else:
        p.cue(3.746,4.632,'[Caller] Hello?')
        p.cue(4.703,5.906,'Is anybody there?')
        p.fx(1.231,impact(52,.11,.377),-18)
        p.fx(1.578,impact(145,.28,.067),-25,.045)
        p.fx(5.616,air(.376,750,5100),-28,.08,.05,.19)


def daybreak(p):
    p.fx(1.39,click(1427,.109,.056),-34)
    p.source('Air',2.905,3.82,47.964,1.75,.31,.48)
    p.contact(3.807,'switch4',.006,-23,.92,.36)
    p.fx(3.814,impact(79,.16,.17),-26)
    p.source('Foley',5.691,5.083,.126,1.12,.67,.78)
    p.source('Air',5.566,5.132,.031,.03,.53,.53)
    # Keep the first few seconds of the departure behind the quiet reply.
    for bus in ('Air','Foley'):
        p.bus[bus]=envelope(p.bus[bus],[(5.55,0),(6.48,-4),(7.21,-9.6),
                        (8.28,-9.6),(8.84,.12),(10.8,0)],True)
    # A low air bridge leaves the ambulance behind at the terminator.
    p.fx(10.083,air(3.25,45,348),-30,(.25,-.36),.91,1.29,'Air')
    # Train wheels take over at the cut to the terrace.
    p.fx(12.368,air(4.22,48,781),-25.5,(-.81,.63),1.22,1.6)
    p.fx(12.38,roomtone(4.1,84,17),-29.2,(-.78,.6),1.28,1.61)
    for k in range(6):
        for off in (0,.107):
            p.fx(12.939+k*.603+off,impact(138,.46,.045),-37.5+2*np.sin(.67*k),-.55+.19*k)
    p.fx(17.54,prop('motor2',.83,.32,1.45,117,2900),-34,.17,.24,.27)
    p.fx(19.371,prop('motor4',.75,.08,1.94,250,3980),-32,.18,.26,.41)
    p.fx(22.855,prop('case3',1.46,4.784,.406,280,7800),-26.5,.095,.069,.041)
    p.fx(23.212,air(.719,3200,9430),-38,(-.06,-.28),.17,.45)
    p.fx(23.594,prop('motor2',.74,.3,.96,178,2970),-35,.21,.12,.18)
    p.cue(8.856,10.36,'[Ambulance siren]')
    p.cue(13.145,16.27,'[A train passes. Birds call.]')
    p.cue(22.588,24.129,'[Soft mechanical click]')
    music=match(load(HERE/'audio/dawn.wav'),-20.6)
    music=envelope(music,[(0,1.5),(8,1.9),(10.32,5),(14.3,5.68),(20,4.12),(22.45,-1.7),(27.1,-.8),(30,-3.2)],True)
    p.lay('Score',0,music,0,.167,1.36)
    park=match(filter_audio(load(HERE/'audio/park.wav'),66,15000),-28)
    p.lay('Air',12.35,park[n(4):n(21.65)],0,1.12,1.04)


def blackout(p):
    p.source('Air',2.945,4.527,58.011,1.38,.38,.054)
    p.source('Foley',3.131,3.096,31.821,-.53,.163,.19)
    p.fx(3.446,air(3.856,33,198),-22.9,(.57,-.6),.796,.52)
    p.fx(6.783,roomtone(1.31,62,6),-32,0,.147,.081,'Air')
    for at in (6.32,7.18,8.04,8.90):p.fx(at,click(1064,.104 if at<8.8 else .026,.02),-24,.22)
    p.contact(7.965,'switch4',.006,-23,.76,-.32)
    p.fx(8.917,impact(75,.17,.23),-26,.17)
    p.fx(8.929,air(.185,480,3300),-36,(-.05,-.4),.03,.105)
    p.cue(6.131,8.846,'[Heart monitor beeps]')
    p.cue(8.917,10.243,'[The monitor cuts out.]')
    p.cue(14.482,16.319,'[Wind rattles the barriers.]')
    p.cue(22.41,24.035,'[A single drop hits the cup.]')
    p.cue(27.063,29.375,'[Candles sputter in the wind.]')
    wind=match(filter_audio(load(HERE/'audio/wind.wav'),33,13000),-28)
    p.fx(9.85,air(3.45,36,198),-30,(.22,-.35),1.1,1.65,'Air')
    p.lay('Air',12.4,wind[n(3):n(20.6)],0,.983,1.36)
    p.fx(12.395,air(3.8,53,381),-28.7,(.41,-.61),1.08,1.83)
    for k in range(4):
        p.fx(14.62+k*.093,impact(396,.39,.089),-37-k*.88,-.257)
    p.fx(16.934,air(.599,185,1800),-35,-.33,.096,.38)
    p.fx(19.72,prop('case2',.85,.49,.339,421,6100),-34,.54,.032,.12)
    # Drop makes contact at frame 61 of the tap insert.
    p.fx(22.502,impact(896,.21,.128),-23,.089)
    p.fx(22.507,click(1811,.052,.048,-714),-30,.07)
    p.fx(22.514,air(.196,490,8700),-33,.04,.001,.14)
    p.fx(25.87,air(3.77,117,1903),-25,(.61,-.64),1.316,1.65)
    for k in range(19):
        p.fx(27.1+k*.069,air(.105,1050,11810),-42+2.8*np.sin(k),.45-.059*k,.023,.068)
    music=match(load(HERE/'audio/night.wav'),-21.7)
    music=envelope(music,[(0,-6.1),(5,-5.25),(6.25,.17),(9,.42),(14,5),(17,3.31),(18.6,.2),(21,-4.5),(22.57,-6.4),(24.27,-1.1),(26.42,1)],True)
    p.lay('Score',0,music,0,.085,1.165)


if __name__=='__main__':
    opening()
    for good in (True,False):
        p=Print('daybreak' if good else 'blackout')
        call(p,good)
        (daybreak if good else blackout)(p)
        p.save()
