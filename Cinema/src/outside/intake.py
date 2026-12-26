"""Reception fixtures seen through the rain glass. Match the game service desk and baffle plan."""
from .fabricate import *
from .surfaces import ICE
from . import waiting,counter

def fitout(g):
    wood=(1,.705,.421)
    # Suspended baffle layout from tools/level/services/intake.ts.
    with g.at((0,3.163,.18+3.126)):
        g.box('dry_graphite',(0,0,.129),(6.984,2.457,.192),.027)
        for sign in BOTH:
            g.box('walnut',(0,sign*1.228,.114),(7.009,.048,.206))
            g.box('dry_iron',(0,sign*1.253,.022),(7.012,.019,.018))
            for j in range(5):
                x=(j-2)*1.513
                g.post('dry_steel',x,sign*.928,.211,1.269,.015,8)
                g.post('dry_powder',x,sign*.928,.192,.281,.042,8)
            g.box('lamp',(0,sign*.775,-.09),(6.466,.089,.062))
            g.lamp('Intake · joinery',(0,sign*.775,-.13),(0,sign*.775,-2.171),wood,76,6.466,.089)
        for i in range(73):
            g.box('birch' if i%5 else 'walnut',((i-36)*.094,0,.012),(.054,2.399,.103))
        for x in (-2.744,-1.351,0,1.351,2.744):
            g.post('dry_black',x,0,-.078,.058,.143,18)
            g.post('dry_alum',x,0,-.083,-.034,.118,18,.082)
            g.post('lamp',x,0,-.087,-.078,.108,18)
    for z in (14.93,17.844,20.652):
        for x in (-9.417,-6.154,-3.108,0,3.108,6.154,9.417):
            if abs(x)<4 and z>16:continue
            h=.18+(3.623 if z==14.93 else 3.444)
            y=22.2-z
            g.post('dry_steel',x,y,h+.152,4.579,.021)
            g.post('dry_graphite',x,y,h+.02,h+.28,.143,16)
            g.post('dry_steel',x,y,h+.031,h+.053,.147,16)
            g.post('dry_alum',x,y,h+.017,h+.071,.129,16,.094)
            g.post('lamp',x,y,h+.014,h+.019,.093,16)
            g.post('dry_black',x,y,h+.006,h+.017,.147,16,.138)
            g.lamp('Intake · downlight',(x,y,h-.015),(x,y,.2),ICE if z==14.93 else wood,33 if z==20.652 else 51,.254,.254,2.38)
    for y in (22.2-15.978,22.2-21.319):
        g.box('dry_powder',(0,y,4.109),(22.497,.541,.346))
        g.box('dry_grille',(0,y-.272,4.109),(22.443,.029,.30))
    # The duty side faces the window, with a printer and an empty chair.
    with g.at((0,3.34,.18)):
        g.box('dry_graphite',(0,.019,.441),(5.826,.411,.882),.021)
        g.box('dry_iron',(0,-.013,.072),(5.872,.49,.139))
        for i in range(69):
            g.box('birch' if i%7!=5 else 'walnut',((i-34)*.084,.245,.501),(.07,.054,.639))
        g.box('walnut',(0,-.031,.886),(5.929,.683,.04))
        g.box('stone',(0,-.031,.926),(5.977,.724,.06),.009)
        g.box('birch',(0,-.597,.74),(5.724,.894,.064),.009)
        for sign in BOTH:
            x=sign*2.335
            g.box('dry_powder',(x,-.556,.401),(.734,.851,.606),.013)
            for j in (-1,0,1):
                g.box('walnut',(x,-.985,.415+j*.188),(.718,.027,.181))
                g.box('dry_iron',(x,-1.005,.449+j*.188),(.254,.016,.05),.003)
                g.box('dry_alum',(x,-1.016,.463+j*.188),(.225,.03,.014),.002)
            g.round('dry_alum',(x-.307,-.989,.644),(x-.307,-1.006,.644),.015,12)
            g.box('dry_black',(x-.307,-1.007,.644),(.003,.003,.015))
            g.box('dry_black',(x,-.556,.057),(.655,.765,.114),.005)
            g.box('walnut',(sign*2.897,-.413,.451),(.072,1.259,.875),.006)
            g.box('escutcheon',(sign*2.897,-.413,.061),(.082,1.264,.121),.007)
        with g.at((0,0,.956)):
            counter.terminal(g)
            counter.signature(g)
            counter.printers(g)
            counter.personal(g)
        counter.workstation(g)
        with g.at((.416,-1.412,0),-.58):
            g.post('dry_black',0,0,.091,.511,.04)
            g.box('seat',(0,0,.526),(.513,.481,.081),.036)
            g.box('seat',(0,-.203,.805),(.44,.073,.57),.029,rot=(.16,0,0))
            for u,v in circle(5):
                g.round('dry_steel',(0,0,.162),(.31*u,.31*v,.09),.016)
                for j in BOTH:
                    center=Vector((.31*u,.31*v,.036))
                    axle=Vector((-v,u,0))
                    g.round('dry_rubber',center+axle*(j*.009),center+axle*(j*.024),.036,10)
            for j in BOTH:
                g.post('dry_powder',j*.246,-.08,.521,.744,.019)
                g.box('dry_black',(j*.246,.001,.751),(.063,.295,.039),.011)
    g.flush('Intake · suspended ceiling and affidavit counter')

    waiting.fitout(g)
