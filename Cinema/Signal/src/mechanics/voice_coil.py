"""An open-back dynamic microphone on the dispatch test bench.

Camera moves from the moving XLR connection onto the air gap. A collar locks,
a ring lamp wakes, and a short voice envelope drives the suspended moving coil.
"""
from shop import *
from tooling import bezel, knurl, machined, pressing, rounded
import envelope


def port(axis,plug,metal):
    # The axis points along world X. A hard shoulder sets the insertion
    # depth. Each pin bottoms out behind an independent sprung contact.
    ring('Mounting gasket',(0.,0.,.035),.112,.205,.058,rubber,.008,parent=axis)
    lathe('Shouldered socket',ZERO,
          [(.198,.032),(.202,.043),(.202,.058),(.198,.069),(.192,.072),
           (.189,.075),(.189,.112),(.185,.119),(.178,.123),(.156,.123),
           (.123,.123),(.119,.117),(.119,.042)],black,parent=axis,close=True)
    ring('Insulating well',(0.,0.,.089),.102,.126,.102,ink,.004,parent=axis)
    ring('Receptacle seal',(0.,0.,.119),.093,.105,.034,graphite,.002,parent=axis)
    ring('Grounding braid ferrule',(0.,0.,.138),.137,.183,.034,steel,.003,parent=axis)
    ring('Gasket',(0.,0.,.153),.128,.174,.011,rubber,.002,parent=axis)
    lathe('Lead-in',ZERO,
          [(.171,.156),(.175,.161),(.175,.167),(.17,.174),(.168,.176),
           (.137,.176),(.132,.175),(.124,.168),(.123,.166),(.123,.133),
           (.126,.129),(.147,.129)],metal,parent=axis,segments=128,close=True)
    torus('Seal land',(0,0,.176),.135,.0011,black,parent=axis)
    torus('Machined step',(0,0,.176),.167,.00069,steel,parent=axis)
    for k in range(3):
        phi=k*tau/3
        p,_=radial(k,3,.152,.176,.32)
        bolt(p,.012,axis,angle=.31*k)
        ring('Bayonet receiver',(0.,0.,.143),.176,.186,.012,black,.001,
             parent=axis,segments=18,sweep=.27,start=phi+.21)
        p,_=radial(k,3,.061,0.)
        x,y,_=p
        ring('Bushing',(x,y,.085),.022,.033,.091,soot,.003,parent=axis,segments=36)
        ring('Female contact',(x,y,.092),.0178,.0238,.082,bronze,.001,parent=axis,segments=36)
        ring('Contact rim',(x,y,.133),.0178,.0238,.005,foil,.0011,parent=axis,segments=36)
        # The chamfer guides the rounded gold pin into the socket.
        lathe('Contact pin',(x,y,0.),
              [(0.,.053),(.006,.053),(.011,.055),(.015,.059),(.016,.063),
               (.016,.071),(.0154,.073),(.0154,.076),(.016,.078),
               (.016,.139),(.017,.146),(.017,.169),(0.,.169)],
              foil,parent=plug,segments=48)
        ring('Pin ceramic',(x,y,.158),.0162,.0263,.026,porcelain,.003,parent=plug,segments=36)
        ring('Crimp',(x,y,.146),.0164,.0218,.003,bronze,.0008,parent=plug,segments=36)
    drum('Back plate',(0.,0.,.178),.117,.031,soot,.002,parent=plug)
    ring('Guide nose',(0.,0.,.165),.101,.1205,.033,metal,.003,parent=plug)
    ring('O-ring',(0.,0.,.178),.113,.133,.004,rubber,.0011,parent=plug)
    lathe('Cable ferrule',ZERO,
          [(.108,.174),(.119,.174),(.121,.178),(.124,.181),(.135,.181),
           (.138,.184),(.139,.187),(.139,.221),(.141,.223),(.143,.229),
           (.139,.235),(.119,.235),(.108,.231)],steel,parent=plug,close=True)
    # A continuous helical ridge on the plated ferrule.
    helix=[(.139*cos(i*tau/104),.139*sin(i*tau/104),.186+.008*i/104) for i in range(467)]
    strands('Ferrule thread',[helix],.00254,metal,plug,roundness=3,caps=True)


def collar(plug,metal):
    latch=empty('Positive lock',parent=plug)
    red=finish('Safety amber paint',(.66,.175,.021),.094,.325,.145,coat=.12)
    gun=finish('Rolled steel',(.121,.135,.147),.83,.319,.14)
    drum('Collar core',(0,0,.338),.127,.304,graphite,.009,parent=plug)
    lathe('Lock barrel',ZERO,
          [(.139,.223),(.146,.227),(.153,.233),(.154,.238),(.154,.248),
           (.151,.252),(.15,.255),(.15,.381),(.152,.384),(.154,.388),
           (.154,.404),(.151,.411),(.145,.415),(.127,.415),(.126,.231)],black,
          parent=latch,segments=128,close=True)
    for z in (.241,.396):
        torus('Retaining bead',(0,0,z),.154,.0022,metal,parent=latch)
        torus('Hairline',(0,0,z+.005),.153,.0013,bronze,parent=latch)
    knurl('Diamond grip',(0.,0.,.318),.1503,.131,.0061,gun,50,5,latch)
    ring('Release bearing',(0.,0.,.421),.126,.147,.014,soot,.002,parent=latch)
    ring('Brass clutch',(0.,0.,.429),.127,.151,.017,bronze,.003,parent=latch)
    ring('Detent flange',(0.,0.,.45),.123,.148,.022,black,.004,parent=plug)
    ring('Clamp',(0.,0.,.479),.122,.145,.034,graphite,.004,parent=plug)
    for k in range(12):
        a=k*tau/12
        ring('Recess in clamp',(0.,0.,.481),.142,.146,.017,black,.001,parent=plug,
             segments=8,start=a+.112,sweep=.288)
    # Stepped push-to-release tab. Its witness aligns with the stationary
    # collar after the arm has rotated the smaller lock barrel.
    inward=(pi/2,0.,0.)
    pressing('Latch seat',(0.,-.153,.341),rounded(.061,.108,.014),.018,ink,.003,inward,latch)
    pressing('Release',(0.,-.164,.341),rounded(.049,.089,.012),.011,red,.002,inward,latch)
    for z in [.321,.333,.345,.357]:
        box('Key ridge',(0.,-.17,z),(.031,.003,.004),bronze,.001,parent=latch)
    box('Witness',(0.,-.149,.451),(.011,.003,.018),red,.001,parent=plug)
    # Mould the relief as one flared piece with six undercut flexible ribs.
    contour=[(.121,.489),(.128,.493)]
    for k in range(6):
        z=.497+k*.028
        r=.133-.005*k
        contour.extend([(r-.003,z),(r,z+.004),(r,z+.014),(r-.002,z+.018),
                        (r-.013,z+.022),(r-.014,z+.025)])
    contour.extend([(.101,.669),(.099,.676),(.094,.679),(.086,.679),
                    (.083,.676),(.083,.49)])
    lathe('Neoprene strain relief',ZERO,contour,ink,parent=plug,segments=88,close=True)
    ring('Boot lip',(0.,0.,.679),.086,.098,.009,rubber,.002,parent=plug)
    return latch,red


def connector():
    axis=empty('Patch lead axis',(.879,-.032,-.302),ALONG_X)
    plug=empty('Plug carriage',parent=axis)
    metal=machined('Turned connector',(.516,.505,.447),.948,.252,.0038)
    port(axis,plug,metal)
    latch,red=collar(plug,metal)
    # Each fibre passes under its neighbor on alternating rows.
    weft=finish('Graphite PET filaments',(.052,.057,.061),.12,.36,.18)
    warp=finish('Silver PET filaments',(.13,.136,.142),.21,.34,.173)
    stripe=finish('Identification thread',(.48,.219,.069),.14,.38,.15)
    N=19
    def axis_point(q):
        return Vector((.032*q+.168*q*q,-.027*q-.17*q*q,.652+q))
    strands('Braided core',[[axis_point(n/90) for n in range(185)]],.0815,soot,plug)
    groups={weft:[],warp:[],stripe:[]}
    for sign in (-1,1):
        for i in range(N):
            for hair in (-1,0,1):
                path=[]
                for j in range(611):
                    u=j/310
                    axis_angle=7.45*u
                    angle=tau*i/N+axis_angle*sign+hair*.078
                    radius=.086+.00355*sign*cos((axis_angle+sign*hair*.078)*N)
                    p=axis_point(u)
                    p+=Vector((radius*cos(angle),radius*sin(angle),0.))
                    path.append(p)
                m=stripe if sign==1 and i in (2,11) else weft if sign>0 else warp
                groups[m].append(path)
    for m,paths in groups.items():
        strands('Woven shielding',paths,.00368,m,plug,roundness=1)
    # The end effector actually carries the connector in. A pair of soft
    # jaws pinch the strain relief and retract once the collar has locked.
    slide=empty('Patch arm slide',(0.,0.,.563),parent=plug)
    pressing('Wrist',(0.,.58,0.),rounded(.576,.469,.087),.31,graphite,.024,parent=slide)
    bezel('Bearing curb',(0.,.578,.158),(.486,.409,.029),.023,.069,black,.006,parent=slide)
    pressing('Wrist cap',(0.,.578,.158),rounded(.431,.356,.046),.023,steel,.004,parent=slide)
    drum('Joint',(0.,.55,.182),.148,.034,nickel,.009,parent=slide)
    drum('Cam',(0.,.55,.21),.101,.03,graphite,.008,parent=slide)
    bolt((0.,.55,.227),.046,parent=slide)
    for d in (-1,1):
        drum('Slide rail',(.171*d,1.29,0.),.088,1.08,nickel,.008,rot=ALONG_Y,parent=slide)
        drum('Barrel',(.171*d,2.27,0.),.132,1.23,graphite,.013,rot=ALONG_Y,parent=slide)
        for i in range(3):
            torus('Shock ring',(.171*d,1.717+i*.078,0.),.133,.015,steel,ALONG_Y,parent=slide)
    # Each finger is a relieved aluminium forging, with an isolated liner
    # that fits around the tapered boot. The drive slides run in the wrist.
    jaws=[]
    for side in (-1,1):
        finger=empty('Gripping finger',parent=slide)
        jaws.append((finger,side))
        outline=[(.002,-.077),(.041,-.077),(.084,-.036),(.093,.045),
                 (.103,.18),(.139,.255),(.136,.334),(.112,.368),
                 (.057,.368),(.031,.333),(.018,.206),(.002,.089)]
        aperture=[(.039,.019),(.052,.012),(.064,.019),(.07,.044),
                  (.079,.154),(.08,.187),(.075,.202),(.064,.208),
                  (.052,.204),(.046,.186),(.036,.082),(.035,.038)]
        def mirror(path):
            return [(x*side,y) for x,y in path[::side]]
        pressing('Forged finger',(0.,0.,.008),mirror(outline),.149,nickel,.005,
                 parent=finger,opening=mirror(aperture))
        # An inspection cover lies on the sloping outside of each jaw.
        normal=Vector((side,-.081,0.)).to_track_quat('Z','Y')
        hatch=empty('Finger cover',(.0958*side,.088,.008),normal,finger)
        pressing('Keeper',(0.,0.,0.),rounded(.083,.167,.024),.008,graphite,.002,parent=hatch)
        bezel('Keeper chamfer',(0.,0.,.004),(.078,.161,.004),.004,.022,steel,.0006,parent=hatch)
        for z in (-.052,.052):
            bolt((0.,z,.004),.016,hatch,angle=.52+7.*z)
        for k in range(3):
            pressing('Plate vent',(0.,(k-1)*.014,.004),rounded(.047,.007,.003),.002,soot,
                     parent=hatch)
        angle=0. if side==1 else pi
        ring('Jaw carrier',(-.137*side,0.,0.),.128,.153,.137,black,.004,parent=finger,
             segments=42,sweep=1.24,start=angle-.62)
        ring('Soft jaw',(-.137*side,0.,0.),.118,.132,.119,rubber,.003,parent=finger,
             segments=42,sweep=1.27,start=angle-.635)
        for y in [-.013,.259]:
            bolt(((.04 if y<0. else .087)*side,y,.083),.021,finger,angle=side*.327+y)
        # The strip of safety enamel follows the front bevel.
        for y in (-.073,-.064):
            box('Edge inlay',(.026*side,y,.0832),(.024,.004,.0021),red,.0008,parent=finger)
        box('Contact shoe',(.024*side,-.079,.009),(.041,.012,.13),black,.003,parent=finger)
        bolt((.024*side,-.086,.009),.014,finger,(pi/2,0.,0.),side*.31)
        for d in [-1,1]:
            box('Grip seam',(.024*side,-.085,.009+d*.048),(.038,.004,.008),red,.001,parent=finger)
        drum('Bearing',(.091*side,.298,0.),.07,.19,graphite,.008,parent=finger)
        ring('Bearing race',(.091*side,.298,.094),.038,.058,.01,steel,.002,parent=finger)
        bolt((.091*side,.298,.096),.038,parent=finger,angle=.16*side)
        pressing('Guide foot',(.062*side,.371,0.),rounded(.124,.154,.023),.133,black,.004,parent=finger)
        x=.229*side
        drum('Return spring seat',(x,.829,.012),.048,.071,bronze,.006,ALONG_Y,slide)
        wire('Air feed',[(x,.842,.012),(x*1.25,.97,.042),(x*1.52,1.163,.013),
                          (x*1.21,1.624,.034),(x*1.03,1.838,.045)],.017,ink,slide)
        for z in (-.107,.107):
            bolt((.171*side,.348,z),.029,slide,(pi/2,0.,0.),side*.123+z)
    return plug,latch,jaws,slide


def diaphragm(disk):
    """Press and vent the gilded film. Adjacent cells share boundary points."""
    gold=machined('Titanium nitride',(.529,.309,.103),.881,.294,.0076,.133,.217)
    vertices=[]; faces=[]; lookup={}
    radii=(.251,.281)
    boundary=[set(),set()]
    count=65

    def surface(r):
        z=.055+.107*max(0.,1.-(r/.476)**2)**1.3
        if r>.297:
            z+=.0026*cos(178*(r-.299))*ease(.297,.305,r)
        return z

    def point(r,a,z):
        coords=(r*cos(a),r*sin(a),z)
        token=tuple(round(x,7) for x in coords)
        if token not in lookup:
            lookup[token]=len(vertices)
            vertices.append(coords)
        return lookup[token]

    def stitch(inner,outer):
        for i in range(len(inner)):
            j=(i+1)%len(inner)
            faces.append((inner[i],outer[i],outer[j],inner[j]))

    for i in range(count):
        phi=tau*i/count
        field=[]
        holes=[[] for j in range(5)]
        for k in range(24):
            a=tau*k/24.
            x=cos(a); y=sin(a)
            scale=max(abs(x),abs(y))
            ang=phi+pi/count*y/scale
            r=.266+.015*x/scale
            if abs(abs(x)-scale)<.00001:
                boundary[int(x>0.)].add(round(ang%tau,9))
            field.append(point(r,ang,surface(r)))
            for loop,(radius,recess) in zip(holes,[(.00535,-.009),(.00535,-.0013),
                                                     (.00555,-.00069),(.00626,.00011),
                                                     (.0071,.00018)]):
                rr=.266+radius*x
                t=phi+radius*y/.266
                loop.append(point(rr,t,surface(rr)+recess))
        for lower,upper in zip(holes,holes[1:]+[field]):
            stitch(lower,upper)

    # Each circle inherits the registration of the vent punches. There is no
    # flat decal over the holes, even when they are viewed almost edge-on.
    angles=sorted(boundary[0])
    inner=[[point(i*.251/40.,a,surface(i*.251/40.)) for a in angles] for i in range(1,41)]
    center=point(0.,0.,surface(0.))
    for j,p in enumerate(inner[0]):
        faces.append((center,p,inner[0][(j+1)%len(angles)]))
    angles=sorted(boundary[1])
    outer=[]
    for i in range(104):
        radius=.281+.195*i/103.
        outer.append([point(radius,a,surface(radius)) for a in angles])
    for radius,z in ((.48,.0531),(.489,.049),(.494,.044),(.497,.035),(.497,.012)):
        outer.append([point(radius,a,z) for a in angles])
    for rows in (inner,outer):
        for near,far in zip(rows,rows[1:]):
            stitch(near,far)
    instance(shape('Punched diaphragm',gold,vertices,faces,True),'Gold diaphragm',parent=disk)
    drum('Backing felt',(0.,0.,.094),.277,.006,soot,parent=disk,segments=128)
    for r in [.312,.423,.455]:
        torus('Embossed hairline',(0.,0.,surface(r)),r,.0014,foil,parent=disk,segments=216)


def capsule():
    disk=empty('Damped diaphragm')
    drum('Acoustic magnet',(0,0,-.517),.886,.502,graphite,.042,segments=160)
    for z in [-.747,-.684,-.642,-.6,-.55]:
        ring('Case serration',(0,0,z),.86,.899,.017,black,.004,segments=140)
    ring('Top annulus',(0,0,-.302),.601,.914,.412,black,.032,segments=160)
    ring('Air gap',(0,0,-.102),.618,.881,.144,graphite,.009,segments=160)
    for i in range(96):
        (x,y,z),r=radial(i,96,.907,-.311)
        if x>.826 and abs(y)<.21:
            continue
        box('Radial fin',(x,y,z),(.055,.025,.315),black,.007,r)
    ring('Tungsten lip',(0,0,-.104),.891,.931,.037,nickel,.006,segments=192)
    for z in [-.078,-.048]:
        ring('Casting ridge',(0,0,z),.857,.927,.018,graphite,.003,segments=180)
    crown=machined('Honed annulus',(.054,.062,.071),.748,.307,.0053,.102)
    ring('Black flange',(0,0,-.015),.699,.933,.065,crown,.011,segments=256)
    for r,m in ((.797,black),(.804,steel),(.89,black),(.893,graphite)):
        torus('Witness groove',(0.,0.,.0171),r,.00092,m,segments=256,sides=6)
    for k in range(8):
        for r,dz,m in ((.867,.0175,steel),(.873,.0178,black)):
            ring('Witness sweep',(0.,0.,dz),r,r+.0022,.001,m,segments=30,start=k*pi/4.-.32,sweep=.64)
    ring('Witness line',(0,0,.018),.908,.911,.003,nickel,.0004,segments=216)
    glow,wake=diode('Listening lamp',HOT,.001,(.345,.12,.024))
    ring('Opal lamp',(0,0,.018),.765,.787,.009,glow,.0026,segments=216)
    ring('Retainer',(0,0,.016),.74,.754,.018,steel,.004,segments=208)
    ring('Internal brass',(0,0,-.048),.637,.713,.077,bronze,.004,segments=168)
    for radius in [.658,.686]:
        ring('Air slot',(0,0,-.0078),radius,radius+.017,.008,soot,.001,segments=186)
    for i in range(92):
        (x,y,z),r=radial(i,92,.677,-.002)
        box('Air slot bridge',(x,y,z),(.074,.012,.014),bronze,.002,r)
    ring('Soft suspension',(0,0,-.063),.574,.644,.032,rubber,.006,segments=165)
    torus('Outer bead',(0,0,-.04),.625,.014,rubber,segments=165)
    torus('Sintered rim',(0,0,-.023),.638,.005,foil,segments=182)
    for i in range(8):
        xyz,_=radial(i,8,.85,.018,pi/8)
        bolt(xyz,.0368,mat=graphite,angle=i**2*.11)
    for i in range(176):
        if i%22 in (9,10,11,12,13):
            continue
        major=i%11==0
        p,r=radial(i,176,.83,.018)
        box('Machinist index',p,(.047 if major else .015,.007 if major else .003,.0015),nickel if major else grey,0.,r)
    # One continuous copper winding suspended in the annular gap.
    path=[]
    for i in range(2701):
        phase=tau*i/180
        path.append((.591*cos(phase),.591*sin(phase),-.195+.231*i/2700))
    strands('Moving winding',[path],.00748,copper,disk,roundness=3)
    ring('Paper former',(0,0,-.077),.56,.587,.224,black,.002,parent=disk,segments=164)
    torus('Braze',(0,0,.04),.58,.006,nickel,parent=disk,segments=164)
    torus('Flexible surround',(0,0,.029),.535,.044,ink,parent=disk,segments=176,sides=18)
    for r in [.489,.498,.565]:
        torus('Molded fine rib',(0,0,.046),r,.004,black,parent=disk,segments=164)
    diaphragm(disk)
    # Each lead flexes between a stationary terminal and the moving coil.
    leads=[]
    for side in [1,-1]:
        drum('Terminal',(side*.6,.447,.029),.014,.019,black,.002,segments=32)
        drum('Terminal tip',(side*.6,.447,.038),.011,.009,nickel,.003,segments=32)
        drum('Solder lug',(side*.402,.431,.037),.011,.012,nickel,.003,parent=disk,segments=32)
        path=[(side*.60,.447,.041),(side*.54,.396,.067),
              (side*.463,.404,.079),(side*.402,.431,.041)]
        cord=wire('Litz wire',path,.0056,copper)
        for point,base,weight in zip(cord.data.splines[0].bezier_points,path,(0.,.14,.67,1.)):
            if weight:
                leads.append((point,Vector(base),weight))
    return disk,wake,leads


def workbench():
    # Surfaces sit well below the suspended transducer. The visible keys
    # and patch cords belong to the fixed acoustic calibration instrument.
    box('Bench',(0,.5,-1.02),(21,14,.32),shell,.05)
    box('Calibration deck',(-.13,0,-.823),(2.82,2.87,.166),black,.067)
    ring('Isolation foot',(0.,0.,-.717),.792,.927,.064,rubber,.015,segments=140)
    torus('Foot trim',(0.,0.,-.702),.924,.0033,steel,segments=140)
    for y in [-1.19,.97]:
        for x in [-1.34,1.074]:
            bolt((x,y,-.739),.065)
    for x in [-1.6,-1.77,-1.94,-2.11]:
        box('Vent lip',(x,.0,-.779),(.14,2.87,.194),graphite,.025)
    for i in range(7):
        drum('Harness gland',(-.33-i*.105,1.2,-.736),.052,.036,graphite,.004,segments=32)
        wire('Bundle',[(-.33-i*.105,1.2,-.74),(-.8-i*.122,1.97,-.623),(-1.01-i*.14,2.7,-.53),(-1.22-i*.094,3.25,-.348)],.043,copper if i==2 else ink)
    pressing('Loom clip',(-1.166,1.97,-.564),rounded(1.001,.113,.024),.031,black,.004)
    for x in [-1.614,-.718]:
        drum('Clip standoff',(x,1.97,-.709),.032,.302,nickel,.004,segments=24)
        bolt((x,1.97,-.548),.025)
    for y in [2.21,2.267,2.34]:
        box('Lab rail',(.51,y,-.688),(5.9,.054,.147),steel,.012)
    led,_=diode('Bench level',(.98,.534,.187),5.)
    for j in range(6):
        x=1.02+j*.49
        box('Analyzer',(x,2.76,-.579),(.47,.73,.54),black,.035)
        for i in range(4):
            drum('Analog switch',(x-.114+i*.063,2.555,-.301),.019,.024,led if i<=j-2 else ink,.004,segments=16)
        box('Trimmer',(x,2.922,-.288),(.23,.104,.12),graphite,.014)
    box('Fascia',(0.,5.,0.),(12.,.7,3.),black,.04)
    for i in range(36):
        x=-4.4+i*.242
        box('Groove',(x,4.626,.07),(.071,.079,1.92),black,.016)
        if i%5==0:
            for j in range(2+i%3):
                drum('Blurred lamp',(x+.089,4.61,.045+.142*j),.021,.071,led,rot=ALONG_Y,segments=20)


def stage(scene):
    scene.view_settings.exposure=-.38
    workbench()
    disk,wake,leads=capsule()
    plug,latch,jaws,slide=connector()
    light('Desk lamp',(-2.24,1.3,3.65),(0,0,0),(1.,.71,.412),234.,1.05,2.3,-18.)
    light('Lab window',(3.19,2.66,1.345),(.99,0,.11),ICE,127.,.33,2.56,-18.)
    light('Softbox',(-.95,-2.77,2.69),(.81,-.24,-.1),(.82,.903,1.),47.,2.4,1.61,-25.)
    light('Bench strip',(1.42,-2.18,.132),(.95,0.,-.316),(.802,.878,1.),6.1,.92,.164,-9.)
    light('Gold edge',(-2.677,-.32,.301),(0.,0.,0.),WARM,84.,.175,1.94,-30.)
    sweep=light('Test arm',(.44,2.73,3.02),(.11,0,0),(1.,.76,.52),126.,.225,2.12,8.)
    pulse=light('Ring bounce',(.55,-.36,.397),(.2,-.2,-.1),HOT,.14,.43,.24)
    for frame in range(0,66):
        t=(frame-1)/63.
        seat=ease(.091,.312,t)
        locked=ease(.282,.415,t)
        d=.307*(1.-seat)+.004*exp(-((t-.331)/.021)**2)
        key(plug,'location',(0.,0.,d),frame)
        key(latch,'rotation_euler',(0.,0.,.92*(1.-locked)),frame)
        for finger,side in jaws:
            key(finger,'location',((.137+.086*ease(.408,.50,t))*side,0.,0.),frame)
        key(slide,'location',(0.,1.02*ease(.476,.752,t),.563),frame)
        strength=ease(.304,.369,t)
        z=.006*exp(-((t-.318)/.042)**2)
        # The spring takes the impact of the plug. June's cry then drives
        # the cone. Slow its oscillation into the camera's visible range.
        amp=envelope.at((frame-20)/24.)
        z+=strength*amp*(.026*sin(63.*t+.48)+.007*sin(26.*t))
        key(disk,'location',(0.,0.,z),frame)
        for point,base,weight in leads:
            key(point,'co',base+Vector((0.,0.,z*weight)),frame)
        key_value(wake,.004+strength*(5.8+1.55*amp+z*54.),frame)
        key(pulse.data,'energy',strength*(1.65+amp+z*28),frame)
        key(sweep,'location',(1.9-3.15*t,2.25+.55*t,3.2-.4*t),frame)
        # Single smooth crane over the plug to the oscillating diaphragm.
        s=t*.42+ease(.09,1.,t)*.58
        sx=mix(1.463,.061,s)
        at=Vector((sx,mix(-.032,-.10,s),mix(-.277,.021,s)))
        phi=radians(27.-22.*s)
        elev=radians(17.+23.*s)
        distance=4.65+2.53*s
        position=at+Vector((sin(phi)*cos(elev),-cos(phi)*cos(elev),sin(elev)))*distance
        focus=Vector((1.166+d,-.127,-.231)).lerp(Vector((.16,-.188,.118+z)),ease(.311,.702,t))
        aim(position,at,99.-14.*s,.513+.052*s,frame,focus,mix(4.,-3.,s))

