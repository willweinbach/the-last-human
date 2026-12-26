"""Physical housings, lenses, terminals and service joins at the gate."""
from .forming import *

def objective(g,scale=1.):
    def ring(mat,profile,n=44,cap=True):
        turn(g,mat,[(d*scale,r*scale) for d,r in profile],n,cap)
    # Recessed flocked lens well, turned edge, retaining threads, curved front
    # element and captive rubber sealing lip between optic and surround.
    ring('rubber',[(0,.063),(.004,.064),(.009,.062),(.012,.06)])
    ring('alum',[(.009,.059),(.012,.061),(.017,.06),(.018,.056)])
    ring('black',[(.017,.056),(.022,.053),(.022,.045),(.018,.044),(.012,.044)],cap=False)
    ring('graphite',[(.012,.047),(.018,.043),(.019,.039)])
    for j in range(4):
        d=.019+.002*j
        r=.041-.002*j
        ring('black',[(d-.001,r), (d,r+.001), (d+.001,r), (d+.001,r-.002), (d,r-.002)],cap=False)
    ring('screen',[(.024,.034),(.026,.032),(.028,.03)])
    ring('tinted',[(.027,.028),(.032,.026),(.036,.022),(.038,.016),(.039,.009),(.0394,.002)])
    ring('glass',[(.028,.029),(.0325,.026),(.0365,.022),(.0385,.016),(.0395,.009),(.0399,.002)])
    ring('rubber',[(.025,.035),(.028,.034),(.0295,.032),(.0295,.029),(.027,.029)],cap=False)

def visor(g):
    # Two connected concentric arcs form a folded sheet with an exposed edge,
    # drawing down at the nose to shed water outside of the optical window.
    sections=[]
    for d,r,lower in ((-.161,.107,0),(-.146,.119,0),(.254,.121,0),(.345,.122,.004),(.389,.119,.009),(.397,.118,.011)):
        row=[]
        for face in (1,-1):
            rad=r if face==1 else r-.004
            for i in (range(23) if face==1 else reversed(range(23))):
                a=.112+(pi-.224)*i/22
                row.append((rad*cos(a),-d+.042*abs(cos(a))**2,.008+.928*rad*sin(a)-lower))
        sections.append(row)
    loft(g,'zinc',sections)
    for side in BOTH:
        for d in (.071,.186):
            g.round('steel',(.067*side,-d,.075),(.077*side,-d,.102),.008,8)
        g.wire('graphite',.0033,[(side*.107,.2,.019),(side*.118,.182,.019),
                     (side*.121,-.21,.019),(side*.121,-.302,.015),(side*.117,-.355,.009)],1)

def cctv(g,x,y,z):
    with g.at((x,y,z)):
        turn(g,'rubber',[(-.014,.123),(.004,.122)],32)
        turn(g,'graphite',[(0,.119),(.019,.123),(.038,.117),(.054,.091),(.061,.074)],36)
        for u,w in circle(4):tamper(g,(u*.094,-.039,w*.094),.01,u+w*.47)
        draw(g,'zinc',[(.045,.103,.093,.033),(.126,.082,.073,.025),(.291,.073,.066,.026),
                          (.347,.076,.084,.033),(.369,.053,.061,.021)])
        with g.at((0,-.315,-.045),rot=(-pi/2,0,0)):
            turn(g,'steel',[(0,.041),(.009,.052),(.044,.052),(.063,.044),(.078,.035)])
            turn(g,'black',[(.051,.051),(.056,.051)])
            turn(g,'iron',[(.076,.037),(.086,.042),(.108,.043),(.12,.034)])
        g.round('graphite',(-.063,-.315,.06),(.063,-.315,.06),.043,24)
        for s in BOTH:
            g.round('steel',(.062*s,-.315,.06),(.069*s,-.315,.06),.027,16)
            g.round('iron',(.069*s,-.315,.06),(.075*s,-.315,.06),.018,6)
        with g.at((0,-.315,.181),rot=(.246,0,-.336)):
            # Cast body with narrow throat, socket, gasket, cooling ribs and a front flange.
            draw(g,'graphite',[(-.17,.116,.118,.046),(-.153,.171,.153,.071),
                              (-.128,.195,.18,.083),(.197,.196,.181,.083),
                              (.216,.209,.19,.091),(.248,.21,.188,.092)])
            for j in range(9):
                d=-.134+.019*j
                draw(g,'panel',[(d,.193,.179,.083),(d+.003,.208,.193,.086),
                                (d+.007,.208,.193,.086),(d+.01,.193,.179,.083)])
            with g.at((0,-.248,0)):
                gasket(g,'rubber',.207,.186,.082,.008,.01)
                draw(g,'zinc',[(.009,.204,.182,.083),(.019,.202,.181,.083),(.026,.191,.168,.079)])
                draw(g,'black',[(.026,.184,.16,.078),(.03,.176,.158,.073),(.033,.172,.157,.072)])
            with g.at((0,-.281,.004)):objective(g,1.07)
            for j in range(10):
                a=-1.121+(j%5)*.522+(j//5)*pi
                with g.at((.078*cos(a),-.281,.066*sin(a))):
                    turn(g,'iron',[(0,.008),(.003,.009)],12)
                    turn(g,'screen',[(.003,.0068),(.006,.0059),(.007,.0044)],12)
            g.round('beacon',(-.036,-.28,-.06),(-.036,-.286,-.06),.0035,12)
            visor(g)
        # Fixed cable loop below the rotating joint, dressed into two sealed glands.
        gland(g,(0,-.157,-.034),.014,(pi/2,0,0))
        gland(g,(0,.048,-.198),.014)
        cord(g,'isolation',.008,[(0,-.157,-.053),(.027,-.149,-.133),(.043,-.164,-.225),
                                (.032,-.137,-.278),(.011,-.066,-.273),(0,-.012,-.222),(0,.031,-.198)])

