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
        x=load(HERE/'audio'/(k+'.mp3'))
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
    # Give the entire performance the room it had at the microphone. The
    # in-game evidence bank still has a separate, shorter playback slot.
    p.actor('june',.813,0,5.92,-17.5,kind='phone')
    p.actor('engineer',8.01,0,2.49,-17.82)
    p.actor('challenge',11.52,0,1.89,-17.73)
    p.actor('ada',14.067,0,2.68,-17.53,kind='ada')
    # The last two lines are one performance including a shallow breath.
    p.actor('challenge',17.56,1.857,7.36,-17.75)
    p.actor('answer',25.83,0,3.6,-17.75,kind='ada')
    for cue in [
        (.832,3.542,'[June] I’m upstairs.\nI can’t move my leg.'),
        (3.748,5.668,'Please, send an ambulance.'),
        (5.837,6.706,'Please.'),
        (6.79,7.677,'[Call disconnects]'),
        (8.113,10.4,'[Engineer] The ambulance was\ntwo blocks away.'),
        (11.611,13.15,'You heard her, Ada.'),
        (14.061,16.64,'[Ada] I cut the phones to stop an attack.'),
        (17.844,19.426,'[Engineer] June died waiting.'),
        (20.759,23.076,'How many die when you cut the grid?'),
        (23.554,25.575,'[Heart monitor beeping]'),
        (25.889,27.439,'[Ada] You have ten minutes.'),
        (27.996,29.452,'Change our minds.')
    ]:p.cue(*cue)
    # Hold the street through the edit to the bay. The rain, heard through
    # a closed window the first time, is now against a metal overhang.
    from foley import drop_rain
    p.fx(0,filter_audio(drop_rain(8.26,791),171,1973),-31.5,.19,.124,.73,'Air')
    p.fx(.01,roomtone(7.868,61,8),-36.5,-.22,.17,.54,'Air')
    p.fx(.156,air(.784,1240,6360),-44.6,(-.34,-.14),.257,.46)
    p.fx(6.6667,click(463,.143,.021,-20),-29.5,.145)
    p.fx(6.859,click(464,.133,.016,-20),-32.1,.15)
    p.fx(6.642,impact(81,.455,.124),-30)
    p.fx(7.41,drop_rain(4.524,285),-31.8,(-.38,-.07),.34,.462,'Air')
    p.source('Air',7.554,3.901,47.81,2.42,.241,.369)
    p.fx(10.827,roomtone(6.85,59,11),-33.5,-.053,.48,.64,'Air')
    p.source('Air',11.191,6.488,22.1,1.94,.588,.719)
    p.fx(12.451,prop('motor4',.72,.08,.962,132,2510),-35,.12,.074,.234)
    p.fx(16.812,filter_audio(drop_rain(4.69,311),135,2590),-34.1,.26,.67,.361,'Air')
    p.source('Air',16.781,4.059,51.112,2.21,.39,.532)
    p.fx(17.12,air(2.54,63,435),-32,(.63,-.58),.67,1.19,'Air')
    p.fx(20.126,roomtone(6.22,61,9),-31.4,-.09,.4,.659,'Air')
    for t in (20.373,24.273):
        p.fx(t,air(1.048,580,3430),-37.3,-.22,.332,.366,'Air')
        p.fx(t+1.023,air(2.177,343,1420),-33.2,-.28,.491,1.331,'Air')
    for i in range(7):
        at=20.268+.859*i
        p.fx(at,click(1064,.098,.031),-30.3 if i!=6 else -33.9,.34)
    p.fx(24.923,drop_rain(5.077,454),-34.4,.26,.916,.744,'Air')
    p.source('Air',25.116,4.86,59.285,1.48,.715,.689)
    p.fx(29.425,air(.135,981,4821),-38,.21,.016,.112)
    # Let the underscoring arrive considerably after June. Take the room
    # down to almost nothing for her name, then follow the monitor.
    for at,d,src,trim,up,down in [
        (2.697,12.952,33.173,-1.27,2.44,1.37),
        (14.599,3.023,48.511,-3.42,.924,1.26),
        (19.756,10.244,53.612,-2.6,1.05,1.493)]:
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
