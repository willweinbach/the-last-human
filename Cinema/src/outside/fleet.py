"""Unbranded utility van, north facing. Rear doors open onto a partially unloaded repair kit."""
from .fabricate import *
from .surfaces import WHITE
from . import van_panels

from .running_gear import wheel

def shell(g):
    # Section rings around the sides follow the roof radius, door seal and wheel arches.
    def section(y,h,w,bottom):
        left=[(-w+.081,y,bottom),(-w+.023,y,bottom+.062),(-w,y,max(.938,bottom+.122)),
              (-w+.022,y,min(1.37,h-.21)),(-w+.072,y,h-.213),(-w+.106,y,h-.083),
              (-w+.171,y,h-.016),(-w+.443,y,h+.024)]
        return left+[(-x,y,z) for x,y,z in reversed(left)]
    rings=[(-2.798,2.468,.934,.484),(-2.747,2.537,.984,.427),(-2.538,2.56,1,.365)]
    for j in range(11):
        a=pi*j/10
        rings.append((-1.678-.459*cos(a),2.566,1,.41+.457*sin(a)))
    rings.extend([(-.62,2.566,1,.381),(.727,2.535,1,.391),(1.057,2.477,1,.406)])
    for j in range(11):
        a=pi*j/10
        y=1.675-.459*cos(a)
        rings.append((y,2.406-(y-1.211)*1.09,1-.057*(y-1.211),.404+.457*sin(a)))
    rings.extend([(2.487,1.304,.925,.418),(2.763,1.229,.852,.437)])
    verts=[]
    faces=[]
    for i,row in enumerate(rings):
        verts+=section(*row)
        if i:
            for j in range(15):
                a=i*16+j
                faces.append((a-15,a+1,a,a-16))
    faces.append(tuple(reversed(range(len(verts)-16,len(verts)))))
    g.geo('fleet',verts,faces)
    g.box('black',(0,0,.461),(1.677,5.28,.241),.057)
    for axle in (-1.678,1.675):
        g.round('iron',(-.876,axle,.375),(.876,axle,.375),.056,16)
    # Cab glass, seals and cast door pulls.
    for sign in BOTH:
        with g.at((0,0,0),0):
            for material,offset,shrink in [('rubber',.014,0),('tinted',.022,.045)]:
                window=[(.982+offset,.597+shrink,1.364+shrink),(.92+offset,.613+shrink,2.273-shrink),
                        (.926+offset,1.243-shrink,2.262-shrink),(.93+offset,2.016-shrink,1.482+shrink),
                        (.982+offset,1.994-shrink,1.366+shrink)]
                g.geo(material,[(x*sign,y,z) for x,y,z in window],[tuple(range(5))])
            g.box('rubber',(1.023*sign,1.617,1.728),(.023,.057,.768),.006)
            for y in (-2.43,.48):
                g.wire('graphite',.007,[(sign*.986,y,.528),(sign*1.009,y,1.031),(sign*.989,y,1.382),(sign*.934,y,2.265),(sign*.881,y,2.387)])
            g.wire('graphite',.008,[(sign*.879,-2.43,2.383),(sign*.88,.517,2.382),(sign*.869,1.118,2.314)])
            g.box('rubber',(1.011*sign,-.345,.794),(.038,1.85,.201),.011)
            g.box('rubber',(1.01*sign,.823,.794),(.042,.461,.202),.011)
            g.box('black',(.998*sign,-.944,1.311),(.047,2.452,.043),.009)
            g.box('steel',(1.023*sign,-.944,1.322),(.017,2.401,.013))
            for y in (-2.247,.683):
                g.box('black',(sign*1.035,y,1.244),(.086,.223,.071),.015)
                g.box('zinc',(sign*1.079,y,1.256),(.014,.139,.022),.005)
            g.round('graphite',(sign*.946,1.841,1.366),(sign*1.262,1.857,1.587),.054,10)
            g.box('rubber',(sign*1.244,1.855,1.609),(.184,.157,.334),.05)
            g.box('graphite',(sign*1.244,1.772,1.609),(.158,.035,.296),.014)
            g.box('chrome',(sign*1.244,1.75,1.643),(.142,.02,.201),.009)
            g.box('chrome',(sign*1.244,1.752,1.498),(.141,.019,.071),.008,rot=(.18,0,0))
            g.box('black',(sign*1.33,1.863,1.589),(.024,.128,.042),.009)
            g.box('hazard',(sign*1.341,1.869,1.591),(.012,.104,.026),.005)
            g.box('graphite',(sign*1.009,-2.333,.831),(.019,.156,.077),.006)
            g.box('hazard',(sign*1.023,-2.334,.831),(.018,.131,.052),.006)
            van_panels.side_kit(g,sign)
            for y in (-1.678,1.675):
                wheel(g,sign*.92,y)
                g.wire('black',.021,[(sign*1.003,y-.449*cos(a*pi/18),.403+.461*sin(a*pi/18)) for a in range(19)],1)
    g.box('black',(0,-2.78,.394),(1.891,.249,.243),.038)
    g.box('black',(0,2.722,.481),(1.827,.278,.238),.047)
    van_panels.cab_glass(g)
    g.box('grille',(0,2.799,.828),(.89,.047,.283),.017)
    for sign in BOTH:
        g.box('black',(sign*.581,2.758,1.041),(.472,.087,.268),.039)
        g.box('chrome',(sign*.581,2.808,1.058),(.431,.041,.217),.026)
        g.box('glass',(sign*.581,2.837,1.058),(.421,.021,.209),.01)
        g.box('hazard',(sign*.74,2.849,1.088),(.081,.022,.14),.009)
        g.round('screen',(sign*.542,2.814,1.061),(sign*.542,2.842,1.061),.081,20,.071)
    g.flush('Service fleet · pressed body and running gear')

def back(g):
    g.box('black',(0,-1.861,1.491),(1.807,.131,2.079))
    g.box('vanDeck',(0,-2.283,.528),(1.756,.948,.044))
    g.box('zinc',(0,-2.73,2.467),(1.552,.201,.114))
    g.box('lamp',(0,-2.731,2.393),(.873,.135,.04))
    g.lamp('Load space',(0,-2.684,2.339),(0,-2.933,.581),WHITE,4.6,.863,.137)
    van_panels.rear(g)
    for j in range(3):
        z=.704+j*.3
        # Four moulded feet carry the stack on the deck and through the
        # reinforced corners of each lid, leaving a narrow break at the seam.
        for i in BOTH:
            for k in BOTH:
                g.box('rubber',(.298+i*.288,-2.461+k*.156,z-.147),(.092,.077,.014),.004)
        g.box('black',(.298,-2.461,z),(.709,.439,.292),.028)
        g.box('rubber',(.298,-2.461,z+.051),(.725,.458,.024),.009)
        g.box('steel',(.298,-2.692,z-.036),(.322,.031,.094),.008)
        g.box('black',(.298,-2.718,z-.034),(.236,.029,.052),.007)
        for side in BOTH:
            g.box('graphite',(.298+side*.315,-2.669,z),(.082,.084,.286),.017)
        g.box('safety' if j==1 else 'steel',(.298,-2.461,z+.097),(.719,.451,.049),.011)
        for k in (-.262,-.167,.167,.262):
            g.box('rubber',(.298+k,-2.686,z-.069),(.01,.024,.112),.004)
        g.round('rubber',(.298,-2.702,z-.108),(.298,-2.722,z-.108),.021,12)
        g.round('iron',(.298,-2.721,z-.108),(.298,-2.726,z-.108),.013,8)
        for i in BOTH:
            g.box('chrome',(.299+i*.211,-2.694,z+.077),(.064,.037,.086),.005)
            g.box('rubber',(.299+i*.211,-2.714,z+.064),(.049,.019,.058),.005)
            g.round('steel',(.258+i*.211,-2.716,z+.099),(.34+i*.211,-2.716,z+.099),.009,10)
            g.round('steel',(.299+i*.211,-2.722,z+.057),(.299+i*.211,-2.726,z+.057),.006,6)
    # A restrained charging hose hangs by the upper loop on a shelf-mounted hook.
    g.box('grille',(.363,-2.169,1.846),(.812,.034,.842))
    g.box('black',(.273,-2.21,1.986),(.143,.064,.229),.011)
    g.round('steel',(.275,-2.239,2.026),(.275,-2.617,2.026),.023)
    g.post('steel',.275,-2.605,2.019,2.109,.024,10)
    g.post('rubber',.275,-2.605,2.094,2.132,.027)
    van_panels.hose(g)
    g.box('black',(0,-2.804,2.487),(.413,.087,.056))
    g.box('red',(0,-2.858,2.487),(.374,.035,.048))
    g.flush('Service fleet · rear doors and flashers')

def rack(g):
    for y in (-2.273,-.52,.857):
        g.box('black',(0,y,2.692),(1.942,.107,.092),.008)
        for j in BOTH:
            g.box('zinc',(j*.794,y,2.597),(.104,.136,.219))
            g.box('iron',(j*.939,y,2.781),(.041,.137,.201))
    for z in (2.792,2.901):
        for j in BOTH:
            x=.403+j*(.243 if z<2.8 else .198)
            g.box('alum',(x,-.61,z),(.018,4.537,.104))
            for k in BOTH:
                g.box('alum',(x,-.61,z+k*.047),(.052,4.537,.013))
            g.box('rubber',(x,-2.883,z),(.058,.086,.114),.008)
            g.box('black',(x,1.657,z),(.063,.057,.111),.007)
        for j in range(15):
            y=-2.681+.294*j
            g.round('steel',(.17,y,z),(.62,y,z),.024,8)
    for y in (-2.275,.857):
        g.box('tie',(.394,y,2.972),(.595,.063,.028))
        for x in (.097,.709):g.box('tie',(x,y,2.854),(.033,.063,.296))
        g.box('steel',(.729,y,2.855),(.016,.083,.093),.004)
        g.box('zinc',(.745,y,2.867),(.022,.059,.064),.004,rot=(0,.21,0))
        g.round('iron',(.748,y-.046,2.891),(.748,y+.046,2.891),.007,8)
        g.wire('tie',.011,[(.742,y,2.833),(.786,y+.011,2.786),(.796,y+.077,2.759),(.782,y+.153,2.754)])
    g.flush('Service fleet · extension ladder')

def build(g):
    with g.at((-9.281,-10.135,0),.147):
        shell(g)
        back(g)
        rack(g)

