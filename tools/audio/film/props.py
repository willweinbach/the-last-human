"""Action cues. Geometry and animation timing are from unit.py and assembly9."""
import numpy as np
from session import (F,FPS,CUT,SITE,RNG,TAU,tc,span,axis,actor,tvec,air,osc,ease,unit,
                     filt,impulse,sample,put,shape)

def phone(s):
    # The receiver is already resting off the cradle. The sound comes out
    # of the tiny cup against wood, with the speaker pointing into the desk.
    t=tvec(2.34)
    gate=np.zeros_like(t)
    for onset in [.045,1.045,2.045]:
        gate+=(1 if onset<1 else .98)*ease((t-onset)/.014)*ease((onset+.46-t)/.036)
    line=.83*osc(t,480)+osc(t,620,.28)
    cup=np.tanh(.95*line)+.094*osc(t,1240)+.024*air(t,400,3080)
    x=gate*cup*(.78+.22*t/2.34)+.023*air(t,405,2550)
    x+=.088*np.roll(x,round(.00185*F))
    s.add('Receiver on the desk',tc('unanswered'),shape(x,.075,.098),-27.2,(-.115,-.16),'desk',.7)
    s.add('Cord against laminate',.027,shape(filt(sample('coat',22.04,22.48),201,4200)),-41.3,-.29,'desk')
    s.bed('Office window',0,2.49,'rain',-41.,.55,offset=2.3,attack=.35,release=.24,lo=112,hi=4120)
    s.bed('Desk light winding',0,2.39,'supply',-45.,-.49,offset=.25,attack=.22,release=.153)

def seat(s,shot,chair,gain):
    pivot=actor('chair',chair)
    # The maximum angular speed of cos(1.34*t)*exp(-.882*t) is early.
    # Use shaft speed to gate bearing friction, no rolling castor sounds.
    p0=axis(shot,tc(shot),pivot)[0]
    p1=axis(shot,tc(shot)+1.6,pivot)[0]
    x=sample('pivot')
    t=np.arange(len(x))/F
    rate=np.exp(-t*.882)*np.abs(-1.34*np.sin(1.34*t)-.882*np.cos(1.34*t))
    s.add('Empty seat, '+shot,tc(shot),shape(filt(x,115,4620)*rate,.079,.39),gain,(p0,p1),'desk')

def house(s):
    # House strips, seven pairs. Blender +Y corresponds to game -Z.
    lights=[a['p'] for a in SITE['lamps'] if a['room']=='spine'
            and a['circuit']=='house' and a['p'][1]>3.]
    assert len(lights)==14
    for p in lights:
        phase=max(0,round((12-p[2])*.93))
        t=tc('takeover',12+phase)
        pan,dist=axis('takeover',t,p)
        close=np.clip((dist-2)/17,0,1)
        when=t+dist/343
        # Contacts recede down the hall. The matching side does not always
        # close on the same millisecond as the first contact.
        a=impulse(np.array([244,791,1662,2920])*RNG.uniform(.85,1.09),.023,.63)
        gain=-30.7-close*12.2+RNG.uniform(-2.8,.4)
        s.add('Strip relay dip',when+RNG.uniform(0,.011),a,gain,pan,'hall')
        s.add('Strip relay reset',when+.25,impulse([483,1302,2288],.013,.52),gain-4.6,pan,'hall')
    s.add('Lighting contactor',tc('takeover',13)-.19,shape(sample('gear',0,.54)),-28.2,-.43,'hall')
    t=tvec(2.9)
    start=tc('takeover')-.095
    for i,side in enumerate([-1,1]):
        s.bed('Hall rack air',start,2.94,'rack',-35.2,.73*side,offset=i*3.4,attack=.153,release=.345,
              curve=([0,.44,.89,1.33,2.48],[.81,1,.67,.85,1]))
        cable=(osc(t,120+i*.9)+.23*osc(t,240+i*1.2)+.38*air(t,63,356))
        level=np.interp(t,[0,.45,.59,1.,1.32,1.72],[1,1,.31,.44,.79,.77])
        s.add('Strip supply',start,shape(cable*level,.194,.37),-42.4,side*.49,'hall')

def reels(s):
    # Constant linear tape speed on dissimilar packs. Continue the phase
    # through the cut from the full deck to June's drawing.
    start=tc('rewind')-.28
    length=tc('failed')-start
    s.add('Transport engage',start,shape(sample('deck')),-26.7,.16,'desk')
    s.add('Pressure roller',start+.21,impulse([172,242,768,1273],.059,.32),-31.2,.08,'desk')
    s.bed('Tape over head',start+.105,length-.12,'rain',-43.3,(.13,.53),
          offset=5.71,attack=.147,release=.217,lo=1810,hi=8800)
    spools=[a for a in SITE['actors'] if a['spec'].get('part')=='spool']
    assert len(spools)==2
    t=tvec(length)
    for j,a in enumerate(spools):
        radius=a['spec']['packRadius']
        phase=.1905*t/radius
        pan=axis('rewind',tc('rewind',39),a['p'])[0]
        final=axis('june',tc('june',51),a['p'])[0]
        shell=air(t,213,1852)*.49+air(t,61,237)*.72
        shell+=osc(t,110+j*4,.53)+.29*osc(t,329+j*2)
        shell*=(1+.12*np.cos(phase*3)+.038*np.sin(phase))*(1-.51*ease((t-3.035)/.208))
        path=[axis('rewind' if at<tc('june') else 'june',at,a['p'])[0]
              for at in np.linspace(start,start+length,round(length*FPS)+1)]
        s.add('Reel bearing '+str(round(radius*1000)),start,shape(shell,.197,.317),
              -35.1,path,'desk')
        for turn in np.arange(1.42+j*1.3,phase[-1],TAU):
            a0=turn*radius/.1905
            p=pan if start+a0<tc('june') else final
            s.add('Pack seam',start+a0,impulse([426,711,2521],.024,.27),-38.8,p,'desk')
    s.bed('Tape drive',tc('rewind'),3.49,'capstan',-38.,(.15,.47),offset=.06,attack=.072,release=.56)

def archive(s):
    # Both sides of the web rotate while the pickup traverses the track.
    start=tc('record')
    duration=span('record')+.275
    t=tvec(duration)
    for j,side in enumerate([-1,1]):
        spool=next(a for a in SITE['actors'] if a['spec']['id']=='atlas-reel-'+str(side))
        omega=spool['spec']['rate']
        velocity=np.cos((start+t)*omega*3)
        pans=tuple(axis('record',k,spool['p'])[0] for k in [start,start+duration])
        x=sample('capstan',j*.6,j*.6+duration)
        s.add('Atlas tape loop',start-.058,shape(x*(1+.087*velocity),.089,.32),
              -36.2,pans,'archive')
        north=side==-1
        tick=(start+t)*(.239 if north else .182)+(.2 if north else 2.2)
        travel=1.614*(ease(.5+.69*np.sin(tick))*2-1)
        moving=np.minimum(1.,np.abs(np.gradient(travel))*F/.64)
        if moving.max()<.05:continue
        xyz=actor('droid','atlas-north' if north else 'atlas-south','chassis')
        pan=axis('record',start+duration/2,xyz)[0]
        offset=10.11 if north else 14.92
        carriage=sample('rails',offset,offset+duration)
        s.add('Archive carriage',start,shape(carriage*moving,.093,.33),-40.7,pan,'archive')

def contactors(s):
    # The plungers take ten frames to cover 220 mm. Split latch, scrape,
    # bottom stop and rebound to keep both contacts legible under speech.
    for i,id in enumerate(['ada','atlas']):
        action=CUT['withdraw']['breaks'][i]
        begin=tc('withdraw',action)
        end=tc('withdraw',action+10)
        p=axis('withdraw',begin,actor('uplink',id,room='spine'))[0]
        k=1-.12*i
        s.add(id+' fork releases',begin,impulse(np.array([315,734,1574,3451])*k,.032,.65),
              -29.-i,p,'hall')
        x=sample('unlock',.073,.33) if i==0 else sample('lock',.084,.34)
        s.add(id+' release solenoid',begin-.017,shape(x,.002,.042),-25.8,p,'hall')
        q=tvec(end-begin)/(end-begin)
        slip=air(q,305,2252)+.39*air(q,72,289)
        slip*=np.sin(np.pi*q)**1.26
        slip+=.61*np.sin(TAU*(384*q+18*ease(q)))*np.sin(q*np.pi)**4
        s.add(id+' blade travel',begin,slip,-32.7-i,p,'hall')
        # Seat the final transient on the precise end frame. The direct
        # steel strike has a much shorter decay than the cabinet return.
        hit=shape(sample('dog',.215,.483) if i==0 else sample('gear',.159,.46),.003,.051)
        s.add(id+' contact spring',end-[.041,.029][i],hit,-26.+i*2.2,p,'hall')
        s.add(id+' seated',end,impulse(np.array([91,174,278,723])*k,.08,.44),-25.6+i*.6,p,'hall')
        s.add(id+' rebound',end+.048,impulse([671,1381,2388],.029,.67),-35.4,p,'hall')

def guard(s):
    final=CUT['breaker']['release']
    begin=tc('breaker',final-26)
    end=tc('breaker',final)
    pan=axis('breaker',begin,actor('station','kill','cover'))[0]
    s.add('Safety catch',begin-.053,shape(sample('cover',0,.267),.002,.032),-24.1,pan,'plant')
    q=tvec(end-begin)/(end-begin)
    # The rod and hinge remain on axis. Rub only while the shield rotates.
    drive=4*q*(1-q)
    motion=1.96*ease(q)
    friction=unit(air(q,187,834))+.41*air(q,1183,3210)
    strain=np.sin(TAU*np.cumsum(504+42*drive+47*np.sin(6*motion))/F)
    rub=(friction+.53*strain)*(1+.14*np.cos(motion*51))*drive**.72
    s.add('Guard hinge',begin,rub,-31.7,pan,'plant')
    s.add('Glazed guard against stop',end,impulse([113,216,583,1341],.08,.61),-26.1,pan,'plant')
    s.add('Spring on pivot',end-.027,shape(sample('plug')),-27.6,pan,'plant')
    s.add('Hinge plate seats',end-.014,shape(sample('latch',.119,.346),.002,.042),-26.9,pan,'plant')
    s.add('Glass settles',end+.017,shape(sample('glass',0,.49),.002,.145),-37.2,pan,'plant')
    # The camera never shows the handle being pulled.

