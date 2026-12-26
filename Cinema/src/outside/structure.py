"""South elevation. The game floor is 180 mm above the wet apron."""
from .fabricate import *
from .surfaces import ICE,WHITE,GOLD,RED
from .intake import fitout
from . import plant_access
from .luminaires import pack as bulkhead,canopy
from random import Random

def wall(g,x,y,span,h,n,rng,base=.15,rows=3,entrance=False):
    dx=span/n
    dh=(h-base)/rows
    for i in range(n):
        a=x-span*.5+dx*(i+.5)
        for j in range(rows):
            z=base+dh*(j+.5)
            face='cast'+str(rng.randrange(5))
            face_y=y-.041+rng.uniform(-.003,.003)
            gap=plant_access.OPENING*.5+.005
            head=plant_access.HEAD+.148
            cut=entrance and j==0 and abs(a-x)<gap+dx*.5
            if cut:
                # Door bay cut from the two central panels. Return the reveal
                # to the frame and leave a lintel at the course boundary.
                sign=1 if a>x else -1
                end=abs(a-x)+dx*.5-.0095
                g.box(face,(x+sign*(end+gap)*.5,face_y,z),(end-gap,.111,dh-.022),.008)
                cap=base+dh-.011
                g.box(face,(x+sign*(gap+.0095)*.5,face_y,(cap+head)*.5),
                      (gap-.0095,.111,cap-head),.005)
            else:
                g.box(face,(a,face_y,z),(dx-.019,.111,dh-.022),.008)
            for sign in BOTH:
                for k in BOTH:
                    b=a+sign*(dx*.5-.19)
                    c=z+k*(dh*.5-.215)
                    if cut and abs(b-x)<gap and c<head:continue
                    g.round('iron',(b,y-.088,c),(b,y-.103,c),.025,8)
    for j in range(rows-1):
        g.box('rubber',(x,y-.074,base+(j+1)*dh),(span,.023,.021))
    for i in range(n-1):
        seam=x-span/2+(i+1)*dx
        start=head if entrance and abs(seam-x)<gap else base
        g.box('rubber',(seam,y-.073,(start+h)/2),(.018,.024,h-start))
    g.box('zinc',(x,y-.014,h+.032),(span+.085,.254,.08),.008)
    g.box('iron',(x,y-.12,h-.044),(span+.074,.049,.064))
    if not entrance:g.box('slab',(x,y,.14),(span,.324,.29))

def louvers(g,x,y,z,w,h,step=.132):
    with g.at((x,y,z)):
        g.box('black',(0,0,0),(w,.206,h))
        g.box('fins',(0,-.114,0),(w-.12,.02,h-.12))
        for j in BOTH:
            g.box('steel',(0,-.159,j*h*.5),(w+.04,.326,.064))
            g.box('graphite',(w*.5*j,-.141,0),(.086,.296,h))
            g.box('alum',((w*.5-.061)*j,-.263,0),(.025,.076,h))
            for k in BOTH:
                g.round('iron',((w*.5-.034)*j,-.278,k*(h*.5-.051)),((w*.5-.034)*j,-.304,k*(h*.5-.051)),.012,6)
        g.box('steel',(0,-.303,-h*.5),(w+.072,.106,.043),rot=(.14,0,0))
        n=round(h/min(step,.115))
        for j in range(n):
            a=((j+.5)/n-.5)*h
            g.box('powder',(0,-.202,a),(w-.057,.179,.018),rot=(.59,0,0))
            g.box('steel',(0,-.274,a-.055),(w-.056,.015,.018))
        n=round(w/1.38)
        for j in range(1,n):
            g.box('graphite',(w*(j/n-.5),-.249,0),(.057,.19,h-.05))

def ladder(g,x,y,a,b,cage=True):
    with g.at((x,y,0)):
        for sign in BOTH:
            g.box('zinc',(.31*sign,-.217,(a+b)/2+.55),(.034,.074,b-a+1.1))
            for i in range(1+int((b-a)/1.35)):
                g.box('iron',(.31*sign,-.106,a+.136+i*1.35),(.054,.22,.084))
        for i in range(int((b-a)/.29)+1):
            g.round('steel',(-.31,-.22,b-.29*i),(.31,-.22,b-.29*i),.018,8)
        g.box('alum',(0,-.249,(a+b)/2+.33),(.038,.037,b-a+.66))
        for idx in range(int((b-a)/1.16)+1):
            g.box('iron',(0,-.25,b-1.16*idx),(.112,.049,.053))
        if cage:
            n=round((b-a-1.1)/.89)
            for j in range(n):
                z=b+1.03-j*.89
                g.wire('steel',.016,[(.42*cos(t*pi/14),-.24-.551*sin(t*pi/14),z) for t in range(15)])
            for t in range(0,15,2):
                g.post('zinc',.42*cos(t*pi/14),-.24-.551*sin(t*pi/14),z,b+1.03,.013,6)

def rail(g,x0,x1,y,z):
    n=max(1,round((x1-x0)/1.61))
    for i in range(n+1):
        x=x0+i*(x1-x0)/n
        g.post('steel',x,y,z,z+1.093,.028,8)
        g.box('iron',(x,y,z+.04),(.12,.125,.08))
    for h in (.54,1.09):
        g.round('zinc',(x0,y,z+h),(x1,y,z+h),.027,8)
    g.box('graphite',((x0+x1)*.5,y,z+.075),(x1-x0,.029,.15))

def reception(g):
    # Intake · width 22.8m, 12 units at 1900mm, head 3.65, transom set down .42
    g.box('slab',(0,3.5,.031),(22.94,13,.3),.024)
    g.box('workfloor',(0,4.511,.184),(22.661,8.94,.006))
    g.box('mat',(0,1.232,.196),(2.689,1.91,.019),.006)
    g.box('dry_black',(0,9.37,2.44),(22.8,.23,5))
    g.box('drywall',(0,9.19,2.39),(22.8,.13,4.25))
    g.box('dry_graphite',(0,4.5,4.62),(22.8,9,.18))
    for side in BOTH:
        g.box('cast2',(side*11.4,4.55,2.42),(.24,9.2,4.84))
        g.box('drywall',(side*11.256,4.567,2.381),(.051,9.023,4.398))
        g.box('cove',(side*11.228,4.572,.237),(.006,9.031,.102))
        g.box('cove',(side*11.219,4.572,.189),(.017,9.031,.006),.002)
        g.box('cove',(side*6.363,9.119,.237),(9.716,.018,.102))
        g.box('cast1',(side*6.71,0,.266),(9.63,.25,.18))
        for x in (1.86,5.66,9.46):
            g.box('dry_graphite',(x*side,9.06,2.37),(.115,.244,4.44))
        g.box('dry_graphite',(.728*side,8.97,1.47),(1.45,.12,2.61))
        g.box('dull',(.697*side,8.874,1.74),(1.19,.04,1.58))
        for j in range(3):
            g.box('dry_steel',(.697*side,8.83,1.546+j*.051),(1.187,.031,.029 if j==0 else .012))
        g.box('dry_zinc',(.727*side,8.874,.505),(1.277,.031,.202))
        g.box('dry_powder',(.734*side,8.883,2.687),(1.469,.139,.171))
        g.box('dry_steel',(1.396*side,8.873,1.64),(.098,.135,1.801))
        g.box('dry_rubber',(1.281*side,8.806,1.515),(.047,.079,.465))
        for px in (.137,1.185):
            g.box('dry_graphite',(px*side,8.788,1.739),(.017,.031,1.559))
        for x in (3.04,4.61,6.12,7.812,9.36,10.973):
            g.box('dry_powder',(x*side,9.099,2.467),(.04,.161,4.056))
        g.box('dry_iron',(6.338*side,9.076,.411),(9.341,.18,.201))
        g.box('dry_powder',(6.778*side,9.093,1.207),(8.502,.119,.142))
        g.box('exit',(1.57*side,8.75,1.48),(.028,.031,.92))
    g.box('powder',(0,.0,4.16),(22.81,.31,.658))
    g.box('steel',(0,-.041,3.83),(22.8,.322,.092))
    g.box('graphite',(0,-.012,3.41),(22.8,.152,.057))
    for i in range(13):
        x=-11.4+i*1.9
        g.box('graphite',(x,.024,2.07),(.064,.191,3.516),.003)
        g.box('rubber',(x,-.077,2.07),(.069,.022,3.502))
        g.box('powder',(x,-.104,2.07),(.0635,.041,3.516),.003)
        if i==12:break
        g.geo('glass',[(x+.027,0,.35),(x+1.873,0,.35),(x+1.873,0,3.818),(x+.027,0,3.818)],[(0,1,2,3)])
        if i in (5,6):
            g.box('graphite',(x+.95,-.084,2.91),(1.89,.148,.16))
            sign=1 if i==6 else -1
            g.box('iron',(sign*.546,0,.19),(1.091,.342,.027))
            for px in (.048,1.034):
                g.box('graphite',(sign*px,-.053,1.515),(.089,.045,2.612))
            g.box('steel',(sign*.541,-.052,.292),(1.081,.045,.165))
            g.box('powder',(sign*.541,-.053,2.772),(1.081,.045,.089))
            g.box('steel',(sign*.541,.053,1.209),(.953,.073,.048))
            g.box('powder',(sign*1.126,-.021,1.517),(.082,.156,2.632))
            g.box('steel',(sign*1.515,0,.303),(.704,.226,.243))
            for z in (.433,1.373,2.53):
                g.post('alum',sign*1.084,-.086,z-.053,z+.053,.021)
            dx=x+(.215 if i==6 else 1.685)
            g.post('pull',dx,-.195,1.04,1.72,.024)
            for z in (1.11,1.65):
                g.round('chrome',(dx,0,z),(dx,-.201,z),.021)
        else:
            g.box('steel',(x+.95,0,.35),(1.859,.312,.086))
        for j in BOTH:
            g.box('black',(x+.95+.89*j,.013,2.07),(.021,.08,3.49))
    g.flush('Intake · mullions and glazing')
    fitout(g)

def portico(g):
    g.box('graphite',(1,-1.782,4.344),(13.96,4.04,.47),.025)
    for i in range(17):
        x=-5.45+i*.804
        g.box('panel',(x,-1.742,4.083),(.788,3.728,.09))
        g.box('steel',(x,-3.827,4.373),(.791,.086,.479))
    g.box('iron',(1,-3.876,4.126),(14.09,.026,.059))
    g.box('alum',(1,-3.882,4.597),(14.12,.041,.059))
    for x in (-4.91,6.91):
        g.box('slab',(x,-2.653,.401),(.654,.63,.523),.036)
        for s in BOTH:
            for d in BOTH:
                g.post('steel',x+.193*s,-2.653+.194*d,.752,.802,.021,6)
        g.post('zinc',x+.095,-2.653,.771,4.082,.062)
        g.round('iron',(x+.095,-2.65,4.173),(x+.095,-3.823,4.173),.062)
        g.box('zinc',(x,-2.653,.711),(.499,.5,.118),.007)
        for j in BOTH:
            g.box('graphite',(x,-2.653+.164*j,2.392),(.335,.036,3.366),.006)
        g.box('powder',(x,-2.653,2.392),(.043,.31,3.366))
        g.beam('graphite',(x,-2.653,3.34),(x,-3.45,4.08),.15,.225)
        g.box('steel',(x,-2.653,3.991),(.491,.56,.135))
        g.box('black',(x,-2.861,1.653),(.189,.12,.344),.009)
        g.box('beacon',(x,-2.925,1.75),(.089,.012,.016))
    for x in (-3.54,-1.34,.86,3.06,5.26):canopy(g,x)
    for i in range(2):
        g.box('slab',(0,-3.2-.18*i,.117-.064*i),(16.7,.402,.12),.016)
        g.box('gateArm',(0,-3.36-.18*i,.179-.064*i),(16.5,.034,.007))
    for x in (-6.33,-3.48,-1.91,1.91,3.48,5.05,7.94):
        g.post('iron',x,-3.94,0,.174,.156,16)
        g.post('steel',x,-3.94,.08,.858,.112,16)
        g.post('reflector',x,-3.94,.662,.759,.115,16)
        g.post('black',x,-3.94,.855,.89,.112,16,.094)
        g.post('zinc',x,-3.94,.882,.91,.094,16,.004)
    g.flush('Cantilever · downlights and forecourt')

def build(g):
    rng=Random(121)
    reception(g)
    portico(g)
    # Heavy exhaust plenum over the occupied floor. Rainscreen twins match the east plant and archive.
    g.box('graphite',(0,22.6,4.567),(42.13,26.9,9.134))
    for i in BOTH:
        x=i*16.38
        wall(g,x,9.15,9.61,9.2,4,rng,entrance=True)
        g.box('black',(x,9.034,5.2),(8.54,.195,3.39))
        for k in range(3):
            louvers(g,x+(k-1)*2.8,8.812,5.2,2.74,3.12)
        bulkhead(g,x+3.17*i,8.985,3.26,i<0,offset=.072)
        if i<0: bulkhead(g,x-3.2*i,8.985,3.26,True,48,.072)
        plant_access.build(g,x)
        if i>0:bulkhead(g,x-1.82,8.985,3.232,True,51,.072)
        rail(g,x-4.69,x+4.69,9.38,9.18)
    # The service tower bears on a pair of piers and a deep transfer beam.
    # Keep the west waiting bays behind the curtain wall clear to their full depth.
    g.box('black',(-8.364,4.427,8.96),(6.53,10,9.3))
    wall(g,-8.364,-.582,6.54,13.63,3,rng,base=3.54,rows=4)
    with g.at((-5.092,4.44,0),pi/2):
        wall(g,0,0,10.043,13.62,4,rng,base=4.346,rows=4)
    g.box('cast2',(-8.35,-.317,3.837),(6.5,.629,.688),.014)
    g.box('graphite',(-8.35,-.35,3.469),(6.51,.653,.062))
    for x,w in ((-10.82,1.578),(-9.401,.289),(-7.671,.319),(-5.678,.319)):
        g.box('cast0',(x,-.332,1.813),(w,.617,3.554),.012)
        g.box('zinc',(x,-.333,.29),(w+.061,.672,.564),.011)
        g.box('steel',(x,-.335,3.408),(w+.027,.644,.079))
    # A dry backpan behind the spandrel keeps outdoor soiling on the
    # outward face. Each opening between piers remains transparent.
    for x,w,h in ((-10.82,1.438,3.49),(-9.401,.279,3.49),(-7.671,.306,3.49),(-5.678,.308,3.49),(-8.54,1.549,2.531)):
        g.box('dry_panel',(x,.116,.287+h*.5),(w,.027,h),.005)
        g.box('drywall',(x,.133,.287+h*.5),(w-.024,.012,h-.02))
        g.box('cove',(x,.14,.274),(w,.012,.173))
        g.box('dry_steel',(x,.131,.287+h),(w,.041,.024))
    # Service board backing, fixed between the two middle piers. The exposed
    # ground floor bays to either side retain the warm line of the waiting room.
    g.box('cast3',(-8.54,-.334,1.316),(1.762,.59,2.47),.012)
    g.box('zinc',(-8.54,-.32,2.523),(1.81,.739,.042))
    for x,w in ((-9.71,.632),(-8.54,1.54),(-6.679,1.764),(-5.309,.46)):
        g.box('steel',(x,-.332,.327),(w,.646,.092))
        g.box('zinc',(x,-.621,.393),(w,.162,.064),rot=(.106,0,0))
    for j in range(4):
        x=-9.22+j*.074
        g.wire('iron',.022,[(x,-.871,2.71),(x,-.871,2.47),(x+.122,-.991,2.31),(x+.522,-.991,2.186),(x+.522,-.991,1.88)])
    ladder(g,-11.24,-.73,1.56,13.62)
    g.box('graphite',(3.224,4.86,7.162),(16.65,9.73,5.44))
    for j in range(17):
        x=-4.612+j*.979
        g.box('powder',(x,-.047,6.98),(.961,.18,4.762))
        for k in range(5):
            xx=x+(k-2)*.183
            g.box('graphite',(xx,-.158,6.98),(.053,.084,4.763))
            for z in (4.784,6.039,7.291,8.551,9.268):
                g.round('zinc',(xx,-.199,z),(xx,-.209,z),.011,6)
    g.box('steel',(3.23,-.157,9.856),(16.759,.316,.126))
    g.box('black',(3.23,-.104,9.553),(16.702,.141,.43))
    for j in range(7):
        g.box('zinc',(3.23,-.229,9.381+j*.062),(16.702,.146,.024))
    louvers(g,9.201,-.216,7.048,3.542,3.836)
    for x in (8.3,10.62,-9.25):
        bulkhead(g,x,-.737 if x<0 else -.19,3.945,x>10,54 if x>0 else 89,.063 if x<0 else .038)
    g.flush('South elevation · mechanical mezzanine')


def riser(g,x,y,base,h,r):
    with g.at((x,y,base)):
        g.post('zinc',0,0,0,h,r,18)
        g.post('iron',0,0,0,.44,r+.017,16)
        for j in range(int(h/1.28)+1):
            z=.32+j*1.25
            if z>h:continue
            g.post('steel',0,0,z,z+.083,r+.021,16)
            g.box('iron',(0,.146,z+.038),(.066,.284,.048))
            g.box('zinc',(0,.293,z+.038),(.22,.043,.133))
            for k in BOTH:
                g.round('iron',(k*.078,.249,z+.038),(k*.078,.28,z+.038),.014,6)
        g.wire('steel',r,[(0,r*.94*(1-cos(i*pi/14)),h+r*.94*sin(i*pi/14)) for i in range(8)]+[(0,.43,h+r*.94)],1)

def service_gallery(g):
    # Interrupt the ribbed weather screen with three independent intakes. Catwalks
    # and cable ladders are spaced off the walls for filter and valve access.
    for x in (-2.855,1.209,5.272):
        louvers(g,x,-.319,7.482,3.706,2.89,.17)
        for j in BOTH:
            g.box('steel',(x+j*1.894,-.341,7.162),(.101,.457,4.18))
            for z in (5.31,6.98,8.861):
                g.box('iron',(x+j*1.894,-.61,z),(.154,.115,.129))
                g.round('alum',(x+j*1.894,-.621,z),(x+j*1.894,-.697,z),.031,6)
        for z in (6.26,8.78):
            g.box('black',(x,-.546,z),(3.69,.223,.063))
    for x in (-4.768,-.74,3.281,7.28,11.097):
        g.beam('steel',(x,-.147,4.719),(x,-1.695,5.576),.107,.088)
        g.box('iron',(x,-.969,5.562),(.139,1.795,.186))
        g.box('zinc',(x,-.326,4.872),(.308,.344,.417))
    for z in (4.847,5.196):
        g.round('iron',(-5.055,-.544,z),(10.8,-.544,z),.146,18)
        for i in range(13):
            x=-4.769+i*1.294
            g.round('steel',(x,-.544,z),(x+.067,-.544,z),.181,18)
            g.box('powder',(x,-.314,z),(.073,.314,.128))
            for k in BOTH:
                g.box('steel',(x+.033,-.544,z+k*.186),(.071,.103,.066))
                g.round('iron',(x+.033,-.611,z+k*.186),(x+.033,-.47,z+k*.186),.013,6)
    for i in range(8):
        x=-3.904+i*2.011
        for j in range(51):
            g.box('iron',(x+.039*(j-25),-1.073,5.712),(.009,1.325,.069))
        for j in range(13):
            g.box('steel',(x,-1.073+.101*j-.606,5.743),(1.99,.011,.017))
        g.box('steel',(x,-1.766,5.698),(2.003,.082,.15))
        g.sag('isolation',.026,(x-1.039,-1.23,5.607),(x+1.039,-1.23,5.607),.157+i%3*.085)
    rail(g,-4.763,11.116,-1.74,5.73)
    for x in (-4.857,3.239,11.072):
        g.box('iron',(x,-.789,8.82),(.115,.843,.103))
        g.box('graphite',(x,-1.144,8.754),(.639,.192,.156),.009)
        g.box('lamp' if x<0 else 'fluor',(x,-1.144,8.651),(.598,.147,.057),.007)
        g.lamp('Filter gallery',(x,-1.144,8.603),(x,-.716,5.78),WHITE if x<0 else ICE,34 if x<10 else 17,.563,.159,2.57)
    for i in range(5):
        x=-10.599+i*.284
        riser(g,x,-.973,.276,11.513-.366*(i%2),.102 if i<3 else .072)
    for j in range(3):
        # Recessed service lights, conduit drops and accessible isolators.
        z=4.489+3.353*j
        with g.at((-7.013,-.842,z)):
            g.box('black',(0,0,0),(2.422,.313,1.967))
            g.box('steel',(0,-.168,0),(2.343,.10,1.887))
            g.box('graphite',(0,-.279,0),(2.285,.18,1.795))
            for i in range(3):
                x=.744*(i-1)
                g.box('fins',(x,-.39,0),(.682,.096,1.686))
                for k in range(10):
                    g.box('steel',(x,-.508,-.76+.168*k),(.691,.135,.037),rot=(.49,0,0))
            for i in BOTH:
                g.box('zinc',(0,-.417,.957*i),(2.546,.822,.083))
            if j!=1:
                g.box('graphite',(.051,-.815,1.101),(1.354,.202,.128))
                g.box('fluor',(.051,-.815,1.027),(1.28,.165,.03))
                g.lamp('Return air · inspection',(.051,-.806,.989),(.05,-.526,-.66),ICE,17,1.216,.141,2.27)
        for i in range(4):
            g.wire('iron',.022,[(-9.22+i*.074,-.871,z-1.78),(-9.22+i*.074,-.871,z+.112+i*.073),
                                 (-9.17+i*.074,-.871,z+.173+i*.073),(-8.1,-.871,z+.173+i*.073)])
    for i in range(3):
        g.box('panel',(-8.705+.561*i,-.867,1.294),(.537,.41,1.34),.013)
        g.box('iron',(-8.705+.561*i,-1.054,1.294),(.504,.071,1.316))
        g.box('zinc',(-8.705+.561*i,-1.081,1.294),(.491,.047,1.302))
        g.box('black',(-8.521+.561*i,-1.114,1.51),(.042,.043,.265))
        for h in (1.821,.762):
            g.post('iron',-8.945+.561*i,-1.104,h-.059,h+.059,.014)
    g.flush('Filter galleries · dampers, service catwalk, downpipes')
