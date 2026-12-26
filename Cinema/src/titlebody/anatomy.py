"""Anatomical cross-sections for the listening pose.

The head is modelled in sagittal coordinates and then turned toward the right
shoulder. The face is continuous through brow, cheek, nose, lips and jaw.
The silhouette is the projection of this surface. No face plate is used.
"""
from math import radians
import numpy as np
from .pattern import profile
from .forms import (X, V, D, PI, TAU, ramp, g, unit, xyz, through, grid, patch, ring, sphere, tube,
                    fibers, group, origin, axis, U)

sin,cos,seq = np.sin,np.cos,np.linspace
ANGLE = radians(55.8)
CO = cos(ANGLE)
SI = sin(ANGLE)
RIGHT = np.array([CO,0.,-SI])
FRONT = np.array([SI,0.,CO])
FACE_AXES = [RIGHT,V,FRONT]
CX,CD = 535.,31.


def face_space(u,v,q):
    """Lateral, drop, anteroposterior point(s) in the rest pose."""
    return xyz(CX+CO*u+SI*q,v,CD-SI*u+CO*q)


# Lateral radii and occipital depth, with zygion, gonion, chin and cheek contour.
# The third column is posterior distance from the external auditory canal.
_cranium = profile([
    [ 18,  7, -7, 548],
    [ 24, 34,-44, 578],
    [ 36, 55,-76, 605],
    [ 49, 71,-96, 623],
    [ 67, 84,-115,642],
    [ 89, 96,-130,654],
    [112,103,-139,663],
    [139,108,-143,669],
    [158,109,-141,673],
    [173,109,-138,675],
    [185,108,-136,671],
    [194,107,-133,667],
    [201,106,-131,666.1],
    [208,106,-129,666.8],
    [218,107,-125,668.1],
    [229,106,-121,669.6],
    [241,102,-114,670.1],
    [255, 98,-99, 669.3],
    [268, 94,-72, 666.5],
    [279, 89,-45, 664.8],
    [291, 81,-12, 662.9],
    [303, 72, 22, 660.4],
    [319, 58, 57, 657.8],
    [331, 43, 76, 654.3],
    [338, 29, 87, 648.6],
    [342, 15, 94, 640.1],
    [344,  3, 99, 625.1],
])
_nasal = profile([
    [151, 0.,30.], [174,3.,26.],[188,6.4,21.],[202,7.8,18.2],
    [218,9.,15.3],[234,14.,13.2],[247,22.9,13.6],[256,30.9,14.1],
    [262,34.8,14.6],[267,34.6,14.2],[271,29.9,13.7],[275,18.9,11.7],
    [280,12.1,8.8],[284,6.9,7.4],[291,3.4,11.1],[304,0.,15.6],
])


def shape(v):
    radius,back,limit = np.moveaxis(_cranium(v),-1,0)
    span = limit-CX-SI*back
    width = np.maximum(11., (span**2.-(CO*radius)**2.) / np.maximum(5.1,span*SI))
    return radius, (back+width*.5), width*.5


def features(u,v):
    y = np.clip(v,151.,304.)
    lift,w = np.moveaxis(_nasal(y),-1,0)
    side = np.abs(u)
    ridge = lift*g((u-.58)/w)
    ala = 13.1*g((side-15.9)/9.3)*g((v-270.7)/8.1)
    wing = -2.9*g((side-23.8)/4.6)*g((v-268.)/8.)
    nostril = -5.9*g((side-11.8)/5.4)*g((v-273.6+u*.019)/2.9)
    eye = -3.74*g((side-49.5)/22.)*g((v-200.8)/9.5)
    temple = -3.8*g((side-82.7)/11.)*g((v-194.5)/23.)
    bone = 4.15*g((side-74.)/21.3)*g((v-227.+.146*(side-61))/18.8)
    eyebrow = 3.1*g((side-45.)/22.)*g((v-178.+.078*(side-42.))/8.1)
    trough = -2.46*g((side-32.-(v-279.)*.46)/4.)*g((v-286.)/16.4)
    philtrum = -2.36*g(u/5.5)*g((v-287.7)/5.8)
    lip = (12.89*g((v-296.+2.27*g((side-8)/4.6))/5.8)
           + 11.49*g((v-311.4)/6.44) - 3.31*g((v-304.)/2.1)) * g((u-2.53)/38.8)
    chin = 4.26*g((v-328.)/6.71)*g(u/28.)
    return ridge + ala + wing + nostril + eye + temple + bone + eyebrow + trough + philtrum + lip + chin


def head_point(t,v,lift=0.):
    rx,center,ry = shape(v)
    u = (rx+lift)*sin(t)
    q = center - (ry+lift)*cos(t)
    q += ramp(-cos(t)*4.)*features(u,v)
    return face_space(u,v,q)


def brow(u,v,lift=0.):
    rx,center,ry = shape(v)
    q = center + ry*np.sqrt(np.maximum(.0,1.-(u/rx)**2.)) + features(u,v)+lift
    return face_space(u,v,q)


def surface_side(q,v,extra=0.,side=1.):
    rx,cy,ry = shape(v)
    x = rx * np.sqrt(np.maximum(.31,1.-((q-cy)/ry)**2))
    return face_space(side*(x+extra),v,q)


_neck = profile([
    [190.,508.,68.,9.,60.],
    [229.,516.,79.,15.,85.],
    [243.,520., 85.,17.,94.],
    [263.,522., 88.,16.,102.],
    [282.,523., 86.,17.,101.],
    [307.,526., 81.,16.,90.],
    [334.,526., 83.,16.,89.],
    [360.,521., 89.,12.,91.],
    [378.,519.,102.,10.,101.],
    [393.,516.,119.,16.,110.],
    [433.,512.,145.,16.,119.],
    [469.,512.,154.,16.,121.],
])


def _trapezius(t,v):
    x,rx,d,ry = np.moveaxis(_neck(v),-1,0)
    scm = 4.1*g((t-.725-.0037*(v-225.))/.211)*g((v-281.)/67.)
    return xyz(x+(rx+scm)*sin(t),v,d-(ry+scm)*cos(t))


def neck(t,v):
    t,v=np.broadcast_arrays(t,v)
    base=_trapezius(t,v)
    # A tangent-continuous loft joins the mastoid and mandibular skin. Its
    # first rim lies on the trapezius, its second ends beneath the cheek.
    use=(t>.461)&(t<2.17)&(v>219.)&(v<337.)
    if use.any():
        q,w=t[use],v[use]
        join=.461
        start=_trapezius(join,w)
        slope=(_trapezius(join+.001,w)-start)*1000.
        width=622.+17.6*ramp((w-242.)/61.)-11.4*ramp((w-310.)/24.)
        theta=np.full_like(w,1.69,dtype=float)
        for _ in range(6):
            p=head_point(theta,w)
            step=(head_point(theta+.0004,w)[:,0]-p[:,0])/.0004
            theta=np.clip(theta+(width-p[:,0])/np.maximum(step,13.),.64,2.43)
        end=head_point(theta,w)
        tangent=(head_point(theta+.0004,w)-end)/.0004
        end[:,2]+=.64
        reach=.943
        chord=(end[:,0]-start[:,0])
        u=np.clip((q-join)/reach,0.,1.)
        h0=(u**3-2*u*u+u)*reach
        h1=u**3-u*u
        out_speed=chord/np.maximum(4.,tangent[:,0])
        target=start+(end-start)*ramp(u)[:,None]
        target+=slope*h0[:,None]+tangent*(h1*out_speed)[:,None]
        target[:,2]-=(3.7+1.2*g((w-274.)/28.))*sin(PI*u)**2
        # The rest of the neck returns behind the mandible. The lower
        # attachment disappears into the high standing collar.
        reverse=np.clip((q-join-reach)/.723,0.,1.)
        target[:,0]+=7.1*sin(PI*reverse)
        target[:,2]+=64.*reverse
        weight=ramp((w-219.)/29.)*ramp((337.-w)/19.)*(1.-ramp(reverse))
        base[use]+=(target-base[use])*weight[:,None]
    return base


def ear(a,r,side,cord=True):
    skull = r.skull
    def point(q,v,h):
        return surface_side(q,v,h,side)
    outline = [
        # Toward forehead, drop, lift of outer roll from skull.
        [16.,181.,5.9],[8.,176.,10.],[-.5,176.2,12.],[-12.,182.2,17.3],
        [-21.4,192.,21.],[-24.9,204.8,23.2],[-22.4,219.,22.4],[-15.6,233.3,17.],
        [-7.2,245.8,14.1],[.09,250.9,12.8],[5.8,247.7,12.6],[7.8,240.6,12.3],
        [8.4,230.6,13.5],[15.2,222.3,9.3],[19.8,214.1,8.7],
        [21.1,200.1,7.],[19.8,189.,5.9]
    ]
    edge = through(outline, 116, periodic=True)
    q,v,h = edge.T
    z = seq(.001,1.,28)[None,:]
    Q = 7.7 + (q[:,None]-7.7)*z
    Y = 215.5 + (v[:,None]-215.5)*z
    # The conchal bowl returns behind the helix. Both sides have thickness.
    H = 1.29 + (h[:,None]-1.29)*z**1.7 + 2.3*g((z-.68)/.168)
    grid('Ear   /   concha',point(Q,Y,H),a.flush,skull,closed=True,
         flip=side<0,wall=5.41,bevel=.63)
    grid('Ear   /   posterior fold',point(Q,Y,-6.+(h[:,None]+1.)*z**2.25),
         a.skin,skull,closed=True,flip=side>0)
    rim = through([[17.,194.,5.1],[16.,180.,5.9], *outline[1:9],[-2.9,246.,12.58]],86)
    p = point(*rim.T)
    size = np.interp(seq(0.,1.,len(p)),[0,.15,.35,.673,.89,1.],[1.4,3.5,5.1,5.38,4.11,2.9])
    tube('Helix   /   rim',p,size,a.flush,skull,n=16)
    for label,ctrl in [
        ('Antihelix',[[-2.,235.,12.1],[-10.,219.,15.3],[-10.1,208.7,15.],[-6.5,199.7,13.4],[-5.,185.,8.]]),
        ('Superior crus',[[-8.1,204.,13.],[-1.5,197.,13.],[7.6,190.5,8.28]]),
        ('Tragus',[[14.,210.,9.2],[16.4,215.2,12.],[14.,222.3,10.7]])
    ]:
        pts = point(*through(ctrl,36).T)
        tube(label,pts,1.+2.06*sin(seq(0.,PI,36))**.63,a.flush,skull,n=12)
    sphere('Lobule',point(-.9,243.6,11.4),[6.54,9.42,7.59],a.flush,skull,FACE_AXES,26,19)
    sphere('Meatus',point(7.3,215.2,2.53),[2.7,7.35,5.21],a.recess,skull,FACE_AXES)
    if cord:
        # Covered ear receiver with a soft acoustic insert and flexible lead.
        p = point(9.7,216.1,8.4)
        direction = unit(RIGHT + FRONT*.163 + V*.121)
        ring('Receiver   /   ear insert',p,direction,
             [(-4.,5.9),(-1.,9.2),(2.,10.3),(5.,10.3),(6.8,8.35)],a.rubber,skull)
        ring('Receiver   /   shell',p,direction,
             [(2.7,8.4),(5.,10.69),(8.4,11.16),(12.,10.55),(15.,7.4),(16.6,4.),(17.1,.05)],
             a.earbud,skull,n=36)
        ring('Receiver   /   witness line',p,direction,
             [(8.31,11.16),(8.6,11.41),(9.,11.21),(9.2,11.03)],a.blacksteel,skull)
        lead = p+direction*10.1+V*4.4
        vdir = unit(V+.102*X-.041*D)
        ring('Receiver   /   strain relief',lead,vdir,
             [(0.,4.14),(7.,4.11),(9.,3.37),(16.,3.01),(21.37,2.74),(23.,2.15)],a.flex,skull,n=16)
        for i in range(3):
            size = 2.97-.15*i
            ring('Cable strain rib',lead+vdir*(16.5+i*2.1),vdir,
                 [(0.,size),(.38,size+.39),(1.,size+.23),(1.23,size-.08)],a.flex,skull,n=14)
        path = through([lead+vdir*21.,
                        lead+vdir*27.+X*.26,
                        [623.,261.,-60.1],[633.,288.,-60.7],[641.7,317.,-53.],
                        [639.,341.,-39.2],[627.,374.,-45.1]],71)
        tube('Receive lead   /   into collar',path,1.75,a.flex,skull,n=11)


def blink_data(ob,delta):
    values=axis(np.asarray(delta).reshape(-1,3))*U
    key=ob.data.attributes.new('Lid travel','FLOAT_VECTOR','POINT')
    if len(key.data)!=len(values):
        raise ValueError('Missing lid motion on '+ob.name)
    key.data.foreach_set('vector',np.ascontiguousarray(values.ravel(),dtype=np.float32))
    ob['eyelid']=True


def details(a,r):
    sk = r.skull
    for sign in [-1,1]:
        # Model the two vestibules and the narrow lower alar margin.
        u = seq(0.,TAU,48)[:-1]
        v = seq(.006,1.,12)
        t,z = np.meshgrid(u,v,indexing='ij')
        x = sign*(12.6+4.8*z*cos(t))
        y = 272.9+2.74*z*sin(t)-.122*(abs(x)-12.6)
        p = brow(x,y,.45)
        grid('Nostril',p,a.recess,sk,closed=True,flip=sign<0)
        arc = seq(-1.21,1.02,36)
        q = 14.87+4.6*cos(arc)
        tube('Ala   /   outer margin', brow(sign*q,271.+5.1*sin(arc),.23),
             .134+.661*sin(seq(0.,PI,36)),a.skin,sk,n=8)

    # The lids are mostly hidden by the cheek. Preserve a small wet edge at
    # the outer canthus instead of painting a black wedge on the silhouette.
    rng = np.random.default_rng(382)
    for sign in [-1.,1.]:
        s = seq(-1.,1.,59)
        j = seq(0.,1.,19)
        def site(t,z,h=0.):
            x = sign*(48.9+19.41*t)
            y = 201.3-.91*t + (z-.5)*7.62*(1.-.968*t*t)
            return brow(x,y,h+.33*(1.-t*t))
        eye=patch('Visible sclera',site,s,j,a.sclera,sk,flip=sign>0)
        lat,rise=np.meshgrid(s,j,indexing='ij')
        blink_data(eye,site(lat,.821+.068*rise,-.25)-site(lat,rise))
        for edge in [0.,1.]:
            margin=tube('Eyelid   /   wet line',site(s,edge,.38),.23+.74*(1.-s*s),a.lip,sk,n=9)
            step=site(s,.834+.053*edge,.38)-site(s,edge,.38)
            blink_data(margin,np.broadcast_to(step,(9,len(s),3)))
        paths = []
        closed = []
        radius = []
        q = seq(0.,1.,9)
        for t in seq(-.97,.947,41):
            base = site(t,0.,1.24)
            span = rng.uniform(6.,9.4)*(1.+.18*t)
            v = FRONT*.74 + RIGHT*sign*(.36+t*.43)
            tip = base + span*(q[:,None]*v - (.067*q+.448*q*q)[:,None]*V)
            paths.append(tip)
            closed.append(site(t,.834,1.24)+span*(q[:,None]*v*.85+(.82*q-.38*q*q)[:,None]*V))
            radius.append(.173 + rng.random()*.112)
        lashes=fibers('Upper eyelashes',paths,np.array(radius)[:,None]*(1.-q*.91),a.fuzz,sk)
        blink_data(lashes,np.asarray(closed)-np.asarray(paths))
        paths = []
        for _ in range(113):
            x0 = rng.uniform(19.6,76.)
            z = (x0-42.)/38.
            v0 = 175.13 + z*z*7.-2.91*z+rng.normal(0.,1.22)
            n = x0+q*rng.uniform(5.,10.)
            v = v0-(1.-min(1.,z+.271))*q*4.+1.65*z*q*q
            paths.append(brow(sign*n,v,.184+.387*sin(q*PI)))
        fibers('Brow',paths,.141*(1.-q*.71),a.hair,sk)
    u,q = np.meshgrid(seq(-1.,1.,51),seq(0.,1.,16), indexing='ij')
    for top in [True,False]:
        x=32.6*u
        center = 304.1+1.07*sin(u*3.)
        y = center+q*((-11.+2.6*cos(u*8.)) if top else 13.)*(1.-.98*u*u)
        grid('Lip',brow(x,y,.498),a.lip,sk,flip=not top)
    x = seq(-33.,33.,65)
    tube('Resting mouth',brow(x,304.1+1.07*sin(x*.092),.645),
         .088+.77*g(x/28.),a.recess,sk,n=8)
    # Very fine vellus hairs are just visible against the service-door light.
    n = 287
    u = seq(0.,1.,5)
    x = rng.uniform(20.,89.,n)
    v = rng.uniform(221.,311.,n)
    rx,_,_ = shape(v)
    x = np.minimum(x,rx*.91)
    path = brow(x[:,None]-.72*u,v[:,None]+u*rng.uniform(.91,2.11,(n,1)),.12+.73*u)
    fibers('Cheek   /   vellus hairs',path,(.054-.043*u),a.hair,sk)


def head(a,r):
    patch('Head   /   temple cheek and profile',head_point,
          seq(-PI,PI,287),seq(18.,343.5,231),a.skin,r.skull,closed=True)
    throat=group('Neck   /   attachment',r.skull,origin(r.skull))
    patch('Neck   /   trapezius',neck,seq(-PI,PI,211),seq(190.,461.,121),
          a.skin,throat,closed=True)
    details(a,r)
    ear(a,r,+1,True)
    ear(a,r,-1,False)
