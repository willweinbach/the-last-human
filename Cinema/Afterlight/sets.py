"""Practical miniature and full-scale sets for the matched futures.
+x is camera-right, +y upstage. Linear colour, metres, 24 frames per second.
"""
from math import pi, sin, cos, sqrt, radians, exp
from pathlib import Path
from random import Random
import bpy
from mathutils import Vector, Matrix
from photography import light, key, smooth, camera, surface
from crane import crane

ASSETS=Path(__file__).resolve().parents[1]/'work/afterlight/assets'
V=Vector
TAU=pi*2


def mat(name, rgb, rough=.45, metal=0, shine=0, wear=None, coat=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    n=m.node_tree.nodes.get('Principled BSDF')
    for socket,value in [('Base Color',(*rgb,1)),('Metallic',metal),('Roughness',rough),
                         ('Coat Weight',coat),('Coat Roughness',.18),
                         ('Emission Color',(*rgb,1)),('Emission Strength',shine)]:
        n.inputs[socket].default_value=value
    m.diffuse_color=(*rgb,1)
    if wear: surface(m,*wear)
    return m


def glow(m, curve):
    bs=m.node_tree.nodes.get('Principled BSDF')
    for t,e in curve: key(bs.inputs['Emission Strength'],'default_value',t,e)


def obj(label, data, p, parent=None):
    o=bpy.data.objects.new(label,data)
    bpy.context.scene.collection.objects.link(o)
    if parent: o.parent=parent
    o.location=p
    return o


def mesh(name,verts,faces,m,p=(0,0,0),parent=None,edge=0):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    if m: data.materials.append(m)
    o=obj(name,data,p,parent)
    if edge:
        b=o.modifiers.new('Rolled corners','BEVEL')
        b.width=edge; b.segments=3
        b.harden_normals=True
        o.modifiers.new('Face weighted','WEIGHTED_NORMAL')
    return o


def box(name,p,d,m,edge=0,parent=None,rot=(0,0,0)):
    a,b,c=(v/2 for v in d)
    o=mesh(name,[(-a,-b,-c),(a,-b,-c),(a,b,-c),(-a,b,-c),(-a,-b,c),(a,-b,c),(a,b,c),(-a,b,c)],
           [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,p,parent,edge)
    o.rotation_euler=rot
    return o


def lathe(name,p,profile,m,n=48,parent=None,axis=(0,0,1),caps=True):
    verts=[(r*cos(TAU*i/n),r*sin(TAU*i/n),z) for z,r in profile for i in range(n)]
    faces=[]
    for k in range(len(profile)-1):
        for i in range(n):
            a=k*n+i; b=k*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    if caps: faces.extend([list(range(n))[::-1],list(range(len(verts)-n,len(verts)))])
    o=mesh(name,verts,faces,m,p,parent)
    for i,f in enumerate(o.data.polygons):
        f.use_smooth=i<n*(len(profile)-1)
    o.rotation_mode='QUATERNION'
    o.rotation_quaternion=V(axis).to_track_quat('Z','Y')
    return o


def tube(name,a,b,r,m,parent=None,n=24,bevel=0,r2=None):
    v=V(b)-V(a); h=v.length; q=r if r2 is None else r2
    if bevel:
        e=min(bevel,h*.42,r*.49,q*.49)
        loop=[(0,r-e),(.3*e,r-.28*e),(e,r),(h-e,q),(h-.3*e,q-.28*e),(h,q-e)]
    else: loop=[(0,r),(h,q)]
    return lathe(name,a,loop,m,n,parent,v)


def oval(name,p,d,m,parent=None,n=24):
    profile=[(d[2]*sin(pi*(i/n-.5)),max(.000001,d[0]*cos(pi*(i/n-.5)))) for i in range(n+1)]
    o=lathe(name,p,profile,m,n*2,parent)
    o.scale.y=d[1]/d[0]
    return o


def wire(name,pts,r,m,parent=None,poly=False):
    data=bpy.data.curves.new(name,'CURVE')
    data.dimensions='3D'; data.bevel_depth=r; data.bevel_resolution=2
    data.resolution_u=10
    sp=data.splines.new('POLY' if poly else 'BEZIER')
    if poly:
        sp.points.add(len(pts)-1)
        for v,p in zip(sp.points,pts): v.co=(*p,1)
    else:
        sp.bezier_points.add(len(pts)-1)
        for v,p in zip(sp.bezier_points,pts):
            v.co=p; v.handle_left_type='AUTO'; v.handle_right_type='AUTO'
    data.materials.append(m)
    return obj(name,data,(0,0,0),parent)


def typeface(name,p,body,size,m,parent=None,font='DIN Alternate Bold',spacing=1.08):
    d=bpy.data.curves.new(name,'FONT')
    d.body=body; d.size=size; d.space_character=spacing
    d.align_x='CENTER'; d.align_y='CENTER'
    d.extrude=min(.00009,size*.00081)
    d.resolution_u=8
    path=Path('/System/Library/Fonts/Supplemental')/(font+'.ttf')
    d.font=bpy.data.fonts.load(str(path),check_existing=True)
    d.materials.append(m)
    o=obj(name,d,p,parent);o.rotation_euler.x=pi/2
    return o


def glass(name,amount=.10):
    # Thin anti-reflective coatings, shadow rays continue straight through.
    m=mat(name,(.65,.81,.87),.13,.76)
    t=m.node_tree; nodes=t.nodes
    a=nodes.get('Principled BSDF')
    b=nodes.new('ShaderNodeBsdfTransparent')
    mix=nodes.new('ShaderNodeMixShader')
    mix.inputs[0].default_value=amount
    t.links.new(b.outputs[0],mix.inputs[1])
    t.links.new(a.outputs[0],mix.inputs[2])
    t.links.new(mix.outputs[0],nodes.get('Material Output').inputs[0])
    surface(m,93,.00002,.19)
    return m


def studio(s,power,color):
    s.world=bpy.data.worlds.new('Sky return')
    s.world.use_nodes=True
    sky=s.world.node_tree.nodes.get('Background')
    sky.inputs['Color'].default_value=(*color,1)
    sky.inputs['Strength'].default_value=power


def voltmeter(s,good):
    studio(s,.081,(.32,.49,.77))
    s.view_settings.exposure=-.89
    metal=mat('Stamped blued steel',(.037,.058,.07),.31,.78,wear=(96,.00048,.39,4),coat=.26)
    nickel=mat('Nickel with brush marks',(.44,.46,.45),.235,.87,wear=(141,.000033,.32,7))
    paint=mat('Duck egg enamel',(.37,.44,.39),.36,.1,wear=(135,.00011,.31),coat=.26)
    rubber=mat('Unpolished bakelite',(.009,.011,.014),.39,.03,wear=(615,.0001,.37))
    cream=mat('Dial • rag stock',(.69,.609,.45),.49,wear=(530,.00023,.58))
    copper=mat('Exposed phosphor bronze',(.54,.23,.072),.315,.79,wear=(116,.00005,.25,4))
    ink=mat('Screen ink',(.008,.01,.013),.4)
    red=mat('Needle lacquer',(.79,.028,.009),.22,.24,coat=.48)
    mint=mat('Bus clear',(.018,.76,.355),.28,.18,0,coat=.41)
    danger=mat('Bus trip',(.92,.021,.006),.2,.22,0,coat=.52)
    honey=mat('Armed',(.99,.32,.014),.25,.14,2,coat=.5)
    box('Substation panel',(0,.05,.01),(.9,.046,.63),paint,.003)
    for x in [-.283,.0,.283]:
        box('Shroud',(x,.008,.016),(.273,.057,.218),metal,.011)
        box('Black compression gasket',(x,-.022,.04),(.242,.016,.141),rubber,.007)
        box('Face',(x,-.03041,.04),(.227,.003,.126),cream,.002)
        for i in (-1,1):
            for j in (-1,1):
                a,b=x+i*.122,.017+j*.094
                tube('Counterbore',(a,-.02,b),(a,-.023,b),.0065,rubber)
                tube('Captive screw',(a,-.023,b),(a,-.026,b),.0047,nickel,n=32,bevel=.0012)
                box('Slot',(a,-.0261,b),(.0068,.0001,.00084),rubber,.00003,rot=(0,i*1.1+j*.92,0))
    # Seal all three glasses into a stepped bezel. Leave clearance between
    # the paper, the needle and the pane so the moving shadow reads in close-up.
    silica=glass('Slightly smoked optical glass',.088)
    for panel in (-1,0,1):
        origin=.283*panel
        for edge in (-1,1):
            for inset,y,t,d,m in [(.003,-.037,.009,.022,metal),
                                  (.002,-.048,.005,.006,nickel),(.0002,-.05,.0036,.005,rubber)]:
                box('Side stile',(origin+(.114+inset)*edge,y,.042),(t,d,.126+2*inset),m,.0013)
                box('Compression rail',(origin,y,.042+edge*(.0609+inset)),(.23+2*inset,d,t),m,.0013)
        box('Protective glass',(origin,-.049,.042),(.23,.00081,.121),silica,.00036)
        if not panel:continue
        number='kV' if panel<0 else 'A'
        label='FEEDER VOLTAGE' if panel<0 else 'STATION LOAD'
        typeface('Line identifier',(origin,-.03218,.023),label,.0128,ink)
        typeface('Units',(origin,-.03218,-.005),number,.014,ink)
        for i in range(41):
            a=(i-20)*.032
            d=.0049 if i%5 else .0103
            box('Bus scale',(origin+sin(a)*(.154-d/2),-.03217,-.068+cos(a)*(.154-d/2)),
                (.00054 if i%5 else .00112,.00021,d),ink,rot=(0,a,0))
            if i%10==0:
                typeface('Bus division',(origin+sin(a)*.133,-.03218,-.068+cos(a)*.133),
                         str(i*(4 if panel<0 else 25)),.011,ink)
        wire('Overload',[(origin+sin(i*.032)*.158,-.03218,-.068+cos(i*.032)*.158)
                         for i in range(14,21)],.00114,red,poly=True)
        body=obj('Field movement',None,(origin,-.035,-.068))
        box('Pointer',(0,0,.101),(.0013,.00102,.114),ink,.0002,body)
        box('Tip',(0,0,.151),(.00146,.00117,.016),red,.0002,body)
        for f in range(-1,83,2):
            idle=(.36 if panel<0 else .061)+.018*cos(f*.43+panel)
            shift=.016*exp(-max(0,f-27)*.124)*cos((f-27)*.591)
            a=idle+shift if good else idle-(idle+.65)*smooth((f-25-panel*3)/12)
            key(body,'rotation_euler',f,(0,a,0))
        for edge in (-1,1):
            x=origin+edge*.099
            tube('Gauge rivet',(x,-.032,-.002),(x,-.033,-.002),.0032,copper,bevel=.00054)
            typeface('Calibration stamp',(origin+edge*.074,-.03218,-.004),
                     '50 / 60 Hz' if edge<0 else ('AC    '+number),.0069,ink)
            for row in range(6):
                box('Coil vent',(origin+edge*.084,-.0218,-.044-row*.0045),(.036,.003,.0023),rubber,.0006)
        tube('Zero adjust',(origin,-.022,-.055),(origin,-.033,-.055),.022,metal,bevel=.004)
        tube('Screw',(origin,-.033,-.055),(origin,-.036,-.055),.0141,nickel,bevel=.0016)
        box('Fine adjustment',(origin,-.0365,-.055),(.022,.0013,.0024),ink,.0005,rot=(0,.58,0))
    for i in range(61):
        a=(i-30)*.0215
        z=-.068
        r=.154
        for dy,dx in [(.004 if i%5 else .011,.00052 if i%5 else .00123)]:
            box('Graduation',(sin(a)*(r-dy/2),-.03213,z+cos(a)*(r-dy/2)),(dx,.0002,dy),ink,0,rot=(0,a,0))
        if i%10==0:
            typeface('Frequency',(sin(a)*.133,-.03214,z+cos(a)*.133),str(30+i),.013,ink)
    for start,end,col in [(-30,-3,red),(-2,2,mint),(3,30,red)]:
        wire('Tolerance',[(.157*sin(i*.0215),-.0323,-.068+.157*cos(i*.0215)) for i in range(start,end+1)],.00084,col,poly=True)
    typeface('Meter function',(0,-.03221,.026),'GRID FREQUENCY',.0128,ink,spacing=1.15)
    typeface('Hertz',(-.082,-.03221,-.005),'Hz',.016,ink)
    typeface('Tag',(.074,-.03221,-.005),'K07  /  041',.0071,ink)
    # The brass registration pin, instrument seal and test number catch
    # reflections at the end of the dolly.
    for sign in (-1,1):
        x=sign*.101
        tube('Brass registration pin',(x,-.032,.001),(x,-.033,.001),.0032,copper,bevel=.00054)
        box('Screwdriver cut',(x,-.033,.001),(.004,.0003,.00051),ink,rot=(0,.58,0))
    typeface('Service mark',(-.079,-.03218,.011),'CLASS 0.5',.0051,ink)
    typeface('Stamp',(.079,-.03218,.011),'TESTED   07',.0051,ink)
    for i in range(120):
        box('Chassis vent',(i%2*.29-.145,-.023,.105-(i//2)*.003),(.016,.002,.0008),rubber)
    hand=obj('Ballistic movement',None,(0,-.035,-.068))
    box('Needle',(0,0,.103),(.00145,.00102,.118),red,.00031,hand)
    box('Counterweight',(0,0,.061),(.0039,.0012,.029),ink,.00041,hand)
    # The zero-set screw mounts to the lower rail, on the observer's side.
    box('Escutcheon',(0,-.0534,-.023),(.103,.0104,.025),rubber,.0038)
    for r,y,m in [(.014,-.043,nickel),(.012,-.044,metal),(.007,-.045,copper)]:
        tube('Jewel',(0,y-.0151,-.024),(0,y-.0171,-.024),r,m,n=56,bevel=.00066)
    for edge in (-1,1):
        # Hard stops on the frame, separate from the painted scale.
        stop=edge*.69
        x=.147*sin(stop)
        z=-.068+.147*cos(stop)
        tube('Stop',(x,-.0321,z),(x,-.0381,z),.00139,metal,bevel=.00038)
        tube('Stop cap',(x,-.0381,z),(x,-.03861,z),.00116,nickel,bevel=.00018)
    # A restrained reflection of the high workshop windows in the glass.
    sliver=mat('Transom',(.359,.59,.763),.5,0,1.12)
    for j in range(4):
        o=box('Strip reflection',(.135+.097*j,-.714,.164-.023*j),(.087,.007,.123),sliver,
              rot=(.08,.231,.1))
        o.visible_camera=False
        o.visible_shadow=False
        o.visible_diffuse=False
    for sign in (-1,1):
        for i in range(9):
            box('Machine knurl',(sign*(.116+.001*i),-.026,-.061),(.00045,.001,.019),metal)
    # Three genuine back-lit indicators, etched type and an embossed rim.
    for i,(label,colour) in enumerate([('TRIPPED',danger),('ARMED',honey),('ONLINE',mint)]):
        x=(i-1)*.074
        box('Metal reveal',(x,-.024,-.061),(.072,.01,.034),nickel,.0029)
        box('Grommet',(x,-.03,-.061),(.070,.006,.032),rubber,.0027)
        box('Frosted legend',(x,-.034,-.061),(.064,.004,.025),colour,.0017)
        typeface(label,(x,-.0362,-.061),label,.0125,ink)
    glow(honey,[(1,2.9),(23,3.9),(25,.03)])
    glow(danger,[(1,0),(25,0),(27,0 if good else 4.9),(32,0 if good else 3.15)])
    glow(mint,[(1,0),(29,0),(33,3 if good else 0)])
    for f in range(-1,81):
        t=f-25
        a=.013*sin(.66*f)+.022*sin(.316*f)-.0029*f
        if t>=0:
            a=(-.09*exp(-t*.155)*cos(t*.365) if good else
               -.082-.584*smooth(t/13)+(.08*exp(-max(0,t-13)*.19)*abs(sin(.59*(t-13))) if t>13 else 0))
        key(hand,'rotation_euler',f,(0,a,0))
    rng=Random(41)
    for i in range(95):
        x,z=rng.uniform(-.113,.113),rng.uniform(-.017,.101)
        if i%9:
            oval('Settled dust',(x,-.04947,z),(rng.uniform(.000038,.00021),.000058,.000089),cream,n=5)
        else:
            wire('Sleek',[(x,-.04945,z),(x+.002,-.04945,z+.001),(x+.005,-.04946,z+.0027)],.000014,nickel)
    task=light(s,'Meter hood',(-.018,-.104,.165),(0,-.02,.03),1.59,(1,.76,.48),.2,.022)
    glowlight=light(s,'Relay return',(-.134,-.122,-.113),(-.065,-.02,-.038),0,(.35,1,.65) if good else (1,.028,.006),.093,.025)
    for t,a in [(1,0),(26,0),(29,.24),(42,.094)]: key(glowlight,'energy',t,a)
    if not good:
        for t,a in [(1,1.59),(32,1.53),(35,.27),(38,.81),(40,.13),(74,.064)]: key(task,'energy',t,a)
    light(s,'Window',(.35,-.21,.09),(0,-.03,.03),1.26,(.38,.63,1),.052,.35)
    camera(s,[(0,(-.115,-.389,.095),(-.019,-.035,.053),(0,-.036,.043)),
              (36,(-.035,-.723,.065),(0,-.036,.009),(0,-.036,.039)),
              (80,(.132,-.924,-.032),(.019 if good else -.019,-.034,.007),(0,-.036,-.043))],7.4,64)


def build(name,stage,start,length):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene
    s.name=name
    s.render.engine='CYCLES'
    s.render.resolution_x=4096; s.render.resolution_y=2160
    s.render.resolution_percentage=100
    s.render.fps=24
    s.render.use_motion_blur=True
    s.render.motion_blur_shutter=.39
    s.view_settings.view_transform='AgX'
    s.view_settings.look='AgX - Medium High Contrast'
    s.cycles.max_bounces=6
    s.cycles.diffuse_bounces=2; s.cycles.glossy_bounces=3
    s.cycles.transparent_max_bounces=10
    s.cycles.transmission_bounces=4
    s.cycles.caustics_reflective=False
    s.cycles.caustics_refractive=False
    s.cycles.sample_clamp_indirect=4.2
    s.cycles.seed=641
    good=name.startswith('on-')
    if stage=='meter':
        voltmeter(s,good)
    elif stage=="orbit":
        from limb import orbit
        orbit(s,good)
    else:
        from city import garden
        garden(s,stage,good)
    return s
