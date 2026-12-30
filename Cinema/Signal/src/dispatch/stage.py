"""Physically lit communication stations and the after-hours return counter."""
from setkit import *

def finishes():
    global shell,alloy,iron,soft,polymer,keys,cloth,steel,graphite,cream,wire,oak,signal,hot,glow,bleach,ice,brass,coffee,paper,tan,red,glass,rubber,black,ink,marking,dust,oxide,velour,canvas
    global nickel,raw,brushed,coating,scored,faded,anodised,seam
    shell=material('Baked graphite enamel','303b42',.31,.345,coat=.16,texture=(475,.00015,.14,.13))
    graphite=material('Charcoal end plates','171c20',.43,.29,coat=.16,texture=(732,.000065,.16,.17))
    steel=material('Satin stainless','b1b4b6',.96,.28,texture=((14,1360,32),.000032,.19,.15))
    iron=material('Cold machine steel','667176',.91,.28,texture=(874,.000067,.10,.18))
    alloy=material('Cast magnesium','788186',.63,.39,texture=(681,.00015,.16,.1))
    rubber=material('Weatherstripping','10161a',.01,.54,texture=(933,.000154,.12,.14))
    polymer=material('Smoked molding','20262b',.04,.35,texture=(282,.000065,.24,.09))
    soft=material('Soft touch','1a2025',0,.63,texture=(1790,.00012,.18,.24))
    cloth=material('Operator fabric','333c44',0,.81,texture=(640,.00062,.13,.21))
    canvas=material('Old canvas','8b7966',0,.81,texture=(971,.000362,.17,.21))
    black=material('Baffle and recess','06090b',.04,.54)
    keys=material('Dyed PBT','25292d',.04,.336,coat=.11,texture=(850,.000091,.14,.092))
    marking=material('White stencil','d4dedb',.1,.45)
    ink=material('Black stencil','151b23',.01,.55)
    cream=material('Aged ABS','c8c4b4',.04,.314,texture=(240,.000079,.08,.05))
    wire=material('Vinyl sleeve','11161a',.045,.33,coat=.1)
    oak=material('Oil-rubbed smoked oak','765341',.021,.425,coat=.18,texture=((8,170,110),.00039,.21,.4))
    glass=material('Polished lens rim','091017',.53,.162,coat=.36)
    red=material('Vermilion key','d91a19',.1,.26,coat=.21,texture=(1270,.000036,.12,.11))
    signal=material('Status red','ff181b',.16,.25,3,.54)
    hot=material('Amber RF','ffa956',.1,.2,3.2,.14)
    ice=material('Meter glow','8bddfb',.1,.2,3)
    glow=material('Tungsten envelope','ffcf8c',.0,.23,8.7)
    bleach=material('Cool tubes','bde7ff',0,.3,6)
    brass=material('Worn brass','a17a43',.92,.352,texture=(492,.000081,.16,.17))
    coffee=material('Espresso','260f0a',.125,.15)
    paper=material('Cotton bond','ddcfb3',0,.74,texture=(172,.00022,.07,.04))
    tan=material('Parcel manila','a77a45',0,.77,texture=(108,.000176,.09,.076))
    dust=material('Dust','878277',0,.61)
    oxide=material('Oxide','56554f',.63,.57)
    velour=material('Earpiece mesh','161719',.007,.73,texture=(2100,.00038,.21,.38))
    nickel=material('Bright nickel','c5cacd',.94,.226,texture=((27,3140,670),.000018,.113,.19))
    raw=material('Burnished edge','a6a19b',.69,.311,texture=(3780,.000024,.15,.12))
    brushed=material('Satin brushed alloy','87949d',.864,.351,texture=((59,4180,196),.000035,.16,.25))
    coating=material('Bonded urethane','2f363b',.09,.362,coat=.096,texture=(1902,.000069,.17,.25))
    scored=material('Worn anodizing','707778',.478,.392,texture=(3511,.000055,.16,.37))
    faded=material('Grey ink','a8b1ac',.131,.49,texture=(2732,.000042,.1,.26))
    anodised=material('Blue-black anodizing','303d49',.71,.374,texture=((120,2464,451),.000035,.092,.18))
    seam=material('Oiled joint','100f0e',.18,.21)

def build(shot):
    random.seed(411)
    finishes()
    if shot=='proof':return proof()
    if shot=='radio':return radio()
    if shot=='intercept':return intercept()
    return room()

def screw(at,r=.0025):
    with rig(at,(0,0,random.random()*pi)):
        cyl('Socket recess',(0,0,0),r*1.24,.00035,black)
        ring('Countersink',(0,0,.0001),r*1.15,r*.052,brushed,n=36)
        cyl('Captive screw',(0,0,.00026),r,.00071,nickel,.000216,44)
        cyl('Allen socket',(0,0,.000623),r*.589,.000061,iron,.000018,6)
        cyl('Hex well',(0,0,.000675),r*.478,.000068,black,.000015,6)
        for j in range(3):
            segment('Tool wear',(-.83*r,(-.44+j*.141)*r,.000622),(-.61*r,(-.41+j*.129)*r,.000622),r*.018,raw,6)

def coiled_cord(start,end,y,z,r=.006,turns=18,thick=.00172):
    pts=[]
    for j in range(turns*20+1):
        u=j/(turns*20);v=u*turns*tau
        pts.append((start+(end-start)*u,y+sin(v)*r,z+r*cos(v)))
    cord('Curly line',pts,thick,wire,2,False)
    return pts[0],pts[-1]

def toolmarks(area,count,z,finish):
    # Chips and wear are long, angular scratches in the coating. One mesh.
    verts=[];faces=[]
    for _ in range(count):
        x=random.uniform(-area[0]*.5,area[0]*.5)
        y=random.uniform(-area[1]*.5,area[1]*.5)
        direction=random.uniform(-pi,pi)
        w=.00003+random.random()**4*.00012
        length=.0001+random.random()**4*.0025
        base=len(verts)
        for dx,dy in [(-w*.5,0),(0,-length*.4),(w*.5,0),(0,length*.6)]:
            verts.append((x+cos(direction)*dx-sin(direction)*dy,y+sin(direction)*dx+cos(direction)*dy,z))
        faces.append((base,base+1,base+2,base+3))
    new('Handling marks',mesh('Shell wear',verts,faces),mat=finish)

def handheld():
    # Model local axes and dimensions follow src/scene/record-mesh.ts.
    name='Field recorder'
    for z,w,h,d,r,b,m in [
        (.003,.110,.198,.006,.011,.0018,rubber),
        (.009,.118,.206,.015,.012,.002,graphite),
        (.0158,.119,.207,.0026,.012,.0006,steel),
        (.0176,.117,.205,.002,.012,.0004,black),
        (.0225,.118,.206,.012,.012,.0019,graphite),
        (.028,.112,.200,.004,.009,.0014,alloy),
        (.0298,.110,.198,.004,.009,.0007,shell),
        (.03175,.102,.188,.00072,.005,.0003,polymer)]:
        rounded(name,(0,0,z),(w,h,d),m,r,b)
    for i in (-1,1):
        for j in (-1,1):screw((.0505*i,.0925*j,.0322),.00267)
        # Replaceable ribbed side rails with a separate anodised spine.
        cap('Corner buffer',(.0543*i,.060,.0309),.0068,.053,.0029,.0019,rubber,.00041,.00048)
        for k in range(11):
            rounded('Thumb knurl',(.05438*i,.0407+.00378*k,.03372),(.00549,.00137,.00075),coating,.0005,.00027,a=(0,0,.285*i))
        rounded('Shroud rail',(.05185*i,-.005,.03183),(.0026,.083,.00124),brushed,.0011,.00032)
        hairlines('Rail rash',(.05187*i,-.002,0),(.00165,.068),.032471,pi*.50,67,raw,118+i,.64)
        for j in range(6):
            rounded('Grip shoe',(.0586*i,.026-j*.009,.022),(.005,.0058,.010),rubber,.0014,.00035)
        for j in range(3):
            cube('Rib',(.0592*i,-.038-j*.005,.023),(.0018,.0021,.007),iron,.0005)
        cyl('Jack bushing',(.027*i,.103,.0168),.007,.008,steel,.00055,axis=(0,1,0))
        cyl('Jack socket',(.027*i,.1071,.0168),.00475,.001,black,axis=(0,1,0))
    # The display sits behind three concentric lips, with a dielectric break
    # between the metal carrier and the protective optical window.
    gasket('Outer case split',(0,0,.03183),.1074,.194,.0082,.00031,anodised,12)
    gasket('Polished handling edge',(0,0,.031945),.1023,.1885,.0056,.000184,raw,12)
    cap('Machined insert',(0,.061,.03206),.0985,.0592,.00183,.0043,brushed,.00029,.00038)
    gasket('Gasket groove',(0,.061,.03378),.0958,.0563,.0034,.00057,seam)
    cap('Optical bezel',(0,.061,.03388),.095,.0555,.00093,.0031,anodised,.00023,.00031)
    rounded('LCD glass',(0,.061,.03492),(.0923,.0535,.00079),glass,.00215,.00033)
    lcd=plate('field',1.45,.239)
    picture(name+' LCD',(0,.061,.035345),.0883,.050774,lcd)
    for sign in (-1,1):
        hairlines('Buffed display lip',(sign*.0473,.061,0),(.0009,.049),.034837,pi*.5,21,scored,813+sign,.57)
    # The telltale has its own recessed socket above the glass, beside the
    # directional capsule. The emitter is physically clear of the LCD.
    cap('Capsule seat',(-.004,.09345,.03169),.047,.0057,.00134,.00177,anodised,.00018,.00027)
    for j in range(16):
        x=-.0235+j*.00259
        rounded('Microphone slot',(x,.09345,.03304),(.00152,.00345,.00019),seam,.00072,.00007,n=4)
    with rig((.03435,.0943,.03183)):
        cyl('Socket flange',(0,0,.00049),.00416,.00116,brushed,.00021,52)
        cyl('Lamp bushing',(0,0,.00101),.00377,.00154,seam,.00025,52)
        ring('Recording light trim',(0,0,.00162),.00337,.00037,nickel,n=56)
        rec=material('Live jewel','ff140b',.183,.147,3,.54)
        lathe('Fresnel lens',(0,0,.00144),((0,.00313),(.00041,.00312),(.00079,.00298),
            (.00113,.00248),(.00131,.00193),(.001438,.00107),(.001473,.00031)),rec,56)
        ring('Telltale flute',(0,0,.00256),.00229,.000095,red,n=56)
        jewel=point('Recording lamp spill',(0,0,.00481),'ff2a0b',.0008,.0035)
    cap('Recorder legend plate',(0,.02138,.032135),.0933,.01424,.00062,.00282,anodised,.000119,.00021)
    mark('FIELD    RECORD',(0,.02183,.032799),.00508,marking,'mono',tracking=1.18)
    for sign in (-1,1):
        cyl('Plate rivet',(.04165*sign,.02143,.032829),.00114,.000365,brushed,.00015)
        cyl('Peened dimple',(.04165*sign,.02143,.033011),.00048,.000027,seam,.000011)
    for pos in (.01331,.0295):
        hairlines('Edge wear',(0,pos,0),(.081,.0004),.032189,.0,65,scored,int(pos*17991),.64)
    for s in [-1,1]:
        x=.033*s
        cap('Selector shoe',(x,-.012,.03213),.0219,.034,.00131,.0043,brushed,.00024,.00046)
        rounded('Rubber boot',(x,-.012,.0336),(.0208,.032,.00162),black,.0039,.00068)
        cap('Selector',(x,-.012,.03395),.018,.0292,.00419,.0038,coating,.00082,.00094)
        rounded('Index mark',(x,-.01049,.038185),(.009,.002,.00018),marking,.00062,.000081)
        if s>0:
            rounded('Index mark',(x,-.01049,.038198),(.002,.009,.00018),marking,.00062,.000081)
        for d in range(3):
            rounded('Tactile ridge',(x,-.0224+.00134*d,.03816),(.0107,.00074,.00068),graphite,.00035,.0003)
        hairlines('Worn on the thumb side',(x,-.0162,0),(.010,.0019),.038154,.31*s,21,scored,666+s,.34)
    cyl('Fingerwell base',(0,-.012,.0327),.0189,.0013,black,.0004,72)
    cyl('Brushed rim',(0,-.012,.0341),.018,.0035,brushed,.00074,80)
    for r in (.0156,.0161,.0172):
        ring('Rim grooves',(0,-.012,.03587),r,.00009,iron)
    cyl('Isolation ring',(0,-.012,.036),.015,.0032,rubber,.0008,64)
    cyl('Isolation ring',(0,-.012,.0375),.011,.0022,black,.00067,64)
    for j in range(30):
        a=tau*j/30
        rounded('Radial grip',(.01266*sin(a),-.012+.01266*cos(a),.03764),(.00058,.00224,.00048),coating,.00021,.00018,3,a=(0,0,-a))
    button=material('Scarlet record switch','fc2220',.011,.224,.061,.46,(1938,.000034,.061,.095))
    lathe('Record',(0,-.012,.038),((0,.0095),(.0029,.0095),(.0036,.00924),(.004,.00878),(.004,.00825),
        (.00379,.00785),(.00338,.00635),(.00311,.00497)),button,76)
    ring('Record lip',(0,-.012,.04189),.00822,.000197,red,n=76)
    cyl('Record mark',(0,-.012,.041137),.00352,.000095,cream,.000034,48)
    for side,label in [(-1,'MON'),(1,'VOL')]:
        mark(label,(side*.033,-.0337,.03216),.0036,marking,'mono')
    cap('Baffle surround',(0,-.062,.032146),.092,.047,.00065,.0039,anodised,.00018,.00024)
    rounded('Speaker fabric',(0,-.062,.0329),(.0853,.0399,.00021),velour,.00164,.000084)
    perforated('Rolled grille',(0,-.062,.03392),23,5,(.0036,.00744),(.0021,.0043),.00088,brushed,seam)
    gasket('Edge of grille',(0,-.062,.03332),.0847,.0391,.00116,.00089,graphite)
    for side in (-1,1):
        for corner in (-1,1):
            cyl('Pressed rivet',(side*.0442,-.062+.018*corner,.032865),.00091,.00038,brushed,.000154,20)
    rounded('Grille lower brightwork',(0,-.089,.03237),(.086,.00076,.00052),nickel,.00034,.00018)
    toolmarks((.098,.183),148,.03214,oxide)
    for sign in (-1,1):
        hairlines('Fingerwell rub',(.0218*sign,-.011,0),(.0017,.031),.032156,1.39*sign,74,scored,350+sign,.79,.76)
    return rec,jewel,lcd

def return_slip(at):
    """A single cotton sheet curling over the lower loop of the paper clip."""
    with rig(at,(0,0,-.04)):
        steps=36;rows=54
        verts=[];faces=[];uvs=[]
        for j in range(rows+1):
            v=j/rows
            for i in range(steps+1):
                u=i/steps
                x=(u-.5)*.197;y=(v-.5)*.25565
                z=.00023+.00143*remap(x,.048,.093)
                z+=.00011*sin(60*y+8*x)*u+.0084*remap(x+y,.185,.227)**2
                z+=.0023*remap(x-y,.181,.229)**2+.00049*(1-v)**17
                verts.append((x,y,z));uvs.append((u,v))
                if i>0 and j>0:
                    k=len(verts)-1
                    faces.append((k-steps-2,k-steps-1,k,k-1))
        data=mesh('Return slip',verts,faces)
        mapping=data.uv_layers.new()
        for loop in data.loops:
            mapping.data[loop.index].uv=uvs[loop.vertex_index]
        for face in data.polygons:face.use_smooth=True
        sheet=new('Equipment receipt',data,mat=plate('form',0,.69,True))
        solid=sheet.modifiers.new('Paper stock','SOLIDIFY')
        solid.thickness=.00012
        # A single wire goes round the paper edge twice. The lower leg
        # presses against the back of the lifted sheet, clear of the device.
        with rig((.09845,.052,.00170),(0,0,.038)):
            clip=[(-.0028,-.00094,.00041),(-.0204,-.00094,.00046),(-.02223,-.00054,.00042),
                (-.0231,.00107,.00045),(-.0225,.00248,.00044),(-.0204,.00313,.00045),
                (.0007,.00314,.00047),(.00238,.00254,.00038),(.00336,.00045,.00013),
                (.00253,-.00199,-.00041),(.00065,-.00265,-.00065),(-.0223,-.00264,-.00067),
                (-.02549,-.00151,-.00070),(-.02668,.00118,-.00070),(-.02551,.00403,-.00070),
                (-.0223,.00501,-.00069),(.00114,.00508,-.00064),(.00434,.00392,-.00051),
                (.00576,.00068,-.00007),(.00435,-.00256,.00031),(.00114,-.00384,.00045),
                (-.0179,-.00383,.00041)]
            cord('Spring clip',clip,.000403,nickel,9)
            for xyz in (clip[0],clip[-1]):
                ball('Blunted wire tip',xyz,.000402,brushed,n=14)


def file_pack(at,turn,thick=.012):
    with rig(at,(0,0,turn)):
        rounded('Manila folder back',(0,0,.0007),(.239,.314,.0014),tan,.003,.00036)
        rounded('Label tab',(-.071,.160,.00081),(.08,.021,.0014),tan,.005,.00019)
        cube('File contents',(0,0,thick*.5+.0014),(.213,.281,thick),paper,.00039)
        for _ in range(17):
            z=random.uniform(.0015,thick+.0017)
            cube('Page',(random.uniform(-.001,.001),random.uniform(-.001,.001),z),(.214,.282,.00022),paper,.00008,
                 (0,0,random.uniform(-.021,.021)))
        z=thick+.0022
        rounded('Folder cover',(0,0,z),(.239,.295,.0011),tan,.003,.00037)
        return_slip((.004,.001,z+.00056))
        for i in (-1,1):
            cube('Filing score',(-.114+i*.0019,0,z+.00054),(.00063,.278,.00017),oxide,.00005)
        for j in range(3):
            x=.1154+j*.00111
            hairlines('Worn file edge',(x,0,0),(.00046,.285),z+.000592,pi*.5,51,paper,90+j,.69,.26)

def pencil(at,turn):
    with rig(at,(0,0,turn)):
        cyl('Pencil',(0,0,0),.0041,.156,red,.00018,6,W)
        cyl('Ferrule',(-.0747,0,0),.00441,.018,brass,.00032,24,W)
        cyl('Eraser',(-.087,0,0),.00385,.011,tan,.0005,24,W)
        for i in (0,1,2):ring('Clamp',(-.076+i*.002,0,0),.00443,.00031,brass,W)
        lathe('Cedar',(.078,0,0),((0,.0041),(.014,.0009)),paper,12,W)
        lathe('Graphite',(.092,0,0),((0,.0009),(.0031,.0002)),graphite,12,W)

def lamp(at,turn,active=True):
    with rig(at,(0,0,turn)):
        lathe('Cast lamp base',(0,0,0),((.001,.087),(.002,.091),(.006,.0939),(.016,.094),(.020,.092),
            (.029,.083),(.035,.069),(.036,.032)),anodised,76)
        ring('Non-slip ring',(0,0,.004),.0918,.0038,rubber,n=86)
        ring('Turning',(0,0,.025),.088,.0019,brushed,n=76)
        cyl('Switch seat',(0,-.051,.033),.015,.008,black,.0016)
        cap('Rocker switch',(0,-.051,.037),.018,.023,.0071,.0031,coating,.00091,.0018)
        mark('I',(0,-.047,.04432),.0052,faded)
        cyl('Pilot',(.026,-.049,.0367),.0038,.0017,hot if active else black)
        lathe('Stem mount',(0,0,.035),((0,.032),(.005,.029),(.007,.024),(.012,.022),(.015,.018),(.048,.018),(.051,.016)),brushed)
        ring('Stem heel',(0,0,.044),.024,.00176,iron)
        ring('Cable guard',(0,0,.067),.018,.00171,seam)
        for angle in [0,tau/3,2*tau/3]:
            cyl('Safety screw',(.041*sin(angle),.041*cos(angle),.0363),.00316,.00136,nickel,.00041,6)
        pts=[(0,0,.063),(0,0,.171),(.004,.019,.353),(.097,.027,.468),(.178,.020,.47),(.253,0,.414)]
        winds('Lamp flexible conduit',pts,.0105,137,.00179,iron,graphite)
        cord('Lamp flex',[(-.073,-.04,.013),(-.102,-.046,.008),(-.156,-.087,.0046),
            (-.24,-.154,.0041),(-.331,-.161,.0042),(-.531,-.14,.0013)],.00381,wire,8)
        with rig((.253,0,.414),(0,-.34,0)):
            # Rolled steel bell with continuous interior and light guide.
            profile=((-0.125,.095),(-.123,.096),(-.119,.095),(-.097,.075),(-.078,.0595),(-.067,.051),
                (-.055,.045),(-.043,.043),(-.019,.039),(-.004,.037),(.004,.034),(.009,.029),(.011,.023),
                (.011,.019),(.003,.018),(-.019,.031),(-.048,.038),(-.063,.044),(-.078,.055),
                (-.105,.077),(-.121,.091),(-.125,.092),(-.125,.095))
            lathe('Powder-coated bell',(0,0,0),profile,shell,96)
            cyl('Lamp socket',(0,0,.003),.024,.032,anodised,.0022)
            ring('Socket seam',(0,0,.009),.024,.00147,nickel,n=80)
            ring('Rolled rim',(0,0,-.124),.0944,.0036,brushed,n=96)
            ring('Enamel return',(0,0,-.1228),.0901,.00193,cream,n=96)
            lathe('Opal reflector',(0,0,-.119),((0,.086),(.002,.085),(.011,.075),
                (.011,.069),(.005,.077),(0,.079),(0,.086)),cream,88)
            opal=glow if active else cream
            lathe('Opal lens',(0,0,-.122),((-.0014,.008),(-.00138,.041),(.0007,.064),(.0035,.072),
                (.007,.075),(.012,.075)),opal,84)
            for radius,z in ((.046,-.1230),(.065,-.1212),(.075,-.1168)):
                ring('Prismatic ridge',(0,0,z),radius,.00081,cream,n=91)
            for i in range(3):
                angle=tau*i/3
                rounded('Lens spring',(.086*cos(angle),.086*sin(angle),-.1233),(.019,.0057,.0035),anodised,.00171,.00093,6,(0,0,angle))
            for i in range(18):
                th=i*tau/18
                rounded('Shade vent',(.03873*cos(th),.03873*sin(th),-.014),(.0044,.021,.0016),seam,.0021,.00052,5,(pi*.458,0,th+pi*.5))
            if active:
                area('Task pool',(0,0,-.139),(0,0,-.42),'ffbc6c',2.85,.158,.158)
                spotlight('Warm task spot',(0,0,-.146),(0,0,-.53),'ffc07d',7.2,91,.065)


def proof():
    cube('Countertop',(0,0,-.031),(2.1,1.14,.062),oak,.009)
    cube('Back wall',(0,.592,.16),(2.1,.075,.54),shell,.003)
    for i in range(7):
        x=(i-2)*.224
        cube('File tray',(x,.384,.06),(.216,.238,.12),graphite,.009)
        cube('Label holder',(x,.262,.067),(.087,.009,.025),steel,.002)
        cube('Tag',(x,.256,.067),(.077,.001,.018),paper)
        cube('Pull',(x,.247,.028),(.081,.028,.008),shell,.003)
    file_pack((.235,.058,0),-.16,.021)
    file_pack((-.194,-.042,0),.094,.029)
    with rig((.0,.0,0),(0,0,.265)):
        rec,jewel,_=handheld()
    file_pack((-.161,-.064,.0359),.173,.003)
    pencil((.115,-.062,.006),1.103)
    lamp((-.565,.143,0),-.18,False)
    area('Desk lamp aperture',(-.366,.10,.264),(.001,.009,0),'ffa75e',1.28,.097,.102)
    spotlight('Frosted reflector',(-.354,.067,.248),(-.014,.035,0),'ffc07b',2.5,42,.042)
    cord('Headset wire',[(.277,-.352,.007),(.235,-.23,.004),(.152,-.198,.003),(.099,-.124,.003),(.144,-.073,.004),(.192,-.158,.009),(.238,-.137,.004)],.0029,wire)
    coiled_cord(-.11,.064,-.169,.0098,.0068,29,.00231)
    # Cool reflections travel across the shell as light catches the wet glass.
    area('Open window',(.176,.414,.484),(.0,.0,0),'6bc2ff',1.55,.281,.127)
    area('Ceiling strip',(.57,-.033,.316),(-.12,0,0),'7ebbff',1.15,.11,.61)
    area('Reflected shade',(-.37,-.31,.091),(0,0,.032),'e8a268',.212,.12,.235)
    sweep=area('Rain reflection',(.275,.174,.141),(0,0,0),'6bbbff',.25,.037,.21)
    def animate(n,t):
        q=.59*t+.41*eased(t)
        p=mix((.169,-.247,.294),(-.055,-.154,.223),q)
        aim=mix((-.028,.005,.02),(.0,.058,.036),q)
        focus=mix((-.020,.006,.044),(-.019,.055,.033),remap(t,.05,.65))
        lens(p,aim,55,focus,9.6,1.3)
        # Start high and rise into the last glint over four frames.
        phase=t%.5
        power=.04+1.6*(1-remap(phase,.19,.27)+remap(phase,.44,.5))
        strength(rec,.29+power)
        jewel.data.energy=power*.00032
        sweep.location.x=.32-.48*eased(t)
        sweep.data.energy=.125+.51*sin(pi*t)**2
    return animate

def contact_film(m,base,roughness=.4):
    # Clear-pressed channels still catch the room's reflections when dark.
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*linear(base),1)
    p.inputs['Specular IOR Level'].default_value=.25
    p.inputs['Coat Weight'].default_value=.085
    p.inputs['Roughness'].default_value=roughness

def knurled(at,r=.017,detail=True):
    """A turned aluminum cap on a cross-cut elastomer sleeve."""
    with rig(at):
        cyl('Lock nut',(0,0,.00145),r+.0016,.0033,seam,.00062,84)
        ring('Knob thrust washer',(0,0,.00271),r+.00082,.00052,brushed,n=94)
        cyl('Knob shoulder',(0,0,.0041),r,.0055,anodised,.00083,84)
        ring('Retaining clip',(0,0,.00555),r,.00047,nickel,n=104)
        cyl('Grip liner',(0,0,.0111),r-.00089,.01189,graphite,.00071,84)
        if detail:
            # Alternating peaks are the intersections of two helical cuts.
            vertices=[];faces=[];span=168
            for j in range(11):
                for i in range(span):
                    angle=tau*i/span
                    radius=r+(.00024 if (i+j)%2 else -.00034)
                    vertices.append((radius*cos(angle),radius*sin(angle),.0061+.001025*j))
                    if j:
                        a=(j-1)*span+i;b=(j-1)*span+(i+1)%span
                        faces.extend([(a,b,b+span),(a,b+span,a+span)] if (i+j)%2 else [(a,b,a+span),(b,b+span,a+span)])
            new('Diamond knurl',mesh('Opposed cuts',vertices,faces),mat=iron)
        lathe('Indicator face',(0,0,0),((.01596,r-.00044),(.0165,r+.00011),(.01733,r+.00011),
            (.01812,r-.00047),(.01857,r-.00127),(.01857,r-.002),(.01814,r-.00235)),brushed,100)
        ring('Proud aluminum chamfer',(0,0,.01834),r-.00127,.00032,nickel,n=112)
        cyl('Inset Bakelite',(0,0,.01825),r-.00267,.00068,coating,.00026,n=92)
        if detail:
            for j in range(7):
                ring('Face turn',(0,0,.018598),r-.00351-j*.00055,.000076,anodised,n=96)
            ring('Inner keyline',(0,0,.01860),r-.00764,.000158,scored,n=88)
            hairlines('Dial wear',(-.0029,-.0051,0),(.0212,.00748),.018607,-.47,51,scored,944,.60,.44)
        for i in range(17):
            a=radians(-145+i*290/16)
            u=r+.006
            cube('Dial tick',(-u*sin(a),u*cos(a),.00027),(.00091,.0044 if i%4==0 else .0023,.00024),marking if i>1 else red,0,(0,0,a))
        for caption,x in [('-',-.024),('+',.024)]:
            mark(caption,(x,-.02098,.00018),.0054,marking,'mono')
        with rig(angles=(0,0,-.41)):
            rounded('Inset index',(0,r*.60,.018768),(.00317,r*.791,.00035),seam,.00074,.00014)
            rounded('Bone inlay',(0,r*.52,.018934),(.00163,r*.525,.00021),cream,.00061,.00008)
            rounded('Vermilion tip',(0,r*.89,.018905),(.00172,r*.204,.00025),red,.00031,.000081)

def announcer_head(local=(0,0,0),detailed=True):
    """Gooseneck broadcast mic on a latching XLR socket."""
    with rig(local):
        cyl('Microphone foot',(0,0,.0011),.0235,.0049,black,.00092)
        cyl('XLR nut',(0,0,.0067),.020,.0092,alloy,.00121,8)
        ring('Isolation flange',(0,0,.0031),.0218,.00102,nickel)
        cyl('Chrome throat',(0,0,.018),.0135,.0152,brushed,.0009)
        for j in range(4):ring('Strain groove',(0,0,.013+j*.0023),.01349,.000381,anodised)
        lathe('Tapered socket',(0,0,.023),((0,.0124),(.0027,.0132),(.0038,.0127),(.0083,.0084),(.0091,.0078)),coating)
        ring('Ferrule',(0,0,.02627),.01283,.00067,nickel)
        path=[(0,0,.023),(-.003,-.001,.065),(-.032,-.015,.117),(-.052,-.032,.158),(-.055,-.054,.199),(-.039,-.094,.236),(-.014,-.137,.254)]
        winds('Helically wound neck',path,.00603,114,.00105,anodised,seam)
        direction=(Vector(path[-1])-Vector(path[-2])).normalized()
        with rig(path[-1],direction.to_track_quat('Z','Y').to_euler()):
            cyl('Microphone rear',(0,0,.016),.0114,.0379,iron,.0015)
            cyl('Armour ring',(0,0,.026),.0146,.0081,graphite,.00106)
            ring('Transmit indicator',(0,0,.0322),.0133,.00145,signal)
            cyl('Metal tube',(0,0,.049),.014,.0309,shell,.0012)
            lathe('Mic windscreen',(0,0,.056),((0,.014),(.002,.0185),(.008,.0204),(.024,.0213),
                (.037,.0209),(.045,.020),(.052,.0174),(.057,.0134),(.060,.008),(.061,.0032)),velour,72)
            ring('Mesh seam',(0,0,.063),.0201,.00062,coating)
            for i in range(18):
                a=tau*i/18
                rounded('Mic air intake',(.0141*cos(a),.0141*sin(a),.038),(.0017,.0079,.00038),black,.00072,.00016,4,(pi*.5,0,a+pi*.5))
            for j in range(4):ring('Grille brace',(0,0,.042+j*.003),.0141,.00049,iron)

def transmitter(detail=True):
    # All numbers refer to the national desk-comms cabinet, on a 19 degree base.
    cube('PTT footplate',(0,0,.012),(.351,.174,.022),graphite,.006)
    cube('Thick chassis',(0,.046,.038),(.332,.097,.064),shell,.008)
    plastic=material('PTT cap','dc1219',.07,.276,.17,.32,(1451,.000062,.15,.16))
    cherry=material('Switch skirt','a20c14',.07,.318,0,.18,(724,.000085,.129,.22))
    burnish=material('Friction polish','f44c37',.12,.21,0,.42)
    walnut=material('Switch sidewall','938775',.03,.369,texture=(1748,.000055,.147,.33))
    whitehot=material('Backlit TALK','fff6df',.01,.22,.42)
    lamps=[];leds=[]
    with rig((0,0,.074),(radians(19),0,0)):
        rounded('Console rail',(0,0,-.019),(.374,.203,.043),graphite,.012,.003)
        rounded('Radio shell',(0,0,-.013),(.369,.198,.035),iron,.009,.0018)
        rounded('Die-cast fascia',(0,0,.0021),(.366,.196,.0095),shell,.0082,.0017)
        rounded('Black reveal',(0,0,.0063),(.354,.181,.0018),black,.005,.00047)
        rounded('Stencil plate',(0,0,.0068),(.349,.178,.00181),polymer,.0044,.00044)
        gasket('Inlaid face seal',(0,0,.00761),.346,.175,.0046,.00034,anodised,7)
        gasket('Brushed edge reveal',(0,0,.00681),.359,.188,.006,.00038,raw,9)
        if detail:toolmarks((.338,.161),220,.00777,oxide)
        for side in (-1,1):
            x=side*.16
            for corner in (-1,1):screw((x,corner*.077,.00788),.00335)
            # Brushed guard hoops straddle the live console.
            mx=side*.178
            for y in (-.064,.064):
                cyl('Guard ferrule',(mx,y,.0091),.00771,.007,brushed,.00072)
                cyl('Isolator',(mx,y,.0128),.0064,.0017,graphite,.00046)
                ring('Clamp',(mx,y,.01388),.0049,.00048,nickel,n=42)
            hairlines('Scuffed topcoat',(0,side*.084,0),(.297,.004),.00772,.133,128,scored,615+side,1.36,.71)
            hairlines('Rail contact',(side*.151,.004,0),(.014,.125),.007721,1.64,86,scored,199+side,1.08,.46)
            cord('Crush rail',[(mx,-.064,.01),(mx,-.064,.029),(mx,-.056,.037),(mx,-.029,.0375),
                               (mx,.047,.0375),(mx,.061,.034),(mx,.064,.021),(mx,.064,.011)],.00428,steel,7)
            for k in range(7):
                cube('Cooling slot',(side*.1874,-.024+k*.0079,-.019),(.00071,.003,.024),black,.0002)
        with rig((0,0,.0079)):
            announcer_head((-.126,.039,.0001),detail)
            mark('MIC',(-.126,.008,.00017),.0056,marking,'mono')
            cap('Sidetone cover',(-.126,-.036,.00003),.0531,.051,.00081,.0029,anodised,.00017,.00022)
            for j in range(7):
                y=-.0152-j*.00692
                rounded('Return slot',(-.126,y,.00093),(.0454,.00358,.00038),seam,.0016,.00014)
                rounded('Acoustic louvre',(-.126,y+.00132,.00118),(.0449,.00183,.00111),brushed,.00085,.00045)
            for i in range(3):
                rounded('DC strain relief',(-.126+(i-1)*.008,-.0704,.00053),(.0052,.0028,.00074),iron,.0012,.00029)
            # A top lip shelters the mechanical latch from accidental presses.
            rounded('Transmitter well',(.102,-.034,.00035),(.09,.077,.0025),black,.0082,.00093)
            rounded('PTT escutcheon',(.102,-.034,.0031),(.086,.073,.0054),brushed,.0061,.0018)
            rounded('Isolation collar',(.102,-.034,.00531),(.0818,.0684,.0041),black,.0058,.001)
            gasket('Dust bellows',(.102,-.034,.00739),.0785,.065,.0052,.000812,coating)
            gasket('Dust bellows',(.102,-.034,.00769),.076,.0621,.0051,.00069,graphite)
            cap('Rocker saddle',(.102,-.033,.00677),.0754,.059,.00614,.0051,cherry,.00091,.00121)
            cap('Transmit key',(.102,-.033,.012),.073,.057,.0094,.0052,plastic,.0016,.0026,12)
            mark('TALK',(.102,-.0302,.021447),.0169,whitehot,'plain',tracking=1.13)
            for j in range(3):
                rounded('Rocker rib',(.102,-.0469-.00256*j,.02168),(.0399-.0021*j,.0015,.00142),cherry,.00071,.00067)
            for side in (-1,1):
                hairlines('Rocker wear',(.102+side*.026,-.031,0),(.004,.032),.021418,.41*side,84,burnish,237+side,.67,.53)
                hairlines('High points',(.102+side*.017,-.0469,0),(.004,.00035),.022407,0,27,burnish,350+side,.37,.46)
            hairlines('Thumb arc',(.102,-.04265,0),(.044,.002),.021414,.104,91,burnish,308,.88,1.04)
            for side in (-1,1):
                x=.102+side*.0427
                rounded('Keyguard',(x,-.034,.012),(.0058,.072,.024),anodised,.0024,.0018)
                rounded('Guard highlight',(x,-.034,.02405),(.0023,.049,.00041),brushed,.00092,.000165)
                for y in (-.063,-.005):
                    cyl('Guard pin',(x,y,.02413),.00148,.00059,nickel,.00025,n=24)
                    cyl('Guard pin well',(x,y,.024435),.00077,.000045,seam,.000015,n=6)
            # A machined volume dial. Surrounding stops are cast into the shell.
            knurled((.100,.043,0),.0204,detail)
            mark('GAIN',(.100,.012,.0001),.005,marking,'mono')
            if detail:
                for x in [-.092,.052]:
                    rounded('Color break',(x,0,.000087),(.00065,.156,.00018),oxide,.00021,.000062)
                for j in range(3):
                    y=.042-j*.045
                    mark('0'+str(j+1),(-.0866,y,.00021),.0036,marking,'narrow',a=(0,0,pi*.5))
                mark('07 / UHF  -  KESTREL',(-.023,-.077,.00023),.0042,marking,'mono',tracking=1.18)
                rounded('Serial plate',(-.023,-.077,.00008),(.074,.0113,.00013),graphite,.0011,.000042)
                for xx in [-.066,.020]:
                    cyl('Serial rivet',(xx,-.077,.00026),.001,.00068,iron)
                for i in range(3):
                    rounded('Guard tick',(.154,.008-i*.0037,.00021),(.013,.0011,.00042),red,.0005,.00016)
            cyl('Lamp retainer',(.147,.042,.0011),.00785,.0031,brushed,.00058,8)
            cyl('Signal lamp cap',(.147,.042,.0027),.00667,.00166,graphite,.00053,62)
            ring('Lens cap trim',(.147,.042,.00349),.00574,.000495,nickel)
            carrier=material('Transmit jewel','ffad5c',.19,.17,.01,.31)
            contact_film(carrier,'402118',.17)
            ball('Carrier light',(.147,.042,.00319),.0053,carrier,(1,1,.53),n=38)
            ring('Fresnel step',(.147,.042,.00538),.00342,.000164,brass)
            ring('Fresnel step',(.147,.042,.00585),.00187,.000103,brass)
            mark('TX',(.147,.027,.00013),.0051,marking,'mono')
            # Multiplexer. Distinct channel colors reference the three voices.
            for j,(name,color) in enumerate([('ADA','6de2ff'),('ATLAS','ffac48'),('EVE','ff445f')]):
                y=.042-j*.045
                rounded('Selector socket',(-.056,y,.00087),(.056,.035,.00364),anodised,.003,.00084)
                rounded('Isolator',(-.056,y,.00236),(.0538,.0325,.00217),seam,.003,.00073)
                cap('Switch carrier',(-.056,y,.003),.0517,.0307,.00387,.00255,walnut,.00054,.00045)
                cap('Ivory key',(-.056,y,.00608),.0508,.0295,.00426,.00309,cream,.00133,.0012)
                mark(name,(-.056,y+.00144,.010395),.0094,ink,'plain',tracking=1.061)
                for k in range(4):
                    x=-.056+(.0048*(k-1.5))
                    rounded('Key grip',(x,y-.00835,.01046),(.00343,.00089,.00056),walnut,.0004,.00024)
                for k in (-1,1):
                    hairlines('Aged selector',(-.056+.018*k,y-.002,0),(.005,.014),.010358,.55*k,44,walnut,514+j*8+k,.54,.21)
                rounded('Bargraph bezel',(.012,y,.00096),(.0714,.0231,.00253),brushed,.00241,.00069)
                rounded('Bargraph glass',(.012,y,.00211),(.068,.0202,.00228),black,.00215,.00084)
                gasket('Lens rebate',(.012,y,.00326),.0664,.01887,.00173,.00031,anodised)
                for k in range(14):
                    x=-.01725+.00449*k
                    cell=material('Emitter '+name+' '+str(k),color,.31,.27,.009,.31)
                    contact_film(cell,'131924',.27)
                    leds.append((j,k,cell))
                    rounded('Diode hood',(x,y,.00334),(.00392,.0151,.00042),coating,.00077,.00017,4)
                    rounded('Diffused bar',(x,y,.00371),(.00332,.0138,.00081),cell,.00086,.00034,6)
                    for h in (-1,1):
                        rounded('Optical cut',(x,y+.004*h,.004127),(.00312,.000192,.000077),anodised,.00008,.000031,3)
                for k in range(6):
                    x=-.0176+k*.012
                    cube('Scale',(x,y+.0137,.00024),(.00041,.003 if k==5 else .00177,.00021),marking,.000056)
                for x,caption in [(-.016,'-30'),(.011,'-12'),(.039,'0')]:
                    mark(caption,(x,y-.01562,.00014),.00314,faded,'mono')
                lamps.append(point('LED spill '+name,(.011,y,.00963),color,.0001,.015))
            mark('CHANNEL',(-.056,.072,.0001),.0053,marking,'mono',tracking=1.24)
            mark('LEVEL',(.014,.072,.0001),.0053,marking,'mono',tracking=1.24)
            lamp=point('Transmit glow',(.112,-.031,.026),'ff2233',.0035,.029)
    def animate(n,t):
        for j,k,mat in leds:
            q=remap(t,.155+j*.153+k*.007,.195+j*.153+k*.007)
            level=8.2+2.5*sin((t*6+.34*j)*tau)+2.5*cos((t*2.65+.31*j)*tau)+1.35*sin((t*8.3+.03*j)*tau)
            intensity=(.028+3.84*remap(level-k,0,1.18))*q
            strength(mat,.006+intensity)
        for j,m in enumerate(lamps):
            m.data.energy=(.0002+.0018*remap(t,.18+j*.157,.246+j*.157))*(1+.31*cos(j+t*tau*5))
        k=remap(t,.58,.74)
        strength(carrier,.032+3.55*remap(t,.68,.73))
        strength(plastic,.016+.245*k)
        strength(whitehot,.19+1.98*k)
        lamp.data.energy=.0014+.009*k
    return animate

def radio():
    cube('Transmission desk',(0,0,-.043),(1.72,1.12,.072),oak,.014)
    cube('Back panel',(0,.56,.28),(1.72,.042,.71),graphite,.016)
    file_pack((.385,.031,-.006),-.12,.022)
    pencil((.23,.049,.004),1.352)
    # Both leads return to a recessed desk gland. The slack stays on the
    # surface and rolls over the six millimeter mat instead of clipping it.
    with rig((.148,.341,-.007)):
        cyl('Desk grommet',(0,0,.00144),.036,.0034,anodised,.00127,72)
        ring('Cable gland',(0,0,.00351),.0327,.00231,brushed,n=72)
        cyl('Cable brush',(0,0,.00327),.03012,.00147,velour,.00057,64)
    cord('Audio lead',[(-.16,.084,.053),(-.208,.144,.013),(-.19,.181,.005),
        (-.176,.196,.0009),(.033,.238,-.0018),(.117,.283,.006),(.138,.322,.017),(.14,.342,-.01)],.0049,wire,8)
    cord('DC lead',[(.08,.097,.045),(.11,.158,.015),(.159,.183,.005),(.177,.193,.001),(.211,.237,-.0024),
        (.185,.30,.004),(.166,.321,.014),(.159,.343,-.011)],.0044,graphite,8)
    for y in (.107,.112,.117,.122):
        ring('DC plug collar',(.084+(y-.107)*.34,y,.0395-(y-.107)*.67),.00586,.00131,anodised,(.34,1,-.67),32)
    first,last=coiled_cord(-.28,-.11,-.17,.018,.013,21,.0031)
    cord('Headphone tail',[first,(-.303,-.169,.024),(-.339,-.203,.006),(-.51,-.24,-.002),(-.81,-.294,-.002)],.0031,wire,7)
    cord('Radio plug tail',[last,(-.079,-.17,.027),(-.062,-.121,.006),(-.063,-.097,.019)],.0031,wire,7)
    rounded('Desk mat',(0,0,-.0053),(.64,.382,.0091),rubber,.014,.0023)
    gasket('Bound leather edge',(0,0,-.0012),.628,.369,.012,.00131,coating)
    motion=transmitter()
    area('Storm blue',(-.22,.356,.578),(0,0,.031),'8ccbff',4.1,.33,.166)
    area('Back glow',(.59,.291,.266),(0,0,.07),'ffb969',2.98,.156,.285)
    area('Cold edge',(-.84,-.20,.22),(.01,-.03,.058),'80c2ff',2.56,.064,.56)
    area('Mix desk',(.161,-.58,.476),(0,0,.06),'ddedff',2.04,.39,.33)
    passage=area('Passing light',(.6,.49,.098),(0,0,.075),'9ecffd',.38,.083,.67)
    def animate(n,t):
        q=.63*t+.37*eased(t)
        motion(n,t)
        p=mix((-.423,-.436,.422),(.24,-.321,.362),q)
        p.y-=.139*sin(q*pi)
        # Leave enough headroom for the upper channel within the 2.22 crop.
        aim=mix((-.039,.031,.107),(.055,-.014,.103),q)
        focus=mix((-.071,.024,.093),(.095,-.022,.091),remap(t,.29,.79))
        lens(p,aim,57,focus,8.35,-2+3.1*q)
        passage.location.x=.38-.90*q
        passage.data.energy=.13+.55*sin(q*pi)**2
    return animate

def monitor(at,turn=0,readout='desk',hero=False,status=None):
    product='Kestrel operator terminal'
    with rig(at,(0,0,turn)):
        # Counterbalanced arm, base, friction plate, reinforced cable feeds.
        rounded('Gimbal foot',(0,.077,.013),(.25,.193,.025),graphite,.02,.004)
        rounded('Gimbal cushion',(0,.077,.026),(.213,.166,.012),shell,.012,.003)
        cube('Lift pillar',(0,.094,.17),(.055,.055,.307),iron,.0074)
        cube('Lift track',(0,.064,.193),(.036,.011,.282),black,.0027)
        cyl('Height adjustment',(0,.095,.302),.047,.11,shell,.006,60,W)
        cord('Display power',[(.053,.07,.281),(.051,.15,.247),(.039,.171,.123),(.075,.164,.061),(.165,.163,.009),(.29,.186,.008)],.0059,wire)
        if hero:
            for side in (-1,1):
                cyl('Friction plate',(side*.054,.095,.302),.031,.009,iron,.0017,48,W)
                cyl('Pivot bolt',(side*.062,.095,.302),.013,.014,steel,.002,8,W)
        with rig((0,0,.309),(pi*.5-.088,0,0)):
            rounded('Terminal spine',(0,0,-.043),(.388,.236,.045),shell,.022,.009)
            rounded('Terminal case',(0,0,-.021),(.611,.374,.047),graphite,.016,.006)
            rounded('Bezel return',(0,0,.002),(.61,.371,.009),iron,.014,.003)
            rounded('Matte bezel',(0,0,.0053),(.607,.368,.0095),polymer,.011,.0023)
            rounded('Screen seal',(0,.005,.0099),(.577,.329,.0036),black,.0058,.0011)
            rounded('Optical black',(0,.005,.0117),(.571,.324,.003),glass,.004,.001)
            monitor=plate(readout,1.52 if hero else .605,.276 if hero else .298) if readout else glass
            picture(product,(0,.005,.01337),.56,.315,monitor)
            gasket('Black screen bond',(0,.005,.01313),.5657,.3198,.0038,.00084,seam,10)
            gasket('Bezel keyline',(0,.005,.0116),.575,.3275,.00514,.00066,brushed,10)
            # Thin anti-glare lips sit proud of the active picture. Their side
            # walls are especially visible during the track in from the left.
            for side in (-1,1):
                x=.294*side
                cap('Raised outer rail',(x,0,.01003),.0152,.310,.00333,.0031,anodised,.00052,.00113)
                for y in (-.118,.124):
                    for k in range(6):
                        rounded('Bezel vent',(x,y+k*.0045,.01343),(.0104,.00231,.00042),seam,.0011,.00017,4)
                if hero:
                    hairlines('Bezel abrasion',(x,.0541,0),(.0083,.092),.01338,pi*.49,95,scored,502+side,1.6,.64)
                    for y in (-.1461,.105):
                        cyl('Inset peg',(x,y,.01349),.00288,.00082,nickel,.00036,n=32)
                        cyl('Fastener recess',(x,y,.01391),.00161,.00015,seam,.000058,n=6)
                if status is not None:
                    cap('Line indicator seat',(x,-.011,.01334),.01091,.110,.00195,.00215,graphite,.00043,.00046)
                    for k in range(8):
                        m=material('Tally '+str(side)+' '+str(k),'ff2439' if k>=4 else 'ffa449',.13,.186,.02,.23)
                        contact_film(m,'241820',.189)
                        y=-.0525+k*.01162
                        rounded('Edge light pipe',(x,y,.01562),(.0063,.0089,.00129),m,.00143,.00052,5)
                        status.append((m,k))
            if hero:
                hairlines('Bezel dust',(0,-.15212,0),(.553,.0007),.013395,.09,146,scored,391,.78)
                hairlines('Wiper streaks',(-.272,-.009,0),(.005,.276),.013398,1.266,75,oxide,361,1.5,.53)
            mark('KESTREL',(-.247,-.171,.01018),.0079,marking,'plain',tracking=1.23)
            for i in range(6):
                rounded('Silicone trim key',(.127+i*.022,-.1705,.01063),(.0158,.007,.0036),graphite,.0021,.00082)
            rounded('Operation lightpipe',(.270,-.1701,.01064),(.013,.0028,.00172),ice,.0011,.00048)
            if hero:
                for j in range(31):
                    rounded('Sink fin',(-.260+j*.017,.028,-.050),(.006,.156,.019),black,.002,.0013)
                for side in (-1,1):
                    for i in range(16):
                        cube('Side radiator',(side*.304,.032+i*.006,-.021),(.0059,.0027,.032),black,.00095)
                    for j in (-1,1):
                        screw((side*.293,j*.171,.01031),.00309)
                    cube('Shock boot',(side*.303,-.11,-.013),(.013,.097,.057),rubber,.006)
                for i,name in enumerate(['A','B','C','D','−','+']):
                    mark(name,(.127+i*.022,-.1706,.01255),.0047,marking,'plain')
                mark('COMMUNICATIONS   /   07',(-.096,-.171,.01027),.00528,oxide,'mono')
                for k in range(4):
                    rounded('Speaker recess',(-.041+k*.015,-.171,.01042),(.011,.002,.00087),black,.00086,.00019)
                for side in (-1,1):
                    for i in range(4):
                        x=side*(.13+.016*i)
                        cube('Sensor strip',(x,.176,.01047),(.0108,.0016,.00068),oxide,.00007)
                rounded('Photo cell',(0,.176,.01043),(.028,.005,.0015),black,.0016,.00068)
                cyl('Optical port',(0,.176,.01113),.0024,.00041,glass,.00018)
                toolmarks((.593,.337),158,.013401,oxide)
        return monitor

def intercept():
    cube('Operator surface',(0,.02,-.032),(2.6,.98,.064),oak,.011)
    cube('Rear baffle',(0,.51,.14),(2.54,.051,.277),shell,.004)
    cube('Archives wall',(0,2,1.2),(8,.1,3.5),shell)
    for j in range(-8,9):
        x=j*.204
        cube('Blue concrete pier',(x,1.971,.56),(.14,.09,1.45),graphite,.012)
        for k in range(3):
            cube('Status line',(x+.008,1.912,.119+k*.261),(.088,.021,.014),[ice,hot,signal][k],.002)
    for side in (-1,1):
        monitor((side*.667,-.041,0),-side*.29)
    status=[]
    panel=monitor((0,0,0),0,'intercept-0001',True,status)
    lamp((.554,-.19,0),-2.36,False)
    # An antenna and the operator booth partition drift out of the foreground.
    cyl('Antenna',(-.425,-.327,.215),.006,.452,graphite,.0012)
    cyl('Ferrule',(-.425,-.327,.434),.012,.044,iron,.0014)
    ring('Search light',(-.425,-.327,.454),.011,.0013,hot)
    cord('Audio arm',[(-.331,-.27,.001),(-.362,-.26,.08),(-.42,-.22,.19),(-.497,-.29,.237),(-.49,-.386,.31)],.0088,graphite)
    # Key and fill follow the reflections in the cover glass.
    area('Bluish clerestory',(-.598,.097,.865),(0,-.019,.257),'83caff',7.6,.77,.142)
    area('Sodium lamp',(.542,-.282,.64),(0,-.02,.35),'ffb35e',4.2,.081,.184)
    area('Stripbox',(.963,-.735,.551),(.1,-.023,.30),'83bdf2',3.4,.061,.58)
    area('Console fill',(-.35,-.76,.638),(0,0,.22),'8dcaeb',2.85,.37,.242)
    area('Edge return',(-.461,-.312,.463),(-.28,0,.317),'73baff',1.71,.023,.47)
    light=area('Caller spill',(0,-.056,.314),(.08,-.384,.019),'67caff',1.8,.487,.28)
    alert=point('Blocked flash',(.237,-.066,.206),'ff1422',.0,.115)
    bokeh=area('Passing light',(.51,-.713,.329),(.023,0,.29),'539ec8',.3,.062,.45)
    def animate(n,t):
        q=.58*t+.42*eased(t)
        update_tex(panel,'intercept-'+str(n).zfill(4))
        stop=remap(n,24,25.75)
        for m,k in status:
            if k>=4:
                power=stop*remap(n,24+.72*(k-4),25.4+.72*(k-4))*(2.83+.43*cos(t*tau*1.57))
            else:
                power=(1-stop)*(.165+1.68*(.5+.5*cos((t*6.4-k/5)*tau))**2)
            strength(m,.009+power)
        alert.data.energy=stop*(.225+.39*(1-remap(n,27,35)))
        light.data.color=mix(linear('67caff'),linear('ff3942'),stop)
        light.data.energy=1.02+.88*stop
        bokeh.location.x=.21+.489*t
        bokeh.data.energy=.43-.29*q
        p=mix((-.476,-.833,.391),(.164,-.794,.271),q)
        p.y-=.093*sin(q*pi)
        aim=mix((-.018,.0,.307),(.011,0,.307),q)
        focus=mix((-.178,-.014,.34),(.009,-.016,.227),remap(t,.008,.496))
        lens(p,aim,41.0,focus,7.32,-1.8+2.6*q)
    return animate

# ---- The Communications floor, after the last shift -------------------------

def mug(x,y):
    with rig((x,y,0),(0,0,-.53)):
        lathe('Cold coffee cup',(0,0,.0),((0,.031),(.004,.036),(.014,.039),(.095,.043),(.099,.042),(.1,.041),(.099,.039),(.082,.038),(.011,.034)),cream,52)
        cyl('Coffee',(0,0,.062),.0382,.003,coffee,.00092)
        cord('Handle',[(.036,0,.024),(.063,0,.03),(.0734,0,.054),(.068,0,.077),(.038,0,.081)],.0064,cream)
        for i in (0,1):ring('Institutional stripe',(0,0,.087+i*.003),.0427,.00137,graphite,n=48)

def thermos(x,y):
    with rig((x,y,.006)):
        cyl('Thermos heel',(0,0,.009),.035,.027,rubber,.004)
        lathe('Thermos flask',(0,0,.017),((-.004,.035),(.191,.035),(.194,.033),(.198,.027)),alloy,48)
        cyl('Sealed cap',(0,0,.222),.032,.047,graphite,.005)
        for z in (.205,.215,.238):ring('Cap grip',(0,0,z),.0315,.0014,iron)

def padded_band():
    # Swept, curved leather over a single spring with piping at the seams.
    verts=[];faces=[];n=16
    welts=[[],[]]
    for i in range(49):
        t=-pi*.45+pi*.9*i/48
        spine=Vector((.077*sin(t),.091+.094*cos(t),.051+.005*cos(t)))
        side=Vector((.094*sin(t),.077*cos(t),0)).normalized()
        h=.012+.009*cos(t)
        for j in range(n):
            a=j*tau/n
            square=lambda x:math.copysign(abs(x)**.51,x)
            verts.append(spine+side*.0084*square(cos(a))+Vector((0,0,h*square(sin(a)))))
            if i:
                p=(i-1)*n+j;q=(i-1)*n+(j+1)%n
                faces.append((p,p+n,q+n,q))
        for edge,sign in zip(welts,(-1,1)):
            edge.append(spine+side*.00816+Vector((0,0,sign*.60*h)))
    faces.extend([tuple(reversed(range(n))),tuple(range(48*n,49*n))])
    strap=mesh('Upholstered headband',verts,faces)
    for face in strap.polygons:face.use_smooth=True
    new('Upholstered headband',strap,mat=soft)
    for edge in welts:cord('Edge binding',edge,.00074,coating,3,False)


def headset(at,turn):
    with rig(at,(0,0,turn)):
        for side in (-1,1):
            with rig((side*.072,0,.012)):
                lathe('Ear cushion',(0,0,.002),((-.013,.036),(-.012,.042),(-.009,.046),(-.004,.049),
                    (.005,.049),(.012,.047),(.017,.043)),velour)
                ring('Cushion piping',(0,0,.008),.0485,.00114,coating)
                lathe('Ear cup',(0,0,.016),((0,.043),(.007,.046),(.012,.046),(.022,.044),(.027,.039),
                    (.031,.035),(.032,.027)),graphite)
                cyl('Noise cancellation',(0,0,.046),.033,.007,polymer,.003)
                ring('Cup trim',(0,0,.043),.0377,.00166,brushed)
                ring('Red keyline',(0,0,.0465),.032,.00104,red)
                rounded('Yoke',(0,.045,.027),(.019,.032,.023),brushed,.005,.0031)
                cyl('Swivel axle',(0,.052,.032),.00721,.022,anodised,.00152,30,W)
                for lateral in (-1,1):
                    cord('Steel spring',[(.035*lateral,.003,.03),(.034*lateral,.031,.032),(.026*lateral,.044,.032),
                        (.011*lateral,.051,.032)],.0028,brushed,8)
                for i in range(12):
                    rounded('Microphone port',(-.0165+i*.003,.014,.0496),(.0016,.0059,.00048),seam,.00071,.00018)
                mark('K07',(0,-.005,.0498),.0089,marking,'mono')
        pts=[(-.072,.049,.041),(-.078,.115,.051),(-.063,.151,.052),(0,.186,.055),
             (.063,.149,.054),(.078,.116,.052),(.072,.049,.041)]
        for j in [-1,1]:
            cord('Headband spring',[(x,y,z+j*.0066) for x,y,z in pts],.00261,brushed,9)
        padded_band()
        cord('Boom arm',[(-.088,-.017,.044),(-.085,-.056,.019),(-.057,-.092,.014),(.022,-.117,.012)],.00363,wire)
        ball('Windscreen',(.023,-.118,.012),.012,velour,(1.5,.88,1))
        cyl('Mic collar',(.003,-.114,.013),.0061,.017,brushed,.00141,axis=(1,-.27,0))
        cord('Personal cable',[(.113,.022,.046),(.16,.033,.013),(.207,.123,.005),(.261,.167,.006),
             (.236,.206,.004),(.21,.251,.004),(.255,.273,.005),(.321,.246,.011)],.0028,wire,8)
        with rig((.319,.247,.011),(0,0,-.37)):
            cyl('Stereo boot',(0,0,0),.00621,.024,coating,.00082,axis=W)
            cyl('Plug ferrule',(.017,0,0),.00664,.015,brushed,.00082,axis=W)
            cyl('Audio jack',(.034,0,0),.00319,.022,brass,.00063,axis=W)
            for i in range(2):ring('Insulator',(.035+i*.005,0,0),.00307,.00049,seam,W,32)


def keyboard(at,turn,detail):
    # A pitched deck with sculpted rows. Key width is measured in units of
    # the molded switch pitch, including true stagger and double-height pads.
    with rig(at,(.084,0,turn)):
        rounded('Keyboard foot',(0,0,.006),(.417,.153,.010),seam,.012,.0026)
        rounded('Keyboard rail',(0,0,.010),(.416,.152,.014),anodised,.011,.0031)
        cap('Keyboard shroud',(0,0,.015),.412,.149,.0065,.009,graphite,.0014,.0011)
        rounded('Key bed',(0,.001,.0214),(.399,.131,.003),black,.0037,.0013)
        pitch=.0173
        for side in (-1,1):
            cube('Anti-slip foot',(side*.157,.059,-.0049),(.049,.017,.014),rubber,.0031)
        if detail:
            gasket('Top seam',(0,0,.0171),.411,.148,.0088,.00069,iron)
            gasket('Inset lip',(0,.001,.02205),.401,.133,.0051,.00067,coating)
            cord('USB jacket',[(-.116,.064,.012),(-.119,.095,.009),(-.103,.122,-.006),
                (-.076,.124,-.012),(-.063,.18,-.018),(-.009,.235,-.021),(.022,.366,-.037),
                (.051,.446,-.012),(.066,.469,.001)],.00317,wire,8)
            for k in range(5):
                cyl('Cable bush',(-.116,.074+k*.0034,.012),.00542,.0025,graphite,.00051,18,axis=V)
            for k in range(3):
                rounded('Lock diode',(.133+.022*k,.052,.0229),(.0067,.0021,.00095),ice if k==0 else coating,.00081,.00039)
                mark(('CAP','NUM','SCR')[k],(.133+.022*k,.0591,.02309),.00324,faded,'mono')
        def press(column,row,label,units=1,rows=1):
            x=-.1958+(column+.5*units)*pitch
            y=.052-row*.01885-(.0091 if row else 0)-.009425*(rows-1)
            width=units*pitch-.00118
            length=rows*.01886-.00187
            face=red if label=='ESC' else brushed if label in ('ENTER','RET') else shell if len(label)==1 else coating
            height=(.0117,.0126,.0116,.011,.0114,.0125)[row]
            tilt=(.07,.076,.028,.0,-.036,-.062)[row] if rows==1 else .0
            with rig((x,y,.02209),(tilt,0,0)):
                cap('Keycap '+label,(0,0,0),width,length,height,.00212,face,.00152,.00078,n=4 if detail else 2)
                if detail and label:
                    h=.00455 if len(label)==1 else .00304
                    mark(label,(0,.0007,height+.000042),h,marking,'mono',tracking=.97)
                    if label in ('F','J','5'):
                        rounded('Homing bump',(0,-.0041,height+.00024),(.00461,.00091,.00052),faded,.00039,.00023)
        press(0,0,'ESC')
        for i in range(12):press(1.98+i+(i//4)*.51,0,'F'+str(i+1))
        for j,row in enumerate([
            [*'~1234567890-=',('BACK',2)],
            [('TAB',1.5),*'QWERTYUIOP[]',('|',1.5)],
            [('CAPS',1.75),*'ASDFGHJKL',':','"',('RET',2.25)],
            [('SHIFT',2.25),*'ZXCVBNM,./',('SHIFT',2.75)],
            [('CTRL',1.25),('FN',1.25),('ALT',1.25),('',6.25),('ALT',1.25),('CMD',1.25),('MENU',1.25),('CTRL',1.25)]
        ]):
            column=0
            for item in row:
                label,width=item if isinstance(item,tuple) else (item,1)
                press(column,j+1,label,width)
                column+=width
        for j,row in enumerate([('PRT','SCR','BRK'),('INS','HOM','PGU'),('DEL','END','PGD'),(),(None,'UP'),('LT','DN','RT')]):
            for i,code in enumerate(row):
                if code:press(15.37+i,j,code)
        for j,row in enumerate([('NUM','/','*','-'),('7','8','9','+'),('4','5','6'),('1','2','3','ENTER'),('0',None,'.')]):
            for i,code in enumerate(row):
                if code:press(18.69+i,j+1,code,2 if code=='0' else 1,2 if code in ('ENTER','+') else 1)


def line_receiver(at,live,detail):
    with rig(at):
        rounded('Receiver chassis',(0,0,0),(.245,.137,.088),graphite,.012,.005)
        for x in (-.092,.092):
            cube('Receiver foot',(x,.001,-.044),(.029,.086,.012),rubber,.0041)
        with rig((0,-.068,0),(pi*.5,0,0)):
            cap('Amplifier front',(0,0,0),.246,.089,.008,.007,anodised,.0012,.0015)
            rounded('Power rocker seat',(-.096,.003,.0095),(.023,.031,.004),seam,.0031,.00084)
            cap('Power rocker',(-.096,.003,.0112),.019,.026,.0043,.0028,coating,.00061,.00083)
            rounded('Power slit',(-.096,.006,.0155),(.012,.0027,.00087),hot,.0012,.0004)
            for j in range(5):
                rounded('Link telltale',(-.067+j*.012,.009,.00842),(.0078,.0031,.00117),ice if live and j in (0,1,4) else coating,.00116,.0005)
            rounded('Air filter',(.048,.003,.00861),(.103,.048,.002),velour,.0039,.00077)
            if detail:
                perforated('Cooling grille',(.048,.003,.0107),19,7,(.0049,.0058),(.0032,.0038),.00109,anodised,seam,8)
                mark('LINK',(-.043,-.007,.00835),.0068,faded,'mono')
                for side in (-1,1):
                    for y in (-.031,.031):
                        cyl('Rack fastener',(side*.111,y,.00823),.0036,.00151,brushed,.00049,n=6)
                hairlines('Chassis wear',(.0,-.037,0),(.2,.0039),.00809,.17,53,raw,437)
            else:
                for i in range(5):
                    rounded('Heat outlet',(.048,.018-i*.007,.01004),(.099,.003,.0011),iron,.0013,.00041)


def operator_chair(at,angle):
    # The chair faces local positive Y, with its spine at negative Y.
    with rig(at,(0,0,angle)):
        for i in range(5):
            with rig(angles=(0,0,i*tau/5)):
                cyl('Caster tyre',(0,.292,.037),.036,.047,rubber,.006,16,W)
                cyl('Caster fork',(0,.292,.079),.017,.057,iron)
                cube('Alloy foot',(0,.155,.115),(.041,.306,.035),graphite,.009,(-.109,0,0))
        cyl('Pneumatic stem',(0,0,.23),.047,.28,shell,.008)
        cyl('Chromed gas rod',(0,0,.351),.026,.091,steel,.004)
        cube('Tilt lever',(0,0,.397),(.172,.273,.075),black,.021)
        for side in (-1,1):
            cord('Chair arms',[(.183*side,-.123,.398),(.283*side,-.125,.431),(.289*side,-.106,.626),(.289*side,-.041,.675)],.024,graphite,6)
            cap('Armrest',(.289*side,.0,.647),.074,.317,.039,.029,soft,.0019,.00971,7)
            cord('Seat frame',[(.156*side,-.054,.403),(.156*side,-.279,.42),(.164*side,-.298,.705),(.18*side,-.34,1.01)],.017,iron)
        rounded('Seat pan',(0,0,.445),(.498,.471,.064),graphite,.079,.027)
        rounded('Seat cushion',(0,.013,.492),(.489,.463,.092),cloth,.079,.041)
        with rig((0,-.272,.85),(radians(9),0,0)):
            rounded('Back shell',(0,0,0),(.468,.597,.059),graphite,.076,.024,a=(pi*.5,0,0))
            rounded('Lumbar pad',(0,.034,0),(.45,.586,.083),cloth,.07,.031,a=(pi*.5,0,0))
            rounded('Back knit',(0,-.031,.025),(.402,.448,.025),cloth,.051,.017,a=(pi*.5,0,0))
            cube('Support',(0,-.071,-.101),(.071,.037,.394),shell,.012)
            cube('Shoulder brace',(0,-.053,.091),(.413,.039,.054),polymer,.015)
            for s in (-1,1):
                cyl('Head rest rail',(.066*s,.0,.341),.011,.14,steel)
            with rig((0,.013,.409),(pi*.49,0,0)):
                cap('Head restraint',(0,0,-.046),.291,.152,.086,.057,soft,.0095,.022)
                gasket('Cushion piping',(0,0,-.015),.286,.147,.055,.0022,coating)
                rounded('Headrest cradle',(0,-.032,-.053),(.195,.072,.021),graphite,.028,.007)
            for lateral in [-1,1]:
                cord('Seat seam',[(.174*lateral,-.045,.21),(.194*lateral,-.045,.168),
                    (.194*lateral,-.045,-.105),(.172*lateral,-.045,-.17)],.00246,coating,7)
                cyl('Lumbar adjustment',(.056*lateral,-.085,-.056),.018,.045,anodised,.0028,32,W)

def workbench(x,y,turn=0,hero=False,on=False,console=False):
    with rig((x,y,0),(0,0,turn)):
        depth=.984 if hero else .902
        deck=oak if hero else shell
        cube('Desk frame',(0,0,.722),(2.08,depth-.035,.057),graphite,.009)
        rounded('Slab',(0,0,.768),(2.106,depth,.053),deck,.024,.0057)
        cube('Edge band',(0,-depth*.5,.769),(2.06,.008,.043),iron,.0034)
        for side in (-1,1):
            cube('Trestle',(side*.889,0,.357),(.113,.62,.701),graphite,.021)
            cube('Leveling foot',(side*.889,0,.031),(.156,.751,.045),black,.01)
            for i in range(7):
                cube('Cab cooling',(side*.885,-.313,.432+i*.031),(.083,.011,.012),iron,.003)
        cube('Equipment shelf',(0,.284,.21),(1.762,.051,.386),shell,.015)
        cube('Cable basket',(0,.26,.632),(1.718,.324,.091),black,.014)
        cord('Loose line',[(.376,.313,.61),(.476,.121,.37),(.59,.12,.324),(.765,.153,.343),(.789,.181,.58)],.0084,wire)
        with rig((0,0,.796)):
            rounded('Wrist rest',(0,-.147,.003), (1.309,.513,.006),rubber,.018,.0019)
            for z,x in ((.053,-.154),(.06,.621)):
                line_receiver((x,.381,z),hero or on,hero)
            if hero:
                live=monitor((.343,.209,.001),-.126,'night-0001',True)
                monitor((-.312,.196,.001),.157,'standby')
                radio_at=(.32,-.213,.008)
                with rig(radio_at,(0,0,-.142)):motion=transmitter()
                cord('PTT lead',[(.242,-.107,.042),(.244,-.048,.011),(.316,.033,.011),(.388,.083,.011),(.406,.196,.042)],.0038,wire)
                keyboard((-.131,-.15,.012),-.076,True)
                headset((-.583,-.212,.007),.416)
                mug(-.827,-.255)
                file_pack((.804,-.26,.004),-.098,.012)
                pencil((.604,-.221,.006),1.08)
                lamp((.87,.16,.001),-2.176,True)
                lamp((-.938,.135,.001),-.621,False)
                point('Monitor spill',(.225,.072,.213),'67c9ff',.34,.183)
                area('Booth key',(.331,-.301,.742),(.19,-.073,.084),'82c5fa',.833,.198,.072)
                first,last=coiled_cord(.47,.68,-.034,.021,.009,17,.0024)
                cord('Transmit link',[first,(.455,-.039,.034),(.44,-.084,.041),(.418,-.132,.052)],.0025,wire)
                cyl('Coil strain relief',(.684,-.034,.030),.00442,.013,rubber,.00049,24,W)
                cord('Telephony lead',[last,(.696,-.033,.028),(.709,-.010,.010),(.718,.046,.009),(.694,.163,.006),(.591,.317,.02)],.0027,wire)
                cube('Input jack',(.591,.315,.022),(.032,.071,.03),graphite,.003)
                for j in range(5):
                    cyl('Input sleeve',(.591,.276-j*.003,.022),.006,.0018,wire,.00063,14,axis=V)
                return (live,motion)
            monitor((.279,.194,0),-.21,'desk' if on and x>0 else 'standby' if console else None)
            monitor((-.38,.18,0),.171,'standby' if on else None)
            keyboard((-.115,-.18,.01),random.uniform(-.08,.081),False)
            cube('Receiver',(.391,-.19,.037),(.254,.212,.064),polymer,.009)
            for j in range(3):
                cube('Line key',(.352+j*.045,-.217,.074),(.027,.043,.019),cream if j<2 else red,.004)
            if on:
                lamp((.81,.114,0),-2.53,True)
                point('Local screen spill',(.23,.091,.154),'7cc7ff',.32,.14)
            elif console:
                lamp((-.861,.212,0),-.497,False)
            if random.random()<.68:thermos(-.817,-.18)
            else:mug(-.821,-.188)
            if random.random()<.49:
                cube('Memo stack',(.772,-.198,.021),(.197,.257,.042),paper,.003,(0,0,.086))
                cube('Service slip',(.756,-.19,.044),(.213,.287,.0031),tan,.002,(0,0,.071))

def sparse_quads(name,faces,mat):
    verts=[]
    for x,y,z,w,h in faces:
        verts.extend([(x-w/2,y,z-h/2),(x+w/2,y,z-h/2),(x+w/2,y,z+h/2),(x-w/2,y,z+h/2)])
    if verts:return new(name,mesh(name,verts,[tuple(range(i,i+4)) for i in range(0,len(verts),4)]),mat=mat)

def storm():
    """An actual miniature skyline beyond the operations windows."""
    shades=[]
    for j in range(4):
        shades.append(material('Window '+str(j),['ffd5b1','8fbfef','a0d2ea','ff8954'][j],.0,.3,[.43,.32,.54,1.28][j]))
    towers=[material('Night haze '+str(j),['203d53','2e475b','3a556f'][j],.02,.71,.51+.13*j) for j in range(3)]
    sky=material('Storm sky','48617a',.0,.76,.84)
    cube('Night sky',(0,46,7),(118,.3,74),sky)
    panes=[[] for _ in range(4)]
    beacons=[]
    for row in [2,1,0]:
        y=9.45+row*8.9
        for index in range(20+row*14):
            x=(index-(19+row*14)*.5)*1.42+random.uniform(-.22,.22)
            w=random.uniform(.78,1.63)
            height=random.uniform(-1.11,4.4)+row*1.412
            d=random.uniform(1.31,1.98)
            yy=y+random.uniform(-.76,.63)
            cube('Dormitory tower',(x,yy,height*.5-3.5),(w,d,height+7),towers[row],.018)
            pitch=w/random.randint(6,13)
            win=random.uniform(.044,.094)
            for r in range(int((height+3.42)/.192)):
                z=height-.172-r*.192
                for col in range(int(w/pitch)-1):
                    face=x-w*.5+pitch*(col+1)
                    if random.random()<(.227-.017*row):
                        panes[random.choices([0,1,2,3],weights=[.46,.34,.16,.04])[0]].append((face,yy-d*.5-.0006,z,pitch*random.uniform(.23,.67),win*random.uniform(.49,1.14)))
            cube('Roof parapet',(x,yy,height),(w+0.03,d+.05,.061),towers[row])
            cube('Roof plant',(x+random.uniform(-.3,.3),yy,height+.114),(w*.338,.7,.23),towers[row],.012)
            if random.random()<.67:
                cyl('Mast',(x,yy,height+.468),.018,.81,towers[row],n=10)
                b=material('Pilot beacon '+str(index),'ff3439',.01,.3,5)
                ball('Air traffic light',(x,yy,height+.907),.044,b)
                beacons.append(b)
    for i,rows in enumerate(panes):
        sparse_quads('Windows '+str(i),rows,shades[i])
    # Slivers follow the shutter trajectory of the drop, streaking physically
    # down the view as well as becoming shorter with distance.
    rain=[]
    for layer in range(5):
        shade=material('Rain '+str(layer),'89d4fc',.05,.31,.25+layer*.105)
        verts=[];faces=[]
        for _ in range(227):
            x=random.uniform(-7.5,7.5)
            y=4.46+random.uniform(.02,3.1)
            z=random.uniform(-2,4)
            width=random.uniform(.00068,.00173)
            height=random.uniform(.066,.144)
            dx=.071*height
            for repeat in [-1,0,1]:
                base=len(verts);p=z+repeat*6
                verts.extend([(x+dx,y,p-height/2),(x+width,y,p),(x,y,p+height/2),(x-width,y,p)])
                faces.extend([(base,base+1,base+2),(base,base+2,base+3)])
        ob=new('Rain curtain',mesh('Drizzle',verts,faces),mat=shade)
        ob.visible_shadow=False
        # The drops already span a shutter interval. Suppress interpolation
        # between repeated layers at the wrap point outside the window.
        ob.cycles.use_motion_blur=False
        rain.append(ob)
    pane=material('Wet glass plate','384456',.05,.154)
    p=pane.node_tree.nodes.get('Principled BSDF')
    # A low-contrast glossy reflection overlays the view into the skyline.
    trans=pane.node_tree.nodes.new('ShaderNodeBsdfTransparent')
    mixnode=pane.node_tree.nodes.new('ShaderNodeMixShader')
    mixnode.inputs[0].default_value=.178
    output=pane.node_tree.nodes.get('Material Output')
    pane.node_tree.links.new(trans.outputs[0],mixnode.inputs[1])
    pane.node_tree.links.new(p.outputs[0],mixnode.inputs[2])
    pane.node_tree.links.new(mixnode.outputs[0],output.inputs[0])
    sparse_quads('Rain glass',[(0,4.313,1.87,11.43,2.86)],pane)
    condensate=material('Condensation','4b6b83',.31,.223,.139)
    drips=[]
    for i in range(421):
        x=random.uniform(-5.6,5.6)
        z=random.uniform(.601,3.193)
        h=random.uniform(.021,.087)
        if i%3==0:
            ob=ball('Droplet',(x,4.302,z),random.uniform(.0014,.0039),condensate,(1,.49,1.7),10)
            if i%15==0:drips.append((ob,z))
        else:
            cord('Rivulet',[(x,4.303,z),(x+.0017,4.303,z-h*.49),(x-.0007,4.303,z-h)],.00104,condensate,3,False)
    def weather(n,t):
        for j,ob in enumerate(rain):
            speed=(4.65+j*.48)
            amount=speed*(n-1)/24
            ob.location.z=2.19-amount%6
            ob.location.x=.071*amount
        for j,(ob,z) in enumerate(drips):
            ob.location.z=z-.158*remap(t,.046*(j%13),.66+.035*(j%13))
        for j,b in enumerate(beacons):
            strength(b,.63+3.61*(.5+.5*cos((j*.72+t*2)*tau))**8)
    return weather

def architecture():
    floor=material('Raised floor tile','495057',.09,.34,texture=(96,.00073,.177,.18))
    aggregate=material('Rain-dark concrete','545a5f',.02,.726,texture=(9,.0021,.14,.226))
    cube('Access floor',(0,0,-.072),(11.9,11.4,.11),black)
    for i in range(-8,9):
        for j in range(-6,7):
            cube('Floor hatch',(.65*i,.65*j,-.011),(.643,.643,.021),floor,.002,n=1)
    cube('Ceiling',(0,0,3.54),(11.9,11.4,.122),graphite)
    cube('Rear wall',(0,-4.47,1.7),(11.78,.161,3.5),shell)
    for s in [-1,1]:
        x=s*5.71
        cube('Return wall',(x,-.1,1.71),(.24,9.09,3.54),shell)
        for j in range(-4,4):
            cube('Acoustic backing',(x-s*.13,j+.17,1.768),(.04,.977,2.712),cloth,.009)
            for k in range(7):
                cube('Fluted lamella',(x-s*.18,j-.223+k*.131,1.773),(.1,.061,2.688),graphite,.006)
            cube('Acoustic strip',(x-s*.18,j+.151,.345),(.12,.965,.019),ice if j%2==0 else graphite)
    # Window grid. Numbered uprights let the operator's desk sit against a
    # distant city while retaining readable silhouettes of the other stations.
    for z in (.61,3.139):
        cube('Foundation lintel',(0,4.31,z-.125),(11.64,.17,.473),shell,.009)
    for i in range(-5,6):
        x=i*1.052
        cube('Mullion',(x,4.237,1.88),(.041,.136,2.579),graphite,.003)
        cube('Wet bead',(x-.016,4.169,1.89),(.006,.012,2.39),steel)
    for z in (.722,1.167,2.724,2.961):
        cube('Transom',(0,4.211,z),(11.62,.131,.049),iron,.003)
        cube('Inner transom lip',(0,4.151,z-.023),(11.623,.033,.026),graphite,.002)
    for j in range(10):
        x=(j-4.5)*1.052
        lowered=[.24,.46,.88,.36,.28,.32,.42,.29,1.04,.49][j]
        n=int(lowered/.067)
        for i in range(n):
            z=2.947-i*.067
            cube('Blind',(x,4.058,z),(.991,.097,.008),shell,.002,(.413,0,0))
        for side in (-1,1):
            cyl('Louver rail',(x+side*.377,4.039,2.976-lowered*.5),.0038,lowered,iron,n=6)
    for x in (-4.18,-1.02,3.142):
        cube('Pier',(x,4.022,1.687),(.383,.428,3.387),aggregate,.005)
        for side in (-1,1):
            cube('Cladding',(x+side*.219,3.881,1.746),(.064,.192,3.45),iron,.004)
            cyl('Pipe chase',(x+side*.219,3.754,1.694),.021,3.386,graphite,n=18)
        cube('Location panel',(x,3.789,1.961),(.325,.039,.642),graphite,.008)
        mark('K07',(x,3.76,2.132),.135,marking,'narrow',(pi*.5,0,0))
        cube('Area red bar',(x,3.756,2.272),(.243,.013,.031),signal,.002)
        for z in (1.51,.812):
            cube('Pier bumper',(x,3.746,z),(.518,.15,.111),rubber,.009)
    # An unbroken duct and staggered shadows draw the eye into the vanishing point.
    for x in (-4.49,-2.174,.354,2.922,4.81):
        cube('Vent duct',(x,-.022,3.21),(.488,8.711,.339),shell,.013)
        for j in range(-6,7):
            cube('Duct joint',(x,j*.66,3.219),(.504,.027,.364),alloy,.004)
        for side in (-1,1):
            cyl('Conduit',(x+.3*side,0,3.102),.032,8.72,graphite,n=16,axis=(0,1,0))
    for j in range(-5,6):
        cube('Service beam',(0,.773*j,2.984),(11.668,.089,.109),graphite,.006)
    for i in range(-2,3):
        for j in range(-1,3):
            x=i*2.32+.283;y=.751+j*1.57
            on=(i+j)%3==0 or i==1 and j==1
            for side in [-1,1]:
                cyl('Wire',(x+.662*side,y,3.071),.007,.656,iron,n=8)
            cube('Light fitting',(x,y,2.751),(1.613,.258,.107),shell,.013)
            for s in (-1,1):
                cube('Diffuser',(x,y+.068*s,2.691),(1.51,.085,.024),bleach if on else cream,.006)
            if on:
                area('Ceiling spill',(x,y,2.661),(x,y,0),'b7d9f5',11.87,1.51,.214)
    for i in (-1,0,1):
        x=3.174*i
        area('Storm glow',(x,3.706,2.517),(x+.34,1.384,.76),'6baeed',66.0,2.43,1.876)

def room_set():
    weather=storm()
    architecture()
    for x in (-3.151,3.151):
        workbench(x,.071,0,on=x>0,console=x<0)
        operator_chair((x-.16,-.862,0),.215)
    for j,x in enumerate((-4.112,-1.418,1.355,4.154)):
        workbench(x,2.64,.024*(j-2),on=j%2==1,console=j==2)
        operator_chair((x-.058,1.739,0),-.246+.136*j)
    operator_chair((-.696,-1.049,0),-.66)
    live,motion=workbench(.046,0,0,hero=True)
    area('Return from desk',(-.669,-.722,1.28),(-.312,-.026,.866),'97ccf8',.776,.35,.187)
    area('Radio body fill',(-1.256,-.76,1.62),(.242,-.203,.83),'6ebaff',2.184,.49,.146)
    area('Amber edge',(.89,-.14,1.173),(.137,-.16,.839),'ffab57',1.087,.082,.163)
    sweep=area('Parking lot sodium',(.713,3.611,1.53),(.227,-.112,.823),'ffac61',8.174,.446,.284)
    return weather,live,motion,sweep

def room():
    weather,live,motion,sweep=room_set()
    def animate(n,t):
        q=.636*t+.364*eased(t)
        weather(n,t)
        motion(n,q*.147)
        update_tex(live,'night-'+str(n).zfill(4))
        sweep.location.x=-1.54+3.31*t
        sweep.data.energy=1.5+22*sin(pi*t)**4
        pos=mix((-.879,-2.82,1.53),(.387,-1.036,1.135),q)
        pos.y-=.185*sin(q*pi)
        look=mix((.295,.024,1.275),(.346,-.127,.949),q)
        focus=mix((.402,.241,1.122),(.355,-.224,.895),remap(t,.26,.912))
        lens(pos,look,29.5,focus,2.62+remap(t,.47,.94)*1.04)
    return animate
