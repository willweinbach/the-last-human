"""Storm on the south approach. Match the 120 camera poses and crest keyframes.
The map is read solely to recover the film crew's contact positions.
"""
import numpy as np
from PIL import Image
from session import F,FPS,ROOT,TAU,RNG,tc,tvec,unit,air,osc,ease,put,shape,db

def camera(frame):
    u=(frame-1)/119
    t=u+.09*u*(1-u)*(2*u-1)
    eye=np.array([10.45+6.24*t,-48.72+11.1*t,1.89+.6*t])
    aim=np.array([1.08+1.84*t,1.7,6.26-.81*t])
    return eye,aim

def crowns():
    # Identical population seed, UV projection and water threshold to
    # Cinema/src/outside/water.py, including the photographed paving gaps.
    rng=np.random.default_rng(359)
    with Image.open(ROOT/'output/imagegen/roadPools.png') as image:
        wet=np.asarray(image.convert('L'))
    h,w=wet.shape
    y=rng.uniform(-38.6,-4.81,5800)
    x=rng.uniform(-1,1,len(y))*np.interp(y,[-38.6,-22.,-4.81],[7.81,15.38,25.05])-.304*y
    mask=wet[((-y/10.6875)%1*h).astype(int),((x/19)%1*w).astype(int)]>119
    sites=np.column_stack([x[mask],y[mask],np.zeros(mask.sum())])
    for group in range(13):
        period=12+group%7
        for frame in range(group+1,121,period):
            eye,aim=camera(frame)
            right=np.cross(aim-eye,[0.,0.,1.])
            right/=np.linalg.norm(right)
            delta=sites[group::13]-eye
            dist=np.linalg.norm(delta,axis=1)
            for j in np.argsort(dist)[:4]:
                if dist[j]<13.5:
                    yield frame,dist[j],np.clip(right@delta[j]/dist[j],-.9,.9)

def drop(size=1):
    # The initial contact is short and broad. Entrained bubbles drive the
    # pitched tail for only a few milliseconds, well below the rainfall.
    t=tvec(.036)
    n=air(t,740,11200)*np.exp(-t/.0023)
    f=RNG.uniform(1100,3620)/size
    ripple=osc(t,f*(1+t*9))*np.exp(-t/.0067)*ease(t/.0015)
    return shape(n+.7*ripple,.00018,.004)

def weather(s):
    start=tc('approach')
    # Wider than the interior window, with different left and right fields.
    # At the end of the track the camera reaches the closest wavelets.
    for i,side in enumerate([-1,1]):
        t=tvec(5.38)
        gust=.87+.13*np.sin(t*2.34+.31*i)+.12*ease((t-3.4)/1.5)
        spray=air(t,270,9700)*.21+air(t,510,2130)*.51+air(t,89,580)*.63
        s.add('Yard rain on paving',start-.115,shape(spray*gust,.21,.33),-33.6,side*.69,'yard',.52)
        s.bed('Near drops on sheet metal',start-.055,5.13,'rain',-37.8,side*.49,
              offset=.61+7.82*i,attack=.23,release=.19,lo=390,hi=10700)
    # Roof plant. Six blades at the two edges of the speed range. The
    # blade-passing fundamental stays below the chosen playback passband.
    t=tvec(5.48)
    for side,rpm in [(-1,238.),(1,258.)]:
        root=6*rpm/60
        rotor=air(t,42,147)*(.74+.06*osc(t,root))
        rotor+=sum(osc(t,root*j,RNG.normal())*.52/j**.45 for j in [2,3,5])
        s.add('Cooling tower',start-.23,shape(rotor,.41,.38),-39.6,(side*.34,side*.34+.13),'yard')
    # Keep wet pavement transients attached to the actual impact frames.
    # Jitter below a shutter interval de-correlates otherwise simultaneous
    # impacts within a single group. Include acoustic propagation delay.
    left,right=np.zeros((2,F*6))
    for frame,distance,pan in crowns():
        time=(frame-1)/FPS+RNG.uniform(-.017,.017)+distance/343
        sound=unit(drop(RNG.uniform(.74,1.33)))*RNG.uniform(.41,1.11)/(1+distance*.32)
        put(left,time,sound,np.sqrt(.5-.46*pan))
        put(right,time,sound,np.sqrt(.5+.46*pan))
    for side,x in [(-1,left),(1,right)]:
        s.add('Puddle crowns',start,shape(x[:round(5.055*F)],.061,.128),-41.9,.89*side)
    # Rain striking the nearby apron and guard, independent of the pools.
    for side in [-1,1]:
        layer=np.zeros(5*F)
        for time in RNG.uniform(0,5,945):
            put(layer,time,drop(RNG.uniform(.69,1.45)),10**RNG.uniform(-1.2,0))
        s.add('Service road spray',start,shape(layer,.133,.125),-42.8,side*.57)

