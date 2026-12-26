"""Deterministic storm trajectories and closed droplet sections, in metres."""
from math import sin
import numpy as np

POPULATIONS=(
    (7.46,2.06,.0025,11.7,-31.3,28,27,11,18500),
    (8.03,2.41,.0031,1.4,-13,53,17.9,15,23600),
    (7.78,1.88,.0024,2.5,-6.1,39,4.4,12,16100),
    (8.35,1.93,.0033,6.4,-19.1,62,28,18,20900),
)
SCALE=.603
HALF=3.2

def shift(i,frame):
    speed,wind=POPULATIONS[i][:2]
    t=(frame-1)/24
    return wind*t+.14*sin(2.34*t+i*.31),.24*t,-speed*t

def populations(amount=1.):
    """The seed is stable across render jobs and camera positions."""
    rng=np.random.default_rng(321697)
    for j,(speed,wind,radius,x,y,w,d,h,count) in enumerate(POPULATIONS):
        n=int(count*amount)
        if not n:continue
        span=5.25
        centers=rng.random((n,3))*np.array([w,d,h+speed*span])+np.array([x-w/2-wind*span*.55,y-d/2,0])
        sizes=rng.uniform(.55,1.13,n)*radius*SCALE
        yield j,centers,sizes

def section(j):
    speed,wind=POPULATIONS[j][:2]
    drift=np.array([wind,.24,-speed])
    drift/=np.linalg.norm(drift)
    right=np.cross(drift,[0.,1.,0.])
    right/=np.linalg.norm(right)
    side=np.cross(drift,right)
    # The windward sheet has a fuller leading shoulder and a rounded cap.
    # All populations have the same short exposure envelope. Shape and
    # placement are independent of lens distance and screen coordinates.
    if j==0:
        rim=(right,side,-right,-side)
        shape=np.array([drift*HALF]+[drift*2.55+axis*.95 for axis in rim]+
                       [axis-drift*2.16 for axis in rim]+[-drift*HALF])
        tri=[]
        for k in range(4):
            a=1+k
            b=1+(k+1)%4
            tri.extend(((0,a,b),(a,a+4,b+4),(a,b+4,b),(9,b+4,a+4)))
    else:
        shape=np.array([drift*HALF,right,side,-right,-side,-drift*HALF])
        tri=[(0,1,2),(0,2,3),(0,3,4),(0,4,1),(5,2,1),(5,3,2),(5,4,3),(5,1,4)]
    return shape,np.array(tri,dtype=np.int32)

def unpack(j,centers,sizes):
    shape,tri=section(j)
    vertices=(centers[:,None,:]+shape[None,:,:]*sizes[:,None,None]).astype(np.float32).reshape(-1,3)
    faces=(np.arange(len(centers),dtype=np.int32)[:,None,None]*len(shape)+tri[None,:,:]).reshape(-1,3)
    return vertices,faces

