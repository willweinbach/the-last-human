"""Sewn construction, taped yoke, elastic waist, shoulder tabs and water beads."""
import numpy as np
from .forms import (PI, TAU, xyz, unit, groove, ramp, metric, patch, tube, stitch, surface_axes,
                    pebble, ring)
from .relief import textile
from .pattern import torso, chestline, cinchline, hemline, collar, sleeve, trousers, back_uv

sin, cos, seq = np.sin, np.cos, np.linspace


def attach_drops(name, fn, meridian, limit, count, a, parent, seed, size=1., omit=None):
    rng = np.random.default_rng(seed)
    u = rng.uniform(*meridian, count)
    v = rng.uniform(*limit, count)
    if omit is not None:
        stay = ~omit(u,v)
        u,v = u[stay],v[stay]
    p, A, B, N = surface_axes(fn,u,v)
    # Most droplets on the treated face have broken into fine mist. Keep
    # the heavier, elongating beads sparse and slightly lower on the panel.
    extras = rng.random(len(p))
    rad = (.313 + extras**3.1 * 2.17) * size
    rt = np.stack([rad, rad*(1.+(.43+.38*extras)*rng.random(len(p))**2),
                   rad*(.291+.483*rng.random(len(p)))],-1)
    axes = np.stack([A,B,-N],axis=1)
    c = p + (rt[:,2]*.029)[:,None] * N
    pebble(name,c,rt,axes,a.water,parent,n=9,k=7)


def welt(name, fn, angle, line, ref, mat, parent, offset, bias=0., radius=.32):
    t = seq(*angle,241)
    row = fn(t,line(t)+ref,offset)
    stitch(name,row,mat,parent,radius=radius,bias=bias)


def strip(name, fn, line, angles, height, start, rise, mat, obj, radius,
          res=240, tint=None, stitch_amt=.31, shape=0.):
    theta = seq(*angles,res)
    s = seq(0.,1.,16)
    def panel(t,j):
        h = line(t)+height*j+start
        return fn(t,h,rise+shape*4.*j*(1.-j))
    def tex(t,j):
        return metric(radius*t,line(t)+height*j)
    closed = abs(angles[1]-angles[0]-TAU)<1e-5
    patch(name,panel,theta,s,mat,obj,uv=tex,closed=closed,wall=1.72,bevel=.52,segments=2)
    if tint:
        for edge in [2.66,height-2.66]:
            welt(name+'  /  lockstitch',fn,angles,line,start+edge,tint,obj,
                 rise+.33+shape*.22, edge*.32,stitch_amt)


def collar_unit(a,r):
    frame = r.upper
    tt = seq(-2.01,2.08,181)
    z = seq(0.,1.,53)
    patch('Collar stand   /   rolled out',collar,tt,z,a.yoke,frame,
          uv=lambda t,z:metric(t*169.,z*122.),wall=4.2,bevel=1.)
    patch('Collar stand   /   inside',lambda t,z:collar(t,z,-4.79),tt,z,a.lining,frame,
          uv=lambda t,z:metric(t*165.,z*116.),flip=True,wall=1.7)
    edge = collar(tt,0.,-2.4)
    tube('Collar   /   turned binding',edge,2.7,a.edge,frame)
    for h in [.047,.79,.86,.987]:
        row = collar(tt,h,.53)
        stitch('Collar   /   topstitch',row,a.thread,frame,radius=.354,pitch=4.4)
    for d in [tt[0],tt[-1]]:
        tube('Stand end',collar(d,z,-2.),2.18,a.edge,frame)
    strip('Outer collar seat',torso,lambda t:401.+7.6*(1-cos(t)),(-PI,PI),
          16.,0.,3.9,a.lining,frame,136.,140,a.thread,.28,2.31)
    # Drop shoulders of the collar sit over the jacket in shallow darts.
    for u in [-1.,1.]:
        patch('Welt   /   throat darts',lambda t,v:collar(t+.13*(.38-v),v,1.03),
              seq(u-.037,u+.037,7),seq(.077,.908,22),a.lining,frame,
              uv=lambda t,v:metric(t*150.,v*110.),wall=.72)
        stitch('Throat darts', collar(u+.13*(.38-z),z,1.51),a.thread,frame)


def jacket(a,r):
    upper = r.upper
    # The front is physically closed. Keep the unwrapping seam against the chest.
    t = seq(-PI,PI,393)
    v = seq(353.,1272.,317)
    patch('Windbreaker   /   joined body',torso,t,v,a.shell,upper,uv=back_uv,closed=True)
    theta = seq(-1.328,1.326,538)
    def topedge(q):
        return 388.+19.*(1.-cos(q))
    def yoke_tex(q,j):
        return metric(q*268,j*200.)
    def laid_on(q,v,lift=0.):
        j=(v-topedge(q))/(chestline(q)+16.-topedge(q))
        delta=textile(a.yoke,yoke_tex(q,j))
        return torso(q,v,2.6+.82*groove((j-.044)/.035)+.98*delta+lift)
    def yoke(q,j):
        return laid_on(q,topedge(q)+(chestline(q)+16.-topedge(q))*j)
    patch('Shoulder yoke   /   back shield',yoke,theta,seq(0.,1.,162),a.yoke,upper,
          uv=yoke_tex,wall=1.73)
    for d in (-12.,-8.):
        welt('Felled   /   back yoke',laid_on,(-1.191,1.196),chestline,d,a.thread,upper,.392)
    tube('Lower edge   /   welt',
         laid_on(theta, chestline(theta)-3.1,.44),1.44,a.edge,upper,n=8)
    # A sewn silver band follows both the scattering grain of the base fabric
    # and its own thin cloth backing. The band spans 25 mm at centre.
    strip('Reflective return   /   bias tape',torso,chestline,(-1.329,1.332),
          37.9,0.,4.66,a.band,upper,261.,184,a.thread,.236)
    def exclude(u,v):
        x = torso(u,v)[...,0]
        strap = abs(x-372.-(v-408.)*.555)<34.
        radio = (abs(x-689.)<48)&(abs(v-456)<63)
        return strap | radio
    attach_drops('Standing drops   /   shoulders',
                 laid_on, (-1.28,1.28),(421.,572.),1534,
                 a,upper,301,size=.973,omit=exclude)
    attach_drops('Residual drops   /   reflector',lambda t,v:torso(t,v,4.66),
                 (-1.09,1.16),(594.,612.),56,a,upper,890,size=.74,omit=exclude)
    # Anchored central seam and parallel rows through the flat of the fabric.
    for lo,hi in [(623.,943.),(971.,1240.)]:
        v = seq(lo,hi,153)
        stitch('Centre back   /   topstitch',torso(.02,v,.45),a.thread,upper,pitch=4.24)
        stitch('Centre back   /   fell',torso(-.016,v,.41),a.thread,upper,pitch=4.49)
    for sign in [-1,1]:
        v = seq(747.,1248.,191)
        t = sign*(1.017-.047*sin(v*.016))
        tube('Side seam',torso(t,v,.27),1.05,a.edge,upper,n=6)
        stitch('Double needle   /   side',torso(t-sign*.029,v,.51),a.thread,upper)
        v = seq(413.,575.,77)
        t = sign*(.59+.0021*(v-430)+.101*sin(.014*v))
        stitch('Shoulder dart',laid_on(t,v,.46),a.thread,upper)
    strip('Shirred elastic casing   /   waist',torso,cinchline,(-PI,PI),
          31.,-.7,4.26,a.shell,upper,221.,361,a.thread,.35,1.86)
    for h in [0.,31.]:
        t = seq(-PI,PI,301)
        tube('Casing   /   folded edge',torso(t,cinchline(t)+h,3.68),1.29,a.edge,upper,n=7)
    belt = seq(937,976,21)
    for t in [-1.04,-.116,.873]:
        patch('Elastic belt keeper',lambda u,v:torso(u,v,9.1-.009*(v-956.)**2),
              seq(t-.069,t+.069,9),belt,a.yoke,upper,uv=back_uv,wall=2.31)
        for v in [942.,972.]:
            stitch('Keeper   /   bar tack',torso(seq(t-.06,t+.06,31),v,8.65),a.thread,upper,
                   pitch=2.53,radius=.48)
    strip('Double hem   /   hip',torso,hemline,(-PI,PI),30.4,-1.,3.38,
          a.yoke,upper,292.,332,a.thread,.34,1.68)
    t = seq(-PI,PI,277)
    tube('Lower edge   /   rounded binding',torso(t,hemline(t,28.),2.42),2.41,a.edge,upper)
    attach_drops('Falling spray   /   body',torso,(-1.27,1.27),(633.,936.),381,
                 a,upper,392,size=.72,omit=exclude)
    attach_drops('Falling spray   /   hip',torso,(-1.27,1.27),(985.,1231.),283,
                 a,upper,291,size=.83,omit=exclude)
    collar_unit(a,r)


def shoulder_support(side):
    """Soft upper envelope of yoke and sleeve, in the epaulette's footprint.

    Small gaps over the creases remain under the tab. The inner face of
    the band touches the shoulder and the opposite margin rolls down to
    the seam instead of intersecting a rectangular proxy.
    """
    from scipy.ndimage import gaussian_filter, minimum_filter, distance_transform_edt
    from scipy.interpolate import RegularGridInterpolator
    surface=np.full((214,169),720.)
    def lay(fn,angles,heights):
        u,v=np.meshgrid(angles,heights)
        x,y,z=np.moveaxis(fn(u,v),-1,0)
        i=np.rint(side*(x-512.)-112.).astype(int)
        j=np.rint(z+134.).astype(int)
        k=(i>=0)&(i<len(surface))&(j>=0)&(j<surface.shape[1])
        np.minimum.at(surface,(i[k],j[k]),y[k])
    lay(lambda a,b:torso(a,b,2.61),seq(side*.226,side*2.17,488),seq(361.,545.,221))
    lay(sleeve(side),seq(-PI,PI,511),seq(446.,548.,167))
    # Fill cells missed by the sampling grid before allowing for the
    # stiffness of the doubled shell.
    idx=distance_transform_edt(surface>700.,return_indices=True,return_distances=False)
    upper=gaussian_filter(minimum_filter(surface[tuple(idx)],size=3),2.53)
    support=RegularGridInterpolator((np.arange(112.,326.),np.arange(-134.,35.)),upper)
    def place(u,l,lift=0.):
        u,l=np.broadcast_arrays(u,l)
        span=146.7+137.*l+.164*u-6.3*l*(u/34.)**2
        d=-67.8+u+31.4*l+4.3*l*(u/34.)**2+1.31*sin(4.58*l)
        v=support((span,d))-3.24-.766*(1.-(u/34.)**2)
        v+=.183*cos(u*.461+l*3.4)+.238*sin(13.24*l-u*.147)
        return xyz(512.+side*span,v-lift,d)
    return place


def shoulder_tabs(a,r):
    for side in [-1.,1.]:
        anchor = r.upper
        # Epaulettes lie across the shoulder slope and bend over the sleeve.
        strap=shoulder_support(side)
        uu = seq(-34.,34.,68)
        ll = seq(0.,1.,129)
        patch('Epaulette   /   folded flap',strap,uu,ll,a.yoke,anchor,
              uv=lambda u,l:metric(u,l*157.),flip=side<0,wall=3.71,bevel=.96)
        for u in [-29.6,29.6]:
            stitch('Epaulette   /   edge',strap(u,ll,1.),a.thread,anchor)
        tube('Shoulder   /   bound edge',strap(-34.,ll,-1.65),1.8,a.edge,anchor,n=7)
        p = strap(.0,.156)
        direction = unit([side*.34,-1.,0.])
        ring('Epaulette   /   press stud',p,direction,
             [(-4.,11.),(.1,12.),(2.,12.),(3.6,10.),(4.7,5.),(5.,.1)],a.blacksteel,anchor)
        ring('Press stud   /   bright edge',p,direction,
             [(1.68,12.),(1.87,12.19),(2.28,12.),(2.84,11.5)],a.steel,anchor)


def cuff(a,r,side,fn):
    ob = r.arms[side]
    straight = lambda t:np.zeros_like(t)+1267.
    strip('Elasticated storm cuff',fn,straight,(-PI,PI),48.2,0.,2.93,
          a.yoke,ob,51.,167,a.thread,.331,1.58)
    t = seq(-PI,PI,171)
    for dz in [11.,35.]:
        stitch('Cuff   /   channel',fn(t,1267.+dz,4.61),a.thread,ob)
        tube('Cuff   /   pucker',fn(t,1263.+dz,4.31),.79,a.edge,ob,n=6)
    tube('Cuff binding',fn(t,1314.,2.52),2.22,a.edge,ob)
    # The storm cuff turns back into a dark stretch facing against the
    # wrist. Both faces share the same bend field as the sleeve.
    patch('Cuff   /   stretch facing',
          lambda q,j:fn(q,1314.-23.*j,1.4-18.*ramp(j*2.31)),
          t,seq(0.,1.,19),a.lining,ob,closed=True,flip=True,
          uv=lambda q,j:metric(q*47.,j*37.),wall=1.59)
    # Hook-and-loop adjustment tab with rolled edge and a visible keeper.
    angle = (-.87,.784)
    strip('Adjustment tab   /   loop pile',fn,straight,angle,23.21,11.93,7.18,
          a.lining,ob,49.,91,a.thread,.272,.43)
    patch('Cuff keeper',lambda u,v:fn(u,v,11.19-.006*(v-1292.)**2),
          seq(.26,.51,9),seq(1267.,1311.,22),a.shell,ob,
          uv=lambda u,v:metric(u*51.,v),wall=2.49,bevel=.87)


def insignia(a, ob, fn):
    # Embroidered workstation identifier. Its threads follow the stretched
    # panel around the right upper arm. There is no printed label or placard.
    phi = .661
    def place(u,v,h=0.):
        a0 = phi+u/92.
        y = 658.+v-.31*u
        return fn(a0, y, h)
    def piece(name,w,h,y,bias,mat):
        def point(u,v):
            return place(u, v, bias+.77*cos(u*.026))
        patch(name,point,seq(-w,w,41),seq(y-h,y+h,31),mat,ob,uv=metric,
              wall=1.72,bevel=.51)
        for side in [-1.,1.]:
            stitch(name+'   /   edge',point(seq(-w,w,151),y+side*(h-2.3)),
                   a.thread,ob,radius=.39)
    piece('Sleeve pocket   /   body',49.,57.,-15.,3.74,a.lining)
    piece('Sleeve pocket   /   flap',51.,16.,-63.,7.24,a.yoke)
    piece('Badge   /   silver canvas',43.,30.,2.24,7.24,a.tab)
    # Raised thread rows follow the glyphs, including the inside turn of zero.
    t = seq(0.,TAU,64)
    for width in seq(0.,7.,12):
        tube('07   /   chain stitch 0',
             place(-17.1+(7.7+width)*cos(t),
                    2.1+(13.6+width)*np.sign(sin(t))*np.power(abs(sin(t)),.775),9.61),
             .61,a.mark,ob,n=5)
        st = seq(0.,1.,21)
        bar = place(5.1+26.9*st,-17.3+width,9.21)
        leg = place(25.1+width-14.5*st,-14.1+35.6*st,9.51)
        tube('07   /   chain stitch 7',bar,.63,a.mark,ob,n=5)
        tube('07   /   chain stitch 7',leg,.64,a.mark,ob,n=5)


def arm(a,r,side):
    ob = r.arms[side]
    design=sleeve(side)
    def imprint(t,v):
        return metric(t*83.,v+side*59.)
    def fn(t,v,lift=0.):
        h=textile(a.shell,imprint(t,v))
        return design(t,v,lift+.994*h)
    t = seq(-PI,PI,374)
    v = seq(446.,1313.,527)
    patch('Jacket sleeve   /   '+('radio' if side>0 else 'left'),fn,t,v,a.shell,ob,
          uv=imprint,closed=True)
    seam = side*(.086+.063*sin(v*.013)+side*.02)
    tube('Sleeve   /   folded seam',fn(seam,v,.73),1.16,a.edge,ob,n=7)
    for aa in [-.052,.064]:
        stitch('Sleeve   /   twin needle',fn(seam+aa,v,.67),a.thread,ob)
    # Shoulder seam turns in just before the sleeve does.
    v = seq(477.,732.,127)
    t = side*(-.472-.0127*(v-487)*.231- .175*sin(v*.022))
    tube('Armhole   /   piping',fn(t,v,.97),1.62,a.edge,ob,n=7)
    stitch('Armhole   /   topstitch',fn(t+side*.057,v,.97),a.thread,ob)
    cuff(a,r,side,fn)
    if side == 1:
        insignia(a,ob,fn)
    attach_drops('Jacket sleeve   /   spray',fn,(-1.48,1.48),(481.,727.),459,
                 a,ob,177+side,size=1.0)
    attach_drops('Outer elbow   /   spray',fn,(-1.37,1.37),(738.,1202.),111,
                 a,ob,199+side,size=.69)


def pants(a,r):
    ob = r.base
    patch('Service trousers',trousers,seq(-PI,PI,267),seq(1136.,1674.,162),
          a.trousers,ob,closed=True,uv=lambda u,v:metric(268.*u,v))
    v = seq(1247.,1566.,131)
    for dd in [-.022,.021]:
        stitch('Centre back   /   trousers',trousers(dd,v,.51),a.thread,ob)
    for side in [-1.,1.]:
        t0 = .614*side
        def pocket(u,v,lift=0.):
            q = t0+u*.322
            return trousers(q,v-12.*side*u, 3.59+1.43*cos(3.*u)+lift)
        patch('Twill pocket',pocket,seq(-1.,1.,61),seq(1227.,1382.,41),
              a.trousers,ob,uv=lambda u,v:metric(u*93.,v),wall=2.,bevel=.77)
        for edge in [-.94,.938]:
            stitch('Pocket   /   turned side',pocket(edge,seq(1227,1382,112),.51),
                   a.thread,ob)
        stitch('Pocket   /   turned hem',pocket(seq(-.964,.964,96),1377.,.51),
               a.thread,ob)
        pocketline = lambda t: 1410.+13.*sin(3.2*t)
        strip('Cargo pocket   /   flap',trousers,pocketline,sorted([side*.938,side*1.517]),
              82.,0.,11.31,a.trousers,ob,272.,39,a.thread,.41,3.2)


def dress(a,r):
    jacket(a,r)
    arm(a,r,-1)
    arm(a,r,1)
    shoulder_tabs(a,r)
    pants(a,r)
