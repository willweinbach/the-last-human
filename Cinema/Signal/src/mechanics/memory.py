"""A recording blade seals into the first Kestrel memory rack.

The claw and memory card have separate animation controls, so the mechanism
can release the cartridge and clear the socket while the recording starts.
"""
import random
from shop import *
from tooling import bezel, knurl, machined, pressing, profile, rounded
import envelope

PITCH=1.39
INWARD=(pi/2,0.,0.)
R=random.Random(2031)


# The board edge and reader share this pinout and mechanical key.
CONTACTS=tuple([.038+.0431*i for i in range(9)]+[.409])


def board(blade):
    pcb=finish('PCB solder mask',(.024,.071,.064),.21,.315,.142,coat=.258)
    silicon=finish('Silicon package',(.029,.03,.027),.08,.376,.174)
    solder=finish('Solder',(.465,.479,.464),.883,.247,.126)
    mask=finish('Copper under solder mask',(.132,.126,.052),.63,.326,.087)
    ceramic=finish('Ceramic capacitor',(.32,.172,.072),.29,.312,.064)
    tiles=Castings('Blade electronics')
    mk=tiles.add
    edge=[(-.419,0.),(-.024,0.),(-.017,.008),(-.017,.078),(-.012,.085),
          (.012,.085),(.017,.078),(.017,.008),(.024,0.),(.419,0.),
          (.4335,.017),(.4335,.593),(-.4335,.593),(-.4335,.017)]
    pressing('Keyed glass-fibre board',ZERO,edge,.046,pcb,.0018,INWARD,blade)
    tracks=[]
    solder_joints=[]
    for side in (-1,1):
        mk((side*.431,0.,.327),(.012,.05,.533),bronze,.003)
        for i,offset in enumerate(CONTACTS):
            x=side*offset
            z=.124+.011*(i in (1,5))
            hw=.0158 if i<9 else .0096
            for face in (-1,1):
                pad=[(-hw+.004,.006),(hw-.004,.006),(hw,.013),(hw,z-.009),
                     (.006,z),(.006,z+.019),(-.006,z+.019),(-.006,z),(-hw,z-.009),(-hw,.013)]
                pressing('Hard gold finger',(x,face*.024,0.),pad,.0038,foil,.00057,INWARD,blade)
            mk((x,-.026,.013),(.021 if i<9 else .012,.002,.003),nickel)
            # A drilled via at the end of each trace. The inner edge of the
            # pad stops clear of the polarizing notch in the middle.
            via_x=x+side*(.023 if i<8 else -.009)
            via_z=.223+(i%4)*.006
            drum('Plated via',(via_x,-.024,via_z),.0068,.0033,bronze,.0007,INWARD,blade,18)
            drum('Via bore',(via_x,-.0258,via_z),.0037,.0005,soot,0.,INWARD,blade,18)
            corner=.162+.0041*i
            tracks.append([(x,-.0245,z+.009),(x,-.0245,corner),
                           (via_x,-.0245,corner+abs(via_x-x)),(via_x,-.0245,via_z)])
            tracks.append([(via_x,-.0245,via_z),(via_x,-.0245,via_z+.008),
                           (via_x-side*.009,-.0245,via_z+.017),(via_x-side*.009,-.0245,.27)])
        for column in range(2):
            x=side*(.113+.194*column)
            # Sloped edge moulding and an exposed, slightly inset heat spreader.
            profile('Flash package',(x,0.,.372),[
                (.025,rounded(.153,.212,.009)),(.046,rounded(.158,.221,.009)),
                (.051,rounded(.158,.221,.009)),(.069,rounded(.149,.213,.008))],
                silicon,INWARD,blade,bevel=.0015)
            pressing('Die spreader',(x,-.0696,.389),rounded(.11,.133,.007),.0019,
                     black,.0007,INWARD,blade)
            drum('Pin one',(x-.051,-.0697,.292),.009,.0019,soot,.0006,INWARD,blade,18)
            for k in range(3):
                mk((x+.023,-.0701,.286+.007*k),(.049-.007*k,.002,.002),graphite)
            for offset in [-1,1]:
                for k in range(11):
                    xp=x+offset*.0785
                    z=.282+k*.0172
                    # Short gull-wing leads fold toward solder lands on each side.
                    solder_joints.append([(xp,-.047,z),(xp+offset*.004,-.047,z),
                                          (xp+offset*.008,-.043,z),(xp+offset*.009,-.031,z),
                                          (xp+offset*.012,-.027,z),(xp+offset*.015,-.027,z)])
                    mk((xp+offset*.013,-.025,z),(.011,.005,.008),solder,.001)
            for k in range(4):
                xx=x+(k-1.5)*.0372
                mk((xx,-.029,.519),(.021,.011,.031),ceramic,.002)
                for dz in (-.016,.016):
                    mk((xx,-.033,.519+dz),(.023,.012,.008),solder,.001)
        for i in range(4):
            x=side*(.009+.004*i)
            tracks.append([(x,-.024,.266),(x,-.024,.459),(.04*side,-.024,.486)])
        for i in range(9):
            mk((side*.412,-.03,.196+i*.041),(.018,.014,.023),nickel,.003)
            mk((side*.41,-.037,.196+i*.041),(.014,.011,.012),rubber,.001)
    strands('Conductive tracks',tracks,.0022,mask,blade,roundness=1)
    strands('Flash bus',solder_joints,.0036,solder,blade,roundness=1)
    tiles.make(blade)


def bail(blade):
    # Round, captive handle with a ribbed elastomer center. The two short
    # ends nest in the rubber bushings of the pickup head.
    for side in (-1,1):
        x=.276*side
        pressing('Handle foot',(x,0.,1.107),rounded(.104,.158,.022),.032,graphite,.003,parent=blade)
        drum('Bail post',(x,0.,1.157),.036,.103,steel,.006,parent=blade,segments=36)
        ring('Bail socket',(x,0.,1.122),.034,.046,.015,nickel,.002,parent=blade,segments=36)
        torus('Seat gasket',(x,0.,1.133),.035,.003,black,parent=blade,segments=36)
        drum('Grab pin',(.269*side,0.,1.204),.043,.107,steel,.006,ALONG_X,blade,48)
        ring('Thrust flange',(.233*side,0.,1.204),.036,.054,.014,bronze,.003,ALONG_X,blade,48)
        ring('Contact land',(.307*side,0.,1.204),.039,.047,.019,nickel,.002,ALONG_X,blade,48)
        bolt((x,-.041,1.204),.019,blade,INWARD,angle=.65*side)
    contour=[(0.,-.229),(.043,-.229),(.048,-.221),(.049,-.211)]
    for k in range(15):
        z=-.209+.028*k
        contour.extend([(.051,z),(.054,z+.004),(.054,z+.009),(.051,z+.013),(.047,z+.016),(.047,z+.024)])
    contour.extend([(.049,.211),(.048,.221),(.043,.229),(0.,.229)])
    lathe('Insulated handhold',(0.,0.,1.204),contour,ink,ALONG_X,blade,48)


def cartridge(blade,level,glass,hero=False,index=0):
    # The board, case, anti-static insert and guided feet ride on the same
    # handle. All the frame changes on this piece are in the recording window.
    if hero:
        board(blade)
    shellbits=Castings('Recording cassette')
    mk=shellbits.add
    casing=graphite if hero else shell
    profile('Cast magnesium case',ZERO,[
        (.584,rounded(.928,.262,.042)),(.622,rounded(.965,.28,.05)),
        (.659,rounded(.98,.287,.052)),(1.018,rounded(.98,.287,.052)),
        (1.059,rounded(.944,.27,.048))],casing,parent=blade,bevel=.005)
    for z,w,d,h,r,m in [(.563,.943,.259,.054,.046,black),(.596,.964,.277,.016,.044,bronze),
                        (.627,.993,.303,.039,.055,black),(.663,.977,.294,.021,.052,nickel),
                        (1.057,.982,.305,.036,.051,steel),(1.086,.951,.279,.039,.046,black)]:
        pressing('Case seam',(0.,0.,z),rounded(w,d,r),h,m,min(.005,h*.21),parent=blade)
    bezel('Vent frame',(0.,0.,1.108),(.903,.229,.021),.019,.032,graphite,.002,parent=blade)
    pressing('Plenum',(0.,0.,1.105),rounded(.867,.192,.016),.003,soot,parent=blade)
    for i in range(33):
        x=(i-16)*.026
        if abs(abs(x)-.276)<.046:
            continue
        mk((x,0.,1.111),(.012,.199,.018),graphite,.002)
    bail(blade)
    for side in [-1,1]:
        x=side*.409
        pressing('Vertical strap',(x,-.149,.862),rounded(.114,.348,.031),.057,black,.009,INWARD,blade)
        pressing('Strap relief',(x,-.177,.862),rounded(.075,.119,.017),.007,graphite,.0015,INWARD,blade)
        pressing('Face slot',(x,-.181,.862),rounded(.024,.084,.011),.004,ink,.0008,INWARD,blade)
        for z in (.749,.979):
            bolt((x,-.178,z),.034,blade,INWARD,angle=z*side*5.+index*.22)
        # Side lands receive the rotating catches. A darker recess prevents
        # their edge from reading as a straight line across the whole part.
        mk((side*.49,0.,.751),(.024,.219,.107),bronze,.005)
        mk((side*.489,0.,.932),(.027,.199,.127),black,.005)
        for n in range(4):
            mk((side*.502,.0,.896+n*.025),(.008,.164,.012),graphite,.003)
        mk((side*.491,-.077,.816),(.021,.031,.016),rubber,.003)
    # A double-stepped lip and a dark reflective lens sit just above the
    # display. The raised perimeter catches the travelling inspection lamp.
    pressing('Instrument well',(0.,-.151,.871),rounded(.696,.257,.037),.03,soot,.004,INWARD,blade)
    bezel('Raised window surround',(0.,-.16,.874),(.713,.283,.039),.016,.041,black,.004,INWARD,blade)
    bezel('Scale rebate',(0.,-.173,.905),(.661,.149,.019),.009,.034,graphite,.002,INWARD,blade)
    pressing('Tinted lens',(0.,-.173,.905),rounded(.642,.131,.023),.016,glass,.004,INWARD,blade)
    bars=[]
    for k in range(23):
        x=.0278*(k-11)
        mk((x,-.181,.907),(.016,.002,.097),ink,.001)
        if hero:
            height=.019
            led=box('Voice sample',(x,-.186,.907),(.014,.01,height),level[k//3],.004,parent=blade)
            bars.append((led,height))
        else:
            height=.021+.073*(.5+.5*cos((.613+.079*index)*k+index*1.65))*(.65+.35*cos(1.46*k+index))
            mk((x,-.186,.907),(.014,.01,height),level[k//3],.003)
        mk((x,-.166,.791),(.006,.003,.031 if k%5==1 else .015),bronze)
    for side in (-1,1):
        for n in range(2):
            mk((side*(.164+n*.127),-.149,.699),(.087,.019,.009),nickel,.003)
    for k in range(11):
        mk((.014*(k-5),-.147,.701),(.006 if (k+index)%3 else .012,.012,.016),bronze,.001)
    shellbits.make(blade)
    return bars


def lock(x,root,hero):
    side=1 if x>0. else -1
    pivot=empty('Anti-vibration lock',(x,0.,.484),parent=root)
    # Relief through the lever, with a return spring behind the visible nut.
    pressing('Latch web',(.0,0.,.168),rounded(.091,.323,.041),.163,graphite,.006,
             INWARD,pivot,rounded(.041,.167,.019,dy=.016))
    bezel('Ground rim',(0.,-.081,.184),(.06,.183,.009),.0095,.029,steel,.0015,INWARD,pivot)
    pressing('Stop head',(-side*.027,0.,.322),rounded(.138,.2,.028),.063,bronze,.009,parent=pivot)
    pressing('Contact shoe',(-side*.097,0.,.322),rounded(.02,.165,.009),.047,nickel,.004,parent=pivot)
    for u in [-1,1]:
        mk=(side*.009,u*.061,.353)
        drum('Stop rivet',mk,.012,.006,black,.001,parent=pivot,segments=16)
    drum('Pivot bearing',(0.,0.,.01),.082,.272,black,.007,ALONG_Y,pivot,44)
    ring('Snap ring',(0.,-.151,.01),.037,.069,.031,nickel,.004,ALONG_Y,pivot,48)
    bolt((0.,-.17,.01),.044,pivot,INWARD,.28)
    if hero:
        spring=[]
        for i in range(321):
            phi=side*tau*i/64.
            spring.append((.087*cos(phi),-.141+i*.00017,.01+.087*sin(phi)))
        spring.extend([(.087,-.086,.067),(.041,-.071,.103)])
        strands('Latch spring',[spring],.0049,bronze,pivot,roundness=2)
    return pivot


def socket(x,y,lamp,hero=False):
    root=empty('Read head',(x,y,0.))
    parts=Castings('Memory slot')
    mk=parts.add
    # The case is hollow down to the actual contact bed. The narrower
    # key at the bottom registers the matching cutout in the moving card.
    opening=rounded(.93,.172,.012)
    pressing('Reader shell',(0.,0.,.097),rounded(1.341,.612,.064),.65,black,.006,parent=root,
             opening=opening)
    mk((0.,0.,-.016),(.942,.183,.03),soot,.003)
    mk((0.,0.,.028),(.024,.078,.071),graphite,.004)
    for d in [-1,1]:
        mk((0.,d*.165,.456),(1.229,.154,.1),graphite,.01)
    pressing('Read passage',(0.,0.,.424),rounded(.973,.216,.028),.031,soot,.002,parent=root,
             opening=opening)
    contacts=[]
    for offset in CONTACTS:
        for side in (-1,1):
            for face in (-1,1):
                xx=side*offset
                contacts.append([(xx,face*.071,.0),(xx,face*.049,.059),
                                 (xx,face*.031,.077),(xx,face*.03,.087),(xx,face*.048,.106)])
    strands('Spring contacts',contacts,.0045,foil,root,roundness=1)
    for side in (-1,1):
        mk((0.,.154*side,.519),(.972,.142,.049),nickel,.008)
        mk((0.,.093*side,.523),(.946,.026,.032),black,.004)
        mk((0.,.221*side,.48),(.847,.049,.141),black,.007)
        mk((0.,.248*side,.501),(.771,.037,.044),bronze,.004)
        pressing('Edge guide',(side*.509,0.,.532),rounded(.048,.339,.022),.099,steel,.007,parent=root)
        for offset in CONTACTS:
            for sign in (-1,1):
                mk((offset*sign,side*.086,.527),(.024,.014,.026),foil,.003)
        mk((side*.601,.0,.405),(.14,.311,.173),steel,.013)
        # Steel dovetail and heat sinking either side of the light pipe.
        mk((side*.61,-.335,.128),(.074,.063,.471),graphite,.018)
        mk((side*.61,-.369,.137),(.025,.016,.323),steel,.004)
        mk((side*.472,-.321,.188),(.127,.043,.275),black,.007)
        for k in range(6):
            mk((side*.472,-.349,.073+k*.043),(.103,.018,.016),graphite,.004)
        if hero:
            for z in [.011,.321]:
                bolt((side*.546,-.313,z),.027,root,INWARD,angle=2.*z)
    pressing('Optical driver',(0.,-.323,.193),rounded(.728,.203,.036),.052,soot,.005,INWARD,root)
    pressing('Signal mount',(0.,-.36,.193),rounded(.659,.129,.041),.055,graphite,.005,INWARD,root)
    bezel('Lamp ferrule',(0.,-.386,.197),(.596,.086,.025),.014,.037,black,.004,INWARD,root)
    pressing('Read light',(0.,-.391,.197),rounded(.558,.047,.019),.017,lamp,.005,INWARD,root)
    for i in range(20):
        mk(((i-9.5)*.027,-.401,.198),(.003,.004,.048),black)
    for side in (-1,1):
        bolt((side*.341,-.35,.194),.017,root,INWARD,.672*side)
    mk((0.,-.333,.346),(.975,.07,.024),nickel,.004)
    mk((0.,-.358,.327),(.951,.063,.012),black,.002)
    for n in range(8):
        xx=(n-3.5)*.09
        drum('Pigtail jack',(xx,-.323,.022),.035,.046,black,.004,INWARD,root,32)
        drum('Gland nut',(xx,-.355,.022),.031,.027,bronze,.003,INWARD,root,6)
        ring('Bead',(xx,-.366,.022),.018,.025,.011,nickel,.001,INWARD,root,32)
        drum('Ferrule',(xx,-.389,.022),.021,.041,graphite,.003,INWARD,root,32)
        for k in range(3):
            torus('Ferrule ribs',(xx,-.38-k*.01,.022),.021,.0021,ink,INWARD,root,24,6)
        wire('Optical jumper',[(xx,-.402,.022),(xx,-.449,.017),(xx-.012,-.536,-.089),
                                (xx+.12,-.602,-.337),(xx+.106,-.656,-.549)],.014,
             lamp if n in [1,5] else copper if n==6 else ink,root,9)
    parts.make(root)
    catches=[(lock(side*.607,root,hero),side) for side in [-1,1]]
    return root,catches


def arm():
    # The wrist, pistons, anchor plate, pivoting arms and gripper are
    # independent pieces, not a single object moving through the head.
    wrist=empty('Carriage')
    box('Slotted base',(0.,.0,1.607),(.9,.304,.169),black,.025,parent=wrist)
    box('Face plate',(0.,-.16,1.616),(.615,.051,.146),steel,.012,parent=wrist)
    box('Inlay',(0.,-.192,1.617),(.424,.03,.102),black,.008,parent=wrist)
    for x in (-.276,.276):
        bolt((x,-.192,1.623),.031,wrist,INWARD,angle=4.2*x)
    for n in range(12):
        box('Heat fin',((n-5.5)*.032,-.212,1.615),(.016,.016,.079),graphite,.004,parent=wrist)
    for sign in [-1,1]:
        x=sign*.279
        drum('Slide block',(x,0.,1.758),.148,.132,graphite,.009,parent=wrist)
        drum('Wiper',(x,0.,1.826),.132,.042,bronze,.008,parent=wrist)
        drum('Ram',(x,0.,2.83),.096,2.031,steel,.007,parent=wrist)
        for j in range(7):
            torus('Sealing ring',(x,0.,1.851+.029*j),.106,.016,rubber,parent=wrist,segments=56)
        wire('Spiral feed',[(x+sign*.094,.041,1.652),(sign*.534,.081,1.861),
                             (sign*.444,.136,2.068),(sign*.289,.162,2.332)],.026,ink,wrist)
        wire('Pressure return',[(x+sign*.11,-.051,1.683),(sign*.592,-.068,1.964),
                            (sign*.457,.104,2.317),(sign*.31,.194,2.539)],.018,copper,wrist)
    joints=[]
    ivory=finish('Gripper enamel',(.574,.525,.428),.36,.242,.115,coat=.21)
    for side in [-1,1]:
        pivot=empty('Articulated claw',(side*.403,0.,1.566),parent=wrist)
        joints.append((pivot,side))
        box('Fork',(0.,0.,-.194),(.114,.159,.443),ivory,.025,parent=pivot)
        box('Relief',(0.,-.082,-.199),(.058,.008,.163),graphite,.002,parent=pivot)
        box('Support rail',(side*.055,.038,-.17),(.022,.081,.266),nickel,.007,parent=pivot)
        box('Claw',(-side*.031,0.,-.373),(.158,.194,.148),graphite,.024,parent=pivot)
        box('Soft contact',(-side*.072,0.,-.366),(.027,.154,.066),rubber,.005,parent=pivot)
        box('Grip face',(-side*.089,0.,-.425),(.065,.183,.033),bronze,.005,parent=pivot)
        drum('Crown',(0.,0.,0.),.127,.354,graphite,.012,ALONG_Y,pivot,56)
        drum('Bearing',(0.,-.184,0.),.094,.047,nickel,.007,ALONG_Y,pivot,56)
        ring('Bronze seat',(0.,-.211,0.),.061,.078,.021,bronze,.005,ALONG_Y,pivot,56)
        bolt((0.,-.215,0.),.061,pivot,INWARD,angle=side*.22)
        bolt((0.,-.104,-.374),.042,pivot,INWARD,angle=side*.46)
    return wrist,joints


def racks():
    glass=finish('Smoked glass',(.01,.018,.021),.183,.192,.023,coat=.493)
    dark_lamp,_=diode('Dim standby',(1.,.332,.031),.24,(.093,.032,.008))
    levels=[]
    status=[]
    for n in range(8):
        a,b=diode('Write buffer '+str(n),(.954,.418,.082),.01,(.13,.053,.017))
        levels.append(a)
        status.append(b)
    lamps=[]
    for i in [-2,-1,0,1,2]:
        signal,live=diode('Read light '+str(i),HOT,.031,(.21,.063,.017))
        lamps.append((live,i))
        root,catches=socket(i*PITCH,0.,signal,i==0)
        blade=empty('Cassette '+str(i),(.0,.0,.009),parent=root)
        this_wave=cartridge(blade,levels if not i else [dark_lamp]*8,glass,i==0,i)
        if i==0:
            target=blade
            hinges=catches
            bars=this_wave
    # Secondary rows are simple linked housings punctuated by soft lamps.
    back=Castings('Backplane')
    glow,_=diode('Rack marker',(.95,.424,.145),4.8)
    ice,_=diode('Return marker',(.69,.834,1.),.96)
    mk=back.add
    for j in [1,2,3]:
        y=j*.961
        for i in range(-4,5):
            x=i*1.391+.34*(j%2)
            mk((x,y,.062),(1.33,.697,1.41),black,.031)
            mk((x,y,1.04),(.912,.493,.662),graphite,.047)
            mk((x,y,1.521),(.881,.472,.287),black,.031)
            for side in [-1,1]:
                mk((x+.533*side,y,1.001),(.072,.313,.715),steel,.014)
                mk((x+.333*side,y,1.71),(.134,.292,.151),nickel,.017)
            for k in range(12):
                xx=x-.372+k*.064
                mk((xx,y-.25,1.199),(.022,.021,.223),black)
                mk((xx,y-.246,1.536),(.019,.021,.039),glow if R.random()<.246 else dark)
            mk((x,y-.256,.93),(.619,.027,.063),glow if i%3==0 else ice)
            for sign in [-1,1]:
                wire('Remote fiber',[(x+sign*.254,y+.11,1.64),(x+sign*.256,y+.23,1.851),
                                    (x+sign*.214,y+.3,1.946),(x+sign*.211,y+.34,2.141+j*.121)],.016,
                     bronze if sign>0 else ink,curve=8)
        mk((0.,y-0.39,-.131),(16.,.13,.612),graphite,.021)
    mk((0.,0.,-.538),(18.,9.,.279),soot,.026)
    mk((0.,-.644,-.198),(12.,.082,.147),graphite,.015)
    for j in range(11):
        x=(j-5)*.572
        mk((x,-.794,-.752),(.566,.462,1.07),black,.036)
        mk((x,-.792,-.19),(.473,.388,.071),graphite,.012)
        for k in range(4):
            mk((x-.142+k*.094,-.793,-.144),(.032,.324,.061),black,.008)
        mk((x,-1.04,-.315),(.176,.02,.031),glow if j%5==2 else dark)
        mk((x,4.53,1.27),(.53,.31,4.69),black,.06)
        mk((x,4.36,1.96),(.071,.021,2.84),glow if j%4 else ice)
    back.make()
    return target,hinges,status,lamps,bars


def stage(scene):
    scene.view_settings.exposure=-.411
    blade,hinges,status,lamps,bars=racks()
    record=envelope.voiceprint(len(bars))
    wrist,joints=arm()
    light('Ceiling bank',(-1.498,1.86,3.437),(0.,0.,1.09),(1.,.689,.383),249.,1.043,3.603,-16.)
    light('Headlight',(2.39,-.97,2.656),(0.,0.,1.039),(.664,.798,1.),97.,.24,2.071,13.)
    light('Bench',(-2.398,-2.303,.658),(-.43,.0,.824),WARM,63.,.582,1.9,-12.)
    light('Fill',(.126,-3.687,2.324),(0.,0.,1.065),(.561,.708,1.),36.,2.412,1.719,12.)
    edge=light('Sliding highlight',(-2.716,-1.613,1.821),(0.,0.,.796),(1.,.772,.517),42.,.16,2.93,14.)
    feed=light('Read bounce',(.0,-.521,.368),(0.,0.,.39),HOT,.029,.767,.11,11.)
    for frame in range(0,66):
        t=(frame-1)/63.
        travel=ease(-.071,.241,t)
        insertion=ease(.201,.536,t)
        latch=ease(.416,.583,t)
        release=ease(.522,.658,t)
        rise=ease(.593,.879,t)
        z=mix(1.009,.012,insertion)+.439*(1.-travel)-.009*exp(-((t-.547)/.026)**2)
        loc=Vector((mix(-.757,0.,travel),mix(.11,0.,travel),z))
        rot=(0.,radians(-4.+4.*travel),radians(8.-8.*travel))
        key(blade,'location',loc,frame)
        key(blade,'rotation_euler',rot,frame)
        key(wrist,'location',loc+Vector((rise*.103,rise*.088,1.437*rise)),frame)
        key(wrist,'rotation_euler',rot,frame)
        for ob,side in joints:
            key(ob,'rotation_euler',(0.,-side*.739*release,0.),frame)
        for ob,side in hinges:
            key(ob,'rotation_euler',(0.,side*.422*(1.-latch),0.),frame)
        for i,value in enumerate(status):
            wake=ease(.506+i*.023,.553+i*.023,t)
            run=1.+.461*cos(t*38.-i*.76)
            key_value(value,.017+4.6*wake*run,frame)
        # Write June's last two phrases to the display, left to right.
        for n,(bar,rest) in enumerate(bars):
            q=t-.513-.0128*n
            sweep=ease(.00,.095,q)+.097*exp(-((q-.086)/.022)**2)
            key(bar,'scale',(1.,1.,1.+.077*record[n]*sweep/rest),frame)
        for value,i in lamps:
            wake=ease(.573+abs(i)*.107,.668+abs(i)*.107,t)
            key_value(value,.011+4.81*wake*(1.+.131*sin(t*32.-i)),frame)
        key(feed.data,'energy',.025+2.879*ease(.54,.67,t),frame)
        key(edge,'location',(-2.786+3.44*t,-1.976,2.076-.493*t),frame)
        # The vertical travel briefly matches the gripper. The arc carries
        # on when its fingers release so the camera never stops moving.
        s=t*.57+.43*ease(.026,.97,t)
        at=Vector((-.466+.628*s,.0,1.903-.635*travel-.302*insertion-.139*ease(.56,.8,t)-.26*s))
        az=radians(27.-49.*s)
        el=radians(11.4+8.23*s)
        dist=7.247+.389*s
        eye=at+Vector((sin(az)*cos(el),-cos(az)*cos(el),sin(el)))*dist
        focal=loc+Vector((.027,-.038-.145*insertion,.439+.429*insertion))
        aim(eye,at,68.+9.*s,.281+.147*s,frame,focal,tilt=mix(3.28,-2.419,s))

