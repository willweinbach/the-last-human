"""Room tone, transport, electronics, impacts and props for Signal.

The mechanical recordings under audio/ are ElevenLabs effects. The contact
and air models here are sample-accurate so the same edit is reproducible
without an account. f() uses a shot's original, one-based frame numbers.
"""
import numpy as np
from scipy import signal
from dub import (db, RATE, n, cut as f, sample, normalize, pan, resonances,
                 place, envelope, track, fade, filter_audio)

rng = np.random.default_rng(460411)


def air(dur, low=70, high=1700, channels=2):
    dust = rng.standard_normal((n(dur), channels), dtype=np.float32)
    dust = filter_audio(dust, low, high)
    return dust[:, 0] if channels == 1 else dust


def prop(name, speed=1., offset=0., length=None, low=45, high=17500):
    # Varispeed for perspective, e.g. whine behind the pane of the glass cover.
    x = sample(name)[n(offset):None if length is None else n(offset+length)]
    if speed != 1:
        x = signal.resample_poly(x, 1000, int(round(1000*speed)), axis=0)
    return filter_audio(x, low, high)


def impact(resonance, strength=1, body=.18, elastic=1):
    # Relatively few modes for hardwood, differential decay at the upper end.
    t = np.arange(n(4.5*body)) / RATE
    hit = 0.
    for i, (harmonic, weight) in enumerate([(1,.97),(1.58,.51),(2.75,.38),
                                            (5.22,.17),(9,.14),(15,.085),(21,.042)]):
        phase = resonance*harmonic*(t + (.0019*elastic)*(1 - np.exp(-t*230)))
        hit += weight * np.cos(2*np.pi*phase + rng.random()) * np.exp(-t*(1+.61*i)/body)
    strike = filter_audio(rng.normal(size=len(t)), 350, 11500) * np.exp(-t*310)
    return fade(hit+strike*strength, .00045, .028)


def click(hz, length, tail=.01, bends=0):
    t = np.arange(n(length)) / RATE
    shape = np.sin(2*np.pi*(hz*t+(.5*bends/length)*t*t))
    return fade(shape, .004, tail)


def drop_rain(dur, density):
    # No tile or loop. Each hit has a different envelope, pane and position.
    bed = normalize(air(dur, 210, 6550), -8)
    far = normalize(air(dur, 115, 520), -14)
    rain = bed+far
    events = int(dur*density)
    for _ in range(events):
        intensity = rng.random()**6
        length = rng.uniform(.023, .142)
        rate = rng.uniform(2150, 8200)/(1+.45*intensity)
        start = int(rng.uniform(0, len(rain) - n(length)))
        t = np.arange(n(length)) / RATE
        drop = rng.normal(0,.76,len(t)) + .18*np.sin(2*np.pi*rate*t)
        drop *= (.035+.14*intensity)*np.exp(-t*17/length)
        rain[start:start+len(t)] += pan(fade(drop,.00035,.004), rng.uniform(-.86,.86))
    return filter_audio(rain, 170, 5600)


def roomtone(dur, voltage, speed):
    t = np.arange(n(dur))/RATE
    phase = 2*np.pi*voltage*(t+.000035*np.sin(1.78*t))
    x = .21*np.sin(phase) + .067*np.sin(phase*2+.37)+.036*np.sin(phase*3+.58)
    blades = np.sin(2*np.pi*speed*t + .9*np.sin(t*.44))
    aircon = normalize(air(dur, 82, 670), -1)
    aircon *= (1+.14*blades[:, None])
    return aircon + x[:, None] + normalize(air(dur, 2500, 7420), -18)


def engine(dur):
    t = np.arange(n(dur)) / RATE
    # The gear change occurs under the cut to the low tracking camera.
    freq = np.interp(t, [0,2,3.95,4.18,5.4,6.65], [71, 82, 105, 74, 84, 74])
    phase = 2*np.pi*np.cumsum(freq)/RATE
    x = np.sin(phase) + .35*np.sin(phase*2) + .18*np.sin(phase*4+.13)
    x += air(dur, 200, 900, 1)*(.9+.42*np.sin(phase))
    return envelope(x, [(0,0),(1,.4),(2.8,.65),(3.96,1),(4.16,.75),(5.37,.94),(6.42,.91),(dur,0)])


def design():
    fx, beds = track(), track()
    def lay(at, x, peak, pos=0, rise=.003, release=.035, bus=fx):
        place(bus, fade(normalize(x, peak), rise, release), at, pos)
    def body(at, name, peak, pos=0, speed=1, cue=0., **opts):
        src = prop(name, speed, **opts)
        lay(at-cue/speed, src, peak, pos, .0007, .028)
    def hum(start, stop, peak, voltage=60, speed=10.6, up=.38, down=.52):
        lay(start, roomtone(stop-start, voltage, speed), peak, 0, up, down, beds)
    def servo(at, dur, pos, peak, strength=.38):
        t = np.arange(n(dur)) / RATE
        whine = np.interp(t/dur, [0,.1,.36,.6,.82,1], [93,310,555,670,625,140])
        whine *= 1 + .012*np.sin(t*58)
        phase = 2*np.pi*np.cumsum(whine)/RATE
        scrape = air(dur, 620, 3500, 1)
        x = strength*(np.sin(phase)+.41*np.sin(2.83*phase)) + .74*scrape*(1+.36*np.sin(phase*.23))
        lay(at, x, peak, pos, min(.2, dur*.34), min(.29, dur*.35))
    # Drive-by, then match the direction and acceleration in the second angle.
    siren = prop('siren2', offset=3.95, length=7.25, low=190, high=4900)
    lay(0., siren, -22.0, (-.4,.27), .26, .98)
    lay(0., engine(6.58), -21.2, (-.43,.15), .12, .16)
    lay(0., drop_rain(6.8, 600), -24, -.12, .28, .46, beds)
    for at, width, pos, gain in [(.34,1.62,(-.15,-.91),-27), (2.74,1.55,(.04,.82),-25),
                                 (4.0,.82,(.04,-.62),-26), (5.54,1.04,(.51,-.14),-27)]:
        lay(at, air(width,115,3750),gain,pos,width*.35,width*.61)
    body(3.99,'siren3',-25,.35,.71,.12,high=5400)
    # Two axles crossing a wet painted stripe. The windscreen wipers
    # reverse at the same rate before and after the grille cut.
    for at in [.48,2.72,3.56,5.97]:
        for delay in [0,.182]:
            lay(at+delay,impact(76,.21,.043,.35),-29.2 if at>2.6 else -35,.09)
            lay(at+delay,air(.19, 540, 3560),-34.5,(-.13,.21),.028,.15)
    for index,at in enumerate(np.arange(.25,6.31,2/3)):
        side=(-1)**index*.19
        lay(at-.08,air(.131,370,1830),-35 if at>2.7 else -42,(side,-side),.067,.044)
    # Contact, winding, lens servos. Each awakening shares the same relay.
    hum(6.23,22.3,-30,60,9.8)
    for shot,p in [('ada-birth',-.32), ('atlas-birth',.27), ('eve-birth',-.25)]:
        start = f(shot,1)
        servo(start+.43,1.7,(-p,p),-28)
        body(start+1.16,'motor2',-25,p,.9+p*.65,1.05,high=5500)
        lay(start+1.5,click(2810, .051, .032, -610),-40,p)
    servo(f('voice-coil',1),.78,(-.69,.15),-26)
    body(f('voice-coil',20),'case4',-16.8,.08,1.06,.169)
    lay(f('voice-coil',22), air(.16, 2800, 15300), -26, .09, .002, .14)
    # The armature responds to June's voice long before we hear the recording.
    t = np.arange(n(1.53))/RATE
    line = sample('june')[:len(t)]
    amp = np.sqrt(np.maximum(0.,signal.fftconvolve(line**2, np.ones(1640)/1640, mode='same')))
    lay(f('voice-coil',23), amp*(np.sin(2*np.pi*115*t)+.23*air(1.53,450,2250,1)), -26)
    lay(f('route',5), air(2.4,220,2550), -31,(.56,-.42),.19,.46)
    for frame in [30,33,36]:
        lay(f('route',frame), impact(305+.6*frame,1.37,.029),-29, -.1)
    body(f('route',58),'signal3',-25,.24,1.45,.167)
    body(f('memory',34),'motor1',-19, -.09, 1.04, 1.65, high=6500)
    for frame, speed, pos in [(38, .95, -.41),(42, 1.07, .45)]:
        body(f('memory',frame),'case3',-22, pos, speed, .3, offset=1.18,length=.59)
    servo(f('memory',40),.74,(.15,-.4),-28)
    # The lab gives way to the unlit room where the three confer.
    hum(21.8,31.82,-30,49,6.9)
    lay(21.63, air(1.57,48,180), -21,0,.61,.87)
    for name,p in [('ada-plan',-.27),('atlas-plan',.14),('eve-plan',.29)]:
        servo(f(name,7),.32,p,-33,.22)
        body(f(name,7),'signal3',-35,p,.71,.17,high=2750)
    # Isolated towers, relay by relay. The field goes quiet at the last one.
    lay(31.33,air(4.93,80,1870),-24,(.22,-.29),.58,.36,beds)
    for frame, pos, speed in [(32,-.38,.82),(69,.42,1.03),(94,.03,.93)]:
        strike=f('tower',frame)
        body(strike,'case1',-19,pos,speed,.212,high=6600)
        body(strike+.024,'tower1',-25,pos,speed*.72,.003,length=1.,high=8100)
        lay(strike,impact(57*speed, .45, .14),-20.8,pos)
    # June's room. The bounce and the hard first impact are 135 ms apart.
    rain = drop_rain(10.1, 180)
    lay(35.84, filter_audio(rain,140,3550),-34.3,.32,.29,.89,beds)
    hit=f('june-floor')+.493
    for delta,gain,pitch in [(0,-13.2,178),(.135,-19,229),(.18,-24.9,255),(.217,-30,229)]:
        box = impact(pitch,1.1,.045,.25)
        lay(hit+delta,resonances(box,.34,.01,-10.5),gain,.11)
    lay(hit-.27,air(.28,540,4600),-27,.22,.235,.038)
    body(hit,'case3',-23,.11,1.36,.107,offset=3.61,length=.4)
    # Electronic line noise recedes under her voice. There is no dial tone
    # or extra speech that could be mistaken for someone answering her.
    lay(39.08,air(4.63,430,5350),-39.5,-.11,.15,.13,beds)
    for frame in [45,60,76]:
        lay(f('june-call',frame),air(.058,480,3500),-37,.09,.003,.044)
    failed=f('june-call',83)
    lay(failed,click(463,.14,.02,-20),-32)
    lay(failed+.19,click(464,.124,.016,-20),-34)
    # The archived waveform outlives the channel. The parked truck is silent.
    hum(44.9,48.28,-34,60,9)
    body(f('intercept',25),'signal3',-22,-.16,.82,.17)
    lay(f('intercept',25),impact(85,.35,.065),-24)
    hum(47.86,51.76,-32.2,60,11.2)
    lay(48.06,drop_rain(3.62,225),-36.5, -.35,.43,.36,beds)
    lay(51.38,filter_audio(rain[:n(3.35)], 105, 2090),-36.5,.29,.24,1.26,beds)
    # Breakers arming, three throws and three impacts. The grid is still on.
    hum(55.04,58.14,-30,60,14.3,.16,.26)
    for frame,pos,speed in [(9,-.37,.94),(27,0,1.06),(45,.36,.88)]:
        at=f('grid',frame)
        servo(at,.42,pos,-24,.18)
        body(at+.41,'case2',-23,pos,speed*1.39,.63)
        body(at+.42,'switch2',-18.1,pos,speed,.02,high=8100)
        lay(at+.47,resonances(impact(78*speed,.45,.091),.47,.024,-11),-20.5,pos)
        body(at+.43,'tower4',-29,pos,speed*.81,.01,high=5200)
    lay(57.74,air(5.56,49,1640),-23,(.45,-.29),.67,.54,beds)
    lay(58.4,prop('siren2',offset=10.,length=4.65,high=1650),-34,(-.42,.35),.71,.79)
    for at in [61.66,62.52,63.38]:
        lay(at,click(1064,.105,.021),-30.5,.24)
    hum(63.24,78.89,-30.2,61,8.95,.21,.28)
    lay(63.2,air(3.57,180,2570),-35,.12,.51,.85,beds)
    # Page sliding and the pocket recorder coming into view.
    lay(66.49,air(1.02,1050,9700),-29,(-.04,-.48),.16,.77)
    body(67.03,'rain4',-28,-.38,.86,.60,low=410,high=4920)
    # Three clicks, one working transmitter. Then one light per robot.
    for k,frame in enumerate([13,25,36]):
        body(f('radio',frame),'signal3',-23,(-.27,0,.27)[k],1.13-k*.07,.165)
    lay(f('radio',46),air(.27,380,4800),-26,0,.018,.23)
    body(f('radio',53),'motor4',-24,.12,1.32,.13)
    for k,frame in enumerate([19,40,61]):
        at = f('code',frame)
        pos = (-.23,0,.23)[k]
        body(at,'case3',-20,pos,1.14,.155,offset=4.78,length=.44)
        lay(at, click(1255,.062,.024), -32,pos)
    # Safety guard hinges open. We never pull the switch on behalf of the player.
    body(f('switch',18),'case4',-18,-.13,.88,.17)
    body(f('switch',67),'motor3',-20,.31,.74,1.074,high=6700)
    servo(f('switch',20),1.8,(-.19,.45),-30,.19)
    # Leave her last question exposed. Only a barely audible eyelid actuator.
    servo(f('eve-final',38),.48,-.05,-37,.09)
    hum(78.65,83.76,-42,56,7.6,.35,.75)
    body(84.02,'switch4',-16,0,.82,.006)
    lay(84.,resonances(impact(49,.23,.36),1.21,.029,-9),-18.5)
    lay(84.01,air(2.83,280,6100),-34,(.46,-.4),.17,2.56)
    for frame, peak, side in [(4,-27,-.31),(11,-32,.23),(60,-32,.32),(111,-36,-.22)]:
        at=f('title',frame)
        lay(at,air(.047,880,6360),peak,side,.001,.025)
        lay(at+.036,air(.015,280,3600),peak-5,-side,.001,.008)
    return {'Foley': fx, 'Ambience': beds}
