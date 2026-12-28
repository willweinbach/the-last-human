"""Medic 07 stays behind the wet threshold. Dawn never comes to the station."""
from unit import *
from weather import horizon,lens,droplets
DOOR=-6.55
POST=3.643
WALL=5.12
END=7.38
CEIL=5.835

def wall(g,x,y,length,angle=0,inner=True):
    with g.at((x,y,0),angle):
        g.box('cast2',(0,.148,2.92),(length,.306,5.861))
        g.box('city1',(0,-.038,.866),(length,.086,1.733))
        g.box('teal',(0,-.059,1.755),(length,.073,.154))
        g.box('pavement',(0,-.044,.106),(length,.162,.212))
        n=math.ceil(length/.785)
        for j in range(13):
            z=1.895+.308*j
            g.box('cast1',(0,-.006,z),(length,.006,.013))
            for k in range(n):
                x=((k+(.22 if j%2 else .72))/n-.5)*length
                g.box('cast1',(x,-.007,z+.153),(.011,.008,.31))
        for sign in BOTH:
            g.box('graphite',(sign*(length*.5-.221),-.158,2.894),(.368,.36,5.851),.04)
        if inner:
            for j in range(4):
                g.round('zinc',(-length*.5,-.158,4.921+j*.092),(length*.5,-.158,4.921+j*.092),.023,12)
            for j in range(n//3):
                z=5.072
                g.box('iron',(((j+.56)/(n//3)-.5)*length,-.139,z),(.069,.134,.403),.008)

def lintels(g):
    wall(g,0,END,2*WALL)
    for sign in BOTH:
        wall(g,WALL*sign,(END+DOOR)*.5,END-DOOR,-sign*pi/2)
        with g.at((WALL*sign,(END+DOOR)*.5,0),-sign*pi/2):
            for q in (-4.182,1.974,5.479):
                g.box('iron',(q,-.167,2.918),(.198,.372,5.836),.027)
                g.box('cast0',(q,-.173,.359),(.239,.411,.718),.022)
                g.box('steel',(q,-.412,2.893),(.342,.102,5.714),.012)
                g.box('pavement',(q,-.446,.107),(.576,.112,.222),.018)
                g.box('black',(q,-.505,.812),(.172,.095,.414),.016)
                g.box('chrome',(q,-.552,.883),(.154,.056,.189),.012)
                for i in BOTH:
                    g.round('iron',(q+i*.065,-.523,.791),(q+i*.065,-.555,.793),.025,10)
                g.post('zinc',q,-.532,1.02,4.24,.031,12)
    g.box('cast1',(0,.25,CEIL+.057),(WALL*2,14.324,.131),.025)
    for x in range(-4,5):
        g.box('zinc',(x,.124,CEIL-.094),(.074,13.755,.108),.012)
        for j in range(1,5):g.box('steel',(x+.195*j,.124,CEIL-.027),(.045,13.638,.054))
    for y in [-6.34,-3.84,-.73,2.415,5.721]:
        g.box('city0',(0.,y,CEIL-.191),(10.221,.152,.411),.016)
        g.box('iron',(0.,y,CEIL-.394),(10.183,.288,.057),.013)
        for side in BOTH:
            g.beam('steel',(side*4.72,y,4.18),(side*3.456,y,5.58),.147,.177)
            g.box('graphite',(side*4.72,y,4.221),(.171,.332,.359),.019)
            g.post('iron',side*4.691,y,3.928,5.781,.066,10)
    for x,r,z,mat in [(-2.391,.041,5.,'red'),(-2.539,.033,5.11,'cast2'),(2.371,.036,5.092,'red'),(2.517,.067,5.056,'iron'),
                      (-.317,.12,5.059,'zinc'),(-.68,.132,5.182,'zinc'),(1.51,.045,5.223,'graphite')]:
        g.round(mat,(x,DOOR,z),(x,END,z),r,16)
        for j in range(7):
            y=DOOR+1.27+j*1.886
            g.round('steel',(x,y-.075,z),(x,y+.075,z),r+.009,16)
            g.post('steel',x,y,z,5.691,.012,8)

def door(g):
    # A raised shutter with slotted guide, release chain and coiled torsion spring.
    opening=4.669
    g.box('cast1',(0,DOOR,opening+1.037),(16.722,.49,2.087))
    for j in range(6):
        g.box('iron',(0,DOOR-.6,opening+j*.193),(16.9,.114,.029))
        g.box('city1',(0,DOOR-.363,opening+.085+j*.193),(16.8,.241,.149))
    g.box('iron',(0,DOOR-.42,opening+.028),(11.41,.742,.145),.044)
    g.box('steel',(0,DOOR-.798,opening+.031),(11.45,.058,.173),.008)
    g.box('black',(0,DOOR-.863,opening+.078),(11.471,.096,.081),.009)
    for j in range(4):
        g.box('alloy',(0,DOOR+.057,opening-.39+.146*j),(POST*2,.086,.141),.011)
        g.box('steel',(0,DOOR-.009,opening-.403+.146*j),(POST*2,.051,.039),.004)
    g.box('seal',(0,DOOR+.033,opening-.496),(POST*2,.19,.094),.013)
    for x in (-2.98,-1.39,0.,1.39,2.98):
        g.box('iron',(x,DOOR+.003,opening-.235),(.109,.128,.394),.012)
        for z in (4.306,4.553):
            g.round('chrome',(x,DOOR-.051,z),(x,DOOR-.073,z),.019,6)
    g.round('graphite',(-POST+.041,DOOR+.367,4.802),(POST-.041,DOOR+.367,4.802),.169,24)
    for j in range(30):
        x=-3.312+j*.218
        g.round('steel',(x,DOOR+.367,4.802),(x+.051,DOOR+.367,4.802),.191,16)
    for side in BOTH:
        post=side*POST
        g.box('cast0',(post+2.181*side,DOOR+.031,2.58),(4.359,.644,5.21),.052)
        g.box('iron',(post+.142*side,DOOR,2.493),(.338,.702,4.98),.041)
        g.box('steel',(post-.02*side,DOOR-.109,2.223),(.05,.338,4.467),.008)
        g.box('black',(post-.036*side,DOOR+.092,2.2),(.028,.062,4.4))
        g.box('iron',(post+.35*side,DOOR-.386,2.333),(.146,.162,4.619),.022)
        for j in range(37):
            g.box('steel',(post+side*1.876,DOOR-.327,.589+.112*j),(2.881,.108,.021))
        g.box('black',(post+.133*side,DOOR-.361,.892),(.274,.024,1.766))
        for j in range(5):
            g.box('hazard',(post+.132*side,DOOR-.379,.252+.302*j),(.237,.011,.126),.004,rot=(0.,-.424*side,0.))
        for j in range(13):
            z=.163+j*.335
            g.round('zinc',(post+.238*side,DOOR-.366,z),(post+.238*side,DOOR-.387,z),.018,8)
        g.post('graphite',post+1.273*side,DOOR-.493,.32,5.,.067,14)
        for j in range(4):
            z=.675+j*1.194
            g.post('steel',post+1.273*side,DOOR-.493,z,z+.046,.082,14)
            g.box('iron',(post+1.273*side,DOOR-.393,z),(.078,.21,.082),.01)
        g.wire('graphite',.067,[(post+1.273*side,DOOR-.493,.4),(post+1.273*side,DOOR-.573,.217),(post+1.273*side,DOOR-.797,.127)],1)
        x=post-.288*side;y=DOOR-.721
        g.box('iron',(x,y,.014),(.367,.347,.041),.013)
        for u in BOTH:
            for v in BOTH:g.post('zinc',x+u*.134,y+v*.133,.022,.066,.024,6)
        g.post('hazard',x,y,.037,1.097,.104,22)
        g.post('hazard',x,y,1.096,1.131,.104,22,.077)
        g.post('steel',x,y,1.134,1.149,.079,22,.065)
        for z in (.814,.947):g.post('black',x,y,z,z+.064,.108,22)
        for z in (.122,.669):g.post('yellow',x,y,z,z+.023,.108,22)
        g.box('iron',(post+side*.142,DOOR-.4,2.771),(.174,.169,.494),.029)
        for j in (-1,0,1):
            g.round('lens-red' if j==1 else 'glaze1',(post+side*.142,DOOR-.484,2.768+.146*j),(post+side*.142,DOOR-.513,2.768+.146*j),.056,15)
        if side==-1:
            g.tag('07','ivory',(post-.697,DOOR-.565,3.283),.706,.658,font='DIN Condensed Bold')
            g.box('black',(post-.697,DOOR-.496,3.286),(.856,.067,.87),.028)
        if side==1:
            g.box('pewter',(post+.828,DOOR-.422,2.34),(.574,.088,.866),.016)
            g.box('red',(post+.828,DOOR-.476,2.613),(.526,.031,.173))
            g.tag('KEEP','ivory',(post+.828,DOOR-.508,2.619),.431,.104)
            g.tag('CLEAR','navy',(post+.828,DOOR-.508,2.297),.488,.183)
            g.tag('AT ALL TIMES','navy',(post+.828,DOOR-.508,2.103),.455,.061)
def floor(g):
    g.box('road',(0,-22.38,-.209),(44.411,33.321,.414))
    g.box('cast0',(0,.824,-.203),(12.,15.301,.398))
    for i in range(6):
        for j in range(5):
            g.box('floor',((i-2.5)*1.706,(j-2)*2.831+.396,-.018),(1.701,2.826,.036),.003)
    g.box('pavement',(0,DOOR+.076,-.081),(12.497,.394,.157),.01)
    g.box('seal',(0,DOOR-.274,-.005),(8.227,.224,.017))
    g.box('alloy',(0,DOOR-.123,-.003),(7.274,.048,.012),.004)
    for i in range(-85,86):
        g.box('steel',(i*.044,DOOR-.273,.005),(.024,.218,.018),.002)
    for d in BOTH:
        g.box('yellow',(1.647*d,.188,.003),(.11,12.02,.005))
        g.box('white',(1.735*d,.188,.002),(.025,12.02,.005))
        g.box('yellow',(1.358*d,-4.448,.003),(.509,.149,.005))
        g.box('yellow',(1.358*d,4.446,.003),(.509,.149,.005))
        g.box('hazard',(d*1.124,3.101,.061),(.667,.231,.115),.03)
        for j in range(18):
            g.box('yellow',(d*3.536,-7.493-j*.711,.002),(.112,.705,.008))
        g.box('seal',(d*2.286,1.336,.002),(.112,9.017,.008))
        for i in range(94):
            g.box('iron',(d*2.286,-3.076+i*.094,.006),(.104,.076,.008))
        for i in range(9):
            g.box('yellow',(d*(2.17+i*.132),DOOR-.912,.002),(.081,.85,.008),rot=(0.,0.,-.49*d))

def fx_reel(g,mat,x,y,z,r,hang):
    with g.at((x,y,z),pi*.13):
        for i in BOTH:
            g.round('red',(i*.137,0,0),(i*.151,0,0),r,36)
            g.round('alloy',(i*.151,0,0),(i*.176,0,0),r*.19,16)
            g.box('iron',(i*.177,0,r*.5),(.037,.097,r*1.31),.012)
        for j in range(11):
            g.round(mat,(-.13+j*.024,0,0),(-.109+j*.024,0,0),r*.758,22)
        g.post('seal',0.,-r*.746,-hang,0.,.015,12)
        g.post('hazard',0.,-r*.746,-hang-.182,-hang,.034,12)
        g.post('alloy',0.,-r*.746,-hang-.256,-hang-.148,.02,12)
        for k in BOTH:
            g.post('iron',k*.109,0.,r,CEIL-z-.398,.018,8)
        g.box('iron',(0.,0.,r+.047),(.417,.191,.066),.009)
        g.box('graphite',(0.,0.,CEIL-z-.461),(.411,.273,.168),.016)

def cabinet(g,length,height,x,y,angle,mat='city2'):
    with g.at((x,y,0),angle):
        g.box('iron',(0.,.284,height*.5),(length,.544,height),.021)
        g.box(mat,(0.,.031,height*.5+.029),(length-.05,.066,height-.154),.017)
        g.box('black',(0.,-.036,height*.491),(.006,.015,height-.273))
        for side in BOTH:
            q=side*(length*.5-.093)
            for z in (.251,height-.271):g.post('zinc',q,-.033,z-.053,z+.053,.013,8)
            g.post('graphite',side*.079,-.043,height*.5-.166,height*.5+.16,.014,10)
            for j in range(6):
                for z in (.306,height-.51):g.box('seal',(side*length*.248,-.029,z+.032*j),(length*.282,.023,.016))
            g.box('white',(side*length*.251,-.029,height-.181),(.144,.009,.049))


def storage(g):
    rng=Random(404)
    # The dispatch door remains shut. Beyond the panel is a lit, empty hall.
    g.box('iron',(-2.524,END-.207,1.211),(1.488,.395,2.424),.031)
    g.box('city3',(-2.524,END-.422,1.164),(1.248,.082,2.328),.012)
    g.box('graphite',(-2.524,END-.474,1.678),(.544,.056,.704),.018)
    g.box('emit-warm',(-2.524,END-.499,1.678),(.424,.023,.606))
    g.box('chrome',(-2.947,END-.51,1.191),(.19,.042,.055),.013)
    g.box('iron',(-2.524,END-.202,2.68),(.693,.262,.351),.021)
    g.tag('EXIT','emit-live',(-2.524,END-.351,2.691),.579,.232,font='DIN Condensed Bold')
    g.lamp('Exit light',(-2.53,END-.452,2.638),(-2.49,END-3.821,1.213),FIRE,7.79,.455,.203)
    for sign in BOTH:
        for i in range(4):
            cabinet(g,1.096,2.527,sign*4.176,1.633+1.178*i,-sign*pi/2,'city2' if sign>0 else 'teal')
        cabinet(g,1.082,2.27,sign*4.342,-4.775,-sign*pi*.5,'red' if sign<0 else 'cast1')
        g.box('graphite',(sign*4.266,-1.673,.482),(1.249,3.448,.967),.014)
        g.box('steel',(sign*4.255,-1.679,1.01),(1.338,3.588,.084),.027)
        for j in range(4):
            for k in range(3):
                y=-.409-j*.791;z=.204+.288*k
                g.box('iron',(sign*3.624,y,z),(.056,.748,.246),.014)
                g.box('alloy',(sign*3.587,y,z+.054),(.041,.43,.032),.007)
        for j in range(16):
            y=rng.uniform(-3.13,-.219)
            x=rng.uniform(4.051,4.686)
            if j%3==0:
                g.post('graphite',sign*x,y,1.057,1.343,.063,12)
                g.post('hazard',sign*x,y,1.331,1.387,.051,12)
            else:g.box(rng.choice(('city3','pine','seal','steel','rust')),(sign*x,y,1.154),(.242,.154,.202),.016)
        g.box('city0',(sign*4.903,-1.636,1.842),(.179,3.311,1.653))
        for j in range(8):
            g.box('steel',(sign*4.808,-1.631,1.436+.15*j),(.056,3.124,.041))
        for j in range(21):
            y=-3.06+.134*j;h=rng.uniform(.192,.682)
            g.post(rng.choice(('graphite','zinc','iron','steel')),sign*4.762,y,2.269-h,2.269,.019,7)
            g.post('alloy',sign*4.762,y,2.227,2.344,.028,7)
        g.box('iron',(sign*4.644,-1.663,2.748),(.547,3.172,.193),.034)
        g.box('emit-amber',(sign*4.632,-1.668,2.636),(.148,2.911,.049))
        g.lamp('Bench lamp',(sign*4.521,-1.665,2.569),(sign*4.032,-1.69,1.269),WARM,64,.171,2.64,2.87)
    # A wheeled oxygen rack. Brass regulators and retaining straps.
    g.box('graphite',(-3.022,-3.744,.248),(.842,.747,.158),.037)
    for a in BOTH:
        for b in BOTH:
            x=-3.02+a*.327;y=-3.741+b*.231
            g.round('rubber',(x-.042,y,.084),(x+.041,y,.084),.083,17)
            g.round('chrome',(x-.05,y,.084),(x+.05,y,.084),.042,17)
            g.post('steel',x,y,.152,1.381,.02,10)
    for i in (-1,0,1):
        x=-3.021+i*.234;y=-3.744
        for z0,z1,r,r1,mat in ((.3,1.31,.098,.098,'pine' if i else 'ivory'),(1.31,1.384,.098,.062,'ivory'),(1.384,1.435,.062,.037,'ivory'),(1.435,1.51,.023,.022,'brass')):
            g.post(mat,x,y,z0,z1,r,16,r1)
        g.round('brass',(x,y,1.492),(x,y-.077,1.492),.016)
        g.round('alloy',(x,y-.073,1.492),(x,y-.084,1.492),.043)
        g.post('white',x,y,1.122,1.212,.1,16)
        g.round('black',(x-.031,y,1.52),(x+.029,y,1.52),.013,9)
    for z in (.657,1. ) :g.box('alloy',(-3.022,-3.973,z),(.744,.04,.057),.016)
    # Dial clock and ready lamp.
    with g.at((2.587,END-.347,3.293),0):
        g.round('graphite',(0,0,0),(0,-.143,0),.459,32)
        g.round('linen',(0,-.141,0),(0,-.156,0),.401,41)
        for i in range(12):
            x,z=.341*sin(i*pi/6),.341*cos(i*pi/6)
            g.box('letter',(x,-.16,z),(.015,.009,.078),rot=(0.,i*pi/6,0.))
        for a,w,r in ((.629,.036,.193),(1.257,.023,.319)):
            g.beam('letter',(0.,-.171,0.),(sin(a)*r,-.171,cos(a)*r),w)
    g.tag('07','cast3',(0.,END-.217,3.063),2.381,2.662,font='DIN Condensed Bold')
    fx_reel(g,'hazard',3.193,-3.829,4.071,.328,.984)
    fx_reel(g,'graphite',-2.478,.249,4.06,.349,1.56)
    fx_reel(g,'graphite',3.863,2.39,4.239,.311,1.716)
    # Suspended exhaust hose, hung back over the right shoulder.
    x=3.47
    path=[]
    for j in range(55):
        f=j/54
        q=(x,-.713+3.146*f,4.748-2.551*sin(f*pi))
        path.append(q)
        if j%2==0:g.round('iron',q,(x,q[1]+.062,q[2]-.148*cos(f*pi)),.116,10)
    g.wire('black',.105,path,2)
    emergency_kit(g)

def lamps(g):
    # Practical strips. Cool enough to isolate the ambulance, warm work areas.
    for x in (-2.146,2.146):
        for y in (-4.883,-.215,4.697):
            z=4.643
            for d in BOTH:
                for w in BOTH:g.post('iron',x+d*.132,y+w*.742,z,CEIL-.156,.009,7)
            g.box('iron',(x,y,z),(.427,1.932,.11),.033)
            g.box('ivory',(x,y,z-.057),(.374,1.875,.072),.027)
            for side in BOTH:
                g.round('emit-white' if x<0 and y<0 or x>0 and y>0 else 'city1',(x+side*.089,y-.862,z-.142),(x+side*.089,y+.862,z-.142),.029,12)
                g.box('black',(x,y+side*.889,z-.106),(.302,.067,.137),.01)
            if x<0 and y<0 or x>0 and y>0:
                g.lamp('Station fluorescent',(x,y,z-.166),(x*.43,y-.819,.345),(.431,.757,.941),184 if y<0 else 67,.244,1.734,2.68)
    g.lamp('Streetlight, down the block',(-5.912,-9.726,4.53),(0,-3.163,.42),SODIUM,419,2.631,1.437,2.69)
    g.lamp('Night sky',(1.441,-8.716,4.018),(0,-1.1,1.718),ARC,116,5.231,2.821)
    g.lamp('Blue reflection',(4.559,-6.101,2.347),(.515,-1.75,1.511),(.22,.45,.71),88,.711,2.881)
    g.lamp('Exit spill',(-4.221,3.153,2.641),(-3.16,-1.12,.521),FIRE,53,1.663,.446)
    for side in BOTH:
        x=side*(POST+.343)
        g.box('black',(x,DOOR-.565,4.031),(.482,.219,.283),.023)
        g.box('emit-amber',(x,DOOR-.683,4.031),(.413,.041,.186),.013)
        g.lamp('Canopy', (x,DOOR-.866,3.982),(x,DOOR-.822,.218),WARM,92,.411,.113,2.94)

def camera():
    for f in range(-1,N['bay']+3):
        t=(f-1)/(N['bay']-1);q=.69*t+.31*ease(t)
        eye=(3.408-3.227*q,-10.511-6.794*q,1.103+.071*q)
        look=(.149-.172*q,-2.951+.221*q,1.522+.339*q+.319*ease((q-.39)/.643))
        pin_camera(f,eye,look,35.5,(.428,-3.344,1.641),1.951,0.)

def make(mat):
    horizon(True)
    puddles(mat)
    g=Rig(mat)
    lintels(g);door(g);floor(g);storage(g);lamps(g)
    g.parent('Rescue station 07',None)
    droplets(mat,'bay',True)
    storm_runoff(mat)
    camera()
    lens(True)


def emergency_kit(g):
    # Service stickers, hose and wheel boss on the standby extinguisher.
    for sign in BOTH:
        y=DOOR+1.727 if sign<0 else DOOR+2.284
        x=sign*3.847
        g.post('black',x,y,0.,.067,.134,28)
        g.post('red',x,y,.067,.761,.122,26)
        g.post('red',x,y,.757,.809,.122,26,.105)
        g.post('red',x,y,.803,.857,.108,26,.049)
        g.post('iron',x,y,.851,.942,.042,12)
        g.post('brass',x,y,.928,.969,.033,10)
        g.post('white',x,y,.344,.691,.123,24)
        g.box('seal',(x,y-.124,.496),(.147,.009,.163),.003)
        g.box('red',(x,y-.124,.631),(.13,.012,.039),.004)
        g.tag('FIRE','ivory',(x,y-.133,.631),.101,.026)
        for z in (.451,.48,.512,.525,.543):
            g.box('white',(x,y-.132,z),(.106,.011,.006))
        g.round('chrome',(x,y-.061,.914),(x,y-.108,.914),.046,14)
        g.round('white',(x,y-.107,.914),(x,y-.112,.914),.038,14)
        g.round('brass',(x,y,.916),(x-.093,y,.938),.019,12)
        g.beam('seal',(x-.033,y,.957),(x+.194,y,.983),.022,.032,.004)
        g.beam('graphite',(x-.033,y,.944),(x+.173,y,.916),.021,.029,.004)
        g.wire('seal',.019,[(x-.058,y,.927),(x-.118,y,.953),(x-.177,y,.932),(x-.195,y,.893),(x-.183,y,.723),(x-.141,y,.534)],1)
        g.round('black',(x-.141,y,.534),(x-.151,y,.447),.018,11,.034)
    # Recessed fire-alarm pull and numbered spares cart.
    with g.at((3.235,4.201,.02),.31):
        g.box('steel',(0,0,.669),(1.295,.732,1.015),.024)
        g.box('graphite',(0,0,1.199),(1.377,.812,.083),.023)
        for i in range(5):
            h=.317+i*.18
            g.box('red',(0,-.373,h),(1.19,.06,.16),.013)
            g.box('alloy',(0,-.405,h+.043),(1.07,.012,.013))
        for d in BOTH:
            for sign in BOTH:
                g.round('seal',(d*.441,sign*.25,.095),(d*.534,sign*.25,.095),.089,12)
                g.round('steel',(d*.531,sign*.25,.095),(d*.559,sign*.25,.095),.042,12)
    for y in (-.873,-1.267,-2.413):
        with g.at((-3.744,y,1.128),.2):
            g.box('seal',(0,0,0),(.193,.241,.11),.018)
            g.box('yellow',(0,0,.057),(.162,.136,.007))
            g.box('brass',(.043,-.126,0),(.073,.032,.044))


def storm_runoff(mat):
    """Small leaks at the lip, their impacts and concentric puddle waves."""
    rng=Random(16589)
    mat['ripple']=paint('Ripples in the gutter',(.079,.113,.176),.365,.063,.891,.321)
    mat['ripple-w']=paint('Apron runoff',(.222,.107,.056),.42,.094,.881,.243)
    def ripple(x,y,hit,warm):
        parent=move('Wake on the apron')
        g=Rig(mat)
        keymat='ripple-w' if warm else 'ripple'
        rings=[(.953,-.144),(.984,.003),(.998,.125),(1.013,.171),(1.032,.021),(1.057,-.112)]
        for fraction in (1.,.517):
            pts=[];faces=[];n=34
            for r,h in rings:
                for a,b in circle(n):
                    pts.append((r*fraction*a,r*fraction*b,h*.063*fraction))
            for k in range(len(rings)-1):
                for j in range(n):
                    i=(j+1)%n
                    faces.append((k*n+j,(k+1)*n+j,(k+1)*n+i,k*n+i))
            g.geo(keymat,pts,faces)
        g.parent('Concentric waves',parent)
        speed=rng.uniform(.315,.571)
        step=rng.uniform(.021,.059)
        for u in (-1,0,1,3,7,11,13):
            t=max(0.,u)/FPS
            r=step+speed*t
            height=.162*exp(-t*2.98)
            key(parent,'location',hit+u,(x,y,-.008 if u<=0 or u>11 else -.00194))
            key(parent,'scale',hit+u,(r,r,height))
    for x0 in (-3.937,-2.882,-2.243,.869,2.421,3.863):
        birth=-23.+rng.uniform(-2.,2.)
        while birth<N['bay']:
            if abs(x0)<2. and rng.random()<.56:
                birth+=10.;continue
            x=x0+rng.uniform(-.126,.143)
            y=DOOR-.894+rng.uniform(-.064,.031)
            z=4.626;end=(sqrt(2*z/9.81))
            drift=(rng.uniform(.13,.436),rng.uniform(-.261,.021))
            drip=move('Droplets from the door lip')
            g=Rig(mat)
            for j in range(rng.randrange(3,7)):
                u=rng.uniform(-.019,.019)
                v=rng.uniform(-.011,.011)
                w=rng.random()**2*.144
                g.round('scatter-w' if abs(x)>2.3 else 'scatter',(u,v,w+.042),(u,v,w),rng.uniform(.0017,.0046),4,.001)
            g.parent('Runoff',drip)
            for age in (-1,0,3,6,9,12,15,18,21,24,26):
                t=age/FPS
                key(drip,'location',birth+age,(x+drift[0]*t,y+drift[1]*t,z-4.905*t*t if age>=0 else z+.41))
            hit=birth+end*FPS
            if hit<N['bay']+1:ripple(x+drift[0]*end,y+drift[1]*end,hit,abs(x)>2.1)
            birth+=rng.uniform(3.1,8.7)
    # A few larger impacts have traveled beyond the canopy.
    for j in range(132):
        x=rng.uniform(-4.29,4.17)
        y=rng.uniform(-14.2,-7.941)
        hit=rng.uniform(-11.,84.)
        ripple(x,y,hit,abs(x)>2.3)
    pivot=move('Sweep second hand')
    pivot.location=(2.587,END-.537,3.293)
    g=Rig(mat)
    g.box('red',(0.,0.,.136),(.015,.01,.438))
    g.round('brass',(0.,-.012,0.),(0.,.012,0.),.031,12)
    g.parent('Sweep',pivot)
    for f in (0,86):
        key(pivot,'rotation_euler',f,(0.,3.98+f*math.tau/(60*FPS),0.))


def puddles(mat):
    """Thicker patches of water outside the canopy hold the exit sign."""
    nodes=mat['road'].node_tree.nodes
    bs=nodes.get('Principled BSDF')
    bump=next(n for n in nodes if n.type=='BUMP')
    for socket,a,b in ((bs.inputs['Coat Weight'],.48,.97),
                       (bs.inputs['Coat Roughness'],.158,.048),
                       (bump.inputs['Strength'],.71,.09)):
        rng=socket.links[0].from_node
        rng.inputs[3].default_value=a
        rng.inputs[4].default_value=b

