"""Small, real-world details for the Kestrel training workbench.

Positions in each stage are kept in the local scale of its central object.
All bevels, electrical connections, fasteners and light guides are physical.
"""
import math as math
from math import cos, sin, tau, pi, radians, sqrt, atan2, exp
from mathutils import Matrix, Vector, Quaternion
import bpy

SCENE = None
CAMERA = None
CACHE = {}
ZERO = (0., 0., 0.)
X = (1., 0., 0.)
Y = (0., 1., 0.)
Z = (0., 0., 1.)
ALONG_X = (0., pi/2, 0.)
ALONG_Y = (-pi/2, 0., 0.)
WARM = (1., .58, .27)
ICE = (.65, .8, 1.)
HOT = (1., .32, .038)


def saturate(x):
    return max(0., min(1., x))


def ease(a, b, t):
    z = saturate((t-a)/(b-a))
    return z*z*(3.-2.*z)


def mix(a, b, f):
    return a*(1.-f)+b*f


def pose(ob, loc=ZERO, rot=ZERO, parent=None):
    SCENE.collection.objects.link(ob)
    ob.parent = parent
    ob.location = loc
    if isinstance(rot, Quaternion):
        ob.rotation_mode = 'QUATERNION'
        ob.rotation_quaternion = rot
    else:
        ob.rotation_euler = rot
    return ob


def empty(name, loc=ZERO, rot=ZERO, parent=None):
    return pose(bpy.data.objects.new(name, None), loc, rot, parent)


def key(target, attr, value, frame):
    setattr(target, attr, value)
    target.keyframe_insert(data_path=attr, frame=frame)


def key_value(socket, value, frame):
    key(socket, 'default_value', value, frame)


def aim(loc, target, lens, fstop, frame, focus=None, tilt=0., ratio=1.22):
    direction = Vector(target)-Vector(loc)
    q = direction.to_track_quat('-Z', 'Y') @ Quaternion(Z, radians(tilt))
    if frame > -2 and q.dot(CAMERA.rotation_quaternion) < 0:
        q.negate()
    key(CAMERA,'location',loc,frame)
    key(CAMERA,'rotation_quaternion',q,frame)
    key(CAMERA.data,'lens',lens,frame)
    dof = CAMERA.data.dof
    dof.aperture_ratio = ratio
    key(dof,'aperture_fstop',fstop,frame)
    if focus is None:
        distance = direction.length
    elif isinstance(focus,(float,int)):
        distance = focus
    else:
        distance = direction.normalized().dot(Vector(focus)-Vector(loc))
    key(dof,'focus_distance',distance,frame)


def studio(opts, ev=0., sky=(.06,.075,.1), ambient=.20):
    global SCENE, CAMERA, CACHE
    CACHE = {}
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = SCENE = bpy.context.scene
    r = scene.render
    r.threads_mode = 'FIXED'
    r.threads = opts.threads
    r.fps = 24
    r.fps_base = 1.
    r.use_persistent_data = True
    r.resolution_x = opts.width
    r.resolution_y = round(opts.width*1080/2048)
    r.resolution_percentage = 100
    r.image_settings.file_format='PNG'
    r.image_settings.color_mode='RGB'
    r.image_settings.color_depth='16'
    r.image_settings.compression=12
    r.engine='CYCLES'
    r.use_motion_blur = opts.motion > 0
    r.motion_blur_shutter = opts.motion
    scene.frame_start=1
    scene.frame_end=64
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure=ev
    scene.world=bpy.data.worlds.new('Ambient light of the workshop')
    env=scene.world.node_tree.nodes.get('Background')
    env.inputs['Color'].default_value=(*sky,1.)
    env.inputs['Strength'].default_value=ambient
    c=scene.cycles
    if opts.gpu:
        p=bpy.context.preferences.addons['cycles'].preferences
        p.compute_device_type='METAL'
        p.get_devices()
        for device in p.devices:
            device.use=device.type=='METAL'
        assert any(d.use for d in p.devices), 'No Metal device available.'
        c.device='GPU'
    else:
        c.device='CPU'
    c.samples=opts.samples
    c.adaptive_min_samples=min(12,max(2,opts.samples//3))
    c.adaptive_threshold=max(.035,min(.18,2.1/opts.samples))
    c.use_adaptive_sampling=True
    c.use_denoising=True
    c.denoising_use_gpu=opts.gpu
    c.denoising_quality='HIGH' if opts.samples>=16 else 'BALANCED'
    c.denoising_prefilter='ACCURATE' if opts.samples>=16 else 'FAST'
    c.use_animated_seed=False
    c.max_bounces=5
    c.diffuse_bounces=2
    c.glossy_bounces=3
    c.transmission_bounces=4
    c.transparent_max_bounces=6
    c.caustics_refractive=False
    c.caustics_reflective=False
    c.sample_clamp_indirect=4.
    c.blur_glossy=.8
    data=bpy.data.cameras.new('Close focus • 35 mm gate')
    CAMERA = scene.camera = pose(bpy.data.objects.new('Dolly',data))
    CAMERA.rotation_mode = 'QUATERNION'
    data.sensor_fit='HORIZONTAL'
    data.sensor_width=36.
    data.clip_start=.002
    data.clip_end=240.
    data.dof.use_dof=True
    data.dof.aperture_blades=9
    data.dof.aperture_rotation=.196
    return scene


def finish(name, color, metal=0., rough=.36, texture=0., grain=None, coat=0., emission=None, emit=0., glass=0., ior=1.48):
    """Linear reflectance and roughness; grain gives frequency per local axis."""
    mat=bpy.data.materials.new(name)
    bsdf=mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value=(*color,1.)
    bsdf.inputs['Metallic'].default_value=metal
    bsdf.inputs['Roughness'].default_value=rough
    bsdf.inputs['Coat Weight'].default_value=coat
    bsdf.inputs['Coat Roughness'].default_value=.19
    bsdf.inputs['Transmission Weight'].default_value=glass
    bsdf.inputs['IOR'].default_value=ior
    if emission is not None:
        bsdf.inputs['Emission Color'].default_value=(*emission,1.)
        bsdf.inputs['Emission Strength'].default_value=emit
    if not texture:
        return mat
    nodes=mat.node_tree.nodes
    links=mat.node_tree.links
    uv=nodes.new('ShaderNodeTexCoord').outputs['Object']
    dust=nodes.new('ShaderNodeTexNoise')
    dust.inputs['Scale'].default_value=8.4
    dust.inputs['Detail'].default_value=3.
    dust.inputs['Roughness'].default_value=.67
    links.new(uv,dust.inputs['Vector'])
    fine=nodes.new('ShaderNodeTexNoise')
    fine.inputs['Scale'].default_value=1.
    fine.inputs['Detail'].default_value=1.2
    fine.inputs['Roughness'].default_value=.55
    vector=nodes.new('ShaderNodeVectorMath')
    vector.operation='MULTIPLY'
    vector.inputs[1].default_value=grain or (230.,230.,230.)
    links.new(uv,vector.inputs[0])
    links.new(vector.outputs[0],fine.inputs['Vector'])
    both=nodes.new('ShaderNodeMath')
    both.operation='ADD'
    links.new(dust.outputs['Fac'],both.inputs[0])
    links.new(fine.outputs['Fac'],both.inputs[1])
    value=nodes.new('ShaderNodeMapRange')
    value.inputs['From Min'].default_value=.43
    value.inputs['From Max'].default_value=1.61
    value.inputs['To Min'].default_value=max(.06,rough-texture*.65)
    value.inputs['To Max'].default_value=rough+texture*.88
    links.new(both.outputs[0],value.inputs['Value'])
    links.new(value.outputs['Result'],bsdf.inputs['Roughness'])
    bump=nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=min(.45,texture*.85)
    bump.inputs['Distance'].default_value=.0042
    links.new(fine.outputs['Fac'],bump.inputs['Height'])
    links.new(bump.outputs[0],bsdf.inputs['Normal'])
    return mat


def diode(name,color=HOT,intensity=2.,diffuse=(.64,.23,.052)):
    mat=finish(name,diffuse,metal=.14,rough=.22,coat=.27,emission=color,emit=intensity)
    return mat,mat.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength']


def metals():
    global steel, nickel, foil, copper, bronze, black, rubber, soot, ink, porcelain, grey, shell, graphite, dots, dark
    nickel = finish('Satin nickel',(.56,.53,.45),.96,.26,.145,(7.,370.,310.))
    steel = finish('Machined steel',(.43,.49,.52),.98,.245,.135,(42.,57.,280.))
    foil = finish('Vacuum deposited gold',(.96,.59,.19),.95,.255,.135)
    copper = finish('Copper magnet wire',(.68,.23,.092),.95,.234,.11,coat=.19)
    bronze = finish('Bronze casting',(.35,.174,.064),.86,.335,.15)
    black = finish('Black oxide',(.052,.06,.072),.73,.315,.163)
    rubber = finish('Woven elastomer',(.019,.022,.026),.04,.51,.14)
    soot = finish('Nonreflective interior',(.003,.004,.006),.0,.71)
    ink = finish('Cable jacket',(.022,.023,.027),.07,.39,.128,coat=.17)
    porcelain = finish('Alumina',(.68,.66,.595),.08,.31,.09,coat=.08)
    grey = finish('Grey enamel',(.22,.24,.25),.55,.42,.143)
    shell = finish('Graphite casting',(.066,.07,.081),.54,.42,.196)
    graphite = finish('Graphite anodized',(.109,.124,.14),.86,.28,.148,(7.,250.,32.))
    dots = finish('Lacquer mark',(.87,.68,.42),.11,.46)
    dark = finish('Unused lamp',(.079,.019,.004),.25,.25,coat=.38)


def light(name,loc,at,color,power,width,height=0.,tilt=0.,parent=None):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=power
    data.color=color
    data.shape='RECTANGLE' if height else 'DISK'
    data.size=width
    if height:
        data.size_y=height
    q=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y') @ Quaternion(Z,radians(tilt))
    return pose(bpy.data.objects.new(name,data),loc,q,parent)


def shape(name, mat, v, f, smooth=False):
    data=bpy.data.meshes.new(name)
    data.from_pydata(v, [], f)
    data.materials.append(mat)
    if smooth:
        data.polygons.foreach_set('use_smooth',[True]*len(f))
    data.update()
    return data


def instance(data, name, loc=ZERO, rot=ZERO, parent=None, bevel=0., segments=3):
    obj=bpy.data.objects.new(name,data)
    pose(obj,loc,rot,parent)
    if bevel>0.:
        edge=obj.modifiers.new('Edge break','BEVEL')
        edge.width=bevel
        edge.segments=segments
        edge.harden_normals=True
        edge.limit_method='ANGLE'
        smooth=obj.modifiers.new('Face weighted normals','WEIGHTED_NORMAL')
        smooth.keep_sharp=True
    return obj


def box(name, loc, size, mat, bevel=0., rot=ZERO, parent=None, segments=3):
    cache=('box',tuple(size),mat)
    if cache not in CACHE:
        x,y,z=[s*.5 for s in size]
        v=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
        f=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
        CACHE[cache]=shape(name,mat,v,f)
    return instance(CACHE[cache],name,loc,rot,parent,min(bevel,.48*min(size)),segments)


def lathe(name, loc, profile, mat, rot=ZERO, parent=None, segments=96, smooth=True, sweep=tau, start=0., close=False):
    """(Radius, height) around local Z, outer surface lower edge first."""
    cache=('turn',tuple(profile),mat,segments,smooth,sweep,start,close)
    if cache not in CACHE:
        full=abs(sweep-tau)<1e-6
        v=[]; f=[]; loops=[]
        for radius,z in profile:
            loop=[]
            if radius<.00001:
                loop=[len(v)]*(segments+(not full))
                v.append((0.,0.,z))
            else:
                for i in range(segments+(not full)):
                    phi=start+sweep*i/segments
                    loop.append(len(v));v.append((radius*cos(phi),radius*sin(phi),z))
            loops.append(loop)
        for lower,upper in zip(loops,loops[1:]+loops[:int(close)]):
            for i in range(segments):
                j=(i+1)%segments if full else i+1
                if lower[i]==lower[j]:
                    f.append((lower[i],upper[j],upper[i]))
                elif upper[i]==upper[j]:
                    f.append((lower[i],lower[j],upper[i]))
                else:
                    f.append((lower[i],lower[j],upper[j],upper[i]))
        if not full and close:
            f.extend([tuple(x[0] for x in loops),tuple(x[-1] for x in reversed(loops))])
        CACHE[cache]=shape(name,mat,v,f,smooth)
    return instance(CACHE[cache],name,loc,rot,parent)


def drum(name, loc, radius, depth, mat, edge=0., rot=ZERO, parent=None, segments=64):
    r=radius
    z=depth*.5
    edge=min(edge,z*.89,r*.4)
    if edge:
        eps=edge*.01
        profile=[(0.,-z),(r-edge-eps,-z),(r-edge,-z),(r-.3*edge,-z+.3*edge),(r,-z+edge),(r,-z+edge+eps),
                 (r,z-edge-eps),(r,z-edge),(r-.3*edge,z-.3*edge),(r-edge,z),(r-edge-eps,z),(0.,z)]
    else:
        profile=[(0.,-z),(r,-z),(r,z),(0.,z)]
    return lathe(name,loc,profile,mat,rot,parent,segments,smooth=edge>0.)


def ring(name,loc,r1,r2,depth,mat,edge=0.,rot=ZERO,parent=None,segments=112,sweep=tau,start=0.):
    h=depth*.5
    b=min(edge,(r2-r1)*.47,.91*h)
    if b>0.:
        p=[(r2-b,-h),(r2,-h+b),(r2,-h+b*1.01),(r2,h-b*1.01),(r2,h-b),(r2-b,h),(r2-b*1.01,h),
           (r1+b*1.01,h),(r1+b,h),(r1,h-b),(r1,h-b*1.01),(r1,-h+b*1.01),(r1,-h+b),(r1+b,-h)]
    else:
        p=[(r2,-h),(r2,h),(r1,h),(r1,-h)]
    return lathe(name,loc,p,mat,rot,parent,segments,smooth=b>0.,sweep=sweep,start=start,close=True)


def torus(name,loc,r,w,mat,rot=ZERO,parent=None,segments=96,sides=10):
    profile=[(r+w*cos(tau*j/sides),w*sin(tau*j/sides)) for j in range(sides)]
    return lathe(name,loc,profile,mat,rot,parent,segments,close=True)


def strands(name, paths, radius, mat, parent=None, roundness=2, caps=False):
    curve=bpy.data.curves.new(name,'CURVE')
    curve.dimensions='3D'
    curve.resolution_u=1
    curve.bevel_depth=radius
    curve.bevel_resolution=roundness
    curve.use_fill_caps=caps
    curve.materials.append(mat)
    for path in paths:
        path=list(path)
        if len(path)<2:
            continue
        spline=curve.splines.new('POLY')
        spline.points.add(len(path)-1)
        spline.points.foreach_set('co',[a for p in path for a in (*p,1.)])
    return pose(bpy.data.objects.new(name,curve),parent=parent)


def wire(name, points, radius, mat, parent=None, curve=12):
    curve_data=bpy.data.curves.new(name,'CURVE')
    curve_data.dimensions='3D'
    curve_data.resolution_u=curve
    curve_data.bevel_depth=radius
    curve_data.bevel_resolution=3
    curve_data.use_fill_caps=True
    curve_data.materials.append(mat)
    s=curve_data.splines.new('BEZIER')
    s.bezier_points.add(len(points)-1)
    for b,p in zip(s.bezier_points,points):
        b.co=p
        b.handle_left_type=b.handle_right_type='AUTO'
    return pose(bpy.data.objects.new(name,curve_data),parent=parent)


def bolt(loc, scale, parent=None, rot=ZERO, angle=.18, mat=None):
    """Socket head with a cut hex drive, a conical lead and a turned washer."""
    mount=empty('Fastener',loc,rot,parent)
    mount.scale=(scale,)*3
    ring('Seat',(0.,0.,0.),.69,1.,.09,soot,.02,parent=mount,segments=40)
    ring('Washer',(0.,0.,.031),.68,.927,.123,steel,.024,parent=mount,segments=48)
    material=mat or black
    token=('socket-head',material)
    if token not in CACHE:
        sides=48
        # Turn the round head, then broach the six walls below the face.
        outline=[(.624,-.109),(.69,-.092),(.732,-.056),(.737,-.023),
                 (.737,.206),(.731,.249),(.71,.283),(.676,.306),
                 (.632,.319),(.592,.319),(.455,.319),(.354,.319),
                 (.314,.278),(.314,.088),(.297,.066)]
        v=[]; faces=[]
        for row,(r,z) in enumerate(outline):
            for k in range(sides):
                phi=tau*k/sides
                radius=r if row<11 else r/cos((phi+pi/6)%(pi/3)-pi/6)
                v.append((radius*cos(phi),radius*sin(phi),z))
                if row:
                    a=(row-1)*sides+k
                    b=(row-1)*sides+(k+1)%sides
                    faces.append((a,b,b+sides,a+sides))
        faces.extend([tuple(reversed(range(sides))),tuple(range(len(v)-sides,len(v)))])
        data=shape('Internal hex',material,v,faces)
        data.materials.append(soot)
        data.polygons[-1].material_index=1
        data.polygons.foreach_set('use_smooth',[i<9*sides for i in range(len(faces))])
        CACHE[token]=data
    instance(CACHE[token],'Socket screw',rot=(0.,0.,angle),parent=mount)
    return mount


def radial(i,n,r,z,offset=0.):
    a=tau*i/n+offset
    return (r*cos(a),r*sin(a),z), (0.,0.,a)


class Castings:
    """Meshes with many distinct parts that always move together."""
    def __init__(self, name):
        self.name=name
        self.pieces={}

    def add(self,loc,size,mat,edge=0.):
        v,f=self.pieces.setdefault((mat,edge),([],[]))
        k=len(v)
        x,y,z=loc
        a,b,c=[s*.5 for s in size]
        v.extend([(x-a,y-b,z-c),(x+a,y-b,z-c),(x+a,y+b,z-c),(x-a,y+b,z-c),
                  (x-a,y-b,z+c),(x+a,y-b,z+c),(x+a,y+b,z+c),(x-a,y+b,z+c)])
        f.extend([tuple(k+i for i in group) for group in
                 [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]])

    def make(self, parent=None):
        made=[]
        for (mat,edge),(v,f) in self.pieces.items():
            name=self.name+' • '+mat.name
            made.append(instance(shape(name,mat,v,f),name,parent=parent,bevel=edge,segments=2))
        return made
