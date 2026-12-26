"""Apron paving, catch basins, perimeter access and security equipment."""
from .fabricate import *
from .forming import draw,gasket,turn,cord,tamper,gland,loft
from .optics import cctv,objective
from .gate import operator
from .luminaires import cobra
from .surfaces import GOLD,ICE,WHITE,RED,SCANS
from PIL import Image
from random import Random

def woven(g,length,out):
    # A chain-link strand is a flattened spiral, reversing in front of
    # one neighbor and behind the next. 52 mm clear diamond, 3.8 mm wire.
    z0,z1=.144,2.405
    pitch=(z1-z0)/60
    count=round((length-.191)/pitch/2)*2
    dx=(length-.191)/count
    y0=-out*.049
    for k in range(count):
        x=.0955+dx*(k+.5)
        path=[]
        for i in range(61):
            z=z0+i*pitch
            hand=1 if (k+i)%2==0 else -1
            end=x+hand*(dx*.5+.003)
            if i:path.append((end-hand*.0049,y0+.0038*hand,z-.0044))
            path.append((end,y0,z))
            if i!=60:path.append((end-hand*.0049,y0-.0038*hand,z+.0044))
        g.wire('zinc',.00192,path)
        if k%2:continue
        for z,sign in ((z0,-1),(z1,1)):
            knot=.0955+dx*(k+1)
            g.wire('zinc',.00192,[(knot+.003,y0,z),(knot+.005,y0+.003,z+sign*.006),
                                    (knot,y0+.005,z+sign*.009),(knot-.004,y0+.002,z+sign*.008),(knot-.003,y0,z)])
    for x,sign in ((.096,1),(length-.096,-1)):
        g.box('steel',(x,y0,1.277),(.014,.007,2.31))
        for j in range(7):
            z=.235+j*.341
            g.box('steel',(x-.027*sign,y0,z),(.075,.019,.025))
            g.round('zinc',(x,y0-.026,z),(x,y0+.027,z),.006,6)
            g.round('iron',(x,y0-.028,z),(x,y0-.022,z),.009,6)
    for k in range(1,int(length/.541)):
        x=.541*k
        for z in (z0,z1):
            g.wire('zinc',.00187,[(x+.007*cos(i*pi/7),y0*.34+.036*cos(i*pi/7),z+.031*sin(i*pi/7)) for i in range(16)])

def security_fence(g,length,span=2.67,out=1):
    n=round(length/span)
    unit=length/n
    for k in range(n+1):
        x=k*unit
        r=.076 if k in (0,n) else .046
        g.post('zinc',x,0,0,2.519,r,12)
        g.post('iron',x,0,.028,.157,r+.029,12)
        g.post('steel',x,0,2.519,2.56,r+.012,12,r*.71)
        g.round('zinc',(x,0,2.431),(x,-out*.491,2.927),.026,7)
        g.box('iron',(x,0,.031),(.291,.234,.057),.009)
        for s in BOTH:
            for t in BOTH:g.post('steel',x+.104*s,t*.076,.06,.091,.023,6)
        for z in (.18,1.24,2.39):
            g.post('steel',x,0,z,z+.039,r+.012,12)
            g.box('steel',(x+.067,0,z+.019),(.082,.049,.038))
            g.round('iron',(x+.09,-.043,z+.019),(x+.09,.049,z+.019),.012,6)
        if k==0:continue
        for j in range(3):
            h=2.69+.109*j
            d=-out*(.256+.108*j)
            g.sag('iron',.005,(x-unit,d,h),(x,d,h),.048+.006*j)
            clusters=round(unit/.127)
            for i in range(clusters):
                t=(i+.5)/clusters
                z=h-4*t*(1-t)*(.048+.006*j)
                for u in BOTH:
                    phase=.197*i+.018*j
                    dy=.018*cos(phase+u*pi/4)
                    dz=.018*sin(phase+u*pi/4)
                    g.round('steel',(x-t*unit-.008,d-dy,z-dz),(x-t*unit+.008,d+dy,z+dz),.00138,4)
        if k in (1,n):
            start=x-unit if k==1 else x
            end=x if k==1 else x-unit
            g.round('steel',(start,.028,2.023),(end,.028,2.023),.027,10)
            g.round('iron',(start,.041,.229),(end,.041,2.023),.007,6)
            g.round('steel',(start,.04,.23),(start+.184*(end-start),.04,.559),.016,6)
        for z in (.145,2.406):
            g.round('steel',(x-unit,0,z),(x,0,z),.028,8)
    woven(g,length,out)

def curb(g,a,b,w,z=.17):
    center=(Vector(a)+Vector(b))*.5
    g.beam('slab',(*a,z/2),(*b,z/2),w,z,.018)

def catch(g,x,y,w=2.55):
    with g.at((x,y,0)):
        g.box('grit',(0,0,.003),(w+.048,.442,.008))
        g.box('black',(0,0,.007),(w,.401,.007))
        for j in BOTH:
            g.box('steel',(0,.196*j,.013),(w,.033,.019))
            g.box('iron',(0,.067*j,.014),(w,.023,.02))
        for a in (-.333,0,.333):
            g.box('iron',(w*a,0,.015),(.062,.397,.018))
            g.post('steel',w*a,0,.021,.032,.019,6)
        n=int(w/.05)
        for i in range(n):
            g.box('grit',(w*((i+.5)/n-.5),0,.015),(.019,.38,.018))

def bollard(g,x,y,h=1.143):
    g.post('iron',x,y,.0,.151,.141,20)
    g.post('safety',x,y,.093,h,.104,24)
    for z in (.72,.86):
        g.post('black',x,y,h*z-.036,h*z+.036,.105,24)
    g.post('reflector',x,y,h-.074,h-.02,.106,24)
    g.post('safety',x,y,h,h+.029,.104,24,.085)
    g.post('safety',x,y,h+.029,h+.05,.085,24,.001)
    for u,v in circle(6):g.post('steel',x+.12*u,y+.12*v,.152,.178,.012,6)

def intercom(g):
    # The reader is a folded stainless insert bolted through a weather gasket.
    # The service casing narrows at the back and bears on a tapered foot.
    with g.at((0,0,.251),rot=(-pi/2,0,0)):
        draw(g,'iron',[(0,.352,.361,.026),(.023,.352,.361,.026),(.028,.346,.355,.023)])
        draw(g,'zinc',[(.026,.251,.255,.021),(.045,.251,.255,.021),(.077,.182,.186,.014)])
        draw(g,'powder',[(.071,.163,.171,.026),(.156,.154,.159,.024),(1.044,.146,.148,.019),(1.132,.156,.159,.021)])
        draw(g,'iron',[(1.071,.164,.168,.023),(1.094,.194,.216,.026),(1.128,.22,.248,.031)])
    with g.at((0,0,1.782)):
        draw(g,'zinc',[(-.143,.42,.781,.043),(-.132,.452,.796,.046),(-.088,.487,.816,.042),
                       (.12,.509,.837,.035),(.134,.516,.837,.033),(.149,.512,.827,.031)])
        draw(g,'graphite',[(.147,.498,.818,.031),(.161,.497,.817,.028),(.172,.482,.797,.025)])
        with g.at((0,-.17,0)):
            gasket(g,'rubber',.483,.793,.025,.014,.013)
        draw(g,'phone',[(.176,.466,.776,.019),(.189,.466,.776,.019),(.194,.46,.77,.016)])
    # Deep open-bottom weather guard in a single bent sheet. The leading
    # edge drops slightly and the sides return toward the reader at the foot.
    outline=[]
    for y,z,x,bottom in ((.118,2.231,.259,1.41),(-.148,2.207,.264,1.394),
                         (-.289,2.195,.264,1.436),(-.391,2.184,.262,1.808),(-.405,2.178,.26,1.849)):
        t=.007
        cross=[(x,bottom),(x,z-.02),(x-.006,z-.006),(x-.02,z),(-x+.02,z),(-x+.006,z-.006),(-x,z-.02),(-x,bottom),
               (-x+t,bottom),(-x+t,z-.02),(-x+.011,z-.011),(-x+.02,z-t),(x-.02,z-t),(x-.011,z-.011),(x-t,z-.02),(x-t,bottom)]
        outline.append([(u,y,v) for u,v in cross])
    loft(g,'graphite',outline)
    g.box('alum',(0,-.364,2.167),(.395,.049,.018),.005)
    g.box('fluor',(0,-.364,2.154),(.373,.029,.009),.003)
    g.lamp('Intercom · task light',(0,-.363,2.144),(0,-.189,1.68),ICE,.815,.337,.038,2.47)
    for i in BOTH:
        for j in BOTH:tamper(g,(i*.196,-.194,1.781+j*.349),.009,i*j*.61)
    with g.at((0,-.194,1.984)):
        draw(g,'rubber',[(0,.351,.193,.027),(.008,.349,.192,.026)])
        draw(g,'black',[(.007,.343,.188,.024),(.032,.334,.178,.021),(.037,.324,.168,.017)])
        draw(g,'screen',[(.037,.316,.161,.014),(.042,.312,.159,.013)])
        with g.at((0,-.042,0)):objective(g)
        for j in BOTH:
            for i in (-1,0,1):
                with g.at((.115*j,-.04,i*.033)):
                    turn(g,'graphite',[(0,.011),(.004,.012),(.006,.01)],16)
                    turn(g,'dull',[(.006,.008),(.009,.008),(.011,.006),(.012,.003)],16)
    # Louver lips folded down over a dark mesh, stopping short of the call button.
    for j in range(7):
        with g.at((-.081,-.194,1.868-j*.015)):
            draw(g,'black',[(0,.187,.009,.004),(.002,.183,.008,.004)],3)
            draw(g,'grille',[(.0018,.175,.006,.003),(.0027,.174,.006,.003)],3)
            g.box('phone',(0,-.003,.005),(.18,.008,.003),.001,rot=(-.439,0,0))
    with g.at((.117,-.194,1.817)):
        turn(g,'rubber',[(0,.051),(.006,.052),(.01,.049)])
        turn(g,'chrome',[(.008,.049),(.018,.049),(.021,.046),(.022,.041)])
        turn(g,'tripTrim',[(.021,.041),(.024,.041),(.025,.036)])
        turn(g,'black',[(.024,.035),(.026,.035)])
        turn(g,'steel',[(.025,.032),(.028,.032),(.03,.03),(.031,.024)])
    with Image.open(SCANS/'readerPad.png') as pad:
        tall=pad.height/pad.width>1.65
    for j in range(4):
        for i in range(3):
            p=(-.123+i*.067,-.211,1.707-j*.053)
            with g.at((p[0],-.194,p[2])):
                draw(g,'rubber',[(0,.06,.047,.006),(.004,.061,.047,.006),(.007,.059,.044,.005)],4)
                draw(g,'black',[(.006,.056,.042,.005),(.013,.055,.042,.005)],4)
                draw(g,'gateKey',[(.011,.054,.041,.005),(.026,.052,.039,.005),(.03,.049,.037,.004)],5)
            if tall:
                cx=(.178,.501,.825)[i]
                cy=(.115,.307,.496,.678)[j]
                du,dv=.266,.115
            else:
                cx=(.176,.504,.819)[i]
                cy=(.099,.286,.474,.658)[j]
                du,dv=.242,.13
            g.fitted('pad',(p[0],-.22471,p[2]),.048,.036,(cx-.5*du,cy-.5*dv,du,dv),.1)
    with g.at((.129,-.194,1.613)):
        draw(g,'rubber',[(0,.108,.223,.012),(.011,.107,.221,.014)])
        draw(g,'graphite',[(.01,.103,.219,.015),(.016,.101,.218,.016),(.032,.101,.217,.015)])
        draw(g,'black',[(.032,.099,.214,.014),(.045,.099,.213,.015),(.054,.09,.204,.015),(.059,.077,.191,.014)])
        with g.at((0,-.059,.061)):
            draw(g,'screen',[(0,.063,.017,.006),(.002,.059,.015,.006)],4)
            draw(g,'exit',[(.002,.052,.008,.003),(.004,.05,.007,.003)],4)
        tamper(g,(0,-.055,-.094),.0037)
    for j in (-1,1):
        x=.143*j
        gland(g,(x,0,1.371),.014,(pi/2,0,0))
        cord(g,'isolation',.008,[(x,0,1.355),(x,.021,1.235),(.132*j,.077,1.158),
                              (.093*j,.113,1.142),(.054*j,.091,1.176),(.046*j,.069,1.207)])
    for i in BOTH:
        for j in BOTH:
            g.post('steel',.124*i,.127*j,.272,.305,.014,12)
            g.post('zinc',.124*i,.127*j,.278,.286,.026,14)
            g.post('iron',.124*i,.127*j,.285,.306,.02,6)

def sentry(g):
    with g.at((3.94,-39.07,0)):
        with g.at(O,pi):security_fence(g,10.22,out=-1)
        g.box('slab',(.656,0,.125),(1.36,3.36,.251),.049)
        for j in BOTH:
            bollard(g,.716,1.369*j)
        with g.at((.778,-.775,0),.29):intercom(g)
        g.box('powder',(.331,.23,1.469),(.277,.329,2.736),.012)
        g.box('steel',(.331,.23,2.856),(.294,.341,.082),.018)
        cctv(g,.332,.028,2.531)
        operator(g)
    with g.at((17.39,-39.07,0)):
        security_fence(g,8.6)
        bollard(g,-.514,.022)
    g.flush('Service entrance · access control')

def paving(g):
    g.box('asphalt',(0,-6,-.106),(126,112,.21))
    # Road axis passes through the open gates. The road ends on a cross aisle.
    with g.at((.66,-9.37,0),.336):
        for j in BOTH:
            g.box('mark',(j*4.879,-23.39,.0006),(.117,46.791,.002))
            g.box('mark',(j*4.684,-23.39,.0006),(.064,46.791,.002))
        for i in range(10):
            g.box('white',(0,-1.67-i*4.532,.0006),(.111,1.683,.002))
        g.box('white',(-2.43,-30.013,.001),(4.359,.417,.003))
        g.box('mark',(-2.43,-6.56,.001),(4.379,.294,.003))
        for i in range(4):
            catch(g,(-1.5+i)*2.401,-5.82,2.34)
    for j in range(9):
        x=-8.14-j*2.97
        g.box('white',(x,-9.82,.0005),(.102,5.43,.002))
        g.box('slab',(x-1.47,-7.893,.073),(1.722,.191,.145),.012)
    for j in range(7):
        g.box('mark',(12.3+j*1.11,-7.86,.001),(.171,4.224,.003),rot=(0,0,-.53))
    for x in (-8.87,7.9):
        catch(g,x,-4.79)
    for i in range(8):
        g.box('slab',(-15.431,-13.238-i*2.996,.119),(.24,2.96,.241),.017)
    g.flush('Apron · painted lanes and drainage')

def build(g):
    paving(g)
    sentry(g)
    lot_light(g,-15.454,-11.845,6.887,.28,False,252)
    lot_light(g,20.389,-13.682,7.771,3.272,True,399)
    g.flush('Service yard · area lighting')
    with g.at((19.72,-2.81,0)):
        security_fence(g,16.77)
        with g.at(O,pi/2):security_fence(g,10.16)
    with g.at((-39.41,-1.6,0)):
        security_fence(g,27.18)
    g.flush('Switchyard · perimeter fence')


def lot_light(g,x,y,h,angle,warm,power):
    with g.at((x,y,0),angle):
        g.post('slab',0,0,-.055,.628,.26,16,.229)
        g.box('iron',(0,0,.678),(.318,.319,.081),.007)
        for u,v in circle(6):
            g.post('steel',.151*u,.151*v,.602,.766,.014,8)
            g.post('zinc',.151*u,.151*v,.718,.724,.031,16)
            g.post('zinc',.151*u,.151*v,.724,.749,.026,6)
        g.post('powder',0,0,.69,h,.099,14,.066)
        g.box('iron',(0,-.096,1.106),(.094,.029,.222),.011)
        for z in (1.026,1.186):
            g.round('zinc',(0,-.109,z),(0,-.115,z),.0072,6)
        g.post('iron',0,0,h-.433,h-.106,.083,12)
        g.round('steel',(0,0,h-.25),(.97,0,h+.035),.047)
        cobra(g,h,warm,power)
