"""Three close-held grid breakers. Charge the trip springs without dropping load."""
import math
from array import array
from mathutils import Vector
from math import tau
from craft import (aim, area, box, ease, empty, fastener, letter, lit, metal, pipe,
                   point, rgb, rod, spring, turn, web, window)
from station import kit, edge_nicks
from wear import scratches

PITCH=.364
HEIGHT=1.43

def porcelain(x,y,z,h,r,k,par,count=5):
    # A glazed porcelain shoulder has a succession of rain skirts, each
    # pitched toward its outer edge. The steel stud passes all the way through.
    base=empty('Petticoat insulator',(x,y,z),par)
    rod('Galvanised through rod',(0,0,-.91*h),(0,0,.91*h),.51*r,k['vane'],base,N=32)
    profile=[(-.5*h,.49*r)]
    for i in range(count):
        low=h*(-.46+.90*i/count)
        for u,size in ((.0,.48),(.15,.48),(.211,.72),(.249,.94),(.37,1.),(.47,.986),(.58,.923),(.86,.545),(.97,.48)):
            profile.append((low+.9*h*u/count,r*size))
    profile.append((.50*h,.46*r))
    turn('Glazed porcelain', (0,0,0),(0,0,1),profile,k['ceramic'],N=48,parent=base)
    for s in (-1,1):
        rod('Terminal ring',(0,0,h*.485*s),(0,0,h*.559*s),r*.58,k['chrome'],base,N=48,lip=.0012)
        rod('Terminal stud',(0,0,h*.559*s),(0,0,h*.685*s),r*.43,k['alloy'],base,N=6)
    return base

def pilot(p,k,par,i):
    root=empty('ARM indicator',p,par)
    turn('Chromed indicator bezel',(0,0,0),(0,-1,0),[(0,.029),(.003,.031),(.009,.031),(.011,.030),(.013,.0274)],k['chrome'],48,root)
    rod('Punched washer',(0,-.012,0),(0,-.016,0),.0246,k['black'],root,N=32,lip=.0016)
    plastic,bulb=lit('Warning refractor %d'%i,'ff260e',.14)
    plastic.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*rgb('580a06'),1)
    # Molded, radially fluted Fresnel glass. The edge of the die is
    # shaded by the bezel. Prismatic rings concentrate light at their crests.
    profile=[
        (0,.0223,'450504'),(.004,.02225,'720704'),(.009,.0219,'a30c06'),
        (.011,.0208,'d91c09'),(.012,.0201,'f2280e'),(.0137,.0183,'fc300d'),
        (.014,.0168,'e01505'),(.0143,.0162,'bb1104'),(.0155,.0155,'ff3e16'),
        (.0157,.0149,'d51607'),(.0148,.0144,'861006'),(.0151,.0131,'df1205'),
        (.016,.0117,'ff330c'),(.0162,.0104,'df1906'),(.0167,.0088,'ffc372'),
        (.0157,.0082,'d11e0e'),(.0154,.0074,'e72508'),(.0166,.0064,'ff4116'),
        (.0178,.0045,'ff6a28'),(.0183,.0023,'ff7734'),(.01844,.0012,'ff8945')]
    count=120
    lens=turn('Prismatic glass',(0,-.016,0),(0,-1,0),[row[:2] for row in profile],plastic,count,root)
    colors=array('f')
    for index,(depth,radius,tint) in enumerate(profile):
        for n in range(count):
            flute=.5-.5*math.cos(tau*n*24/count)
            refraction=flute*min(1.,radius/.012)*(.58 if 4<index<16 else .15)
            lens.data.vertices[index*count+n].co.z+=.00029*refraction
            colors.extend([c*(1.-refraction) for c in rgb(tint)])
            colors.append(1)
    layer=lens.data.color_attributes.new(name='Refraction',type='FLOAT_COLOR',domain='POINT')
    layer.data.foreach_set('color',colors)
    tree=plastic.node_tree
    field=tree.nodes.new('ShaderNodeVertexColor')
    field.layer_name=layer.name
    field.location=(-407,-305)
    tree.links.new(field.outputs['Color'],tree.nodes['Principled BSDF'].inputs['Emission Color'])
    # Black gasket and shallow turned ribs in the outside retaining ring.
    turn('Retaining bead',(0,-.015,0),(0,-1,0),[(0,.0236),(.001,.0242),(.0021,.0235),(.0024,.0229),(.0018,.0223)],k['vane'],72,root,closed=True)
    for n in range(8):
        a=tau*n/8+.34
        x=.02665*math.cos(a); z=.02665*math.sin(a)
        slot=box('Bezel keyway',(x,-.0131,z),(.0034,.00091,.0025),k['black'],.00031,root)
        slot.rotation_euler.y=-a
    return bulb

def torque_mark(parent,side,phase,mat):
    # Maintenance paint across one fastener and its washer, following the
    # chamfered shoulder and stopping short of the moving shaft.
    a=.43*side+math.pi/6+phase*math.pi/3
    points=[];cells=[]
    for i,(r,h) in enumerate(((.58,.863),(.73,.863),(.876,.729),(.876,.25),
                             (.797,.188),(.94,.188),(1.128,.188))):
        for w in (-.072,.072):
            x=.084*side+.011*(r*math.cos(a)-w*math.sin(a))
            z=.011*(r*math.sin(a)+w*math.cos(a))
            points.append((x,-.046-.011*h,z))
        k=i*2
        if k: cells.append((k-2,k,k+1,k-1))
    web('Witness lacquer',points,cells,mat,parent)

def contacts(root,k):
    # The live bus stays closed throughout this insert. The cocking yoke
    # below it stores the trip energy. Only the warning shutters change.
    box('Bus terminal plate',(0,.035,.012),(.339,.08,.882),k['frame'],.012,root)
    for s in (-1,1):
        x=.13*s
        for z in (-.219,.201):
            box('Ceramic isolator bracket',(x,-.04,z),(.067,.072,.104),k['vane'],.005,root)
            fastener((x,-.079,z+.033),.0082,k['alloy'],k['black'],root,.21*s,True)
        for z in (-.313,.314):porcelain(x,-.096,z,.151,.043,k,root,6)
        # Rear insulated load run connects top and bottom sets of lugs.
        box('Drawn copper bus',(x,-.091,0),(.045,.017,.466),k['copper'],.003,root)
        box('Bus reinforcement',(x,-.114,0),(.035,.013,.254),k['burnished'],.003,root)
        for z in (-.194,.191):
            box('Cable lug',(x,-.115,z),(.053,.045,.087),k['copper'],.005,root)
            box('Line clamp',(x,-.135,z),(.061,.022,.056),k['gold'],.004,root)
            fastener((x,-.147,z),.0155,k['warm'],k['black'],root,s*.27,True)
        for z in (-.097,.095):
            fastener((x,-.122,z),.0102,k['gold'],k['black'],root,-.7*s,True)
        # A formed cable starts at the contact set and snakes under the
        # actuator. Nothing protrudes into the return-spring clearance.
        pipe('Winding harness',[(x,-.15,.149),(x+s*.017,-.171,.136),(x+.018*s,-.187,.052),
             (x+.017*s,-.181,-.023),(x-.017*s,-.165,-.104),(x-.058*s,-.146,-.135)],
             .0076,k['rubber'] if s<0 else k['patina'],root,bezier=True)
        for j in range(3):
            z=.057+.0053*j
            X=x+.018*s
            rod('Cable clamp',(X,-.186,z),(X,-.186,z+.0038),.0095,k['brass'] if j==1 else k['rubber'],root,N=22)
        # Layered arc shield and creepage clearances between phases.
        x=s*.167
        box('Mica divider',(x,-.074,0),(.012,.142,.838),k['insulating'],.0024,root)
        for i in range(16):
            z=-.276+i*.037
            box('Arc chute',(x-s*.006,-.06,z),(.021,.13,.006),k['ceramic'],.0016,root)
    for q in (1,-1):
        # Laminated contact shoes, hot leads and bus link. Their closed
        # shape stays visible as the solenoid draws in the charging pin.
        for i in range(6):
            y=-.053-i*.006
            box('Contact laminations',(0,y,q*.304),(.168,.0045,.137),k['burnished'] if i%2 else k['copper'],.001,root)
        for s in (-1,1):
            box('Closed bridge',(s*.044,-.109,.333*q),(.067,.048,.16),k['brass'],.005,root)
            fastener((s*.044,-.133,q*.351),.0126,k['warm'],k['rubber'],root,.23,True)
            fastener((s*.044,-.133,q*.278),.0091,k['frame'],k['rubber'],root,.53,True)

def actuator(root,k,i):
    z0=-.191; z1=-.040; y=-.181
    rod('Bakelite former',(0,y,z0),(0,y,z1),.051,k['insulating'],root,64)
    spring('Varnished copper winding',(0,y,z0+.002),(0,y,z1-.002),.053,.00205,35,k['winding'],root,34)
    # Stacked pole laminations and iron caps held by two through-rods.
    for zz in (z0-.011,z1+.011):
        box('Magnet shoe',(0,y+.044,zz),(.201,.222,.024),k['vane'],.006,root)
        for j in (-1,1):
            fastener((j*.077,y-.067,zz),.0068,k['alloy'],k['black'],root,angle=j*.234)
            box('Cap keeper',(0,y-.068,zz+.007*j),(.11,.006,.0026),k['etched'],.001,root)
    for s in (-1,1):
        x=s*.079
        rod('Stator tie',(x,y,z0),(x,y,z1),.0106,k['etched'],root,N=28)
        for j in range(4):
            rod('Brass shoulder',(x,y,z0+.009*j),(x,y,z0+.009*j+.0042),.0124,k['brass'],root,N=28,lip=.0006)
        rod('Anti-tilt shaft',(x,y,z1+.023),(x,y,.241),.0119,k['chrome'],root,40)
        rod('Travelling spring seat',(x,y,z1+.023),(x,y,-.01),.025,k['gold'],root,40,lip=.0011)
        rod('Insulating shoulder',(x,y,.198),(x,y,.224),.020,k['insulating'],root,N=48,lip=.0015)
        rod('Stop bolt',(x,y,.216),(x,y,.238),.0132,k['warm'],root,N=6)
    turn('Centre guide',(0,y,-.016),(0,0,1),[(0,.046),(.004,.046),(.007,.038),(.012,.036),(.017,.030)],k['alloy'],48,root)
    # Pitch compresses under load while the wire gauge remains constant.
    anchor=empty('Return spring anchors',(0,y,-.010),root)
    coils=[]
    for s in (-1,1):
        helix=spring('Return spring',(.079*s,0.,0.),(.079*s,0.,.123),.0202,.00284,9,k['chrome'],anchor)
        helix.shape_key_add(name='Relaxed')
        compressed=helix.shape_key_add(name='Cocked')
        compressed.slider_max=1.08
        for pt in compressed.data:
            pt.co.z *= (.123-.064)/.123
        coils.append(compressed)
    yoke=empty('Cocking yoke',(0,y,.142),root)
    rod('Charging pin',(0,0,-.15),(0,0,.031),.0271,k['chrome'],yoke,48,lip=.0023)
    for j in range(5):
        z=-.093+j*.0116
        rod('Annular groove',(0,0,z),(0,0,z+.0032),.0274,k['insulating'],yoke,N=48)
    box('Drop plate',(0,0,0),(.221,.091,.045),k['etched'],.006,yoke)
    for s in (-1,1):
        rod('Linear bearing',(.079*s,0,-.029),(.079*s,0,.028),.026,k['gold'],yoke,48,lip=.0018)
        fastener((s*.084,-.046,0),.011,k['chrome'],k['rubber'],yoke,.43*s,True)
    torque_mark(yoke,(-1,1,1)[i],(3,1,5)[i],k['paint'])
    box('Indicator escutcheon',(0,-.044,0),(.123,.036,.064),k['patina'],.005,yoke)
    for s in (-1,1):
        fastener((s*.048,-.062,0),.0051,k['alloy'],k['black'],yoke,.77*s)
        edge_nicks(s*.049,-.0621,0,.025,.06,k['alloy'],11,941+3*i+s,yoke)
    bulb=pilot((0,-.062,0),k,yoke,i)
    spill=point('Arm light • '+str(i),(0,-.121,0),.001,'ff200a',.042)
    spill.parent=yoke;spill.visible_glossy=False
    # Telescoping upper links and two large castellated guide nuts.
    for s in (-1,1):
        x=s*.044
        rod('Top plug',(x,0,.019),(x,0,.113),.0152,k['brass'],yoke,44,lip=.002)
        rod('Pin guide',(x,y,.187),(x,y,.334),.0214,k['vane'],root,44,lip=.002)
        rod('Gland',(x,y,.18),(x,y,.207),.0253,k['chrome'],root,6)
        for j in range(9):
            z=.21+.0099*j
            rod('Cooling collar',(x,y,z),(x,y,z+.0059),.0281,k['insulating'],root,32,lip=.0013)
    # The fixed bridge, with physical identification plate.
    box('Bridge bar',(0,-.151,.225),(.201,.179,.032),k['vane'],.004,root)
    box('Switch plate',(0,-.249,.226),(.248,.019,.065),k['frame'],.004,root)
    for s in (-1,1):
        fastener((s*.113,-.2588,.226),.0041,k['warm'],k['black'],root,s*.75)
    if i==1:
        letter('POWER GRID',(0,-.259,.226),.193,.026,k['label'],root,tracking=1.11)
    else:
        for s in (-1,1):
            for j in range(4):
                dx=s*(.033+j*.017)
                z=.225
                web('Danger stripe',[(dx-.009,-.259,z-.015),(dx+.001,-.259,z-.015),
                    (dx+.011,-.259,z+.015),(dx+.001,-.259,z+.015)],[(0,1,2,3)],k['orange'],root)
        z=.226
        web('Hazard triangle',[(-.018,-.259,z-.015),(.018,-.259,z-.015),(0,-.259,z+.017)],[(0,1,2)],k['orange'],root)
        letter('!',(0,-.2595,z-.004),.0058,.016,k['black'],root)
    scratches(0,-.2593,.225,.19,.047,k['etched'],root,931+i,86)
    return yoke,coils,bulb,spill

def setup_grid():
    k=kit()
    k.update({
        'ceramic':metal('Glazed porcelain • cream','b3af98',.234,.06,.68,coat=.53),
        'insulating':metal('Bakelite','3d2421',.29,.046,.88,coat=.4),
        'winding':metal('Enamel copper winding','c96836',.285,.756,.63,1,coat=.218),
        'copper':metal('Hard-drawn copper','b85c32',.36,.798,.92,1),
        'burnished':metal('Oxide copper','75392a',.411,.56,1.,1),
        'brass':metal('Forged brass','ac7e50',.33,.73,.96,-1),
        'paint':metal('Torque mark','ecac51',.531,.13,.62)
    })
    box('Switchroom wall',(0,.32,HEIGHT),(6,.4,3.5),k['frame'])
    box('Switchroom ladder',(0,.123,HEIGHT),(2.6,.085,.88),k['black'])
    phase=[]
    for i in range(3):
        x=(i-1)*PITCH
        base=empty('Pole '+str(i+1),(x,0.,HEIGHT))
        contacts(base,k)
        phase.append(actuator(base,k,i))
    for s in (-1,1):
        for i in range(6):
            x=s*(.604+.067*i)
            y=-.11-.025*i
            rod('Feed',(x,y,.06),(x,y,2.8),.021,k['patina'] if i in (1,3) else k['rubber'],N=24)
            for zz in (HEIGHT-.3,HEIGHT+.24):
                rod('Coupling',(x,y,zz-.066),(x,y,zz+.044),.027,k['brass'],N=8)
                rod('Packing',(x,y,zz),(x,y,zz+.056),.0285,k['vane'],N=32)
        # Gold-bronze edges and two black rails across the insulated runs.
        for j in range(2):
            z=HEIGHT+s*(.455+.039*j)
            box('Transverse rail',(0,-.151,z),(1.732,.136,.034),k['vane'],.004)
            box('Rolled edge',(0,-.216,z-.008),(1.721,.018,.013),k['alloy'],.0021)
    area('High window',(-1.01,-.75,2.361),(0,-.154,1.5),14.28,'aad5ff',(.74,.16))
    area('Copper edge',(.672,-.562,1.24),(0,-.127,1.419),4.26,'ffae67',(.085,.783))
    area('Glass return',(-.702,-.28,1.486),(0,-.092,1.45),1.96,'d3e3fc',(.048,.39))
    area('Overhead work lamp',(-.027,-.282,1.874),(.04,-.213,1.29),2.43,'ffc17b',(.872,.079))
    area('Blue return',(.34,-1.743,1.38),(-.03,-.073,1.462),3.54,'94c9fc',(.414,.937))
    safety=area('Shuttered alarm',(-.742,-1.06,1.628),(0,-.12,1.52),1.12,'ff2706',(.1,.335))
    return phase,safety

def camera_grid(shot,frame,cam,rig):
    phase,safety=rig
    t=(frame-1)/71.
    q=t*.79+.21*ease(t)
    for i,(yoke,coils,bulb,spill) in enumerate(phase):
        start=(9,27,45)[i]
        elapsed=max(0,frame-start)
        x=min(1.,elapsed/10.)
        # Acceleration under the drive coil and a small, damped stop.
        stroke=1.-math.cos(1.414*x)
        stroke/=1.-math.cos(1.414)
        k1=max(0.,elapsed-10)
        stroke+=.082*math.sin(k1*1.42)*math.exp(-k1*.44)
        travel=stroke*.064
        yoke.location[2]=.142-travel
        for spring_key in coils:spring_key.value=stroke
        armed=window(frame,start+6,start+9)
        bulb.default_value=.078+armed*(3.48+.46*math.sin(.416*frame+i))
        spill.data.energy=.003+armed*.45
    safety.data.energy=1.12+13.2*max(0,math.cos(t*tau-4.97))**4
    cam.location=(-1.23+2.24*q,-1.07-.334*math.sin(q*math.pi)-.29*q,1.196+.49*q)
    aim(cam,(-.199+.323*q,-.189,1.503+.021*q))
    cam.data.lens=40.5+4.4*q
    focus=Vector((PITCH*(-1+window(frame,6,32)+window(frame,32,57)),-.214,1.52))
    cam.data.dof.focus_distance=(focus-cam.location).dot(cam.rotation_euler.to_matrix()@Vector((0,0,-1)))
    cam.data.dof.aperture_fstop=3.71
