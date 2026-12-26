"""Parametric pattern pieces. The creases are cut to the direction of load.

Each construction is parameterized by the meridian (0 at the spine) and the
drop from the crown. Radial distances are evaluated before panels are sewn,
so a welt or yoke follows the folds beneath it instead of floating above them.
"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from .forms import g, groove, ramp, delta, xyz, metric

sin, cos = np.sin, np.cos


def profile(rows):
    table = np.array(rows, dtype=float)
    return PchipInterpolator(table[:,0], table[:,1:])


def ripple(a, v, phase=0.):
    """Fine bias wrinkles remaining between long load-bearing creases."""
    u = a + .07*sin(.045*v + phase)
    return (.54*sin(28*u+.069*v+phase) + .35*cos(49*a-.119*v+phase) +
            .44*sin(33*a-.027*v + 2.9*sin(.039*v+2*a)) +
            .24*sin(73*a+.22*v + .96*cos(4*a+ .147*v)) +
            .19*sin(81*a-.091*v+.88*cos(a*14)))


# Drop, half breadth, half depth, centre depth, offset from spine.
_back = profile([
    [344,  87,  87, 11,  2],
    [377, 109, 106, 14,  1],
    [400, 145, 127, 13,  0],
    [421, 189, 132, 14, -1],
    [442, 242, 132, 20, -3],
    [478, 294, 141, 13, -4],
    [513, 304, 152, 10, -4],
    [565, 286, 164, 16, -5],
    [617, 273, 170, 16, -6],
    [690, 254, 174, 20, -5],
    [753, 234, 170, 22, -3],
    [817, 216, 165, 25, -1],
    [870, 214, 160, 27,  1],
    [909, 220, 162, 31,  3],
    [934, 219, 154, 31,  2],
    [945, 213, 146, 29,  2],
    [958, 213, 145, 29,  2],
    [971, 214, 149, 28,  1],
    [1002,239, 167, 21,  1],
    [1057,269, 181, 15,  1],
    [1112,293, 192,  8,  1],
    [1175,302, 201,  5,  1],
    [1242,306, 207,  4, -1],
    [1275,309, 205,  4, -1],
    [1297,304, 197,  5, -3],
])


def torso(t, v, lift=0.):
    t,v = np.broadcast_arrays(t,v)
    rx, ry, depth, shift = np.moveaxis(_back(v),-1,0)
    si, co = sin(t), cos(t)
    # Shape the yoke to the two shoulder blades and cut a little clearance
    # down the spine. Gravity pulls the lower panel into the elastic casing.
    spine = -10.7*g(t/.157)*g((v-567)/207)
    scap = 15.74*g((abs(t)-.46)/.263)*g((v-568)/136.)
    tailored = spine + scap
    yoke = g((v-522)/101) * (2.3*sin(36*t+.031*v)+2.8*cos(23*t-.061*v)+
                              1.92*sin(.112*v+10*t)+1.72*sin(57*t-.039*v+.57*sin(.097*v+2.8*t)))
    yoke += g((v-505.)/107.) * (6.24*groove((t+.00204*(v-452))/.124) -
                                4.14*groove((t+.00261*(v-448)-.22)/.093))
    # The wet overpanel stretches diagonally away from the two points
    # carrying the strap and radio. Each crease ends within the panel.
    for meridian, center, drift, width, span, height in (
        (-1.04,504.,-.0016,.071,77.,-6.8),
        (-.886,537.,-.00136,.052,74.,7.9),
        (-.752,498.,-.00083,.058,71.,-9.6),
        (-.671,472.,-.00062,.044,83.,6.4),
        (-.505,482.,-.00023,.083,81.,-8.7),
        (-.318,487., .00171,.057,77.,-5.1),
        (-.117,438., .00368,.133,55.,11.6),
        ( .271,482.,-.00201,.088,71.,12.1),
        ( .454,497.,-.00226,.062,79.,-9.2),
        ( .526,521.,-.00138,.053,86.,9.2),
        ( .739,511.,-.00104,.071,92.,-9.8),
        ( .946,552., .00197,.06,67.,8.83),
    ):
        line=t-meridian-drift*(v-center)+.022*sin(v*.074+meridian*11.43)
        yoke+=height*groove(line/width)*g((v-center)/span)
    below = ramp((v-510)/178)*ramp((956-v)/101)
    a = t + .00042*(v-674) + .041*sin(t*7+.018*v)
    folds = (6.66*sin(13*a + 1.1*sin(3*t)) + 3.36*sin(21*a-.31) +
             1.54*cos(37*t-.031*v) + 4.*cos(t*7+.011*v+1.26))
    folds += 14.41*groove(delta(t,-.364+.00064*(v-589))/ .109) * g((v-719)/172)
    folds -= 11.3*groove(delta(t,.729-.00113*(v-538))/.123) * g((v-675)/161)
    # Pinched sides and displaced shoulder load, broad buckles down to the belt.
    pinch = np.zeros_like(t, float)
    for s in [-1,1]:
        mer = t*s
        sq = delta(mer,.976)
        pinch += g(sq/.674) * (
            (12+s*3.)*groove((v-883 - 62*sq + 15*sin(5*t))/28) +
            9.11*groove((v-920 + s*5 - 18*sq + 7*cos(4*t))/14.8) -
            13.0*groove((v-815 + 145*sq + 12*cos(3*t)+s*16)/31.6)
        )
        pinch += (7.+s)*groove((v-741 - 164*sq+8*cos(5*t))/22)*g((mer-1.1)/.45)
    pinch *= ramp((946-v)/43)
    # An asymmetric series of folds below the waistband. Folds change axis
    # near each side and meet the hem at a shallow angle.
    lower = (12.*groove((v-1044-24*cos(6*t)-51*t)/24.1)*g((t-.242)/.763)
             -13.*groove((v-1113+57*t-18*sin(6*t))/23.6)*g((t+.43)/.84)
             +11.83*groove((v-1158-33*cos(3*t)-37*t)/27)*g((t+.624)/.721)
             -9.77*groove((v-1167+18*sin(4*t)-53*t)/19.6)*g((t-.34)/1.126)
             +8.64*groove((v-996+71*t-13*cos(4*t))/16.1)*g((t+.75)/.65)
             +6.24*cos(10*t+.02*v)+4*cos(16*t-.013*v))
    lower *= ramp((v-965)/39.) * ramp((1265-v)/47.)
    # Ridges radiating away from the pressure of the equipment strap
    # continue into two broad turns crossing the small of the back.
    upper_fold = (9.31*groove((v-907.+41.*sin(3.1*t)-6.43*cos(7.1*t))/21.3)*g((t+.33)/.74)
                  -6.77*groove((v-919.+36.*sin(3.1*t))/12.6)*g((t+.35)/.499))
    lower += (-10.2*groove((v-1005.-16.22*sin(4.2*t))/17.)*g((t-.134)/.563)
               +11.6*groove((v-1087.+71.*sin(t*2.27)-16.*sin(5.*t))/18.7)*g((t+.556)/.883))
    waist = upper_fold + (2.9*sin(39*t+.061*v)+2.4*cos(53*t-.033*v+.545) +
              3.6*cos(72*t+.019*v) + 2.5*sin(22*t)) * g((v-942)/41)
    buckled = g((v-931)/25.) * 4.*groove((v-925+8*sin(7*t))/6.)
    # Cloth gathers where the strap presses the yoke but relaxes below the arm.
    cross = 372 + (v-408)*.555
    unrolled_x = 512 + shift + rx*si
    strap_edge = unrolled_x-cross
    flat = ramp((co-.31)/.54)*g((v-694)/352.)
    press = flat*(-6.7*g(strap_edge/33.) +
                  2.3*groove((abs(strap_edge)-33.3 + 2.63*sin(.07*v))/8.37))
    # Double felled centre seams are raised only a fraction of their cord.
    seam = .87*groove(delta(t,.0012*sin(v*.104))/.018)
    r = (lift + yoke + 1.32*pinch + 1.23*lower + below*folds + tailored + waist + buckled +
         press + seam + ripple(t,v)*1.54 + .77*cos(64*t+3.9*sin(.018*v)))
    x = 512+shift+(rx+r)*si*(1+.121*co*co)
    d = depth-(ry+r)*co*(1+.204*si*si)
    # The horizontal edges describe the drape, not perfectly straight lines.
    down = (1.83*sin(3*t+.23)+.83*cos(t*9) + .89*sin(7*t+.038*v))
    down += ramp((v-937)/291.) * (10.8*sin(2*t-.32)-11.51*sin(t)+13.73*(1.-co))
    return xyz(x,v+down,d)


def back_point(x,v,lift=0.):
    """Invert the garment meridian to place crossing attachments on the shell."""
    x,v = np.broadcast_arrays(x,v)
    guess = np.arcsin(np.clip((x-512.)/(_back(v)[...,0]*1.07),-.911,.911))
    edge = np.zeros_like(guess, float)
    for _ in range(5):
        center = torso(guess, v+edge)
        edge += v-center[...,1]
        d = (torso(guess+.003,v+edge)[...,0]-center[...,0])/.003
        guess = np.clip(guess+np.clip((x-center[...,0])/np.maximum(37.,d),-.095,.095),-1.38,1.38)
    p = torso(guess, v+edge)
    return xyz(x,v,p[...,2]-lift)


def chestline(t, height=0):
    q = np.abs(t)/1.191
    return (575.5+39.63*q**3.15 + 3.*sin(t*6.4+.8)+1.7*cos(t*9.)+2.*t+height
            +16.2*g((t+.968)/.385)-4.17*g((t-.511)/.421))


def cinchline(t,height=0):
    return 941.+2.79*sin(3.3*t)+2.1*cos(t*7.5)+height


def hemline(t,height=0):
    return 1242.+1.53*sin(4*t)+1.58*cos(t*8.6)+height


def collar(t,z,lift=0):
    """Shaped stand collar. z is the fraction of height from rim to seat."""
    t,z = np.broadcast_arrays(t,z)
    si, co = sin(t), cos(t)
    top = 286.+81.3*(1.-co)+4.77*sin(t*2.2)+2.94*cos(5*t)+9.27*g((t+.854)/.62)
    bottom = 405.+9.2*(1.-co) + 2.55*sin(2.5*t) + 1.7*cos(6.5*t)
    v = top+(bottom-top)*z
    ridge = -13.4*groove((z-.44-.152*cos(t*3.5-.46))/.147)*g(t/1.17)
    ridge += 10.6*groove((z-.814+.09*sin(3.1*t))/.153)*g((abs(t)-.89)/.6)
    ridge += 4.57*cos(8*t-4.5*z)*g((abs(t)-1.2)/.794)
    ridge += -5.9*g((abs(t)-.72+.142*z)/.088)*ramp((z-.13)/.463)
    ridge += 9.31*groove((abs(t)-1.068+.261*z)/.138)*g((z-.542)/.332)
    radius = (1.21*ripple(t,v) + ridge + lift + .86*cos(24.*t+.17*v)
              + 1.76*sin(21.*t+7.3*z)*g((abs(t)-.87)/.56))
    x = 509.1 + (181.5-16.*z+radius+6.94*g((z-.116)/.24))*si + 2.8*cos(2*t)
    d = 1.81-(145-12.4*z+radius)*co-6.7*cos(3*t+z)
    return xyz(x,v,d)


_sleeve = profile([
    # Drop, distance from spine, transverse radius, AP radius, depth
    [444,224, 11,22,  0],
    [458,240, 31,41, -2],
    [482,257, 50,64,  4],
    [518,263, 74,82,  2],
    [561,273, 83,91, -1],
    [612,282, 89,96, -5],
    [690,302, 91,99, -8],
    [754,316, 93,93,-14],
    [802,322, 91,99,-23],
    [850,325, 94,99,-29],
    [898,329, 92,96,-26],
    [944,335, 91,97,-18],
    [1003,342, 86,92, -8],
    [1061,355, 83,87,  7],
    [1110,364, 78,83, 18],
    [1166,377, 75,76, 29],
    [1202,389, 71,72, 43],
    [1231,394, 68,68, 54],
    [1257,397, 56,60, 62],
    [1278,398, 51,53, 68],
    [1315,398, 48,51, 73],
    [1328,398, 43,46, 76],
])


def compressed_arm(a,v,side):
    """Individual cloth ridges follow the arm rather than circling it.

    Each line describes drop at centre back, outer inclination, curvature,
    bunching amplitude, underfold width, meridian of tension and span.
    The second Gaussian is the more tightly pinched fabric inside the turn.
    """
    if side < 0:
        ridges = [
            (654., -55.,-13., 11.,23.,-.34,.95),
            (706.,  24., 18.,-13.,21., .11,1.04),
            (735., -16., -7., 12.,26.,-.22,1.24),
            (779.,  46., -9., 17.,17., .48,1.13),
            (807.,  33., 24.,-11.,31.,-.26,.88),
            (855., -39., 15., 14.,28., .21,.96),
            (892.,  -8.,-26.,-14.,22., .67,1.14),
            (923., -41.,-19., 18.,26., .79,1.27),
            (944.,  24., -9., 13.,19.,-.42,.78),
            (985.,  49.,-34.,-17.,29., .36,1.12),
            (1034., 68., 21., 18.,31., .67,1.33),
            (1087.,-45., -9., -9.,35.,-.43,1.05),
            (1134., 38., 12., 13.,26., .84,.92),
            (1166.,-28., 26.,-18.,21., .67,1.38),
            (1198., 28., 22., 15.,16., .91,1.22),
            (1227.,  5.,-18.,-12.,16., .74,1.05),
            (1253.,-15.,  4., 10.,17.,-.31,1.26),
        ]
    else:
        ridges = [
            (671.,  46., -9.,-12.,19.,-.52,.88),
            (704., -26.,  7., 11.,31.,-.36,1.05),
            (727.,  64.,-11.,-13.,23.,-.46,.89),
            (771.,  31.,-17., 17.,26., .36,1.41),
            (821., -39.,-14.,-14.,31., .48,1.09),
            (839., -54.,  9., 16.,23.,-.17,.94),
            (877.,  24.,-15., 18.,29., .82,1.31),
            (904.,  41.,-21.,-16.,19., .83,1.16),
            (927.,  48., 11., 16.,27.,-.38,.96),
            (963., -41., 17., 13.,26., .72,1.06),
            (991.,  19., -8.,-13.,29., .56,1.14),
            (1056.,-53., 26., 17.,29., .39,1.42),
            (1093.,-18., 13.,-12.,23.,-.27,1.09),
            (1132.,-46.,  7., 14.,22., .69,.81),
            (1169., 53.,-23.,-14.,26., .71,1.23),
            (1203., 24., -6., 15.,25., .86,.97),
            (1235.,-32.,  7.,-11.,15., .69,.87),
            (1257.,-28., -6.,  9.,12., .52,1.23),
        ]
    result=np.zeros_like(a,float)
    for i,(drop,slant,curl,amplitude,width,center,spread) in enumerate(ridges):
        q=delta(a,center)
        shift=slant*sin(a)+curl*sin(q*2.21)
        shift+=4.4*sin(3.*q-i*.71)+1.3*cos(7.*q+i)
        reach=g(q/spread)
        dist=(v-drop-shift)/(width*(1.+.227*sin(1.7*q+i*.883)))
        turn=-.391*g((dist-1.11)/.411)+g(dist)-.24*g((dist+.81)/.528)
        result+=amplitude*turn*reach
    return 20.8*np.tanh(result/20.4)


def forearm_roll(a,v,side):
    """Projected depth of the raised, relaxed panel between sleeve seams."""
    if side>0:
        cuts=[
            (705.,19.,-9.2,-27.,12.),
            (753.,33., 9.4, 36.,-7.),
            (814.,19.,-15., 14.,-18.),
            (842.,25.,19.3,-28.,-9.),
            (897.,27.,-14.,-47.,8.),
            (936.,34.,13.2, 29.,13.),
            (964.,18.,-14.3,-37.,-8.1),
            (1012.,26.,16.9,-21.,-24.),
            (1081.,31.,-11.2,61.,11.),
            (1127.,29.,17.8,33.,-14.),
            (1174.,22.,-15.4,-53.,-8.2),
            (1209.,22.,15.,-23.,19.),
            (1244.,18.,-11.,19.,8.1),
        ]
    else:
        cuts=[
            (682.,29.,9.2,-62.,-18.),
            (726.,31.,-13.2,21.,13.),
            (782.,28.,17.4,38.,5.4),
            (817.,19.,-14.1,53.,-13.),
            (862.,36.,12.6,-28.,10.),
            (909.,27.,-15.2,-36.,-4.3),
            (945.,24.,18.4,-13.,16.1),
            (1004.,26.,-15.5,37.,-8.),
            (1032.,29.,17.7,56.,-7.),
            (1106.,35.,-14.,-46.,15.),
            (1152.,27.,16.,-31.,-6.2),
            (1187.,24.,-10.,54.,13.),
            (1216.,18.,14.3,39.,17.),
        ]
    relief=np.zeros_like(v,float)
    for y,w,m,tilt,bend in cuts:
        path=v-y-tilt*sin(a)-bend*sin(2.3*a+y*.017)
        x=path/w
        relief+=m*(g(x)-.283*g((x+.923)/.352))
    return 19.8*np.tanh(relief/17.3)*g((a-.057)/1.074)


def sleeve(sign):
    side = sign
    def piece(t, v, lift=0.):
        t,v = np.broadcast_arrays(t,v)
        off, rx, ry, depth = np.moveaxis(_sleeve(v),-1,0)
        a = side*t
        si, co = sin(a), cos(a)
        cuff = ramp((v-1253)/24.)
        cap = ramp((v-453)/66.)
        # A set-in raglan sleeve. The upper arm hangs, the elbow and forearm
        # compress along a shallow bend. The seam takes the residual tension.
        upper = (3.84*cos(7*a + .012*v + .24*side) + 3.37*cos(12*a - .007*v) +
                 2.1*sin(15*a+.018*v)) * g((v-631)/169.)
        upper += (13.4*groove((v-668-103*si-16.*sin(3*a))/22.)-
                  7.92*groove((v-585+69*sin(1.4*a)+12.*sin(4*a))/14.)) * g((a+.391)/.751)
        upper += 10.12*groove((a+.244-.00151*(v-555))/.216)*g((v-585)/104.)
        wr = compressed_arm(a,v,side)
        wr += 2.66*sin(9*a+.021*v)*g((v-953.)/217.)
        crush = (1.91*cos(21*a-.046*v+.347)+2.11*sin(37*a-.009*v+side) +
                 1.83*cos(18*t-.06*v) + 2.43*cos(29*a+.012*v))*g((v-1284)/48)
        seam = .96*groove((a-.086-.063*sin(.013*v)-side*.02)/.032)
        r = cap * (upper + wr * (1.-cuff) + crush + 1.039*ripple(a,v,side) + seam)
        r += lift
        span = (off + (rx+r)*si + side*4.23*sin(.006*v+.38) - 8.8*g((v-690.)/134.)
                + 5.7*g((v-814.)/52.) - 6.4*g((v-876.)/41.) - side*8.7*ramp((v-914.)/188.))
        span += (7.6 if side<0 else 2.4)*g((v-948.)/139.)
        span += (6.7 if side<0 else 1.3)*ramp((v-1111.)/181.)
        x = 512 + side * span
        d = depth-(ry+r)*co+5.44*side-forearm_roll(a,v,side)
        y = (v + 2.49*sin(a*3.+v*.012) + 1.52*cos(4*a-.029*v) +
             5.45*sin(a+.71*side)+side*5.28 + (3.33+5*cuff)*si)
        return xyz(x,y,d)
    return piece


def trousers(t, v, lift=0.):
    si, co = sin(t), cos(t)
    bend = ramp((v-1285.)/255.)
    knee = 3.1*cos(9*t+.026*v) + 1.44*sin(16*t-.018*v)
    # Centre seam turns into the natural break between legs.
    gap = (9.93 + 102.*bend)*g(t/(.173+.084*bend))
    r = (4.6*groove((v-1360.+63.*sin(t*2.55))/28.) +
         10.4*groove((v-1420.-72.*sin(t*3.1))/22.3) -
         6.8*groove((v-1490.+71.*abs(t))/17.8) + knee + lift)
    x = 505.+(295.+10.9*bend+r)*si
    d = 16.1-(165.+r+16.*g((v-1377.)/135.))*co + gap
    return xyz(x,v+.98*ripple(t,v),d)


def back_uv(t, v):
    return metric(t*239.,v)
