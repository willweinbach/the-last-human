"""Independent plant line, dry coolers, roof access and anchored primary feed."""
from .fabricate import *
from . import rotor
from .structure import rail, ladder, louvers, bulkhead
from .surfaces import GOLD,ICE,RED,SCANS
from PIL import Image
from random import Random

def ring(g,mat,x,y,z,r,t,n=36):
    g.wire(mat,t,[(x+u*r,y+v*r,z) for u,v in circle(n)+[(1,0)]])

def mast(g):
    def corner(i,z):
        a=(i%3)*2*pi/3
        d=.73-.027*z
        return (d*cos(a),d*sin(a),z)
    for j in range(10):
        z=j*1.1
        for k in range(3):
            a=corner(k,z)
            b=corner(k+1,z)
            c=corner(k,z+1.1)
            d=corner(k+1,z+1.1)
            g.round('zinc',a,c,.044,7)
            g.round('steel',a,b,.029,6)
            g.round('iron',a,d,.022,6)
            g.round('iron',b,c,.022,6)
    for i in range(3):
        a=corner(i,11)
        b=corner(i+1,11)
        g.round('steel',a,b,.059)
        g.round('steel',a,(0,0,11.4),.038)
    for j in range(5):
        g.wire('black',.024,[(*corner(2,0)[:2],0),(-.27+j*.054,-.431,5),(-.28+j*.054,-.357,9),(.1,-.28,11)])
    for k in range(3):
        with g.at((0,0,8.9),2*pi*k/3+.42):
            g.post('zinc',0,-1.11,-1.49,1.57,.043)
            g.box('panel',(0,-1.26,.2),(.277,.182,2.18),.059)
            for j in BOTH:
                g.round('steel',(0,-.326,j*.75),(0,-1.19,j*.75),.044)
            for j in range(3):
                g.post('alum',j*.053,-1.26,-.983,-.861,.026)
                g.wire('rubber',.022,[(j*.053,-1.26,-.81),(j*.053,-1.24,-1.3),(j*.053,-1.18,-1.38),(.13,-.51,-1.31),(.03,-.37,-1.83)])
    for z,a in [(5.44,-1.28),(7.16,.36)]:
        with g.at((0,0,z),a):
            g.round('iron',(0,0,0),(0,-1.23,0),.13)
            g.round('zinc',(0,-1.07,0),(0,-1.38,0),.38,24,.836)
            g.round('alum',(0,-1.38,0),(0,-1.404,0),.845,24)
            g.round('panel',(0,-1.404,0),(0,-1.52,0),.812,24,.069)
            for u,v in circle(20):
                g.round('steel',(.818*u,-1.388,.818*v),(.818*u,-1.421,.818*v),.013,6)
    g.post('zinc',0,0,10.8,12.98,.08,10,.025)
    g.post('black',0,0,11.36,11.72,.154)
    g.post('beacon',0,0,11.72,11.931,.111)
    g.point('Repeater · obstruction lamp',(0,-.143,11.794),RED,6.4,.12)
    for i in range(3):
        a=i*2*pi/3
        g.sag('zinc',.012,corner(i,7.7),(cos(a)*6.4,sin(a)*6.4,0),.076)

def fluid_cooler(g,w=4.53,length=4.26):
    rotor.mounts(g,w,length)
    g.box('graphite',(0,0,1.75),(w,length,2.656))
    g.box('panel',(0,0,.724),(w+.122,length+.159,.483))
    for i in range(4):
        with g.at(O,i*pi/2):
            a,b=(w,length) if i%2==0 else (length,w)
            louvers(g,0,-b*.5-.021,1.886,a+.003,1.723,.119)
            for j in BOTH:
                g.box('alum',(j*(a*.5-.089),-b*.5-.23,1.73),(.127,.164,2.66))
            g.box('zinc',(0,-b*.5-.108,2.898),(a+.179,.27,.225))
    for i in BOTH:
        for j in BOTH:
            x,y=i*w*.238,j*length*.238
            rotor.assemble(g,x,y)
    for i in (0,1):
        x=w*.5+.38+i*.365
        g.post('powder',x,1,.027,2.77,.129)
        for z in (.225,.348,2.406,2.521):
            g.post('iron',x,1,z,z+.065,.165)
        g.round('zinc',(x,1,2.66),(w*.5,1,2.66),.118)

def ductbank(g):
    for x in (-1.42,1.42):
        g.box('cast1',(x,.0,.27),(.54,1.94,.54),.02)
        for j in BOTH:
            g.box('zinc',(x,.658*j,2.046),(.169,.18,3.14))
        g.box('iron',(x,0,3.56),(.28,2.18,.215))
        g.box('iron',(x,0,.588),(.24,1.79,.155))
    g.box('powder',(0,0,1.838),(2.66,1.69,2.392),.049)
    for i in range(26):
        x=(i-12.5)*.094
        g.box('panel',(x,-.991,1.88),(.035,.458,1.963))
    for j in (1.026,2.672):
        g.round('zinc',(-1.34,-1.224,j),(1.34,-1.224,j),.038)
    g.box('zinc',(0,0,3.088),(2.895,1.935,.118),.021)
    g.post('iron',0,0,3.09,3.473,.43)
    g.box('zinc',(.771,-1.337,1.667),(.726,.31,.964),.021)
    g.box('rubber',(.771,-1.502,1.667),(.661,.022,.893))
    g.box('panel',(.771,-1.517,1.667),(.647,.02,.882),.009)
    g.box('iron',(.998,-1.541,1.58),(.051,.049,.188))
    g.box('steel',(.779,-1.432,2.176),(.797,.503,.048),rot=(.13,0,0))
    for z in (1.377,1.849):
        g.post('zinc',.442,-1.534,z-.074,z+.074,.021,8)
    # Folded rain hood and a sealed inspection strip over the two dials.
    g.box('zinc',(-.457,-1.417,2.869),(.921,.484,.04),.008,rot=(.104,0,0))
    g.box('graphite',(-.457,-1.568,2.816),(.729,.067,.035),.005)
    g.box('lamp',(-.457,-1.567,2.795),(.704,.04,.013),.004)
    g.lamp('Oil circulation · inspection',(-.457,-1.564,2.781),(-.457,-1.375,2.39),(.876,.92,1),.586,.695,.042,2.137)
    for k in BOTH:
        g.box('zinc',(-.457+k*.414,-1.389,2.812),(.02,.416,.113))
        g.round('steel',(-.457+k*.414,-1.383,2.791),(-.457+k*.414,-1.213,2.791),.008,6)
    with Image.open(SCANS/'gaugeFace.png') as face:
        scale=(.198,.004,.604,.992) if face.width/face.height>1.54 else (0,0,1,1)
    for x in (-.687,-.235):
        g.round('powder',(x,-1.079,2.489),(x,-1.362,2.489),.142,18)
        g.round('steel',(x,-1.359,2.489),(x,-1.364,2.489),.15,36)
        g.round('rubber',(x,-1.363,2.489),(x,-1.371,2.489),.126,36)
        g.round('porcelain',(x,-1.369,2.489),(x,-1.377,2.489),.117,36)
        g.wire('chrome',.0051,[(x+.117*cos(j*pi/24),-1.385,2.489+.117*sin(j*pi/24)) for j in range(49)],1)
        for j in range(3):
            a=j*2*pi/3
            u=x+.135*sin(a)
            z=2.489+.135*cos(a)
            g.round('iron',(u,-1.37,z),(u,-1.362,z),.009,8)
            g.box('black',(u,-1.371,z),(.011,.002,.002),rot=(0,a+.315,0))
        g.fitted('dial',(x,-1.378,2.489),.221,.221,uv=scale,corner=.5,sides=9)
        g.round('iron',(x,-1.381,2.489),(x-.075,-1.381,2.523 if x<-.5 else 2.547),.006,6,.001)
        g.round('iron',(x,-1.378,2.489),(x,-1.384,2.489),.009,12)
        g.round('glass',(x,-1.382,2.489),(x,-1.386,2.489),.113,36)
    for j in range(4):
        g.wire('rubber',.027,[(.536+j*.119,-1.343,1.242),(.536+j*.119,-1.342,.843),
                             (.533+j*.118,-1.376,.683),(.539+j*.118,-1.571,.653),
                             (.556+j*.115,-1.643,.519),(.556+j*.115,-1.643,.04)])
        g.post('steel',.536+j*.119,-1.344,1.119,1.194,.043)
    for x in (-.93,0,.93):
        g.post('black',x,-.595,3.569,4.89,.081)
        for i in range(11):
            z=3.69+.096*i
            g.post('porcelain',x,-.595,z,z+.052,.156,12,.085)
        g.post('alum',x,-.595,4.71,4.917,.11)
        g.post('iron',x,-.595,4.819,4.948,.064)
        g.wire('iron',.034,[(x,-.595,4.843),(x,-.56,5.38),(x,.072,5.825),(x,.3,6.077)])

def mains(g):
    poles=[(23.84,7.69,13.871),(29.55,-14.05,14.42),(36.58,-37.43,14.903)]
    for j,(x,y,z) in enumerate(poles):
        with g.at((x,y,0),.274):
            g.post('cast1',0,0,0,z,.244,16,.126)
            g.post('iron',0,0,0,1.13,.32)
            for h in (z-.89,z-2.365):
                g.box('iron',(0,0,h),(4.632,.161,.207))
                for i in BOTH:
                    g.beam('steel',(0,0,h-1.03),(i*1.47,0,h),.065)
                for a in (-1.96,-.84,.84,1.96):
                    g.post('steel',a,0,h,h+.526,.042)
                    for k in range(4):
                        g.post('porcelain',a,0,h+.137+k*.08,h+.192+k*.08,.121,10,.067)
            for k in range(7):
                h=z-3.34-k*.211
                g.post('iron',0,0,h,h+.04,.19)
            if j==1:
                g.round('zinc',(0,0,8.16),(-2.4,0,8.77),.068)
                g.box('iron',(-2.56,0,8.761),(1.12,.49,.205),.039)
                g.box('amber',(-2.56,0,8.635),(.982,.411,.078))
                g.lamp('Lot · sodium',(-2.56,0,8.59),(-6.37,.69,0),GOLD,664,.987,.413)
        if j:
            xx,yy,zz=poles[j-1]
            for h in (-.369,-1.842):
                for a in (-1.96,-.84,.84,1.96):
                    g.sag('zinc',.017,(xx+.963*a,yy+.271*a,zz+h),(x+.963*a,y+.271*a,z+h),.97+.049*a,.116,28)
            for k in range(3):
                a=k*.15
                g.sag('rubber',.041,(xx+a,yy,zz-4.02-a),(x+a,y,z-4.02-a),1.55+.19*k,.062,31)
    for i in range(3):
        x=23.9+i*4.2
        g.box('slab',(x,2.82,.191),(3.91,4.32,.391),.023)
        with g.at((x,2.82,.37)):
            ductbank(g)
        for a in (-.93,0,.93):
            g.sag('iron',.044,(x+a,3.12,6.437),(x+a,7.62,8.56),.56)
    for x in (22.27,27.67,33.12):
        g.post('iron',x,7.62,0,9.51,.13)
        for j in BOTH:
            g.beam('zinc',(x,7.62,7.008),(x+j*1.356,7.62,8.61),.099)
    g.box('steel',(27.65,7.62,8.618),(13.712,.23,.236))
    g.flush('Primary feed · suspended conductors')

def build(g):
    with g.at((-26.97,13.86,9.134),.27):mast(g)
    with g.at((-26.97,13.86,0)):
        for k in range(9):
            for i in range(3):
                a=i*2*pi/3
                b=(i+1)*2*pi/3
                pt=lambda a,k: (cos(a)*(1.04-.033*k),sin(a)*(1.04-.033*k),k*1.015)
                g.round('steel',pt(a,k),pt(a,k+1),.087,8)
                g.round('iron',pt(a,k),pt(b,k+1),.041,6)
                g.round('iron',pt(b,k),pt(a,k+1),.041,6)
                g.round('steel',pt(a,k),pt(b,k),.057,6)
    for x in (-17.6,-12,12.91,18.42):
        with g.at((x,13.17,9.134)):
            fluid_cooler(g)
    for x in (-4.77,1.18,7.13):
        with g.at((x,14.21,9.134)):
            fluid_cooler(g)
    rail(g,-4.86,11.55,.148,9.889)
    rail(g,-11.51,-5.19,-.38,13.63)
    with g.at((-5.28,4.54,0),pi/2):rail(g,-4.9,4.81,0,13.63)
    for j in range(4):
        x=6.56+j*1.16
        z=14.62-(j%2)*.17
        g.post('iron',x,18,9.14,z,.334,24)
        for h in (10.72,12.51,13.93,z-.14):
            g.post('steel',x,18,h,h+.089,.378,24)
        g.post('black',x,18,z,z+.039,.296,24)
    g.box('zinc',(8.21,18,12.38),(5.635,.936,.216))
    ladder(g,11.27,-.3,1.29,9.876,True)
    g.flush('Mechanical deck · louvers, cooling, radio')
    mains(g)
    pipebridge(g)


def valve(g,x,y,z):
    """Clamp-on isolation valve at a rising supply leg."""
    with g.at((x,y,z)):
        g.post('iron',0,0,-.195,.195,.227,20)
        for j in BOTH:
            h=.174*j
            g.post('powder',0,0,h-.034,h+.034,.288,24)
            for u,v in circle(12):
                g.post('steel',.255*u,.255*v,h-.054,h+.054,.021,6)
        g.round('zinc',(0,-.15,0),(0,-.389,0),.058)
        g.box('grit',(0,-.386,0),(.187,.127,.155),.026)
        g.round('steel',(0,-.406,0),(0,-.568,0),.031)
        g.wire('tripTrim',.017,[(.218*u,-.538,.218*v) for u,v in circle(24)+[(1,0)]],1)
        for u,v in circle(5):
            g.round('tripTrim',(0,-.551,0),(.211*u,-.538,.211*v),.013,6)
        g.round('steel',(0,-.538,0),(0,-.579,0),.032,6)

def pipebridge(g):
    """Roof loop crosses above the plant access, leaving the door approach clear."""
    for sign in BOTH:
        x=16.44+sign*2.744
        g.box('slab',(x,5.414,.245),(.771,1.529,.501),.037)
        g.box('iron',(x,5.414,.526),(.652,1.305,.114),.011)
        for j in BOTH:
            y=5.414+j*.494
            g.box('graphite',(x,y,2.261),(.171,.172,3.389))
            for k in BOTH:
                g.post('zinc',x+k*.2,y,.568,.642,.037,6)
                g.beam('iron',(x,y,3.069),(x+k*.667,y,3.721),.082)
        for z in (.755,2.855,3.773):
            g.box('iron',(x,5.414,z),(.144,1.487,.159))
    for i in range(9):
        x=11.839+i*.966
        g.box('iron',(x,5.39,3.819),(.142,1.603,.147))
        for z in (3.744,3.886):
            g.box('zinc',(x,5.398,z),(.194,1.606,.023))
    for j in BOTH:
        y=5.413+j*.699
        for z in (3.716,4.725):
            g.box('graphite',(15.826,y,z),(8.666,.129,.092))
            g.box('steel',(15.826,y,z+.047),(8.685,.153,.023))
        for i in range(10):
            x=11.737+i*.9
            g.box('iron',(x,y,4.202),(.076,.069,1.013))
            if i<9:
                g.beam('steel',(x,y,3.731 if i%2 else 4.722),(x+.902,y,4.722 if i%2 else 3.731),.047)
    for i in range(2):
        y=5.133+i*.543
        z=4.19
        x=18.302+i*.689
        end=x-.489
        g.round('alum',(11.42,y,z),(end,y,z),.181,22)
        for k in range(7):
            a=11.69+k*.965
            g.round('zinc',(a,y,z),(a+.055,y,z),.194,20)
            g.box('iron',(a,y,3.959),(.151,.453,.131))
        g.wire('alum',.181,[(end+.489*sin(k*pi/28),y,z-.489+.489*cos(k*pi/28)) for k in range(15)],2)
        g.post('steel',x,y,.039,z-.489,.181,24)
        for h in (.309,1.026,2.112,3.518):
            g.post('zinc',x,y,h,h+.074,.2,20)
        valve(g,x,y,1.463+.175*i)
        g.post('iron',x,y,.038,.171,.255,18)
        g.box('slab',(x,y,.063),(.528,.611,.119),.01)
    for j in range(5):
        y=5.095+j*.144
        g.round('isolation',(11.397,y,4.581),(19.774,y,4.581),.047,8)
        g.wire('isolation',.047,[(19.774,y,4.581),(19.91,y+.074,4.581),
                                 (19.969+j*.088,y+.168,4.581),(19.969+j*.088,8.911,4.581)])
    for i in range(5):
        x=11.973+i*1.822
        g.box('zinc',(x,5.393,4.487),(.096,1.423,.073))
    for x in (15.703,16.669):
        g.box('zinc',(x,4.889,3.716),(.145,.232,.036),.004)
        g.box('steel',(x+.058,4.889,3.673),(.043,.192,.122),.003)
        g.box('rubber',(x+.058,4.889,3.654),(.054,.221,.011),.001)
        for j in BOTH:g.post('iron',x-.029,4.889+j*.078,3.685,3.713,.012,6)
    g.box('powder',(16.39,4.889,3.575),(1.356,.247,.158))
    g.box('fluor',(16.39,4.889,3.48),(1.19,.19,.049),.009)
    g.lamp('Plant approach',(16.39,4.889,3.425),(16.39,6.866,0),ICE,62,1.21,.189,2.52)
    bulkhead(g,13.015,8.99,7.686,False,113,.068)
    g.flush('East plant · insulated water mains')
