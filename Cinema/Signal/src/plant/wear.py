"""Physical finishing details for close lenses."""
import random
from math import sin, cos, pi
from craft import box, fastener, letter, metal, pipe, rod, spring, turn, web

def dotdust(x,y,z,w,h,mat,parent,seed,count=56):
    # Tiny grains gather around the screens. Kept well below the cap size.
    rng=random.Random(seed)
    v=[];f=[]
    for i in range(count):
        radius=rng.uniform(.000075,.000226)
        X=x+w*rng.uniform(-.48,.48)
        Z=z+h*rng.uniform(-.48,.48)
        Y=y-radius*rng.random()
        n=len(v)
        v.extend([(X-radius,Y,Z),(X-.21*radius,Y-.4*radius,Z-radius),(X+radius,Y,Z-.2*radius),(X+.14*radius,Y,Z+.88*radius)])
        f.append((n,n+1,n+2,n+3))
    return web('Trapped dust',v,f,mat,parent)

def scratches(x,y,z,w,h,mat,parent,seed,count=55):
    rng=random.Random(seed)
    v=[];f=[]
    for i in range(count):
        X=x+w*rng.uniform(-.45,.45)
        Z=z+h*rng.uniform(-.45,.45)
        phi=rng.gauss(-.54,.17) if i%4 else rng.uniform(-pi,pi)
        size=rng.uniform(.00081,.01045)
        thick=rng.uniform(.000044,.000179)
        n=len(v)
        for dx,dz in ((-size*.4,0),(-size*.05,-thick*.62),(.4*size,-thick*.29),(.52*size,.05*thick),(.064*size,thick*.44)):
            v.append((X+dx*cos(phi)+dz*sin(phi),y,Z+dx*sin(phi)-dz*cos(phi)))
        f.append(tuple(range(n,n+5)))
    return web('Hairline abrasions',v,f,mat,parent)

def garment(k,cover):
    # The real guard travels past this pair of cable looms on its way up.
    tool=metal('Urethane boot scrapes','c34429',.48,.28,.3)
    black=k['black'];gold=k['gold'];steel=k['etched']
    for s in (-1,1):
        p=s*.171
        for j in range(2):
            x=p+s*j*.019
            pipe('Lock lead',[(x,.034,1.602),(x,.011,1.579),(x-.006*s,.009,1.524),
                      (x-.012*s,.007,1.473),(x,.014,1.443),(x,.027,1.438)],.0046,
                k['rubber'] if j else k['patina'],res=3,bezier=True)
            for z in (1.602,1.438):
                rod('Cable sheath',(x,.070,z),(x,.025,z),.007,k['vane'],N=20,lip=.0005)
                rod('Nut',(x,.039,z),(x,.033,z),.0094,gold,N=6)
            for k1 in range(3):
                zz=1.471+k1*.0031
                rod('Tie',(x-.012*s,.007,zz),(x-.012*s,.007,zz+.002),.0056,steel,N=22)
        # A tapered plate and an alarm arrow, built from folded layers.
        col=.243*s
        for i in range(2):
            z=1.461-.018*i
            web('Down arrows',[(col+a,.0668,z+b) for a,b in [(-.015,.008),(-.015,.002),(0,-.005),(.015,.002),(.015,.008),(0,.001)]],
                [(0,1,2,5),(2,3,4,5)],k['orange'])
        rod('If opened tamper tag',(col,.068,1.478),(col,.058,1.478),.005,gold,N=28,lip=.001)
        # Shield baffle fasteners and abrasions travel with the actual game mesh.
        for i in range(7):
            a=.097+i*.074
            rod('Spring fastener',(s*.295,-.018,-a),(s*.295,-.021,-a),.0038,steel,cover,N=20,lip=.0005)
        scratches(s*.292,-.01776,-.32,.021,.53,tool,cover,43+s,66)
        for z in (1.341,1.557):
            fastener((.264*s,.0665,z),.0068,steel,black,angle=z*13.1)
        # Reflections in the grip surround.
        rod('End barrel',(.151*s,-.12687,1.49878),(.156*s,-.12687,1.49878),.0214,k['alloy'],N=32,lip=.00089)
        rod('Axle',(.156*s,-.12687,1.49878),(.162*s,-.12687,1.49878),.0124,k['vane'],N=6)
        # Rolled caps on the lamp ports.
        for i in range(2):
            z=1.482+.142*i
            box('Lens end',(s*.243,.009,z),(.021,.018,.009),k['chrome'],.002)
        # The trip shutter's inner piece does not ride the moving guard.
        for i in range(2):
            xx=(.067+.020*i)*s
            rod('Tension stay',(xx,.045,1.464),(xx,.045,1.339),.0046,k['alloy'],N=32)
            for zz in (1.429,1.375):
                rod('Spring stop',(xx,.045,zz-.003),(xx,.045,zz+.003),.0102,steel,N=22,lip=.0012)
            spring('Tensioner',(xx,.045,1.378),(xx,.045,1.427),.0078,.00165,12,k['chrome'])
        box('Keeper',(.077*s,.053,1.362),(.048,.032,.025),k['black'],.003)
        box('Upper retainer',(.077*s,.049,1.448),(.052,.038,.034),k['vane'],.003)
        fastener((.077*s,.029,1.448),.0062,k['chrome'],black,angle=.42*s)
    # Replace clean surfaces with an accumulation of fine use marks.
    scratches(0,-.15904,1.49878,.074,.024,tool,None,0,19)
    scratches(0,-.00457,-.33,.506,.51,k['etched'],cover,37,44)
    dotdust(0,-.00455,-.34,.54,.53,k['etched'],cover,41,481)
    for row in range(4):
        for col in range(3):
            x=-.692+.1115*(col-1);z=1.444-.084*row
            scratches(x,-.11509,z,.078,.051,k['etched'],None,101+row+9*col,26)
            dotdust(x,-.11511,z,.072,.049,k['alloy'],None,203+row+9*col,27)
    for col in range(3):
        x=-.692+.1115*(col-1)
        scratches(x,-.09301,1.579,.083,.077,k['vane'],None,504+col,24)
        dotdust(x,-.09304,1.579,.094,.082,k['alloy'],None,141+col,51)
    scratches(-.692,-.08089,1.684,.305,.044,k['etched'],None,890,88)
    # Formed louvers replace the game's flat vent finish behind the yoke.
    # No part projects into the swept path of the red guard.
    box('Vent rim',(0,.062,1.164),(.286,.012,.15),k['vane'],.005)
    box('Louver recess',(0,.0548,1.164),(.248,.005,.14),black,.002)
    for i in range(8):
        z=1.107+i*.0163
        fin=box('Rolled louver',(0,.046,z),(.239,.021,.007),k['etched'],.0024)
        fin.rotation_euler[0]=.35
    for s in (-1,1):
        for z in (1.113,1.213):
            fastener((.132*s,.0559,z),.0051,k['alloy'],black,angle=z*17.3*s)
    # A stamped place name is visible even when the guard is open.
    box('Inscribed plate',(0,.0615,1.609),(.198,.013,.054),k['vane'],.0047)
    letter('PLANT',(0,.0542,1.609),.133,.021,k['label'],tracking=1.39)
    for s in (-1,1):fastener((s*.084,.054,1.609),.0054,k['alloy'],black,angle=1.22*s)
    # Stripes remain on the flag during the full stroke.
    for i in range(10):
        dx=(i-4.5)*.0116
        p=[(dx+a,-.03918,1.34+b) for a,b in ((-.006,-.006),(-.0005,-.006),(.006,.006),(.0005,.006))]
        web('Contrast band',p,[(0,1,2,3)],k['black'])
    grip_scuffs(k)
    grip_ribs(k)

def grip_scuffs(k):
    # The raised annular shoulders take most of the abrasion. Individual
    # slivers wrap the real handle profile and stay clear of its printed legend.
    # The lever axis is 4 mm behind the station datum. The grip itself
    # projects 130.87 mm from that axis. Section radii follow the lathe.
    rng=random.Random(34001)
    for mat,count in ((k['rubber'],138),(k['alloy'],63),(k['patina'],216)):
        v=[];faces=[]
        for j in range(count):
            s=rng.choice((-1,1))
            if j%6==0:
                x0=rng.uniform(-.041,.041); r=.03008
                angle=rng.uniform(.61,1.55)
            elif j%3==1:
                x0=rng.uniform(.0989,.10068)*s; r=.03708
                angle=rng.uniform(-1.40,1.44)
            else:
                if j%2:
                    x0=rng.uniform(.10271,.10482)*s; r=.03788
                else:
                    x0=rng.uniform(.10752,.11009)*s; r=.03808
                angle=rng.uniform(-1.28,1.42)
            base=len(v)
            l=rng.uniform(.00034,.0029); thick=rng.uniform(.00011,.00071)
            for a,b in ((-.5,.01),(-.13,-.36),(.45,-.04),(.51,.16),(.06,.52)):
                x=x0+b*thick
                rot=angle+a*l/r
                v.append((x,-.12687-r*cos(rot),1.49878+r*sin(rot)))
            faces.append(tuple(range(base,base+5)))
        web('Wear on rolled lip',v,faces,mat)

def grip_ribs(k):
    # Blackened pressure rivets secure the little raised PULL legend.
    for side in (-1,1):
        root=(side*.0357,-.15889,1.49878)
        turn('Nameplate rivet',root,(0,-1,0),[(0,.00209),(.0003,.00214),
             (.0006,.0019),(.00076,.00136),(.00062,.00081)],k['vane'],28)
        turn('Rivet recess',root,(0,-1,0),[(.00059,.00083),(.00067,.00076)],k['rubber'],22)
    # Only the high points of the seven ribs on each side touch the glove.
    # Curve each rub mark along the crest so it stays on the real section.
    rng=random.Random(117)
    colors=((metal('Burnished rubber','e05731',.26,.18,.44),182),
            (metal('Worn elastomer','ad281a',.48,.051,.52),93),
            (metal('Tracked dust','bf795a',.58,.05,.5),19))
    for mat,count in colors:
        v=[];faces=[]
        for i in range(count):
            sign=rng.choice((-1,1))
            rib=rng.randrange(7)
            x=sign*(.046+rib*.0063+rng.uniform(.00129,.00212))
            rot=rng.gauss(.47,.53)
            radius=.03195+rng.uniform(0,.000034)
            tilt=rng.uniform(-.00027,.00028)
            length=rng.uniform(.016,.142)
            width=rng.uniform(.000087,.000412)
            for j,(a,b) in enumerate(((-.55,.03),(-.24,.45),(.02,.37),(.29,.31),(.5,.02))):
                th=rot+a*length
                ii=len(v)
                for s in (-1,1):
                    v.append((x+tilt*a+s*b*width,-.12687-radius*cos(th),1.49878+radius*sin(th)))
                if j:faces.append((ii-2,ii-1,ii+1,ii))
        web('Burnished rib edges',v,faces,mat)
