"""Shoulder radio built from two shells, insert, side controls, clip and cord.

The webbing uses contact constraints sampled on the draped jacket. It runs
over a three-bar adjuster and into a bound pouch behind the operator's hip.
"""
import numpy as np
from scipy.interpolate import RegularGridInterpolator
from scipy.ndimage import gaussian_filter, minimum_filter
from .forms import (X, V, D, PI, TAU, xyz, g, groove, ramp, unit, through, grid, tube, stitch, ring,
                    slab, patch, metric, fibers, group, pebble, axis)
from .relief import textile
from .pattern import back_point, profile

sin,cos,seq = np.sin,np.cos,np.linspace


def rounded(w,h,r=2.,pieces=9):
    """Clockwise perimeter of a pressed flange or moulded shell."""
    rows=[]
    for i,(x,y) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
        t = seq(PI*.5*i,PI*.5*(i+1),pieces)
        rows.append(np.stack([(w*.5-r)*x+r*cos(t),(h*.5-r)*y+r*sin(t)],-1))
    return np.concatenate(rows)


def casing(name, anchor, rings, mat, ob, axes=(X,V,D), close=True):
    limits = list(rings)
    if close:
        z,w,h,r = limits[0]
        z1,w1,h1,r1 = limits[-1]
        limits = [(z,w*.93,h*.93,r*.92),(z,w,h,r)] + list(rings[1:]) + [(z1,w1*.94,h1*.94,r1*.91)]
        limits = [(z,.045,.046,.0141)]+limits+[(z1,.045,.046,.014)]
    p = []
    for z,w,h,r in limits:
        xy = rounded(w,h,r)
        p.append(xyz(xy[:,0],xy[:,1],z))
    vert = np.stack(p,axis=1) @ np.array(axes)+anchor
    return grid(name,vert,mat,ob,closed=True,flip=True)


def microphone(a,r):
    # The spring clip grips the outer edge of the right epaulette. Surface
    # coordinates are local to the latch, with Y projecting toward the chest.
    center = np.array([688.,452.,-139.])
    shell = group('Shoulder radio   /   sprung bracket',r.upper,center)
    r.radio = shell
    at = lambda x,y,z: center+np.array([x,y,z])
    casing('Radio   /   impact jacket',center,
           [(-17.,76.,69.,15.),(-15.,80.,74.,17.),(-9.,83.,75.,18.),
            (1.,84.,76.,18.),(4.,82.,75.,17.),(18.,80.,73.,16.),
            (21.,76.,69.,16.)],a.rubber,shell)
    casing('Radio   /   acoustic gasket',center,
           [(-18.6,74.,67.,13.),(-18.1,76.,68.,14.),(-16.3,77.,70.,14.)],a.blacksteel,shell)
    casing('Radio   /   grille carrier',center,
           [(-20.,67.,58.,10.),(-19.,73.,66.,13.),(-17.2,74.,67.,13.)],a.faceplate,shell)
    casing('Radio   /   driver screen',at(0.,-.35,-20.),
           [(-1.51,50.,38.,5.),(-1.11,51.,39.,5.75),(1.,51.8,40.,5.91)],a.screen,shell)
    # Actual narrow slats with deep shadowed slots. End rolls are separate.
    for i in range(5):
        y = 16.37-8.04*i
        w = 50.71-(3.3 if i in [0,4] else .0)
        casing('Radio   /   acoustic slat',at(0.,y,-21.),
               [(-4.2,w-1.6,2.16,1.02),(-3.31,w,3.1,1.51),(-.28,w+.27,4.34,2.01)],a.poly,shell)
    for x in [-25.17,25.17]:
        for y in [-22.92,22.92]:
            site = at(x,y,-19.81)
            ring('Radio   /   screw seat',site,-D,
                 [(0.,3.96),(.36,3.83),(.58,3.94),(.81,3.66),(.89,.01)],a.rubber,shell,n=17)
            ring('Radio   /   screw head',site,-D,
                 [(.75,2.11),(1.09,2.1),(1.26,1.65),(1.34,.04)],a.blacksteel,shell,n=17)
            for j in [0,1]:
                slab('Cross recess',site-D*1.4,([.69,2.79,.19] if j else [2.81,.72,.19]),
                     a.screen,shell,bevel=.081,segments=1)
    # Tiny acoustic inlet, skirt and press-to-talk bar.
    for j in [-1,0,1]:
        ring('Radio   /   inlet',at(j*3.7,24.,-20.),-D,[(0.,1.),(.25,1.),(.31,.01)],a.screen,shell,n=12)
    for sign in [-1.,1.]:
        p = at(37.17*sign,-9.,-2.5)
        ring('Radio   /   pivot',p,X*sign,
             [(-1.3,12.2),(1.,13.2),(5.,12.7),(7.,10.8),(7.53,.05)],a.blacksteel,shell,n=26)
        ring('Radio   /   side key',p,X*sign,
             [(7.25,10.15),(9.1,9.8),(10.4,8.),(10.71,.01)],a.poly,shell,n=28)
        for j in range(4):
            slab('Radio   /   push texture',p+X*(10.66*sign)+V*(j*3.-4.5),
                 [1.31,1.71,12.3],a.rubber,shell,bevel=.53,segments=2)
    # Two tactile knobs with rubber ribs and dim witness points.
    for xx,height in [(-15.8,19.8),(16.6,16.1)]:
        p = at(xx,-34.,-2.)
        ring('Rotary   /   ferrule',p,-V,
             [(0.,14.3),(3.9,14.19),(4.2,13.1),(5.41,11.6)],a.blacksteel,shell)
        ring('Rotary   /   knob',p,-V,
             [(4.,11.21),(5.,12.2),(height-1.62,11.42),(height,10.81),(height+.17,.02)],a.rubber,shell)
        for i in range(27):
            th = i*TAU/27.
            n = X*cos(th)+D*sin(th)
            tube('Rotary   /   grip',
                 [p-6.*V+12.14*n,p-(height-2.)*V+11.6*n],.53,a.poly,shell,n=5)
        slab('Rotary   /   detent',p-V*(height+.31)+D*5.4,[1.96,.45,5.7],a.blacksteel,shell,.14,2)
    # Spring hinge and loop seen between the rear shell and the shoulder.
    q = at(0.,-.74,23.)
    slab('Clip   /   spring',q,[31.,54.,4.],a.blacksteel,shell,1.76,3)
    ring('Clip   /   pivot',q+V*4.1+D*6.63,X,[(-21.,5.14),(-18.,6.1),(18.,6.1),(21.,5.)],
         a.blacksteel,shell,n=16)
    slab('Clip   /   tongue',q+D*9.6-V*1.1,[26.,58.,4.1],a.poly,shell,1.89,2)
    slab('Clip   /   grip',q+D*13.-V*22.1,[25.,12.,8.],a.rubber,shell,1.7,3)
    # Cable boot and encapsulated strain relief.
    p = at(.8,36.1,-1.18)
    ring('Pigtail   /   boot',p,V,
         [(-1.,10.),(.46,11.3),(2.,11.41),(4.,9.46),(9.8,8.79),(11.,6.68),(20.,5.9),
          (24.21,5.34),(24.8,3.66)],a.flex,shell)
    for j in range(3):
        rad = 7.8-.42*j
        ring('Pigtail   /   rib',p+V*(9.4+4.51*j),V,
             [(0.,rad*.86),(.3,rad),(1.48,rad),(2.24,rad*.841)],a.poly,shell,n=19)
    # Camera-side roll, slight pitch against the yoke and yaw at the clip.
    shell.rotation_euler = (-.435,.104,.275)
    rot = np.array(shell.rotation_euler.to_matrix())
    # Convert Blender rotation to the pattern plane.
    def swung(point):
        x,y,z = rot @ axis(np.asarray(point)-center)
        return center + np.array([x,-z,y])
    lead = swung(p+V*21.)
    # From the mounting cleat to the radio pack below the right sleeve.
    # Build a helix around a curved heavy cable path, not a spring in air.
    controls = [lead,lead+[1.2,11.96,-4.48],[704.,544.,-177.],[717.,586.,-186.],
                [736.,632.,-169.],[748.,665.,-151.],[754.,691.,-129.],[759.,714.,-88.]]
    n = 361
    spine = through(controls,n,even=True)
    tg = unit(np.gradient(spine,axis=0))
    A = unit(np.cross(tg,-D))
    B = unit(np.cross(tg,A))
    u = seq(0.,1.,n)
    theta = u*TAU*24.12
    rise = 8.37*ramp((u-.022)/.059)*ramp((1.-u)/.091)
    knots = spine+rise[:,None]*(A*cos(theta)[:,None]+B*sin(theta)[:,None])
    tube('Radio   /   coiled lead',knots,3.51,a.flex,r.upper,n=11)
    tail = through([knots[-1],[758.,722.,-64.],[754.,751.,-37.],[744.,786.,3.],
                    [736.,807.,34.],[726.,828.,48.]],64)
    tube('Radio   /   side return',tail,3.61,a.flex,r.upper,n=9)
    # Beaded rain remains in the lip of the thermoplastic face.
    rng = np.random.default_rng(233)
    centers=[]; scales=[]
    for _ in range(39):
        x = rng.uniform(-31.,31.)
        y = rng.uniform(-27.5,27.5)
        if abs(y)<20. and abs(x)<26.:
            continue
        rad = rng.uniform(.32,1.19)
        centers.append(at(x,y,-20.1))
        scales.append([rad,rad*1.23,rad*.76])
    pebble('Radio   /   retained drops',centers,scales,np.eye(3),a.water,shell)


def strap_surface(mat):
    """Conform a strip to the outfit without imprinting every surface wrinkle."""
    uu = seq(-26.,26.,35)
    vv = seq(396.,1049.,347)
    u,v = np.meshgrid(uu,vv,indexing='ij')
    x = 373.+.553*(v-409.)+.862*u+1.83*sin(v*.02)
    y = v-.493*u
    support = back_point(x,y,5.5)[...,2]
    # Smooth along the length to model tension, allow support at raised zones.
    floor = minimum_filter(support,size=(3,7),mode='nearest')
    d = np.minimum(gaussian_filter(floor,(2.,6.1)),support-1.13)
    d = gaussian_filter(d,(1.2,1.9))
    # The return side runs up under the epaulette and the lower end disappears
    # under the pouch binding. Give the adjuster a short folded return.
    d += 38.*ramp((442.-v)/47.)
    lower = ramp((v-938.)/94.)
    d = (1.-lower)*d + lower*(-147.-.747*(v-1015.)+.16*u)
    d += 15.8*ramp((v-1009.)/22.)
    d -= 8.43*g((v-705.)/13.4) + 2.1*g((v-688.)/4.6) + 2.2*g((v-724.)/4.7)
    d -= .51*cos(u*.084)+1.23*groove((abs(u)-22.)/1.8)
    d -= (.28*u+7.42)*g((v-867.)/81.)
    interpolator = RegularGridInterpolator((uu,vv),xyz(x,y,d))
    def surface(w,s,lift=0.):
        m,n = np.broadcast_arrays(w,s)
        p = interpolator((m,n))
        p[...,2] -= lift+.67*textile(mat,metric(m,n*1.14))
        return p
    return surface


def webbing(a,r):
    fn = strap_surface(a.belt)
    ob = r.upper
    u = seq(-25.4,25.4,59)
    v = seq(396.,1033.,616)
    patch('Radio bag   /   load-bearing strap',fn,u,v,a.belt,ob,
          uv=lambda u,v:metric(u,v*1.14),wall=2.9,bevel=.67,segments=2)
    for sign in [-1.,1.]:
        tube('Strap   /   bound selvedge',fn(25.19*sign,v,-.83),1.27,a.edge,ob,n=8)
        stitch('Strap   /   lockstitch',fn(22.14*sign,v,.32),a.thread,ob,
               pitch=3.84,radius=.334)
    # Model the weave under the glancing red reflection. This layer is thin
    # yarn caught at the margins, each crossover sinking below the ground.
    # The two margins have a tighter sett than the central warp. A loose
    # thread projects here and there where the adjuster has rubbed the edge.
    warp=np.r_[seq(-24.09,-20.6,5),seq(-19.2,19.2,26),seq(20.6,24.09,5)]
    run=seq(398.,1031.,977)
    line=fn(warp[:,None],run[None,:],.098)
    alt=np.where(np.arange(len(warp))%2==1,1.,-1.)
    line[...,2]+=.239*cos(run*1.819)[None]*alt[:,None]
    fibers('Webbing   /   warp yarns',line,.24,a.mark,ob)
    width=seq(-24.44,24.44,97)
    cross=seq(399.,1031.,362)
    weft=fn(width[None,:],cross[:,None],.031)
    weft[...,2]-=.174*cos(width*2.11)[None]*np.where(np.arange(len(cross))%2==1,1.,-1.)[:,None]
    fibers('Webbing   /   weft yarns',weft,.221,a.mark,ob)
    loose=[]
    rng=np.random.default_rng(8931)
    for _ in range(127):
        vv=rng.uniform(413.,1013.)
        uu=rng.choice([-1.,1.])*rng.uniform(20.91,24.5)
        l=seq(0.,1.,9)
        stray=fn(uu+.521*sin(l*4.783),vv+l*rng.uniform(2.6,8.2),.242+1.71*sin(PI*l))
        loose.append(stray)
    fibers('Webbing   /   frayed edge',loose,.131,a.thread,ob)
    for j in range(3):
        stitch('Binding   /   bar-tack',fn(u,1000.+j*2.34,.43),
               a.thread,ob,pitch=1.41,radius=.404)

    center = fn(.0,705.,-2.18)
    ex = unit(fn(21.,705.)-fn(-21.,705.))
    ey = unit(fn(.0,724.)-fn(.0,684.))
    ez = unit(np.cross(ex,ey))
    ey = np.cross(ez,ex)
    axis3 = [ex,ey,ez]
    p = rounded(55.4,41.1,4.48,8)
    frame = center + p[:,0:1]*ex + p[:,1:2]*ey - 3.1*ez
    # Long flat adjuster rails, rounded at all four corners.
    tube('Adjuster   /   frame',frame,3.44,a.blacksteel,ob,n=12,closed=True,
         width=4.36,profile=.63,normal=ez)
    slab('Adjuster   /   centre bar',center+ez*3.11,[55.,10.7,6.5],
         a.blacksteel,ob,bevel=2.68,axes=axis3)
    patch('Adjuster   /   rolled return',lambda u,v:fn(u,v,2.31*g((v-704.)/10.61)),
          seq(-22.41,22.41,28),seq(691.4,718.3,25),a.belt,ob,
          uv=lambda u,v:metric(u,v*1.114),wall=2.29,bevel=.68)
    for y in [692.,716.]:
        stitch('Adjuster   /   fold stitching',fn(seq(-21.,21.,37),y,1.24),
               a.thread,ob,pitch=2.61,radius=.267)


# Width and depth of a tapered, densely packed, semi-rigid equipment pouch.
_pack = profile([
    [971.,706.,13., 8.,-86.],
    [993.,711.,34.,16.,-109.],
    [1022.,718.,43.,23.,-139.],
    [1082.,732.,48.,29.,-165.],
    [1142.,748.,49.,34.,-181.],
    [1196.,765.,52.,33.,-184.],
    [1238.,777.,55.,33.,-172.],
    [1272.,786.,51.,28.,-155.],
    [1291.,802.,33.,23.,-119.],
    [1298.,804.,18.,10.,-104.]
])


def bag(t,v,h=0.):
    x,r,b,z = np.moveaxis(_pack(v),-1,0)
    q = 1.63*sin(5*t+v*.036)+1.27*sin(4*t-v*.041)+groove((v-1152.+20.*sin(t))/9.)
    q -= 3.17*groove((v-1068.+28.*sin(t-.77))/16.)+1.24*cos(14*t+.0042*v)
    q += 4.24*groove((v-1196.+28.*sin(t+.72))/11.2)+2.4*groove((v-1244.+12.1*t)/13.)+h
    a = np.sign(sin(t))*np.abs(sin(t))**.655
    c = np.sign(cos(t))*np.abs(cos(t))**.656
    return xyz(x+(r+q)*a,v+4.7*sin(t),z-(b+q)*c+31.*sin(t))


def pouch(a,r):
    ob=r.upper
    def textile_uv(t,v):
        return metric(51.1*t,v*.992)
    def cover(t,v,h=0.):
        return bag(t,v,h+.64*textile(a.pouch,textile_uv(t,v)))
    patch('Utility pouch   /   shell',cover,seq(-PI,PI,193),seq(971.,1298.,203),
          a.pouch,ob,closed=True,wall=2.5,uv=textile_uv)
    y = seq(1015.,1288.,179)
    for t in [-1.29,.31,1.29]:
        tube('Pouch   /   perimeter piping',cover(t,y,1.6),2.43,a.edge,ob,n=9)
        stitch('Pouch   /   seam',cover(t-.125,y,2.1),a.thread,ob,pitch=4.22,radius=.42)
    for v in [1117.,1226.]:
        t = seq(-1.23,1.67,122)
        tube('Pouch   /   expansion overlap',cover(t,v,1.9),1.72,a.edge,ob,n=9)
        for offset in [4.36,7.79]:
            stitch('Pouch   /   twin needle seam',cover(t,v+offset,1.31),a.thread,ob,pitch=3.21,radius=.31)
    # The load runs to a folded tab. It gradually flares where it is sewn
    # to the front of the pouch and turns around a short gusset.
    def tab(u,v,h=0.):
        t=-.184+u*(.491+.124*ramp((v-1021.)/82.))+.00042*(v-1023.)
        pleat=1.96*groove((v-1076.+u*13.2)/9.1)-1.33*groove((v-1109.+u*6.7)/7.)
        return cover(t,v,5.2+pleat+.51*cos(4.1*u+v*.052)+h)
    patch('Pouch   /   shoulder strap tab',tab,
          seq(-1.,1.,61),seq(1007.,1128.,112),a.belt,ob,wall=3.12,bevel=.781,
          uv=lambda u,v:metric(u*24.8,v))
    u=seq(-1.,1.,61)
    tube('Pouch   /   folded edge',tab(u,1009.,-.47),1.94,a.edge,ob,n=11)
    for x in [-.917,.916]:
        stitch('Pouch   /   strap stitching',tab(x,seq(1013.,1124.,78),.682),
               a.thread,ob,pitch=3.8,radius=.49)
    for offset in [1023.,1088.,1121.]:
        for d in [0.,1.23]:
            stitch('Pouch   /   bar tack',tab(u*.846,offset+d,.586),
                   a.thread,ob,pitch=1.93,radius=.483)
    for direction in [-1,1]:
        stitch('Pouch   /   box reinforcement',tab(direction*u*.846,1104.5+15.*u,.562),
               a.thread,ob,pitch=3.1,radius=.411)
    patch('Pouch   /   pocket flap',lambda u,v:cover(u,v,9.1),
          seq(.54,2.17,63),seq(1018.,1158.,99),a.pouch,ob,wall=3.22,bevel=.87,uv=textile_uv)
    tube('Pouch   /   keeper',cover(.56,seq(1019.,1158.,121),9.4),2.33,a.edge,ob,n=9)


def dress(a,r):
    microphone(a,r)
    webbing(a,r)
    pouch(a,r)
