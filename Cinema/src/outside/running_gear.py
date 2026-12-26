"""Load contact patch, open ventilation wells and formed steel rims."""
from .forming import *

def point(x,r,a):
    # Hub sits 376 mm over the pavement. The unloaded tyre is 386 mm
    # in radius. The load spreads the shoulder above the flattened footprint.
    y=r*cos(a)
    z=r*sin(a)
    press=min(1.,max(0.,(-z-.282)/.092))
    return (x*(1+.026*press*press),y,max(-.3762,z))

def profile(g,mat,stations,n=72,cap=False):
    loft(g,mat,[[point(x,r,i*2*pi/n) for i in range(n)] for x,r in stations],cap)

def tyre(g):
    wall=[(-.084,.207),(-.097,.224),(-.109,.256),(-.116,.288),(-.115,.315),
          (-.111,.343),(-.104,.358),(-.096,.368),(-.089,.373),(-.077,.376)]
    profile(g,'rubber',wall+[(-x,r) for x,r in reversed(wall)]+[wall[0]],96)
    for x,r in ((.111,.259),(.115,.28),(.116,.292),(.114,.328),(.111,.342)):
        profile(g,'boot',[(x-.003,r+.003),(x+.0017,r+.0018),
                           (x+.0021,r-.0016),(x-.003,r-.003)],72)
    for flank in BOTH:
        for j in range(48):
            # Alternating shoulder pitches carry diagonal drainage slots down
            # each side. Leave the centre rib slightly more proud at the crown.
            mid=(j+.151*flank)*2*pi/48
            for band,(start,stop) in enumerate(((.0025,.04),(.045,.094))):
                sections=[]
                for shoulder in (0,1,2):
                    span=(.456,.436,.368)[shoulder]*2*pi/48
                    lo,hi=start+.001*shoulder,stop-.001*shoulder
                    ring=[]
                    for f,side in ((0,-1),(.46,-1),(1,-1),(1,1),(.46,1),(0,1)):
                        x=lo+(hi-lo)*f
                        r=(.373,.382,.386)[shoulder]-.008*(x/.094)**4
                        a=mid+span*side-.37*x-(.031*f*f if band else 0)
                        ring.append(point(flank*x,r,a))
                    if flank>0:ring.reverse()
                    sections.append(ring)
                loft(g,'tread',sections)
    # Protective sidewall pads above the bead stay clear of the tread.
    for i in range(32):
        mid=2*pi*i/32
        rings=[]
        for xx in (.11,.117):
            rings.append([point(xx,r,mid+a) for r,a in ((.301,-.062),(.321,-.044),(.321,.051),(.301,.064))])
        loft(g,'rubber',rings)

def vent(g,angle):
    # One pressed sector with an open round throat and turned-in margin.
    # The outer edges meet the adjacent sectors and the two concentric lands.
    stations=[[],[],[],[]]
    for i in range(24):
        phi=2*pi*i/24
        u,v=cos(phi),sin(phi)
        scale=max(abs(u),abs(v))
        r=.158+.033*u/scale
        a=angle+pi/15*v/scale
        stations[0].append(point(.111-.042*(r-.125)/.066,r,a))
        for k,(hole,inset) in enumerate(((.022,0),(.018,.003),(.017,.011)),1):
            y=.158+hole*u
            z=hole*v
            r=sqrt(y*y+z*z)
            x=.111-.042*(r-.125)/.066-inset
            stations[k].append((x,y*cos(angle)-z*sin(angle),z*cos(angle)+y*sin(angle)))
    loft(g,'steel',stations,False)

def wheel(g,x,y):
    with g.at((x,y,.375),0 if x>0 else pi):
        tyre(g)
        # Offset steel drum with a rolled rim. The brake and axle are visible
        # through the ventilation wells instead of printed dots on the web.
        profile(g,'steel',[(-.082,.211),(-.077,.205),(.081,.205),(.1,.213),
                            (.105,.213),(.107,.205),(.103,.198),(.09,.196),
                            (.072,.194),(.069,.191)],120)
        profile(g,'iron',[(-.076,.2),(.026,.197),(.035,.176)],72,True)
        profile(g,'zinc',[(.111,.125),(.117,.118),(.119,.106),(.118,.1),
                          (.113,.094),(.112,.064),(.115,.058),(.121,.054)],120,True)
        profile(g,'black',[(.116,.059),(.133,.062),(.144,.055),(.149,.047),
                            (.15,.034)],48,True)
        for j in range(15):
            vent(g,2*pi*j/15)
        for u,v in circle(6):
            y,z=.081*u,.081*v
            g.round('iron',(.111,y,z),(.116,y,z),.018,18,.017)
            g.round('zinc',(.116,y,z),(.12,y,z),.015,18,.014)
            g.round('chrome',(.12,y,z),(.137,y,z),.013,6)
            g.round('steel',(.137,y,z),(.14,y,z),.011,10,.009)
        g.round('rubber',(.079,.095,.169),(.104,.096,.17),.009,12,.007)
        g.round('rubber',(.104,.096,.17),(.127,.098,.171),.007,12,.006)
        g.round('brass',(.127,.098,.171),(.133,.1,.173),.005,8)
        g.round('black',(.133,.1,.173),(.144,.103,.176),.0061,10)

