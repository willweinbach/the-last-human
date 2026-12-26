"""Pulled-back wet hair, including the smaller strands between damp locks.

The scalp is its own volume. Curves follow the hairline, crown, occiput and
temple then converge at a low, asymmetric knot. Long flyaways and wisps are
grown along the same path before leaving the bound part of each lock.
"""
import numpy as np
from scipy.interpolate import CubicSpline
from .forms import (PI, TAU, g, ramp, unit, xyz, metric, through, patch, sphere, tube, fibers,
                    pebble)
from .pattern import profile
from .anatomy import face_space, head_point

sin,cos,seq = np.sin,np.cos,np.linspace

# The outer shell is wider and sits behind the crest of the skull. The
# gathered volume tapers to the nape as the wet hair is pulled back.
_cap = profile([
    [  5.0,  1.1, -15.0,  1.6],
    [  6.5, 12.1, -15.0, 17.9],
    [ 10.0, 22.2, -14.8, 35.4],
    [ 15.0, 35.2, -14.7, 51.4],
    [ 23.0, 48.2, -14.1, 72.9],
    [ 39.0, 68.1, -13.1, 96.6],
    [ 56.0, 84.4, -11.3,117.8],
    [ 77.0,100.1, -10.5,138.3],
    [101.0,111.2, -10.3,151.7],
    [128.0,118.1, -10.6,160.1],
    [149.0,119.8, -10.9,162.5],
    [174.0,120.4, -11.2,159.6],
    [203.0,118.9, -13.2,157.2],
    [222.0,113.4, -15.8,150.8],
    [244.0,107.2, -21.6,143.2],
    [270.0, 92.6, -32.9,126.3],
    [291.0, 84.1, -36.2,114.6],
    [307.0, 73.8, -37.1, 93.3],
])
_limit = profile([
    [0.,258.],[.287,271.],[.644,281.],[.855,281.3],[1.037,267.],
    [1.16,242.],[1.281,207.],[1.362,186.],[1.461,172.],
    [1.593,166.8],[1.71,176.21],[1.803,191.3],[1.876,196.2],
    [1.991,181.],[2.136,167.2],[2.202,144.1],[2.328,124.1],
    [2.471,101.6],[2.729,88.3],[2.914,83.4],[PI,77.6],
])


def limit(t):
    return _limit(np.minimum(abs(t),PI))[...,0] + 1.71*sin(12.*t)+1.21*sin(19.*t)+.93*cos(32.*t)+.691*sin(53.*t)


def cap(t,v,lift=0.):
    t,v,lift = np.broadcast_arrays(t,v,lift)
    v = np.clip(v,5.01,306.)
    rx,q0,rq = np.moveaxis(_cap(v),-1,0)
    crown=g((v-19.4)/22.3)*ramp((v-4.)/14.)
    rx+=6.17*crown
    rq+=8.76*crown
    wave = (1.1*cos(15*t-.046*v) + .84*sin(.08*v+8.3*t) + .41*sin(.32*v+6.91*t)
            + .51*sin(32*t+2.49*cos(6.2*t + .082*v)))
    h = (wave+lift) * ramp((v-4.)/29.)
    x = sin(t)*(rx+h)
    # The pinned-back crown retains more volume over the occiput than
    # over the temple. Keep this offset below the root line at the brow.
    fullness=(22.15*g((v-35.)/47.)+8.44*g((v-104.)/87.))*ramp((v-4.)/14.)
    q = q0 - cos(t)*(rq+h)-fullness*(.071+.932*ramp((cos(t)+.185)/1.042))
    x += .144*fullness*sin(t)
    p = face_space(x,v-lift*g((v-5.)/22.),q)
    edge = ramp((v-limit(t)+23.16)/26.8)*ramp((abs(t)-.76)/.48)
    if np.any(edge):
        target = head_point(t,np.clip(v,25.,289.),lift-2.81)
        p += (target-p)*edge[...,None]
    return p


def hairline(a,r):
    tt = seq(-PI,PI,291)
    z = seq(0.,1.,124)
    def shell(t,l):
        v = 5.01 + (limit(t)-5.01)*l
        return cap(t,v)
    def tex(t,l):
        v = 5.01 + (limit(t)-5.01)*l
        q = 1.33*v + 61.*cos(t) - 16.*sin(2.7*t)
        return metric(t*149.,q)
    patch('Hair   /   gathered base',shell,tt,z,a.cap,r.skull,uv=tex,closed=True)
    # Fold the lower edge beneath the occiput. It disappears into the neck.
    def binding(t,l):
        v = limit(t)
        p = cap(t,v)
        end = xyz(531.+21.*sin(t), v-9.71, 12.-24.*cos(t))
        return p+(end-p)*l[...,None]
    patch('Hair   /   nape',binding,tt,seq(0.,1.,22),a.cap,r.skull,uv=tex,closed=True)


def sample_roots(rng, group, side, num, density, n):
    """Return strand matrices with correlated per-lock parameters."""
    knots = np.array([0.,.132,.36,.58,.773,1.])
    theta0 = dict(nape=(.451,1.42), temple=(1.34,2.269), crown=(2.214,3.171))[group]
    u = (np.arange(num)+.5+rng.uniform(-.26,.26,num))/num
    t0 = theta0[0] + (theta0[1]-theta0[0])*u
    v0 = limit(side*t0) - rng.uniform(-2.,7.,num)
    jitter = rng.uniform(-1.,1.,num)
    fall = rng.uniform(-1.,1.,num)
    if group == 'nape':
        ts = [t0, t0*.919, t0*.763, t0*.586, t0*.429, .12+.24*u]
        vs = [v0, v0-6.8-9*jitter,
              268.-95.*u**3.21+9.*jitter,
              249.-67.*u**2.3+7.*fall,
              238.-29.*u+7.*fall,
              236.+18.*(1.-u)+3.1*jitter]
    elif group == 'temple':
        ts = [t0,t0-.083,t0*.793,t0*.61,.61+.22*u,.173+.024*jitter]
        vs = [v0, v0-11.-4.92*jitter,
              175.1-55.*u**2.1+9.*jitter,
              193.4-46.*u**1.5+7.1*fall,
              212.4-32.*u+6.3*fall,228.-7.*u+3.1*jitter]
    else:
        ts = [t0,t0*.958,1.78+.482*u,1.43-.61*u,.731-.438*u,.187-.116*u]
        vs = [v0, v0-25.-7.*jitter,
              106.-84.*u+11.4*jitter*(1.-u),
              128.-80.*u+5.1*fall,
              156.-29.*u+9*fall,
              214.+6.*jitter]
    # Work around the crest on an ellipsoid. Linear azimuth interpolation
    # would comb a visible star through the crown instead of a continuous lock.
    tknots = np.stack(ts,-1)*side
    vknots = np.clip(np.stack(vs,-1),5.08,287.6)
    lo = (vknots-147.) / 143.
    radius = np.sqrt(np.maximum(.001,1.-lo*lo))
    q = xyz(sin(tknots)*radius,lo,-cos(tknots)*radius)
    abscissa = seq(0.,1.,n)
    guide = unit(CubicSpline(knots,q,axis=1,bc_type='natural')(abscissa))
    t = np.arctan2(guide[...,0],-guide[...,2])
    v = 147.+143.*guide[...,1]
    # Roll a damp lock over the neighbouring locks, then draw it tight where
    # the hair tie catches the whole bundle.
    tj, vj = t[:,None,:], v[:,None,:]
    dx = rng.standard_normal((num,density,1))
    dy = rng.standard_normal((num,density,1))
    phase = rng.uniform(0.,TAU,(num,1,1))
    width = rng.uniform(1.36,3.94,(num,1,1))
    phi = abscissa[None,None,:]
    roll = ramp((phi+.061)/.227)*ramp((1.021-phi)/.431)
    frequency = rng.uniform(2.16,4.01,(num,1,1)) * TAU
    theta = tj + width*.0064*dx*(1.-.32*phi) + .016*sin(phase+frequency*phi)*roll
    height = vj + width*dy*(1.-.63*phi) + 3.*sin(phase+frequency*phi)*roll
    height = np.maximum(height,5.14)
    fringe = (rng.random((num,density,1))<.091).astype(float)
    random = rng.uniform(-1.,1.,(num,density,n))*.267
    h = (.6+rng.uniform(1.58,7.65,(num,1,1))*(.65+.36*cos(phase+14.*phi))
         + 1.5*sin(phase+frequency*phi*.65) + .66*dx + random +
         (1.1+6.83*sin(PI*phi)**2)*fringe)
    h *= ramp((phi+.043)/.168)*ramp((1.1-phi)/.272)
    h -= 4.66*(1.-ramp(phi/.093))
    v1 = np.minimum(height,limit(theta)+1.3)
    p = cap(theta,v1,h)
    p[...,1] -= 1.31*g((p[...,1]-8.)/12.)
    # Fan out again inside the binding, behind the base of the knot.
    target = face_space(7.+side*(11.+2.*dx),227.+3.*dy+.39*(v1[:,:,-1:]-213.),-176.+dy*.911)
    p += (target-p)*ramp((phi-.83)/.182)[...,None]
    # Damp clumps are thicker than individual wisps. Maximum radius is
    # around two strands. Flyaway ends have an independent taper.
    thick = rng.uniform(.060,.143,(num,density,1))
    rad = thick*(1.-.34*fringe)*(1.-.23*phi)
    return p.reshape(-1,n,3),rad.reshape(-1,n)


def hair_spray(label, paths, a, skull, count, seed):
    """Small adhering beads on exposed strands and their reflecting edges."""
    rng=np.random.default_rng(seed)
    paths=np.asarray(paths)
    n,k,_=paths.shape
    i=rng.integers(n,size=count)
    j=rng.integers(4,k-4,size=count)
    p=paths[i,j]
    rows=(p[:,2]<-32.)&((p[:,1]<157.)|(p[:,0]<460.))
    i,j,p=i[rows],j[rows],p[rows]
    tangent=unit(paths[i,j+1]-paths[i,j-1])
    side=unit(np.cross(tangent,np.array([.031,-.179,-.965])))
    normal=np.cross(tangent,side)
    rad=.296+1.046*rng.random(len(p))**2.41
    dims=xyz(rad*.824,rad*(1.154+.424*rng.random(len(p))),rad*.773)
    centers=p+normal*(rad*.233)[:,None]
    pebble(label,centers,dims,np.stack([side,tangent,-normal],axis=1),a.water,skull,n=8,k=6)


def cap_hairs(a,r,rng,detail):
    for side in [-1.,1.]:
        for label,counts in [('nape', (34,25)),('temple',(64,27)),('crown',(88,34))]:
            locks, density = counts
            p,rad = sample_roots(rng,label,side,locks,max(5,int(density*detail)),56)
            fibers('Locks   /   '+label,p,rad,a.hair,r.skull)
            if label!='nape':
                rough=p.reshape(locks,-1,56,3)
                clusters('Damp sections   /   '+label,rough[::2,0],a.crest,
                         r.skull,.695 if side>0 else .59,664+int(side))
                hair_spray('Hair   /   rain on '+label,p,a,r.skull,
                           306 if label=='crown' else 121,664+int(side))


def knot_path(u,t,height=0.):
    # The low tie is off centre. Two turns twist around the hidden elastic,
    # one pulled tight against the nape and the other left a little loose.
    cx,cy,cd = 404.3,230.1,-89.
    radius = 45.+3.34*sin(3*t-.371) - 3.96*cos(2*t)
    width = (25.6+3.1*sin(t*5.+2.32)+height)
    k = u+.91*t+.18*sin(5.4*t+u)
    h = radius + width*cos(k)
    dx,dy,dz = h*cos(t), h*sin(t), width*sin(k)
    # The looping volume pitches toward the neck on the right.
    x = cx+1.046*dx-.193*dy+.401*dz
    y = cy+.175*dx+.812*dy-.226*dz
    d = cd-.389*dx-.083*dy+1.286*dz+12.*sin(t-.748)
    return xyz(x,y,d)


def clusters(name, paths, mat, parent, size=1.0, seed=9, core=(516.,147.,-4.)):
    """Clinging ribbons of hair with an oval, twisting section.

    Several hundred individual shafts collapse together when wet. Their
    collective surface catches an anisotropic highlight. Surrounding single
    strands emerge in front of and behind that surface.
    """
    from scipy.ndimage import gaussian_filter1d
    from .forms import geom, grid_faces
    rng=np.random.default_rng(seed)
    paths=np.asarray(paths,float)
    p=gaussian_filter1d(paths,.8,axis=1)
    n,k,_=p.shape
    tangent=unit(np.gradient(p,axis=1))
    normal=unit(p-np.asarray(core))
    ribbon=unit(np.cross(normal,tangent))
    # A near-radial section can reverse the computed normal. Keep the
    # cross-section continuous along the strand.
    dot=(ribbon[:,1:]*ribbon[:,:-1]).sum(axis=-1)
    ribbon[:,1:]*=np.cumprod(np.where(dot<0.,-1.,1.),axis=1)[...,None]
    nrm=np.cross(tangent,ribbon)
    s=seq(0.,1.,k)[None,:]
    length=np.linalg.norm(np.diff(p,axis=1),axis=-1)
    length=np.c_[np.zeros(n),np.cumsum(length,axis=1)]
    r0=rng.uniform(0.,TAU,(n,1))
    r1=rng.uniform(0.,TAU,(n,1))
    alpha=.346*sin(r0+length*.035)+.314*cos(r1+length*.057)
    texture=1.+.128*cos(length*.106+r1)+.095*sin(length*.074+r0)
    radius=(size*rng.uniform(.51,1.49,(n,1))*texture*
            (.154+.846*sin(PI*s)**.56))
    w=(.61+.111*cos(r1+length*.042))*radius
    axis1=ribbon*cos(alpha)[...,None]+nrm*sin(alpha)[...,None]
    axis2=nrm*cos(alpha)[...,None]-ribbon*sin(alpha)[...,None]
    nu=8
    theta=seq(0.,TAU,nu+1)[None,:,None]
    pts=p[:,None]+(radius[:,None]*cos(theta[:,:-1]))[...,None]*axis1[:,None]
    pts+=(w[:,None]*sin(theta[:,:-1]))[...,None]*axis2[:,None]
    faces=grid_faces(nu,k,n,True,True)
    u=length[:,None]+rng.uniform(0,127.,(n,1,1))
    v=theta+.42*alpha[:,None]+rng.uniform(0.,127.,(n,1,1))
    uv=metric(v,u).reshape(-1,2)[grid_faces(nu+1,k,n,False,True)]
    geom(name,pts,faces,mat,parent,uv)


def knot(a,r,rng,detail):
    skull = r.skull
    sphere('Low chignon   /   body',np.array([406.,229.,-74.]),[56.,48.,46.],a.lock,skull,n=54,k=32)
    # Cover the core in roped sections in between which smaller strands
    # catch the overhead light.
    for i in range(11):
        t = seq(-PI,PI,98)
        u = i*TAU/11.+.46*cos(t*1.2+1.22*i)+.23*sin(3.*t+i)
        p = knot_path(u,t,-7.5)
        tube('Bun   /   inner fold',p,8.1+1.23*sin(3*t+.32*i),a.lock,skull,n=10)
    n = 94
    count = 109
    density = max(8,int(34*detail))
    a0 = rng.uniform(-PI,PI,(count,1,1))
    u0 = rng.uniform(-PI,PI,(count,1,1))
    phi = seq(0.,1.,n)[None,None,:]
    env = sin(PI*phi)**.721
    t = a0+phi*rng.uniform(3.71,6.9,(count,1,1))
    t = t + rng.normal(0.,.041,(count,density,1))
    u = u0+rng.normal(0.,.112,(count,density,1))
    u = (u+.51*sin(t*1.48+u0)+.19*sin(4.*t+u0) +
         rng.uniform(-1.36,1.96,(count,1,1))*phi)
    wisps = (rng.random((count,density,1)) < .053)
    h = (-9.46 + (8.1+rng.uniform(-3.,5.6,(count,1,1))+2.5*cos(t*3.67+u0))*env +
         rng.normal(.0,.87,(count,density,1))+wisps*(3.+14.*env)+rng.normal(0.,.175,t.shape))
    p = knot_path(u,t,h)
    rad = rng.uniform(.061,.134,(count,density,1)) * (.93+.16*env)*(1.-.37*wisps)
    fibers('Knot   /   wet individual fibres',p.reshape(-1,n,3),rad.reshape(-1,n),a.hair,skull)
    clusters('Coiled wet sections',p[::2,0],a.crest,skull,.835,481,(406.,228.,-73.))
    hair_spray('Knot   /   beads',p[:,0],a,skull,107,191)
    # Directional sections cut across the centre and prevent a circular bore.
    for i in range(14):
        theta = rng.uniform(-PI,PI)
        bend = rng.uniform(-13.,15.)
        strand = max(8,int(45*detail))
        n = 62
        phi = seq(0.,1.,n)[None,:]
        t = (phi-.5)*PI
        off = rng.normal(0.,1.72,(strand,1))
        x = 409.+(51.+off)*sin(t)*cos(theta)+bend*sin(theta)*cos(t)
        y = 225.+(44.+off)*sin(t)*sin(theta)-bend*cos(theta)*cos(t)
        d = -83.-(57.+off)*cos(t)+4.67*sin(3.65*t+theta)+.125*off
        p = xyz(x,y,d)+rng.normal(0.,.387,(strand,n,3))
        rad = rng.uniform(.057,.116,(strand,1))*(1.-.77*phi**4)
        fibers('Knot   /   binding',p,rad,a.hair,skull)


def escape(a,r,rng,detail):
    skull = r.skull
    # Loose strands fan off the bun. These project through the brighter
    # practical, retaining an irregular silhouette down to single fibres.
    paths = []
    lengths = []
    n = 55
    for i in range(int(93*detail)+34):
        t = rng.uniform(.7,4.85)
        local = t+np.linspace(0.,rng.uniform(.5,1.163),n)
        phase = seq(0.,1.,n)
        lift = rng.uniform(4.,27.85)*sin(phase*PI)**1.85
        drift = sin(phase*PI*.55)
        d = knot_path(rng.uniform(-PI,PI),local,lift-2.)
        d[:,0] += rng.uniform(-12.,7.)*drift+1.86*sin(phase*17.+t)
        d[:,1] += rng.uniform(0.,32.)*phase**1.4
        d[:,2] += rng.uniform(-8.,5.)*drift
        paths.append(d)
        lengths.append(rng.uniform(.039,.069)*(1.-.847*phase**1.86))
    fibers('Knot   /   flyaways',paths,lengths,a.fuzz,skull)
    paths, radii = [],[]
    p = seq(0.,1.,61)
    for side in [-1.,1.]:
        roots = max(51,int(detail*151))
        for i in range(roots):
            t0 = side*rng.uniform(.28,3.)
            t = t0+(.41+.61*rng.random())*p
            v0 = rng.uniform(11., min(210.,limit(t0)))
            v = np.clip(v0+(.45+sin(2.4*p+t0))*rng.uniform(-13.,15.)+
                        rng.uniform(-46.,51.)*p,5.,limit(t))
            k = rng.uniform(2.6,12.7)*sin(PI*p)**1.46-.35
            stray = cap(t,v,k)+rng.normal(0.,.25,(61,3))
            paths.append(stray)
            radii.append(rng.uniform(.049,.085)*(1.-.88*p**3))
    fibers('Crown   /   flyaways',paths,radii,a.hair,skull)


def tendrils(a,r,rng,detail):
    # Damp strands escape at the temple and stay just outside the orbital rim.
    # The two near the face have laid against the skin on the way in.
    locks = [
        (3,.766,[[642.,83.,54.],[661.,107.,81.],[675.,142.,84.],[681.,169.,89.],
                   [685.,196.,87.],[674.,222.,64.],[656.,240.,28.],[641.,256.,-12.],[639.,270.,-21.]]),
        (3,.554,[[647.,92.,58.],[669.,130.,71.],[671.,173.,72.],[655.,216.,20.],
                  [641.,238.,-13.],[632.,259.,-31.],[633.,272.,-26.]]),
        (13,1.4,[[595.,95.,-36.],[625.,138.,-31.],[644.,174.,-22.],[640.,202.,-27.],
                  [617.,214.,-58.],[607.,209.,-73.]]),
        (17,2.35,[[559.,124.,-63.],[596.,141.,-58.],[613.,155.,-55.],[625.,172.,-45.],
                   [633.,204.,-45.],[646.,201.,-29.],[649.,189.,-21.]]),
        (2,.935,[[625.,86.,65.],[652.,92.,85.],[671.,116.,86.],[684.,151.,97.],
                  [687.,184.,116.],[680.,201.,131.]]),
        (18,1.49,[[438.,197.,-96.],[405.,211.,-132.],[373.,247.,-112.],[352.,268.,-83.],
                   [348.,294.,-89.],[356.,316.,-84.],[344.,336.,-91.]]),
        (19,1.82,[[460.,217.,-112.],[428.,264.,-129.],[416.,283.,-119.],[416.,309.,-154.],
                   [423.,334.,-166.],[419.,359.,-173.]]),
        (5,1.441,[[394.,174.,-66.],[355.,203.,-66.],[323.,224.,-52.],[306.,262.,-42.],
                   [317.,289.,-45.],[332.,301.,-37.]]),
        (14,1.71,[[441.,206.,-81.],[471.,205.,-94.],[484.,226.,-104.],[495.,258.,-103.],
                   [487.,280.,-119.],[465.,303.,-161.],[461.,317.,-158.]])
    ]
    locks.extend([
        (17,1.86,[[406.,187.,-87.],[377.,174.,-77.],[355.,180.,-64.],
                   [341.,204.,-63.],[342.,231.,-74.],[361.,251.,-89.],[392.,274.,-86.]]),
        (13,1.48,[[399.,176.,-79.],[375.,169.,-88.],[350.,182.,-74.],
                   [328.,212.,-69.],[321.,240.,-71.],[324.,272.,-79.],[335.,304.,-86.]]),
        (11,1.69,[[438.,181.,-102.],[416.,164.,-91.],[381.,172.,-99.],
                   [371.,201.,-104.],[375.,235.,-126.],[410.,271.,-131.]]),
        (9,1.38,[[391.,178.,-79.],[362.,208.,-90.],[342.,246.,-78.],
                  [341.,279.,-78.],[334.,306.,-62.],[336.,330.,-54.]])
    ])
    for j,(base,sd,ctrl) in enumerate(locks):
        n = 77
        count = int(base*detail)+4
        ref = through(ctrl,n)
        paths, radii = [],[]
        u = seq(0.,1.,n)
        for k in range(count):
            phase = rng.uniform(0.,TAU)
            off = rng.normal(0.,sd,(3,)) * (1.16 if k%5==0 else .63)
            off = off + rng.normal(0.,.231,(n,3))
            off[:,0] += .82*sin(phase+u*(11.+2.44*j)) + 1.53*u*sin(u*8.+phase)
            off[:,1] += rng.uniform(-5.8,3.)*u
            off[:,2] += 1.61*cos(u*12.+phase)
            paths.append(ref+off)
            radii.append(rng.uniform(.048,.096)*(1.-.92*u**3.73))
        if j>=5:
            paths.append(ref)
            radii.append(rng.uniform(.324,.571)*(1.-.967*u**1.76))
        fibers('Tendril   /   '+str(j+1),paths,radii,a.fuzz,r.skull)

    n=50
    u=seq(0.,1.,n)
    roots=max(13,int(detail*81))
    paths,radii=[],[]
    for _ in range(roots):
        t = rng.uniform(1.071,1.423)
        y = rng.uniform(202.,234.)
        v = y+u*rng.uniform(28.,64.)
        spiral = rng.uniform(7.,17.)
        path = cap(t+.077*sin(u*spiral),v,rng.uniform(.4,3.7))
        # Loose nape curls end on the visible side of the neck.
        path[:,0] += 4.1*sin(spiral*u+.261)+4.7*u
        path[:,1] += 2.68*cos(spiral*u)
        path[:,2] -= .46+12.7*u
        paths.append(path)
        radii.append(rng.uniform(.04,.092)*(1.-.85*u*u))
    fibers('Nape   /   damp wisps',paths,radii,a.hair,r.skull)


def arrange(a,r,detail=1.):
    rng=np.random.default_rng(10031)
    hairline(a,r)
    cap_hairs(a,r,rng,detail)
    knot(a,r,rng,detail)
    escape(a,r,rng,detail)
    tendrils(a,r,rng,detail)
