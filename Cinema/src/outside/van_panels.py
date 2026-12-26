"""Pressed bodywork, returns and cargo hardware for the unbranded fleet van."""
from .forming import *
from .surfaces import GOLD

def leaf(g,sign,pivot):
    # The two leaves have different hinge throws. Keep a constant slab thickness
    # through the return and track the roof's narrowing shoulder at the upper corners.
    center=-sign*(pivot-.415)
    with g.at((center,0,1.471)):
        rings=[]
        for d,w,h,r in ((-.054,.746,1.841,.059),(-.042,.784,1.883,.067),(-.036,.798,1.895,.07),
                        (.03,.803,1.897,.069),(.044,.798,1.891,.064),(.05,.779,1.876,.055),
                        (.052,.739,1.832,.047)):
            section=[]
            for k,(sx,sz) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
                for j in range(8):
                    a=pi*.5*(k+j/7)
                    x=sx*(w*.5-r)+r*cos(a)
                    z=sz*(h*.5-r)+r*sin(a)
                    # Both meeting stiles remain vertical. Only the outer stile
                    # follows the roof radius inward.
                    if sx==sign and z>.65:x-=sign*.042*((z-.65)/.31)**2
                    section.append((x,-d,z))
            rings.append(section)
        loft(g,'fleet',rings)
        with g.at((0,.044,0),pi):
            gasket(g,'boot',.748,1.837,.061,.017,.024)
            draw(g,'dry_graphite',[(.001,.721,1.81,.053),(.016,.723,1.806,.058),(.021,.696,1.777,.042)])
            for z,h in ((.347,.88),(-.457,.593)):
                with g.at((0,-.021,z)):
                    draw(g,'dry_panel',[(0,.648,h,.056),(.013,.653,h,.056),(.021,.621,h-.033,.043),
                                        (.022,.571,h-.081,.041),(.015,.536,h-.119,.04)])
            with g.at((0,-.042,-.456)):
                draw(g,'dry_black',[(0,.513,.398,.037),(.004,.491,.376,.036),(.015,.467,.354,.033)])
                for xx in (-.198,0,.198):
                    for z in (-.151,.151):tamper(g,(xx,-.015,z),.0047,xx*7)
            with g.at((.211*sign,-.025,-.084)):
                draw(g,'rubber',[(0,.143,.084,.024),(.02,.142,.081,.02),(.022,.136,.074,.017)])
                g.round('iron',(-.055,-.03,.011),(.055,-.03,.011),.012,12)
        with g.at((0,-.051,.354)):
            # Lip of the pressed aperture, captured rubber and convex privacy glass.
            draw(g,'fleet',[(0,.725,.925,.071),(.004,.721,.917,.068),(.014,.678,.879,.056),
                            (.015,.644,.832,.048),(.011,.633,.824,.044)])
            with g.at((0,-.012,0)):gasket(g,'rubber',.651,.848,.053,.022,.013)
            draw(g,'tinted',[(.014,.625,.817,.046),(.023,.602,.801,.042),(.026,.547,.745,.038)])
        with g.at((0,-.051,-.559)):
            draw(g,'fleet',[(0,.722,.569,.055),(.004,.719,.566,.048),(.011,.656,.508,.037),
                            (.011,.627,.471,.035),(.004,.566,.425,.032)])
        with g.at((-.218*sign,-.051,-.241)):
            draw(g,'rubber',[(0,.247,.114,.046),(.007,.24,.108,.042),(.009,.234,.096,.038)])
            draw(g,'graphite',[(.008,.214,.088,.035),(.014,.201,.074,.032),
                              (.016,.162,.056,.025),(.01,.147,.046,.021)])
            for s in BOTH:
                with g.at((s*.089,-.014,0)):
                    draw(g,'black',[(0,.038,.056,.016),(.024,.033,.041,.014),(.036,.031,.036,.014)])
            with g.at((0,-.04,.007)):
                draw(g,'black',[(-.013,.184,.029,.014),(.002,.204,.035,.017),(.014,.184,.031,.015)])
            with g.at((.082,-.05,0)):
                turn(g,'chrome',[(0,.012),(.005,.011)],18)
                g.box('black',(0,-.005,.001),(.003,.002,.013))
    for z in (1.013,2.192):
        with g.at((0,0,z)):
            g.post('iron',0,0,-.081,.081,.016,16)
            for j in BOTH:
                g.post('steel',0,0,.056*j-.021,.056*j+.021,.025,16)
                g.beam('steel',(0,0,.056*j),(-sign*.067,-.061,.056*j),.027,.033,.003)
                with g.at((-sign*.176,-.06,.056*j)):
                    draw(g,'steel',[(-.015,.248,.035,.012),(.009,.247,.034,.01),(.013,.231,.031,.01)])
                    for x in (.046,.1):tamper(g,(-sign*x,-.013,.001),.0067,j*x*20)

def light(g,sign):
    with g.at((sign*.898,-2.786,1.642)):
        draw(g,'fleet',[(-.083,.157,.952,.057),(-.037,.16,.934,.059),
                        (.01,.151,.913,.061)])
        draw(g,'rubber',[(0,.124,.871,.052),(.041,.152,.916,.063),
                         (.069,.147,.901,.052),(.079,.142,.89,.05)])
        draw(g,'red',[(.078,.139,.885,.048),(.091,.137,.882,.043),
                      (.1,.123,.863,.039),(.103,.107,.845,.032)])
        for z,h,kind in ((-.276,.21,'red'),(-.123,.067,'chrome'),(.015,.181,'beacon'),(.267,.249,'hazard')):
            with g.at((0,-.103,z)):
                draw(g,'graphite',[(0,.113,h+.015,.021),(.005,.113,h+.015,.02)])
                draw(g,kind,[(.005,.106,h+.005,.019),(.012,.102,h,.016)])
                for i in range(1,max(2,round(h/.019))):
                    dz=-h*.5+i*h/max(2,round(h/.019))
                    g.box('red' if kind=='red' else 'chrome',(0,-.013,dz),(.091,.002,.0014))
                if kind in ('beacon','hazard','red'):
                    draw(g,'rubyLens' if kind!='hazard' else 'sodiumLens',
                         [(.014,.112,h+.011,.02),(.022,.107,h+.008,.018),
                          (.026,.09,h,.015),(.028,.064,h-.014,.011)])
        lamp=g.point('Roadside flash',(0,-.217,.268),GOLD,5,.08)
        for frame in range(-14,146,20):
            for dt,power in ((0,.02),(2,7.45),(8,7.45),(11,.02)):
                stage.key(lamp.data,'energy',frame+dt,power)

def step(g):
    # Under-bumper cantilevers support a formed, open traction step.
    for j in BOTH:
        x=.457*j
        g.box('iron',(x,-2.785,.228),(.071,.593,.062),.005)
        for y in (-2.694,-2.871):g.post('zinc',x,y,.189,.209,.017,6)
        g.box('vanDeck',(j*.631,-2.996,.282),(.042,.195,.082),.009)
        g.box('rubber',(j*.642,-2.992,.282),(.037,.207,.089),.012)
    for y in (-2.902,-3.093):
        g.box('vanDeck',(0,y,.282),(1.243,.023,.074),.004)
        g.box('iron',(0,y,.309),(1.231,.026,.016),.003)
    for j in range(4):
        y=-2.926-.047*j
        for i in range(31):
            x=(i-15)*.039
            s=1 if (i+j)%2 else -1
            g.beam('vanDeck',(x-.0195*s,y-.0235,.308),(x+.0195*s,y+.0235,.308),.007,.021)

def rear(g):
    for sign in BOTH:
        light(g,sign)
        pivot=.996 if sign>0 else .812
        for z in (1.013,2.192):
            g.box('steel',(sign*.924,-2.815,z),(.169,.066,.066),.008)
            g.post('zinc',sign*pivot,-2.824,z-.033,z+.033,.027,16)
            g.beam('steel',(sign*pivot,-2.824,z),(sign*.924,-2.811,z),.047,.059,.003)
            for k in BOTH:
                g.round('iron',(sign*(.92+.044*k),-2.842,z),(sign*(.92+.044*k),-2.855,z),.009,6)
        with g.at((sign*pivot,-2.824,0),1.69 if sign>0 else -.043):leaf(g,sign,pivot)
    step(g)

def hose(g):
    # The two ends come from the same helical length. A tangent blend leads
    # from the loaded loops onto the dangling couplers.
    loops=[]
    for k in range(401):
        u=k/400
        t=-2.487+(8*2*pi+1.837)*u
        r=.225+.009*sin(4.1*u)+.003*cos(t*2.2)
        z=1.775+.287*sin(t)+.003*cos(t*1.24)
        loops.append((.266+r*cos(t),-2.274-.272*u,z))
    braided=[(-.008,-2.682,1.489),(.039,-2.534,1.464),(.14,-2.38,1.491),(.148,-2.307,1.55)]
    braided.extend(loops)
    braided.extend([(.397,-2.589,1.561),(.327,-2.626,1.539),(.297,-2.668,1.492)])
    cord(g,'hose',.014,braided,2)
    for i,p in enumerate((braided[0],braided[-1])):
        with g.at(p,rot=((.118 if not i else .741),0,-.35)):
            turn(g,'zinc',[(-.008,.015),(.019,.016),(.023,.019)])
            for k in range(4):turn(g,'iron',[(.004*k,.017),(.004*k+.002,.017)],14)
            turn(g,'brass',[(.021,.021),(.058,.021)],6)
            turn(g,'brass',[(.053,.017),(.083,.017),(.087,.014)])
            turn(g,'black',[(.086,.012),(.088,.012)],18)


def cab_glass(g):
    # Conform to the raked pressed roof. The leading edge sits over the
    # cowl, with a bowed centre and a flatter outer gasket on the A-pillar.
    def shell(u,t):
        y=1.221+t*.88
        h=2.406-(y-1.211)*1.09
        w=1-.057*(y-1.211)
        x=(u*2-1)*(.789+.004*t-.043*abs(2*t-1)**12)
        z=h+.024-.1471*max(0,abs(x)-w+.443)
        return Vector((x,y,z))
    for mat,clear,raise_z in (('rubber',0,.006),('tinted',.026,.014)):
        v=[]
        f=[]
        for j in range(21):
            t=clear+(1-2*clear)*j/20
            for i in range(33):
                u=.62*clear+(1-1.24*clear)*i/32
                p=shell(u,t)
                p.z+=raise_z+.019*sin(u*pi)*sin(t*pi)
                v.append(p)
                a=len(v)-1
                if i and j:f.append((a-34,a-33,a,a-1))
        g.geo(mat,v,f)
    for side in (0,1):
        g.wire('rubber',.009,[shell(side,j/24)+Vector((0,0,.009)) for j in range(25)],1)
        g.wire('rubber',.007,[shell(i/32,side)+Vector((0,0,.007)) for i in range(33)],1)
    for sign in BOTH:
        u=.5+sign*.244
        reach=.21 if sign<0 else .18
        p=shell(u+.099,1)
        g.post('rubber',p.x,p.y,p.z-.008,p.z+.056,.036,12,.027)
        g.post('graphite',p.x,p.y,p.z+.055,p.z+.069,.018,8)
        strip=[shell(u+2*reach*(i/12-.5),.854+.034*(i/12-.5))+Vector((0,0,.026)) for i in range(13)]
        g.wire('rubber',.007,strip,1)
        g.wire('iron',.006,[q+Vector((0,.01,.013)) for q in strip],1)
        cord(g,'graphite',.011,[p+Vector((0,0,.056)),shell(u+.082,.963)+Vector((0,0,.049)),
                  shell(u+.03,.874)+Vector((0,0,.05)),strip[6]+Vector((0,0,.023))],3)

def side_kit(g,sign):
    # A broad drawn recess behind the cargo door, a rolled gutter and
    # repeated rail fixings below the shoulder of the van.
    with g.at((sign*.965,-.94,1.826),rot=(-.052,0,sign*pi/2)):
        draw(g,'fleet',[(-.031,2.671,.898,.092),(.013,2.652,.884,.088),
                        (.022,2.579,.826,.067),(.023,2.482,.731,.058),(.013,2.418,.683,.051)])
        with g.at((0,-.013,0)):
            gasket(g,'fleet',2.437,.711,.051,.012,.003)
    for y in (-2.43,.48):
        with g.at((sign*1.014,y+.068,1.169),sign*pi/2):
            with g.at((0,0,.15)):
                for k in (-.03,.03):tamper(g,(k,-.027,0),.0041,k*20)
    g.wire('fleet',.013,[(sign*.886,-2.706,2.374),(sign*.904,-2.422,2.421),
                          (sign*.906,.479,2.418),(sign*.895,1.077,2.353)],1)
    for center in (-1.678,1.675):
        x=sign*.918
        y=center-.43
        # Formed splash guard behind each wheel curls away from the rotating tread.
        with g.at((x,y,.277)):
            draw(g,'rubber',[(-.017,.223,.271,.032),(.019,.234,.281,.033),(.025,.228,.275,.03)])
            for dx in (-.077,.077):tamper(g,(dx,-.025,.101),.006)
            for j in (-1,0,1):
                with g.at((j*.048,-.025,-.027)):
                    draw(g,'boot',[(0,.019,.181,.009),(.006,.015,.177,.007)],3)
