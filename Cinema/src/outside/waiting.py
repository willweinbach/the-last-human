"""West lobby. Same set pieces, seat pitches and site coordinates as services/waiting.ts."""
from .fabricate import *

def bank(g,count):
    w=count*.631
    g.box('dry_graphite',(0,.045,.328),(w+.043,.129,.089),.009)
    g.box('dry_steel',(0,.045,.304),(w+.031,.138,.027),.003)
    for s in BOTH:
        x=s*(w*.5-.328)
        g.box('dry_iron',(x,.041,.267),(.112,.198,.068),.008)
        for end in BOTH:
            y=.036+end*.261
            g.wire('dry_alum',.036,[(x,.045,.268),(x,.04,.192),(x,.036+end*.224,.049),(x,.036+end*.289,.038)],1)
            g.post('dry_rubber',x,y,0,.046,.048)
            g.post('dry_steel',x,.036+end*.216,.068,.084,.017,6)
        g.box('dry_rubber',(s*(w*.5+.026),.045,.329),(.02,.131,.09),.005)
    for i in range(count):
        with g.at(((i+.5)*.631-w*.5,0,0)):
            g.box('dry_alum',(0,0,.409),(.55,.538,.048),.018)
            g.box('seat',(0,-.011,.459),(.544,.546,.083),.033)
            for s in BOTH:
                g.wire('dry_steel',.018,[(s*.162,-.128,.352),(s*.184,.197,.384),(s*.207,.256,.518),(s*.211,.298,.723)],1)
                g.wire('piping',.0034,[(s*.263,.191,.467),(s*.269,-.238,.459),(s*.242,-.277,.457),(0,-.28,.457)])
            with g.at((0,.267,.711),rot=(-.199,0,0)):
                g.box('dry_alum',(0,.022,0),(.535,.057,.488),.027)
                g.box('seat',(0,-.002,0),(.546,.082,.482),.033)
                g.box('seat',(0,-.04,-.112),(.494,.041,.126),.019)
                for s in BOTH:
                    g.wire('piping',.0034,[(s*.266,-.021,-.211),(s*.268,-.021,.201),(s*.242,-.02,.236),(0,-.021,.238)])
                    g.round('dry_steel',(s*.205,.048,-.11),(s*.205,.055,-.11),.009,8)
    for i in range(count+1):
        x=i*.631-w*.5
        g.wire('dry_alum',.022,[(x,.066,.342),(x,.066,.428),(x,.15,.561),(x,.14,.654),(x,-.161,.664)],1)
        g.wire('dry_alum',.019,[(x,.061,.428),(x,-.119,.526),(x,-.15,.653)],1)
        g.box('dry_rubber',(x,-.003,.671),(.067,.377,.042),.015)
        g.round('dry_steel',(x,-.015,.326),(x,-.029,.326),.012,8)

def baggage(g):
    for j in BOTH:
        for k in BOTH:
            with g.at((.184*j,.108*k,0),-1.33*k+.431*j):
                g.post('dry_steel',0,0,.053,.109,.025)
                g.box('dry_graphite',(0,-.014,.044),(.017,.057,.034),.006)
                for side in BOTH:
                    g.round('dry_rubber',(.009*side,-.033,.032),(.031*side,-.033,.032),.032)
                    g.round('dry_alum',(.031*side,-.033,.032),(.034*side,-.033,.032),.011)
        g.box('claret',(0,.081*j,.43),(.486,.153,.679),.046)
        for i in range(-3,4):
            x=i*.054
            g.wire('claret',.013,[(x,.137*j,.127),(x,.162*j,.171),(x,.162*j,.665),(x,.134*j,.728)],1)
        for k in BOTH:
            for z in (.133,.725):
                g.box('dry_rubber',(k*.201,j*.116,z),(.073,.064,.077),.021)
                g.round('dry_alum',(k*.201,j*.146,z),(k*.201,j*.151,z),.005,8)
        g.box('dry_black',(j*.11,-.069,.759),(.061,.059,.039),.009)
        g.box('dry_black',(j*.084,.126,.764),(.051,.048,.046),.007)
        g.box('dry_steel',(j*.084,.126,.906),(.027,.021,.283),.004)
        g.box('dry_alum',(j*.084,.126,1.004),(.022,.017,.106),.004)
        g.box('dry_graphite',(j*.084,.126,.982),(.029,.023,.016),.003)
    g.box('dry_black',(0,0,.429),(.493,.024,.684),.011)
    g.box('dry_steel',(0,0,.429),(.495,.004,.686),.0018)
    g.wire('dry_rubber',.018,[(-.112,-.069,.762),(-.092,-.069,.809),(.092,-.069,.809),(.112,-.069,.762)],1)
    g.box('dry_black',(0,.126,1.075),(.201,.043,.04),.013)
    g.box('dry_alum',(0,.126,1.095),(.081,.024,.009),.003)

def umbrellas(g):
    g.box('dry_black',(0,0,.021),(.468,.346,.042),.009)
    g.box('dry_rubber',(0,0,.044),(.437,.313,.011),.005)
    for s in BOTH:
        x=.214*s
        g.wire('dry_graphite',.011,[(x,-.144,.031),(x,-.144,.548),(x,.144,.548),(x,.144,.031)],1)
        for z in (.174,.537):g.round('dry_alum',(-.21,.144*s,z),(.21,.144*s,z),.012)
        g.round('dry_iron',(.078*s,-.144,.537),(.078*s,.144,.537),.011)
    for x,y,yaw,lean,color in ((-.154,-.013,.347,-.176,'canopy'),(.016,.019,-.813,.161,'spruce'),(.139,-.048,2.445,.152,'canopy')):
        with g.at((x,y,.05),rot=(lean,0,yaw)):
            g.post('dry_steel',0,0,0,.823,.005)
            g.post('dry_black',0,0,0,.073,.008)
            profile=[(.055,.009),(.159,.019),(.384,.033),(.562,.051),(.643,.059),(.699,.028)]
            for (a,r),(b,t) in zip(profile,profile[1:]):
                g.post(color,0,0,a,b,r,16,t)
            for u,v in circle(9):
                g.wire(color,.0039,[(u*r,v*r,z) for z,r in profile])
                g.post('dry_steel',u*.059,v*.059,.611,.625,.003)
            g.post('piping',0,0,.377,.409,.038)
            g.post('escutcheon',0,0,.693,.736,.018)
            g.wire('walnut',.014,[(0,0,.723)]+[(.048-.048*cos(i*pi/16),0,.851+.048*sin(i*pi/16)) for i in range(17)]+[(.096,0,.813)],2)

def table(g):
    for mat,lo,hi,r in [('dry_iron',0,.035,.309),('escutcheon',.032,.058,.151),('dry_graphite',.054,.418,.057),
                         ('dry_alum',.394,.428,.194),('walnut',.419,.468,.352),('escutcheon',.468,.476,.346),('stone',.476,.479,.344)]:
        g.post(mat,0,0,lo,hi,r,40)
    for i in range(5):
        g.box('paper',(-.126+i*.002,.049,.4795+.00053*i),(.216,.279,.00057),rot=(0,0,-.403+.007*i))
    with g.at((-.043,-.036,.488),.876):
        g.round('dry_graphite',(-.056,0,0),(.009,0,0),.0045)
        g.round('dry_steel',(.009,0,0),(.061,0,0),.005)
        g.round('dry_alum',(-.056,0,0),(-.071,0,0),.0045,9,.0006)
        g.round('dry_alum',(.061,0,0),(.068,0,0),.0025)
        g.wire('dry_steel',.0012,[(.057,0,.004),(.053,0,.007),(.021,0,.007),(.019,0,.005)])

def fitout(g):
    with g.at((-6.254,1.277,.188),pi):bank(g,4)
    with g.at((-10.397,4.323,.188),pi/2):bank(g,3)
    with g.at((-7.91,1.689,.188),pi-.33):baggage(g)
    with g.at((-10.492,1.908,.188)):umbrellas(g)
    with g.at((-8.748,2.419,.188),.064):table(g)
    g.flush('West lounge · waiting for Intake')

