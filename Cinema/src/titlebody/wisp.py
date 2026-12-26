"""Hairline details anchored to the actual head surface.

These are side and temple guides across two adjacent scalp charts. Each
strand rests on the nearer volume. The tips arc away from the skin so the
silhouette has no cut edge in profile.
"""
import numpy as np
from scipy.interpolate import RegularGridInterpolator
from scipy.ndimage import gaussian_filter, minimum_filter
from .forms import PI, TAU, ramp, xyz, through, tube, fibers
from .anatomy import neck,head_point
from .groom import cap,limit,clusters

sin,cos,seq=np.sin,np.cos,np.linspace


def pressure_map():
    # Build the facing surface of the neck, skin and hair in pattern space.
    # The angular samples span the back-facing meridian plus both tangents.
    x = np.arange(300.,722.)
    v = np.arange(5.,338.)
    t,y = np.meshgrid(seq(-1.26,3.147,582),v)
    envelope = np.full((len(v),len(x)),600.)
    for shape,mask in [(cap(t,y), y<limit(t)),
                       (head_point(t,np.maximum(18.,y)), y>18.),
                       (neck(t,np.maximum(190.,y)),y>=190.)]:
        xx = np.clip(np.rint(shape[...,0]-x[0]).astype(int),0,len(x)-1)
        q = np.broadcast_to(np.arange(len(y))[:,None],t.shape)
        np.minimum.at(envelope,(q[mask],xx[mask]),shape[...,2][mask])
    for row in envelope:
        good = row < 466.
        row[~good] = np.interp(x[~good],x[good],row[good]) if good.any() else 10.
    # A lock has limited bending stiffness, so bridged cavities form below it.
    d = gaussian_filter(minimum_filter(envelope,size=(4,4)),(2.1,2.1))
    return RegularGridInterpolator((v,x),d,bounds_error=False,fill_value=None)


def drape(ctrl, n, depth, extra=0.):
    p = through(ctrl,n,even=True)
    x,y = p[:,:2].T
    d = depth((np.clip(y,5.,337.),x))
    return xyz(x,y,d-p[:,2]-extra)


def loose_curls(a,r,depth,rng,detail):
    """The body turns away from rain and dislodges two temple sections."""
    controls=[
        # Near edge of the forehead and cheek.
        (1.08,[[612.,117.,-6.],[643.,138.,4.],[657.,167.,7.7],[657.,194.,5.4],
               [648.,213.,4.1],[642.,222.,3.1],[628.,239.,2.4],[621.,257.,1.2]]),
        (.69,[[631.,106.,-4.],[649.,131.,4.],[664.,154.,3.3],[660.,181.,6.8],
              [655.,196.,4.6],[645.,210.,2.3],[625.,225.,3.8],[619.,237.,2.1]]),
        (.76,[[633.,118.,-7.3],[652.,147.,5.],[660.,162.,7.1],[665.,191.,9.7],
              [667.,213.,8.6],[663.,228.,6.1],[645.,256.,4.3],[636.,268.,1.4]]),
        (.59,[[640.,120.,-4.7],[651.,149.,4.1],[657.,163.,4.9],[655.,181.,4.],
              [644.,209.,4.7],[632.,221.,4.8],[628.,230.,5.7]]),
        (.84,[[608.,117.,-3.7],[620.,143.,3.7],[623.,168.,4.3],[628.,187.,2.5],
              [625.,205.,5.],[615.,211.,12.4],[608.,212.,13.1]]),
        (.62,[[609.,146.,-5.8],[622.,166.,6.2],[626.,189.,4.9],[632.,194.,7.],
              [633.,203.,5.4],[628.,211.,3.8],[611.,216.,10.7]]),
        # Beneath the edge of the hair behind the left and right ears.
        (.96,[[525.,213.,-4.],[547.,226.,4.],[549.,249.,5.3],[544.,262.,3.],
              [548.,269.,3.9],[562.,275.,4.2],[567.,285.,4.9],[561.,299.,3.4]]),
        (1.01,[[529.,219.,-6.4],[539.,242.,3.81],[533.,259.,5.],[538.,274.,3.7],
               [553.,280.,3.1],[559.,289.,3.9],[555.,292.,2.9]]),
        (.875,[[548.,199.,-5.],[561.,214.,4.7],[560.,229.,4.],[567.,244.,3.4],
               [574.,249.,3.6],[573.,260.,3.7],[561.,257.,3.1],[557.,244.,2.5]]),
        (.723,[[540.,211.,-5.],[553.,232.,5.2],[555.,254.,3.],[561.,266.,3.8],
               [574.,271.,2.61],[576.,282.,3.2],[570.,286.,2.]]),
        (.69,[[510.,241.,-4.1],[524.,257.,5.],[530.,269.,4.1],[541.,277.,3.1],
              [545.,287.,2.3],[542.,291.,5.]]),
        (.82,[[543.,210.,-6.],[556.,225.,4.],[563.,236.,4.],[562.,248.,4.6],
              [568.,252.,4.7],[573.,252.,4.],[572.,242.,3.7],[565.,236.,2.1]]),
        (.71,[[526.,242.,-4.],[538.,253.,4.3],[549.,259.,4.4],[561.,255.,5.3],
              [563.,261.,4.8],[551.,266.,3.7],[547.,273.,1.7]]),
    ]
    n=69
    t=seq(0.,1.,n)
    for i,(diameter,ctrl) in enumerate(controls):
        p=drape(ctrl,n,depth)
        p[:,2]-=.77*sin(t*PI)
        radius=diameter*(1.-.94*t**2.9)*(.71+.104*cos(8.4*t))
        path=through(p,n)
        tube('Clumped tendril   /   '+str(i+1),path,radius,a.lock,r.skull,n=7)
        strands=[]
        radii=[]
        for j in range(int((9 if i<6 else 5)*detail)+3):
            jitter=np.array([rng.normal(0.,.71),rng.normal(0.,1.42),rng.normal(0.,.411)])
            angle=rng.uniform(0.,TAU)
            w=.377+(.21 if i<6 else 1.94)*t
            off=xyz(w*cos(angle+11.*t),w*sin(angle+8.2*t),.77*cos(angle+17.1*t))
            strands.append(p+jitter+off)
            radii.append(rng.uniform(.062,.133)*(1.-.88*t**2.1))
        fibers('Roots   /   loose cluster '+str(i+1),strands,radii,a.fuzz,r.skull)


def draw(a,r,detail):
    d = pressure_map()
    rng=np.random.default_rng(26137)
    # Root to knot, section by section. The annotations in a makeup
    # department refer to these as the temple rolls and the tucked sides.
    # The last value is standoff above the skin in pattern divisions.
    locks=[
        (44,[ [651.,109.,-4.],[624.,126.,3.1],[590.,146.,2.21],[552.,158.,4.4],
              [493.,155.,3.1],[443.,172.,.76],[420.,200.,-1.34] ]),
        (38,[ [663.,124.,-3.4],[643.,132.,3.04],[604.,154.,4.83],[569.,165.,2.1],
              [535.,164.,.91],[477.,183.,3.8],[426.,207.,-1.8] ]),
        (35,[ [649.,128.,-4.71],[630.,98.,.64],[614.,85.,4.41],[596.,85.,1.16],
              [553.,116.,3.28],[518.,126.,5.17],[466.,130.,2.1],[423.,167.,-3.] ]),
        (46,[ [603.,58.,-4.],[564.,75.,2.1],[526.,91.,3.9],[493.,113.,2.21],
              [455.,157.,4.3],[439.,168.,3.61],[408.,186.,-1.6] ]),
        (53,[ [628.,75.,-6.6],[596.,68.,3.3],[573.,72.,3.9],[517.,103.,3.6],
              [493.,107.,4.28],[462.,130.,3.21],[405.,193.,-1.2] ]),
        (24,[ [615.,64.,-6.1],[578.,43.,2.69],[554.,39.,2.6],[491.,47.,4.51],
              [462.,82.,4.8],[422.,102.,3.1],[395.,158.,-1.3] ]),
        (23,[ [554.,37.,-7.6],[522.,39.,4.8],[468.,52.,3.69],[425.,104.,3.1],
              [409.,136.,2.81],[421.,176.,-5.6] ]),
        (26,[ [589.,56.,-2.7],[553.,62.,3.8],[533.,66.,3.3],[489.,65.,3.4],
              [452.,99.,2.3],[422.,143.,-3.6] ]),
        (31,[ [587.,40.,-2.7],[556.,19.,4.1],[523.,17.,4.71],[482.,13.,5.4],
              [457.,35.,2.1],[401.,99.,2.91],[394.,142.,-1.77] ]),
        (22,[ [548.,25.,-4.2],[509.,13.,5.1],[481.,37.,3.94],[459.,50.,1.98],
              [424.,74.,5.44],[406.,106.,-1.77] ]),
        (41,[ [585.,163.,-1.1],[554.,180.,3.34],[529.,193.,2.56],[496.,202.,2.46],
              [475.,197.,3.8],[442.,189.,-4.1] ]),
        (43,[ [583.,170.,-3.4],[556.,211.,2.14],[527.,231.,3.4],[498.,245.,3.9],
              [476.,246.,-2.1] ]),
        (51,[ [573.,190.,-3.1],[564.,211.,3.91],[547.,232.,4.5],[513.,251.,2.46],
              [468.,258.,-4.6] ]),
        (27,[ [566.,220.,-3.76],[551.,248.,2.17],[532.,260.,1.38],[506.,269.,.41],
              [477.,256.,-4.13] ]),
        (32,[ [594.,161.,-2.1],[566.,197.,3.6],[525.,205.,4.86],[472.,194.,4.37],
              [447.,194.,-2.6] ]),
        (18,[ [615.,162.,-2.1],[608.,154.,2.14],[581.,165.,2.28],[549.,176.,4.1],
              [527.,191.,2.77],[517.,205.,-3.41] ]),
        (21,[ [626.,178.,-3.94],[623.,159.,.9],[610.,150.,4.7],[595.,143.,2.63],
              [563.,155.,-6.7] ])
    ]
    pset, radii = [], []
    n = 86
    phi=seq(0.,1.,n)
    taper = (1.-.57*phi**4)*(.38+.62*ramp(phi/.166))
    for i,(count,ctrl) in enumerate(locks):
        base = drape(ctrl,n,d)
        target = int(count*detail)+4
        for j in range(target):
            off = rng.normal(0.,1.419,(3,))
            phase = rng.uniform(0.,TAU)
            w = .86*sin(phase+phi*14.6)+.48*sin(phase*2.+phi*24.53)
            tip = rng.normal(.0,1.9,(3,))*ramp((phi-.4)/.61)[:,None]
            k = base + tip + off + w[:,None]*[.07,.73,.5]+rng.normal(.0,.172,(n,3))
            if j%7 == 5:
                k[:,2] -= 5.13*sin(PI*phi)**1.3
            pset.append(k)
            radii.append(rng.uniform(.06,.124)*taper)
        # Tied wet hair can cling in fine dark ropes. The internal sections
        # carry the same fibre image beneath their loose perimeter hairs.
        if i%3!=2:
            tube('Temple roll   /   clinging core',base,taper*(.48+.31*cos(8.*phi)),
                 a.lock,r.skull,n=6)
    fibers('Swept hair   /   fine sections',pset,radii,a.hair,r.skull)
    clusters('Locks   /   passing the temple',pset[::7],a.crest,r.skull,.898,621)

    # Damp whorls break away above and behind the ear.
    curves,radii=[],[]
    n=47
    phi=seq(0.,1.,n)
    for key in range(19):
        t = rng.random()
        x0 = 554.+29.*t
        y0 = 232.-52.*t
        drift = 19.1-4.8*t+rng.uniform(-8.,6.)
        length = rng.uniform(27.,54.)
        sense = rng.choice([-1.,1.])
        for i in range(int(7*detail)+2):
            a0 = rng.uniform(-.174,.174)
            w = 6.9+key*.46
            x = (x0+drift*phi+rng.normal(0.,1.52) +
                 (4.33+2.21*t)*sin(phi*w+key+a0)*sense)
            y = y0+length*phi+4.26*cos(phi*w+key+a0) + rng.normal(0.,1.66)
            z = d((y,x))+4.4-8.9*ramp(phi/.35)
            curves.append(xyz(x,y,z))
            radii.append(rng.uniform(.046,.097)*(1.-.91*phi**2))
    # Narrow irregular nape at the base. Its guides double back toward
    # the bun, catching under the inside of the turned collar.
    for i in range(int(279*detail)+36):
        x0 = rng.uniform(483.,547.)
        y0 = 545.-.576*x0+rng.normal(0.,3.)
        x = x0+phi*rng.uniform(11.,29.)+3.71*cos(rng.uniform(-3.,1.)+phi*11.3)
        y = y0+phi*rng.uniform(12.,39.)+1.92*sin(rng.uniform(-3.,1.)+phi*12.3)
        z = d((y,x))+3.5-5.92*ramp(phi/.32)
        curves.append(xyz(x,y,z))
        radii.append(rng.uniform(.053,.103)*(1.-.95*phi**2.1))
    fibers('Nape   /   loose edges',curves,radii,a.hair,r.skull)
    loose_curls(a,r,d,rng,detail)
