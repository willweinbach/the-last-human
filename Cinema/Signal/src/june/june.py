"""Shoot June's room. From the game root:
node Cinema/Signal/src/june/art.mjs
blender -b -t 2 --python-exit-code 1 -P Cinema/Signal/src/june/june.py -- --preview --width 960 --samples 8
blender -b -t 2 --python-exit-code 1 -P Cinema/Signal/src/june/june.py -- --metal --width 4096 --samples 16 --shots floor call empty
Scene dimensions are meters. The frame is open matte for the final 2.22:1 crop.
"""
from pathlib import Path
from math import sin, cos, pi, sqrt, exp, acos, radians
from mathutils import Vector, Quaternion
import argparse, sys, random, time, os
import bpy

ROOT=Path(__file__).resolve().parents[3]
WORK=ROOT/'work'/'signal'
ART=WORK/'june-art'
TAKES={'floor':96,'call':120,'empty':84}
R=random.Random(71104)
rnd=R.uniform
V=Vector
Z=V((0,0,1))
TAU=2*pi
def sat(t): return max(0,min(1,t))
def smooth(t): return sat(t)**2*(3-2*sat(t))
def blend(a,b,t): return a+(b-a)*t
def lerp(a,b,t): return V(a).lerp(V(b),t)
def rad(x=0,y=0,z=0): return tuple(radians(i) for i in (x,y,z))
def color(hex):
    if not isinstance(hex,str): return tuple(hex)
    f=lambda n: n/12.92 if n<.04045 else ((n+.055)/1.055)**2.4
    return tuple(f(int(hex[i:i+2],16)/255.) for i in [0,2,4])
def setup(args):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global sc,cam,camdata
    sc=bpy.context.scene
    sc.render.engine='CYCLES'
    sc.render.fps=24
    sc.frame_start=1;sc.frame_end=sum(TAKES.values())
    sc.render.resolution_x=args.width
    sc.render.resolution_y=round(args.width*1080/2048)
    sc.render.resolution_percentage=100
    sc.render.threads_mode='FIXED';sc.render.threads=2
    sc.render.image_settings.file_format='PNG'
    sc.render.image_settings.color_mode='RGB'
    sc.render.image_settings.color_depth='16' if not args.preview or args.proof else '8'
    sc.render.image_settings.compression=28 if not args.preview else 11
    sc.render.use_persistent_data=True
    sc.cycles.device='CPU'
    if args.metal:
        pref=bpy.context.preferences.addons['cycles'].preferences
        pref.compute_device_type='METAL';pref.get_devices()
        for device in pref.devices:device.use=device.type=='METAL'
        if not any(d.use for d in pref.devices):raise RuntimeError('No Metal device')
        sc.cycles.device='GPU'
    sc.cycles.max_bounces=4
    sc.cycles.glossy_bounces=2
    sc.cycles.diffuse_bounces=2
    sc.cycles.transmission_bounces=2
    sc.cycles.transparent_max_bounces=4
    sc.cycles.sample_clamp_indirect=2.1
    sc.cycles.sample_clamp_direct=16
    sc.cycles.caustics_reflective=False
    sc.cycles.caustics_refractive=False
    sc.cycles.samples=args.samples
    sc.cycles.adaptive_min_samples=min(args.samples,5)
    sc.cycles.adaptive_threshold=.065
    sc.cycles.use_adaptive_sampling=True
    sc.cycles.use_denoising=True
    sc.cycles.denoising_use_gpu=args.metal
    sc.cycles.denoising_prefilter='FAST' if args.preview and not args.metal else 'ACCURATE'
    sc.cycles.use_animated_seed=False
    sc.view_settings.view_transform='AgX'
    sc.view_settings.look='AgX - Medium High Contrast'
    sc.view_settings.exposure=-1.24
    sc.world=bpy.data.worlds.new('After midnight')
    if sc.world.node_tree is None:sc.world.use_nodes=True
    sc.world.node_tree.nodes['Background'].inputs['Color'].default_value=(*color('6b86bf'),1)
    sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.031
    camdata=bpy.data.cameras.new('Anamorphic prime')
    camdata.clip_start=.009;camdata.clip_end=326;camdata.sensor_width=36;camdata.dof.use_dof=True
    camdata.dof.aperture_blades=11;camdata.dof.aperture_ratio=.84
    cam=bpy.data.objects.new('Travel',camdata)
    sc.collection.objects.link(cam);sc.camera=cam

# Materials
def node(m,kind): return m.node_tree.nodes.new(kind)
def link(m,out,into): m.node_tree.links.new(out,into)
def pbr(m): return m.node_tree.nodes.get('Principled BSDF')
def paint(name,base,rough=.53,metal=0,coat=0,light=None,power=0,fuzz=0):
    m=bpy.data.materials.new(name)
    if m.node_tree is None:m.use_nodes=True
    n=pbr(m)
    n.inputs['Base Color'].default_value=(*color(base),1)
    n.inputs['Roughness'].default_value=rough;n.inputs['Metallic'].default_value=metal
    if coat:
        n.inputs['Coat Weight'].default_value=coat;n.inputs['Coat Roughness'].default_value=rough*.62
    if light is not None:
        n.inputs['Emission Color'].default_value=(*color(light),1)
        n.inputs['Emission Strength'].default_value=power
    if fuzz:
        n.inputs['Sheen Weight'].default_value=fuzz
        n.inputs['Sheen Roughness'].default_value=.52
        n.inputs['Sheen Tint'].default_value=(*color(base),1)
    return m

def noise(m,scale,detail=2,stretch=None):
    noise=node(m,'ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=scale;noise.inputs['Detail'].default_value=detail
    coord=node(m,'ShaderNodeTexCoord').outputs['Object']
    if stretch:
        v=node(m,'ShaderNodeVectorMath');v.operation='MULTIPLY';v.inputs[1].default_value=stretch
        link(m,coord,v.inputs[0]);coord=v.outputs[0]
    link(m,coord,noise.inputs['Vector'])
    return noise.outputs['Fac']
def relief(m,fac,strength,distance):
    bump=node(m,'ShaderNodeBump');bump.inputs['Strength'].default_value=strength;bump.inputs['Distance'].default_value=distance
    link(m,fac,bump.inputs['Height']);link(m,bump.outputs['Normal'],pbr(m).inputs['Normal'])
    return m
def patina(name,base,rough,scale,dist,strength=.34,stretch=None,**kwargs):
    m=paint(name,base,rough,**kwargs)
    return relief(m,noise(m,scale,stretch=stretch),strength,dist)
def image(path,raw=False):
    im=bpy.data.images.load(str(ART/(path+'.png')),check_existing=True)
    if raw:im.colorspace_settings.name='Non-Color'
    return im
def texture(m,path,raw=False):
    t=node(m,'ShaderNodeTexImage');t.image=image(path,raw);t.interpolation='Linear'
    return t
def range_map(m,src,lo,hi,a=.0,b=1.):
    op=node(m,'ShaderNodeMapRange');op.inputs[1].default_value=a;op.inputs[2].default_value=b
    op.inputs[3].default_value=lo;op.inputs[4].default_value=hi
    link(m,src,op.inputs[0])
    return op.outputs[0]
def lamp(name,pos,target,rgb,power,w,h=None,spread=160):
    data=bpy.data.lights.new(name,'AREA')
    data.color=color(rgb);data.energy=power
    data.shape='RECTANGLE' if h else 'DISK';data.size=w
    if h:data.size_y=h
    data.spread=radians(spread)
    ob=make(name,data,pos)
    ob.rotation_euler=(V(target)-V(pos)).to_track_quat('-Z','Y').to_euler()
    return ob

# Mesh and curve tools
def make(name,data=None,pos=(0,0,0),rot=None,parent=None):
    ob=bpy.data.objects.new(name,data);sc.collection.objects.link(ob)
    if parent: ob.parent=parent
    ob.location=pos
    if rot is not None:
        if isinstance(rot,Quaternion):ob.rotation_mode='QUATERNION';ob.rotation_quaternion=rot
        else:ob.rotation_euler=rot
    return ob
def mesh(name,vs,fs,mat=None,pos=(0,0,0),rot=None,parent=None,uv=None,smooth=False,bevel=0):
    geo=bpy.data.meshes.new(name)
    geo.from_pydata(vs,[],fs)
    if mat:geo.materials.append(mat)
    if smooth:
        for poly in geo.polygons:poly.use_smooth=True
    if uv:
        layer=geo.uv_layers.new()
        for i,loop in enumerate(geo.loops):layer.data[i].uv=uv[loop.vertex_index]
    geo.update()
    ob=make(name,geo,pos,rot,parent)
    if bevel:
        mod=ob.modifiers.new('Caught edge','BEVEL')
        mod.width=bevel;mod.segments=3;mod.harden_normals=True;mod.limit_method='ANGLE'
        mod.angle_limit=.47
        mod=ob.modifiers.new('Unbent normals','WEIGHTED_NORMAL');mod.keep_sharp=True
    return ob
def grid(nx,ny):
    return [(j*nx+i,j*nx+i+1,j*nx+i+nx+1,j*nx+i+nx) for j in range(ny-1) for i in range(nx-1)]
def loop_faces(n,layers=2,cap=True):
    faces=[]
    if cap: faces.append(tuple(reversed(range(n))))
    for j in range(layers-1):
        for i in range(n):
            a,b=j*n+i,j*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
    if cap: faces.append(tuple(range(n*(layers-1),n*layers)))
    return faces
def box(name,pos,size,m,b=0,p=None,q=None,uv=None):
    a,d,h=[k*.5 for k in size]
    v=[(x,y,z) for z in [-h,h] for x,y in [(-a,-d),(a,-d),(a,d),(-a,d)]]
    if uv:uv=uv*2
    return mesh(name,v,loop_faces(4),m,pos,q,p,uv,bevel=b)
def rect2d(w,h,r,n=12):
    v=[]
    for k,(x,y) in enumerate([(w*.5-r,h*.5-r),(-w*.5+r,h*.5-r),(-w*.5+r,-h*.5+r),(w*.5-r,-h*.5+r)]):
        for i in range(n+1):
            t=(k+i/n)*pi*.5;v.append((x+r*cos(t),y+r*sin(t)))
    return v
def rounded(name,pos,size,r,m,b=0,p=None,q=None,n=14):
    w,d,h=size;outline=rect2d(w,d,r,n)
    v=[(x,y,z) for z in [-h*.5,h*.5] for x,y in outline]
    ob=mesh(name,v,loop_faces(len(outline)),m,pos,q,p,bevel=b,smooth=bool(b))
    return ob
def panel(name,pos,w,d,r,m,p=None,q=None):
    v=rect2d(w,d,r,32)
    return mesh(name,[(x,y,0) for x,y in v],[tuple(range(len(v)))],m,pos,q,p,[(.5+x/w,.5+y/d) for x,y in v])
def lathe(name,pos,sections,m,p=None,q=None,n=36,b=0,cap=True):
    v=[(r*cos(i*TAU/n),r*sin(i*TAU/n),z) for z,r in sections for i in range(n)]
    ob=mesh(name,v,loop_faces(n,len(sections),cap),m,pos,q,p,smooth=True,bevel=b)
    if cap:
        ob.data.polygons[0].use_smooth=ob.data.polygons[-1].use_smooth=False
    return ob
def cyl(name,pos,r,h,m,b=0,p=None,q=None,n=32):
    return lathe(name,pos,[(-h/2,r),(h/2,r)],m,p,q,n,b)
def sphere(name,pos,size,m,p=None,q=None,n=24):
    if isinstance(size,(int,float)):size=(size,)*3
    x,y,z=size
    verts=[(x*cos(a*TAU/n)*sin(b*pi/n),y*sin(a*TAU/n)*sin(b*pi/n),-z*cos(b*pi/n)) for b in range(1,n) for a in range(n)]
    verts.extend([(0,0,-z),(0,0,z)])
    faces=loop_faces(n,n-1,False)
    for i in range(n):
        j,k=n*(n-2)+i,n*(n-2)+(i+1)%n
        faces.extend([(i,len(verts)-2,(i+1)%n),(j,k,len(verts)-1)])
    return mesh(name,verts,faces,m,pos,q,p,smooth=True)
def ribbon(name,paths,r,m,p=None,seg=1,cyclic=False):
    geo=bpy.data.curves.new(name,'CURVE')
    geo.dimensions='3D';geo.resolution_u=1;geo.bevel_resolution=seg;geo.bevel_depth=r
    for points in paths:
        s=geo.splines.new('POLY');s.points.add(len(points)-1)
        s.points.foreach_set('co',[t for a in points for t in (*a,1.)])
        s.use_cyclic_u=cyclic
    geo.materials.append(m)
    return make(name,geo,parent=p)
def path(name,points,r,m,p=None,seg=1,cyclic=False):
    return ribbon(name,[points],r,m,p,seg,cyclic)
def torus(name,pos,r,depth,m,p=None,q=None,n=42):
    ob=path(name,[(r*cos(TAU*i/n),r*sin(TAU*i/n),0) for i in range(n)],depth,m,p,cyclic=True)
    ob.location=pos
    if q:ob.rotation_euler=q
    return ob
def star(name,pos,r,h,m,p=None,q=None):
    points=[(sin(pi*k/5)*(r if k%2==0 else r*.465),cos(pi*k/5)*(r if k%2==0 else r*.465)) for k in reversed(range(10))]
    return mesh(name,[(x,y,z) for z in [-h*.5,h*.5] for x,y in points],loop_faces(10),m,pos,q,p,bevel=h*.15)


# Mobile phone, ceramic insert, brushed rail, tactile keys, ports and glass
def phone():
    global handset,screen_texture,brightness,photo
    handset=make('Dropped mobile phone',pos=(.042,.001,.00087),rot=rad(.53,0,21))
    satin=patina('Violet graphite rail','7b7280',.27,540,.000012,.15,metal=.85)
    trim=paint('Worn chamfer','cabbbb',.145,.91)
    band=paint('Molded antenna band','393039',.52)
    rubber=paint('Black seal','09090b',.36)
    glass=paint('Screen edge','06080a',.166)
    dark=paint('Speaker recess','020203',.63)
    rim=paint('Pin rim','6d676c',.26,.69)
    ir=paint('Camera optic','080921',.097,.42,.38)
    accent=paint('Lenticular flare','0b162b',.19,.54,.35)
    m=paint('Black screen glass','040609',.183)
    pbr(m).inputs['IOR'].default_value=1.53
    screen_texture=texture(m,'calling-4-2')
    link(m,screen_texture.outputs['Color'],pbr(m).inputs['Emission Color'])
    brightness=pbr(m).inputs['Emission Strength']
    brightness.default_value=3.
    gr=texture(m,'glass',True).outputs['Color']
    link(m,range_map(m,gr,.068,.345,.125,.53),pbr(m).inputs['Roughness'])
    relief(m,gr,.091,.000005)
    # Cases and layered assembly
    p=handset
    rounded('Perimeter rail',(0,0,.00425),(.0741,.1548,.0085),.01115,satin,.00078,p,n=27)
    rounded('Lower bevel',(0,0,.00057),(.07389,.15459,.00033),.0111,trim,.00014,p,n=25)
    rounded('Top bevel',(0,0,.008015),(.07368,.15441,.00049),.01106,trim,.000178,p,n=25)
    rounded('Screen gasket',(0,0,.00842),(.07347,.1542,.00065),.01095,rubber,.000215,p,n=27)
    rounded('Curved glass',(0,0,.00881),(.07289,.15355,.00084),.01085,glass,.000285,p,n=30)
    panel('Live display',(0,0,.009247),.06815,.14766,.00864,m,p)
    rounded('Front camera mask',(0,.06906,.009269),(.01922,.00477,.00004),.00238,rubber,0,p)
    for x,radx in [(-.00615,.00148),(.00655,.00121)]:
        cyl('Lens seat',(x,.06907,.009296),radx,.000022,band,p=p,n=48)
        cyl('Eye',(x,.06907,.009316),radx*.89,.000019,ir,p=p,n=48)
        cyl('Lens pupil',(x,.06907,.00933),radx*.49,.000013,dark,p=p)
        sphere('Iris reflection',(x-.00026,.0695,.00935),(.00037,.00017,.000021),accent,p,n=16)
        torus('Lens coating',(x,.06907,.009336),radx*.63,.000032,ir,p,n=40)
    rounded('Earpiece',(0,.07542,.009258),(.01395,.00095,.00011),.00046,dark,0,p)
    for i in range(46):box('Earpiece mesh',((i-22.5)*.000291,.0754,.009314),(.000064,.00068,.000023),rim,p=p,q=rad(0,0,27))
    for s in (-1,1):
        for yy in (-.053,.056):
            box('Dielectric seam',(s*.03707,yy,.00422),(.000072,.0011,.00714),band,.000025,p)
        for yy,length in ([(.018,.017)] if s>0 else [(.011,.011),(.025,.011),(.043,.0063)]):
            rounded('Recess',(s*.0371,yy,.00468),(.00333,length+.0005,.0002),.00159,rubber,.000046,p,rad(0,90,0))
            rounded('Key',(s*.03741,yy,.00468),(.00271,length,.000775),.00131,satin,.00019,p,rad(0,90,0))
    rounded('Port frame',(0,-.077426,.0043),(.011,.003821,.000094),.00184,rim,0,p,rad(90),n=14)
    rounded('Port',(0,-.07748,.0043),(.0098,.00337,.000091),.00163,dark,0,p,rad(90))
    rounded('Port tongue',(0,-.077527,.00429),(.00684,.00065,.000099),.000302,band,0,p,rad(90))
    for s in [-1,1]:
        for i in range(7):
            x=s*(.0128+i*.00219)
            cyl('Sound port',(x,-.077452,.00424),.000716,.000115,dark,p=p,q=rad(90))
            torus('Drilled lip',(x,-.07746,.00424),.000772,.000074,rim,p,rad(90))
        x=s*.00845
        cyl('Bolt rim',(x,-.077447,.00424),.00082,.000095,rim,p=p,q=rad(90))
        star('Torx recess',(x,-.077512,.00424),.00054,.000052,dark,p,rad(90))
    # Minor scratches and lint catch glancing light across the rounded edge.
    hair=paint('Nick','b9afaa',.28,.61)
    paths=[]
    for _ in range(113):
        x=rnd(-.026,.026);z=rnd(.00124,.0076);l=rnd(.00005,.00047)
        paths.append([(x,-.077407,z),(x+rnd(-l,l),-.077414,z+l)])
    ribbon('Hairlines',paths,.000008,hair,p,0)
    photo=lamp('Display bounce',(.024,.012,.029),(-.062,.038,0),'acc7ff',.034,.096,.031,112)
    photo.data.specular_factor=0

def floor():
    oak=paint('Oak','9d652e',.39,coat=.08)
    print_=texture(oak,'oak').outputs[0]
    link(oak,print_,pbr(oak).inputs['Base Color'])
    gr=noise(oak,1370,2,(.18,1,1))
    link(oak,range_map(oak,print_,.5,.31,.035,.45),pbr(oak).inputs['Roughness'])
    stir=node(oak,'ShaderNodeMath');stir.operation='MULTIPLY_ADD'
    link(oak,print_,stir.inputs[0]);stir.inputs[1].default_value=2.0;link(oak,gr,stir.inputs[2])
    relief(oak,stir.outputs[0],.29,.00013)
    under=paint('Floor shadow','1b100b',.81)
    box('Subfloor',(0,.17,-.022),(4.7,4.2,.018),under)
    p=make('Hardwood',pos=(.076,-.027,0),rot=rad(0,0,13))
    for j in range(-12,19):
        offset=rnd(-.35,.46)
        for i in range(-2,3):
            x=i*.872+offset;u=rnd(.01,.1);v=rnd(.02,.61)
            uv=[(u,v),(u+.862,v),(u+.862,v+.331),(u,v+.331)]
            if R.random()<.5:uv=uv[2:]+uv[:2]
            box('Oiled plank',(x,.108*j,-.0055-rnd(0,.000045)),(.8712,.10735,.011),oak,.00036,p,uv=uv)
    lint=paint('Pale dust','bb9a7b',.64)
    dark=paint('Floor lint','573b2c',.72)
    for material in (lint,dark):
        paths=[]
        for i in range(176):
            x=rnd(-.369,.376);y=rnd(-.47,.25);l=rnd(.000082,.0009)
            if i%17==0:l*=4
            paths.append([(x,y,.000057),(x+l*.29,y+l*.48,.00008),(x+l*.78,y+l*rnd(.45,1.9),.000064)])
        ribbon('Fine lint',paths,.000047,material,seg=0)

# June's drawing. The one loose corner lifts just a little in the draft.
def drawing():
    global paper
    p=patina('Cartridge paper','fffbe8',.87,3270,.000032,.24)
    link(p,texture(p,'family').outputs[0],pbr(p).inputs['Base Color'])
    nx,ny=67,49
    uv=[(i/(nx-1),j/(ny-1)) for j in range(ny) for i in range(nx)]
    def coords(u,v,breeze=1.):
        x,y=(u-.5)*.212,(v-.5)*.15076
        corner=.015*exp(-8.6*u-11*(1-v))+.0087*exp(-12*u-7*v)
        fold=.00065*exp(-abs(x)*132)+.00034*exp(-abs(y)*196)
        dust=.00017*(.5+.5*sin(x*63-y*111))
        return (x+.0011*exp(-16*u)*breeze,y,.000155+corner*breeze+fold+dust)
    paper=mesh('June’s family',[coords(*a) for a in uv],grid(nx,ny),p,(-.109,.037,0),rad(0,0,-9),uv=uv,smooth=True)
    sm=paper.modifiers.new('Paper edge','SOLIDIFY');sm.thickness=.00012
    paper.shape_key_add(name='Rest')
    key=paper.shape_key_add(name='Breath')
    for a,pt in zip(uv,key.data):pt.co=coords(*a,2.21)


def props():
    global pencil
    wood=patina('Beech','d6a878',.44,180,.00012,.16,stretch=(1,.3,1))
    regals=['bd3830','214b92','efb01f','2c735d','573770']
    box_m=paint('Pigment line','463126',.47)
    def color_pencil(i,x,y,angle):
        k=.128 if i else .136
        wax=patina('Lead',regals[i],.37,530,.00005)
        coat=patina('Paint',regals[i],.29,870,.000027,metal=.055,coat=.2)
        p=make('Little pencil',pos=(x,y,.00408),rot=rad(0,90,angle))
        cyl('Lacquer',(0,0,0),.0044,k,coat,.00019,p,n=6)
        cyl('Stamp',(0,0,-k*.5+.006),.004425,.00068,box_m,p=p,n=6)
        for z in [-.007,.006]:
            cyl('Mark',(0,0,z-k*.19),.004438,.00074,wood,p=p,n=6)
        lathe('Sharpened',(0,0,k*.5-.00018),[(-.00057,.00399),(.001,.00381),(.012,.00147)],wood,p,n=12)
        lathe('Colored core',(0,0,k*.5+.01193),[(0,.00151),(.0044,.00028)],wax,p,n=12)
        return p
    pencil=color_pencil(0,-.066,-.1045,7)
    color_pencil(1,.162,-.029,63)
    color_pencil(2,-.235,.017,115)
    color_pencil(3,.145,.087,4)
    color_pencil(4,-.256,-.275,14)
    for x,y,size,rot,clr in [(-.254,-.112,.044,18,'d97142'),(-.222,-.155,.05,36,'8d3631'),(.265,-.015,.039,17,'263852'),(.321,-.042,.046,-12,'497262'),(.316,.031,.036,5,'7b352c'),(-.270,.111,.038,-18,'2e5967')]:
        p=make('Play',pos=(x,y,size*.5),rot=rad(0,0,rot))
        m=patina('Old toy',clr,.5,730,.000024)
        box('Block',(0,0,0),(size,)*3,m,.00195,p)
        box('Recess',(0,-size*.486,0),(size*.73,.002,size*.73),wood,.001,p)
        star('Shape',(0,-size*.51,0),size*.285,.0017,m,p,rad(90))
    # A slightly chipped marble, and broken tips
    sphere('Marble',(.1221,.047,.0089),.009,paint('Glass bead','c43c22',.126,metal=.18,coat=.88),n=32)
    for i in range(10):
        x=rnd(-.055,-.013);y=rnd(-.085,-.066)
        sphere('Shaving',(x,y,.0004),(.00058,.00104,.00033),wood,q=rad(0,0,rnd(0,180)),n=6)
    # Thin curls of cedar left by a hand sharpener. The paint still clings
    # to the jagged outside edge.
    def curl(x,y,angle,extent,q,tint):
        axis=make('Pencil curl',pos=(x,y,.00019),rot=rad(0,0,angle))
        strip=[];edge=[]
        rng=random.Random(tint+493).uniform
        for i in range(53):
            t=i/52;theta=extent*t+.038*sin(19*t)
            cut=rng(-.00087,.00108)
            for v in [0,.35,.63,.97,1]:
                rr=q*(.0021+.0047*t+v*(.0052+.00127*cos(2*theta))+v**4*cut)
                z=q*(.00117*(1+sin(theta+.21))+.0043*(1-t)**3+.00132*(v-.45)**2
                     +.00031*(1+sin(t*41))*(.2+.8*v))
                strip.append((rr*cos(theta),.88*rr*sin(theta),z))
            edge.append(strip[-1])
        m=mesh('Cedar shaving',strip,grid(5,53),wood,parent=axis,smooth=True)
        m.modifiers.new('Leaf','SOLIDIFY').thickness=.00012
        line=paint('Fleck',regals[tint],.51)
        path('Painted rim',edge,.000192,line,axis,0)
    curl(-.063,-.071,134,3.71,.79,1)
    curl(-.039,-.081,21,2.69,.46,0)

def bedroom():
    global sky,blue,warm,reflection,glow
    wall=patina('Painted wall','62747b',.79,705,.00027)
    trim=paint('Molding','806c56',.54)
    box('Left jamb',(-1.381,.959,1.2),(.948,.055,2.4),wall)
    box('Right jamb',(1.406,.959,1.2),(.902,.055,2.4),wall)
    box('Lintel',(.024,.959,2.13),(1.864,.055,.572),wall)
    box('Apron',(.024,.959,.043),(1.864,.055,.091),wall)
    box('Baseboard',(0,1.03,.068),(3.7,.026,.136),trim,.006)
    box('Cap',(0,1.009,.133),(3.7,.028,.019),trim,.0055)
    box('Right wall',(1.303,.18,1.36),(.05,2.,2.72),wall)
    box('Left wall',(-1.303,.18,1.36),(.05,2.,2.72),wall)
    box('Ceiling',(0,0,2.56),(3.1,2.75,.1),wall)
    # Bed and its hanging blanket
    timber=patina('Footboard','72482e',.32,155,.00011,.19,(.17,1,1),coat=.08)
    base=make('Bed',pos=(-.432,.654,0))
    box('Frame',(0,0,.168),(.77,.599,.118),timber,.009,base)
    for x in [-.343,.334]:
        cyl('Leg',(x,-.263,.121),.023,.242,timber,.003,base)
    ver=patina('Star quilt','233b57',.83,715,.00059,.4,fuzz=.42)
    link(ver,texture(ver,'night').outputs[0],pbr(ver).inputs['Base Color'])
    verts=[];uv=[]
    nx,ny=102,35
    for j in range(ny):
        v=j/(ny-1)
        for i in range(nx):
            u=i/(nx-1);x=(u-.5)*.836
            y=-.314-.027*cos(v*1.4)-.008*sin(u*51+v)-.007*sin(u*85+1.5*v)
            z=.066+v*.39+.033*sin(u*7-.6)+.0034*sin(u*37+v)+.012*cos(u*16)
            verts.append((x,y,z));uv.append((u*2.4,v*1.2))
    mesh('Star blanket',verts,grid(nx,ny),ver,parent=base,uv=uv,smooth=True)
    path('Folded hem',verts[:nx],.0035,trim,base)
    # Small pleated night light and its supporting table
    table=make('Night light',pos=(-.378,.217,.0057))
    metal=paint('Lacquered brass','c19156',.26,.82,.21)
    cyl('Stand',(0,0,.013),.071,.024,timber,.004,table)
    cyl('Holder',(0,0,.029),.041,.012,metal,.0025,table)
    cyl('Post',(0,0,.091),.01,.123,metal,.0025,table)
    glow=paint('Rice paper','e5985f',.74,light='ff9756',power=2.75)
    link(glow,texture(glow,'lamp').outputs[0],pbr(glow).inputs['Emission Color'])
    pleats=[((r+.0022*(k%2))*cos(k*TAU/162),(r+.0022*(k%2))*sin(k*TAU/162),z) for z,r in [(.109,.106),(.251,.071)] for k in range(162)]
    mesh('Paper shade',pleats,grid(162,2),glow,parent=table,uv=[(i/161,j) for j in (0,1) for i in range(162)])
    path('Old cord',[(0,0,.008),(-.083,.021,.005),(-.134,.069,.006),(-.155,.086,.006),(-.195,.099,.006),(-.225,.219,.005)],.0026,timber,table,2)
    for z,r in [(.108,.107),(.252,.072)]:torus('Binding',(0,0,z),r,.002,timber,table,n=100)
    # A motivated warm pool, a moving blue window and a strip of light
    warm=lamp('Bedside bounce',(-.251,.089,.25),(-.031,.021,0),'ffae69',1.28,.127,.107)
    blue=lamp('Rainy side light',(.56,.35,.38),(0,.08,0),'75b2ff',5.6,.21,.32)
    sky=lamp('Ceiling return',(.18,-.2,.65),(.04,0,0),'acc4ed',.23,.48,.72)
    reflection=lamp('Window edge',(.14,.527,.353),(.03,0,.01),'7bbaee',.94,.024,.36)
    # The moving edge plays across the display.
    # Background glow in the storm
    enamel=paint('Window sash','73858b',.41)
    for x in [-.891,-.316,.252,.622,.955]:box('Upright',(x,.90,.97),(.028,.038,1.804),enamel,.004)
    for z in [.093,.545,.981]:box('Frame',(.032,.90,z),(1.88,.046,.033),enamel,.005)
    box('Sill',(.032,.86,.092),(1.91,.144,.028),enamel,.004)
    box('Below the window',(.032,.899,.042),(1.91,.03,.088),wall,.001)

def camera(xyz,aim,focus,lens,fstop,tilt=0):
    cam.location=xyz
    axis=(V(aim)-V(xyz)).normalized()
    cam.rotation_mode='QUATERNION'
    cam.rotation_quaternion=axis.to_track_quat('-Z','Y') @ Quaternion(Z,radians(tilt))
    camdata.lens=lens;camdata.dof.aperture_fstop=fstop
    camdata.dof.focus_distance=(V(focus)-V(xyz)).dot(axis)

def animate(which,i):
    f=(i-1)/(TAKES[which]-1)
    q=blend(f,smooth(f),.39)
    tick={'floor':0,'call':TAKES['floor'],'empty':TAKES['floor']+TAKES['call']}[which]+i-1
    sec=tick/24.
    sc.render.use_motion_blur=(7<=tick<=18 and bool(handset.animation_data))
    sc.frame_set(tick+1)
    # The call is alive on approach. The bars go one by one during the push.
    call_frame=tick-TAKES['floor']+1
    bars=sum(call_frame<cut for cut in (45,55,66,76))
    frame='failed' if call_frame>=83 else 'calling-%s-%s'%(bars,int(tick/7)%4)
    texture_file=image(frame)
    if screen_texture.image!=texture_file:screen_texture.image=texture_file
    lit=(1 if handset.animation_data else smooth((tick-15)/9))*(1-smooth((call_frame-110)/8))
    brightness.default_value=5.16*lit
    photo.data.energy=.024*lit*smooth((tick-8)/4)
    spot=.52+.22*sin(sec*1.78)+.14*sin(sec*3.25+.6)+.07*sin(sec*6.9)
    blue.data.energy=4.1+spot*2.1
    blue.location.x=.571+.066*sin(.87*sec+.81)
    reflection.location.x=.12+.17*sin(.88*sec-.73)
    reflection.data.energy=.67+spot*.73
    paper.data.shape_keys.key_blocks['Breath'].value=(.52+.41*sin(1.43*sec)+.09*sin(4.12*sec))*(1-.32*smooth((sec-10)*.65))
    # A tiny amount of roll before the dropped pencil settles
    run=1-(1-sat((tick-12)/11))**2
    pencil.location.y=-.129-.0065*run
    pencil.rotation_euler=rad(0,90,7)
    pencil.rotation_euler.rotate_axis('Z',-2.094395*run)
    weather(sec)
    if which=='floor':
        xyz=lerp((-.217,-.587,.122),(.013,-.268,.127),q)
        xyz.x-=.031*sin(pi*q)
        aim=lerp((-.038,.082,.092),(.029,.006,.019),q)
        focus=lerp((-.06,-.083,.043),(.034,.023,.01),smooth((f+.018)/.205))
        camera(xyz,aim,focus,31.8,4.7,0)
    elif which=='call':
        xyz=lerp((.041,-.226,.212),(.122,-.116,.142),q)
        xyz.y-=.012*sin(pi*q)
        aim=lerp((.039,.024,.009),(.027,.043,.010),q)
        camera(xyz,aim,(.027,.043,.01),blend(58,85,q),20.8,-3.6)
    elif which=='empty':
        xyz=lerp((.224,-.273,.108),(.273,-.558,.102),q)
        aim=lerp((-.033,.041,.023),(-.051,.096,.102),q)
        focus=lerp((.042,0,.008),(-.105,.163,.158),smooth((f-.19)/.69))
        camera(xyz,aim,focus,37,4.9)
    light_glass(which,i)

def audit():
    """Check the active frame and cue sheet from evaluated camera positions."""
    x_min,y_min,x_max,y_max=1.,1.,0.,0.
    def project(pt):
        ray=cam.rotation_quaternion.conjugated()@(V(pt)-cam.location)
        if ray.z>=0:raise ValueError('Point behind lens')
        u=-camdata.lens/(ray.z*camdata.sensor_width)
        return (.5+ray.x*u,.5-ray.y*u*4096/2160)
    def rest(x,y):
        rot=handset.rotation_quaternion if handset.animation_data else handset.rotation_euler.to_quaternion()
        return handset.location+rot@V(((x/1080-.5)*.06815,(.5-y/2340)*.14766,.009247))
    for which,count in TAKES.items():
        previous=None
        travel=0.
        for i in range(1,count+1):
            animate(which,i)
            if previous is not None:
                step=(cam.location-previous).length
                if step<.00005:raise ValueError(f'Camera stopped at {which} frame {i}')
                travel+=step
            previous=cam.location.copy()
            if which=='call':
                cue=Path(screen_texture.image.filepath).stem
                if i in {44,45,55,66,76,83,110,118}:
                    print('Cue',i,cue,'emission %.3f'%brightness.default_value,flush=True)
                if (i>=83)!=(cue=='failed'):raise ValueError('Call failure cue')
                if (i>=118)!=(brightness.default_value==0):raise ValueError('Dark phone cue')
                if i<83:
                    expected=next(b for at,b in [(76,0),(66,1),(55,2),(45,3),(1,4)] if at<=i)
                    if not cue.startswith('calling-%d-'%expected):raise ValueError('Signal cue')
                # Sample the entire status line and both large labels.
                for px,py in [(113,52),(966,52),(317,329),(786,329),(317,655),(786,655)]:
                    x,y=project(rest(px,py))
                    x_min=min(x_min,x);y_min=min(y_min,y);x_max=max(x_max,x);y_max=max(y_max,y)
                    if not (.025<x<.975 and .09<y<.91):
                        raise ValueError('Phone label clipped at frame %d (%s, %s)'%(i,x,y))
            elif which=='empty' and i==count:
                x,y=project((-.106,.165,.162))
                if not (.38<x<.62 and .18<y<.65):raise ValueError('Rabbit slipped out of frame')
            elif which=='floor' and i>=30:
                if (handset.location-V((.042,.001,.00087))).length>.0001:
                    raise ValueError('Handset still moving at frame %d'%i)
        print(which,'travel %.1f mm'%(1000*travel),flush=True)
    print('Call labels in open-matte frame',tuple(round(v,4) for v in [x_min,y_min,x_max,y_max]),flush=True)
    print('June: passed framing and cue checks',flush=True)


def render(args):
    total=time.monotonic()
    setup(args)
    floor();bedroom();drawing();props();phone();sneakers()
    if not args.no_drop:loose_phone()
    rabbit();extras()
    print('June: %d objects in %.2fs'%(len(sc.objects),time.monotonic()-total),flush=True)
    if args.audit:
        audit()
        return
    for which in args.shots:
        if args.frames:frames=args.frames
        elif args.preview:frames=[1,TAKES[which]//2,TAKES[which]]
        else:frames=range(args.first,min(args.last,TAKES[which])+1)
        out=ART/'tests' if args.preview or args.proof else WORK/('june-'+which)
        out.mkdir(exist_ok=True,parents=True)
        for i in frames:
            name=(args.prefix+which+'-' if args.preview or args.proof else '')+f'{i:04d}'
            final=out/(name+'.png')
            if final.exists() and not args.preview and not args.replace:continue
            start=time.monotonic()
            animate(which,i)
            dest=out/('pending.'+str(os.getpid())+'.png')
            sc.render.filepath=str(dest)
            bpy.ops.render.render(write_still=True)
            dest.replace(final)
            print('Exposed',name,'%.2fs'%(time.monotonic()-start), 'since launch %.1fs'%(time.monotonic()-total),flush=True)
    print('June: wrapped',flush=True)
def args():
    ap=argparse.ArgumentParser()
    ap.add_argument('--shots',nargs='+',choices=list(TAKES),default=list(TAKES))
    ap.add_argument('--width',type=int,default=2048)
    ap.add_argument('--samples',type=int,default=16)
    ap.add_argument('--first',type=int,default=1)
    ap.add_argument('--last',type=int,default=999)
    ap.add_argument('--frames',nargs='+',type=int)
    ap.add_argument('--prefix',default='')
    ap.add_argument('--audit',action='store_true',help='Check all lenses and cue changes without rendering')
    ap.add_argument('--preview',action='store_true')
    ap.add_argument('--metal',action='store_true')
    ap.add_argument('--no-drop',action='store_true')
    ap.add_argument('--proof',action='store_true',help='Full bit depth render to the tests folder')
    ap.add_argument('--replace',action='store_true')
    options=ap.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    if options.width<128 or options.samples<1:ap.error('Invalid resolution or sample count')
    if options.first<1 or options.last<options.first:ap.error('Invalid frame range')
    if options.frames and (min(options.frames)<1 or max(options.frames)>min(TAKES[s] for s in options.shots)):
        ap.error('Frame number outside the selected shot')
    return options


def inset_stitches(part,height,ax,az,material,thread_color,quantity=27,toes=False):
    """Topstitch a muslin insert. Work in the local frame of the patch."""
    def at(x,z,depth):
        return (ax*x,-height*sqrt(max(0,1-x*x-z*z))-depth,az*z)
    edge=[]
    for i in range(quantity):
        a=(i+.133*sin(i*7))*TAU/quantity
        row=.869+.014*sin(1.32*i+.45)
        edge.append([at(row*cos(a+j*TAU/quantity),row*sin(a+j*TAU/quantity),.00018)
            for j in [0,.314,.53+.19*cos(i*.537)]])
    ribbon('Sewn edge',edge,.000234,material,part,0)
    if toes:
        for i in [-1,0,1]:
            position=[at(i*(.332+.063*t),.144+.308*t-.092*i*i,.0002+.00019*sin(t*pi))
                for t in (j/8 for j in range(9))]
            path('Toe',position,.000395,thread_color,part,1)

def heart(patch,stitch):
    """A small uneven scrap of felt on the rabbit, like June's crayon heart."""
    rng=random.Random(426).uniform
    felt=patina('Mended cloth','b53337',.9,930,.00053,.58,(1.4,.68,.7),fuzz=.61)
    n=116
    outline=[]
    for i in range(n):
        t=i*TAU/n
        a=sin(t)**3+.031*sin(t*3)
        b=(13*cos(t)-5*cos(t*2)-2*cos(3*t)-cos(4*t))/16+.13
        b+=a*.108+.013*cos(t*7+.43)
        outline.append((a,b))
    def coord(a,b,r,z=0):
        x=-.0154+.01202*r*a
        y=.0087+.01268*r*b
        base=-.017*sqrt(1.-(x/.042)**2-(y/.046)**2)
        rise=.00037+.00062*(1-smooth((r-.59)/.41))+.000085*sin(a*6+b*3)
        return V((x,base-rise-z,y))
    rings=[.055,.16,.28,.41,.53,.64,.77,.87,.94,1.]
    verts=[coord(a,b,r) for r in rings for a,b in outline]
    faces=[tuple(reversed(range(n)))]
    faces.extend(loop_faces(n,len(rings),False))
    ob=mesh('Felt heart',verts,faces,felt,parent=patch,smooth=True)
    m=ob.modifiers.new('Frayed edge','SOLIDIFY');m.thickness=.00038
    m=ob.modifiers.new('Soft edge','BEVEL');m.width=.0001;m.segments=2
    # Unroll the outline to give the stitches even lengths through the turns.
    pts=[coord(a,b,.84) for a,b in outline]
    distance=[0.]
    for a,b in zip(pts,pts[1:]+pts[:1]):distance.append(distance[-1]+(b-a).length)
    def thread_at(f,r,z):
        d=f%1*distance[-1]
        j=next(i for i,v in enumerate(distance[1:]) if v>=d)
        t=(d-distance[j])/(distance[j+1]-distance[j])
        a,b=outline[j];x,y=outline[(j+1)%n]
        return coord(blend(a,x,t),blend(b,y,t),r,z)
    dashes=[]
    for j in range(21):
        t=(j+rng(-.05,.04))/21
        r=rng(.83,.86)
        dashes.append([thread_at(t+.030*u,r+.019*cos(pi*u),.00009+.00023*sin(pi*u))
                      for u in [0,.25,.5,.75,1]])
    ribbon('Running stitch',dashes,.00026,stitch,patch,1)
    yarn=[]
    for _ in range(131):
        a,b=outline[int(rng(0,n))]
        u=coord(a,b,rng(.87,1.),.000083)
        yarn.append((u,u+V((rng(-.0006,.00071),rng(-.00042,.00016),rng(-.00048,.00048)))))
    ribbon('Loose fibers',yarn,.00005,felt,patch,0)

def tied_bow(anchor,velvet,trim):
    """A double folded red ribbon, pinched at the centre, with bias-cut tails."""
    def ribbon_mesh(label,width,length,f):
        vs=[f(2*i/width-1,j/length) for j in range(length+1) for i in range(width+1)]
        ob=mesh(label,vs,grid(width+1,length+1),velvet,parent=anchor,smooth=True)
        m=ob.modifiers.new('Ribbon thickness','SOLIDIFY');m.thickness=.00061;m.offset=0
        return vs
    for k in [-1,1]:
        def folded(u,t):
            h=(.00546+.00458*sin(pi*t)**2)*u
            dx=.0249*sin(pi*t)**1.44+.00233+h*(.077+.061*k)
            y=-.00563*sin(2*pi*t)-.00066*sin(3.3*u+.6*t)+.00157*u*u+.0027*t
            z=h+.0013*sin(2*pi*t)+dx*(.08+.096*k)
            return (k*dx,y,z)
        ribbon_mesh('Folded bow',19,33,folded)
        for s in [-1,1]:
            path('Sewn loop',[folded(s-.015*s,q/42) for q in range(43)],.00045,velvet,anchor)
        def end(u,t):
            h=u*(.0045+.00359*t)
            dx=(.00266+.0102*t+.00266*sin(3.82*t))*k
            depth=.043+.0048*k-.0034*(1-abs(u))-.0013*k*u
            y=.00433-.00487*sin(t*pi)-.0033*t+.00159*cos(3.4*u+1.75*t+k)
            z=-depth*t-.0017*k*u*t
            return (h+dx,y,z)
        ribbon_mesh('Ribbon tails',26,24,end)
        for h in [.806,.913]:
            line=[V(end(q/15-1,h))+V((0,-.00038,0)) for q in range(31)]
            path('Striped hem',line,.000475,trim,anchor,1)
        for h in [-1,1]:
            path('Folded edge',[end(h,q/30) for q in range(31)],.000415,velvet,anchor)
    sphere('Knot',(0,-.00025,0),(.0071,.00882,.00931),velvet,anchor,q=rad(4,-9,17),n=32)
    for h in [-.003,.00211]:
        path('Pinched silk',[(h-.0017*sin(t),-.0086*cos(t),.0088*sin(t)) for t in
                             (i*.067 for i in range(-19,20))],.00062,velvet,anchor)

def rabbit():
    rng=random.Random(1018)
    u=rng.uniform
    wool=paint('Ochre plush','cf8545',.83,fuzz=.68)
    detail=noise(wool,870,1.4,stretch=(1.8,.89,.76))
    relief(wool,detail,.65,.00085)
    mix=node(wool,'ShaderNodeMixRGB')
    mix.inputs[1].default_value=(*color('8b4928'),1)
    mix.inputs[2].default_value=(*color('ffb968'),1)
    link(wool,detail,mix.inputs[0]);link(wool,mix.outputs[0],pbr(wool).inputs['Base Color'])
    fly=paint('Bunny pile','d9904e',.67,fuzz=.84)
    flax=patina('Muslin inset','eed4a8',.87,1120,.00058,.46,fuzz=.51)
    thread=paint('Seam','884322',.89,fuzz=.41)
    linen=paint('Satin stitch','eab075',.8,fuzz=.32)
    blush=patina('Pink corduroy','c67b65',.87,478,.00085,.63,(2.5,.84,.55),fuzz=.41)
    knot=paint('Embroidery','4a2720',.89)
    nose=patina('Nose','844738',.84,1010,.00054,.45)
    eyes=paint('Polished beads','160f0d',.127,coat=.35)
    scarf=patina('Garnet kerchief','992b2d',.76,1070,.00061,.32,fuzz=.56)
    piping=paint('Cream braid','e5b984',.8)
    p=make('Marmalade',pos=(-.119,.231,.0054),rot=rad(0,0,20))
    def stuffed(name,xyz,scale,rot,parent=p,amount=900,nap=.00215,bias=0):
        anchor=make(name,pos=xyz,rot=rot,parent=parent)
        def pt(a,b,alt=0.):
            v=V((cos(a)*cos(b),sin(a)*cos(b),sin(b)))
            fold=.008*sin(a*4.+b*4.3)+.0113*sin(b*6+1.2)*sin(a*2.75)
            seam=.019*(abs(cos(a))**160)*cos(b)
            v.x*=scale[0]*(1-bias*v.z);v.y*=scale[1];v.z*=scale[2]
            return v*(1+fold-seam)+v.normalized()*alt
        n,k=66,36
        vs=[pt(TAU*i/n,(j/k-.5)*pi) for j in range(k+1) for i in range(n)]
        ge=mesh(name,vs,loop_faces(n,k+1,False),wool,parent=anchor,smooth=True)
        # A recessed seam with a broken, staggered row of hand stitches.
        for a in [0,pi]:
            points=[pt(a,-1.36+i*2.72/54,.00011) for i in range(55)]
            path('Seam',points,.00037,thread,anchor,0)
            dashes=[]
            for i in range(23):
                b=-1.29+i*.113
                dashes.append([pt(a-.048,b,.00027),pt(a,b+.023,.00074),pt(a+.048,b+.046,.00027)])
            ribbon('Binding',dashes,.000255,linen,anchor,0)
        # Short individually bent tufts catch backlight along the silhouette.
        fibers=[]
        for j in range(amount):
            a=u(0,TAU);b=acos(u(-1,1))-pi*.5
            start=pt(a,b,-.00035)
            norm=V((cos(a)*cos(b),sin(a)*cos(b),sin(b)))
            direction=norm+V((u(-.38,.38),u(-.38,.38),u(-.72,.16)))
            length=nap*u(.57,1.27)*(1.88 if u(0,1)<.012 else 1.)
            mid=start+direction*(length*.63)
            end=start+direction*length+V((u(-.59,.59),u(-.56,.56),u(-.67,.09)))*length
            fibers.append((start,mid,end))
        fuzz=ribbon('Loose pile',fibers,.000116,fly,anchor,0)
        for hair in fuzz.data.splines:hair.points.foreach_set('radius',[1.,.76,.065])
        return anchor
    body=stuffed('Belly',(0,.006,.069),(.059,.049,.068),rad(-6),amount=3500,bias=.19)
    patch=sphere('Belly patch',(0,-.035,-.008),(.042,.017,.046),flax,body,n=40)
    inset_stitches(patch,.017,.042,.046,linen,thread,61)
    heart(patch,piping)
    sphere('Tail',(-.04,.045,-.022),.026,flax,body,n=26)
    for k in [-1,1]:
        foot=stuffed('Foot',(k*.044,-.039,.0261),(.028,.043,.0275),rad(-12,-k*8,k*18),amount=1100)
        pad=sphere('Foot pad',(0,-.038,.002),(.018,.007,.018),blush,foot,q=rad(7),n=32)
        inset_stitches(pad,.007,.018,.018,linen,thread,toes=True)
        arm=stuffed('Paw',(k*.059,-.014,.0785),(.021,.022,.0435),rad(-37,k*(-14),k*8),amount=1260)
        sphere('Paw pad',(0,-.002,-.037),(.013,.013,.008),flax,arm)
    head=stuffed('Head',(.001,-.01,.155),(.066,.055,.055),rad(14,-11,3),amount=5560,nap=.00263)
    for k in [-1,1]:
        sphere('Embroidered eye rim',(k*.0262,-.0499,.008),(.00905,.0053,.00925),thread,head)
        sphere('Eye',(k*.0262,-.0521,.008),(.0079,.0071,.0079),eyes,head,n=34)
        for j in range(3):
            x=k*(.034+.0023*j)
            path('Whisker',[(x,-.046,-.0093),(x+.00135*k,-.044,-.007),(x+.00265*k,-.0425,-.005)],.00043,blush,head)
        sphere('Muslin muzzle',(k*.0105,-.0499,-.0139),(.0186,.0117,.0163),flax,head,n=36)
    sphere('Embroidered nose',(0,-.0619,-.0076),(.0074,.0049,.00427),nose,head,n=26)
    for i in range(-5,6):
        x=.00122*i
        path('Nose stitch',[(x,-.064,-.005),(x*.94,-.0665,-.007),(x*.74,-.0653,-.0104)],.00044,knot,head)
    path('Thread',[(0,-.064,-.01),(0,-.061,-.017)],.00066,knot,head)
    for k in [-1,1]:
        path('Smile',[(0,-.061,-.017),(k*.004,-.0617,-.0193),(k*.009,-.0611,-.0202),(k*.013,-.0615,-.018),(k*.0158,-.0608,-.015)],.00056,knot,head)
    for k in [-1,1]:
        rot=rad(-12,-22,0) if k==-1 else rad(23,51,5)
        xyz=(k*.039,.007,.071) if k==-1 else (k*.060,-.009,.060)
        ear=stuffed('Ear',xyz,(.022,.0124,.049),rot,head,amount=1230,nap=.0021,bias=-.17)
        sphere('Ear lining',(0,-.0095,.006),(.0148,.0053,.037),blush,ear,n=33)
        dots=[]
        for i in range(32):
            a=TAU*i/32
            dots.append([(.01416*cos(t),-.011,.006+.0352*sin(t)) for t in [a,a+.1]])
        ribbon('Ear stitches',dots,.00039,linen,ear)
    # Loose scarf and knot
    ribbon_ring=[]
    for i in range(71):
        a=i*TAU/71
        ribbon_ring.append((.05*cos(a),.039*sin(a)-.004,.111-.005*sin(a+.35)+.003*cos(a*3)))
    path('Scarf',ribbon_ring,.0096,scarf,p,3,True)
    path('Selvedge',[(x*1.119,y*1.135,z-.0067) for x,y,z in ribbon_ring],.00122,piping,p,1,True)
    knot_ob=make('Bow',pos=(.034,-.055,.106),rot=rad(0,14,8),parent=p)
    tied_bow(knot_ob,scarf,piping)


# A pair of canvas shoes. The toe profile, eyelets and lacing all follow
# the same last. Width, height above the sole and opening half-width in m.
LAST=[
    (-.098,.002,.0005,0),(-.096,.013,.0031,0),(-.091,.023,.009,0),
    (-.083,.0315,.0164,0),(-.073,.035,.0213,0),(-.063,.0376,.0251,0),
    (-.05,.0389,.028,0),(-.031,.0385,.0348,0),(-.011,.0362,.046,0),
    (.013,.0321,.062,.002),(.023,.0311,.067,.012),(.032,.0303,.062,.017),
    (.046,.03,.057,.0191),(.058,.0304,.0551,.0186),(.072,.0305,.059,.0167),
    (.083,.0276,.064,.013),(.089,.022,.0644,.008),(.091,.0189,.062,.004),
    (.093,.0146,.0616,0),(.095,.008,.061,0),(.096,.0001,.061,0)
]
def curve_at(y):
    for i in range(1,len(LAST)):
        if LAST[i][0]>=y:break
    a,b,c,d=LAST[max(0,i-2)],LAST[i-1],LAST[i],LAST[min(len(LAST)-1,i+1)]
    dy=c[0]-b[0]
    t=sat((y-b[0])/dy)
    def val(k):
        return (b[k]*(2*t**3-3*t*t+1)+c[k]*(3*t*t-2*t**3)+
            dy*((c[k]-a[k])/(c[0]-a[0]))*(t**3-2*t*t+t)+dy*((d[k]-b[k])/(d[0]-b[0]))*(t**3-t*t))
    return val(1),val(2),max(0,val(3))
def insole(y):return .018+.0098*smooth((-y-.053)/.055)+.003*smooth((y-.078)/.018)
def arc_shoe(y,t,extra=0):
    w,h,opening=curve_at(y)
    x=sin(t*pi/2)*w
    crease=.00075*sin(277*y+2.45*t)*exp(-((y+.041)/.017)**2)*sin(2.92*t)
    return V((x+crease,y,insole(y)+max(0,cos(t*pi/2))**.83*h+extra))

def sneakers():
    upper=patina('Faded berry canvas','914653',.73,1370,.00057,.46,(1.4,1,.8),fuzz=.4)
    darker=patina('Plum heel patch','6d3440',.74,1430,.00057,.48,fuzz=.39)
    thread=paint('Ecru waxed cotton','edc9a7',.7)
    rubber=patina('Ivory rubber','cfbda9',.54,1010,.00022,.39)
    sole=patina('Gum sole','6a4934',.64,902,.00032,.39)
    stripe=paint('Red piping','833736',.51)
    tongue=patina('Worn tongue','6c323e',.66,1251,.00049,.41,fuzz=.37)
    lace=patina('Unbleached laces','d7c5b0',.71,1570,.00048,.37,fuzz=.46)
    eyelet=paint('Eyelets','b9ad97',.29,.73)
    inset=paint('Inside shoe','211f24',.95)
    def dyed(m,base,shade,scale):
        pigment=node(m,'ShaderNodeMixRGB')
        pigment.inputs[1].default_value=(*color(shade),1)
        pigment.inputs[2].default_value=(*color(base),1)
        cloud=range_map(m,noise(m,scale,4,(1.3,.74,1.24)),0.,1.,.145,.723)
        link(m,cloud,pigment.inputs[0])
        link(m,pigment.outputs[0],pbr(m).inputs['Base Color'])
    dyed(upper,'9d5161','68303d',161)
    dyed(rubber,'d8cab1','a48771',232)
    rubbed=paint('Shoe scuff','8f7a66',.71)
    stainless=paint('Worn brass','a79886',.46,.61)
    ink=paint('Vents','110b11',.93)
    def quarter(k,p):
        def surface(y,t,h):
            a=arc_shoe(y,t)
            normal=((arc_shoe(y,t+.001)-a).cross(arc_shoe(y+.0001,t)-a)).normalized()
            return a+normal*h,normal.to_track_quat('Z','Y').to_euler()
        for yy in [.002,.0165]:
            pos,aim=surface(yy,k*.912,.00023)
            torus('Vent ring',pos,.00241,.000485,stainless,p,aim,28)
            cyl('Vent',pos,.00236,.00016,ink,p=p,q=aim,n=24)
        def dart(z):
            yy=-.018-.0138*sin(2.28*z)+.0092*z
            t=k*(.954-.575*z)
            return surface(yy,t,.00048)[0]
        path('Quarter seam',[dart(i/36) for i in range(37)],.0005,darker,p,0)
        dashes=[[dart(t/32)+V((0,.0021,0)) for t in (i,i+.92)] for i in range(0,32,2)]
        ribbon('Quarter stitching',dashes,.000254,thread,p,0)
        randomize=random.Random(278+k).uniform
        lines=[]
        for _ in range(37):
            x=randomize(.07,.78)*k;y=randomize(-.087,-.061)
            w=randomize(.009,.063);length=randomize(.0002,.0029)
            lines.append([surface(y+length*i,x+w*i,.00047)[0] for i in [0,.3,.65,1.]])
        ribbon('Toe wear',lines,.000081,rubbed,p,0)
    def one(x,y,az,loose):
        p=make('June’s shoes',pos=(x,y,0),rot=rad(0,0,az))
        sides=[-.098+.194*i/118 for i in range(119)]
        loop=[(d*curve_at(t)[0],t) for d in (1,-1) for t in sides[::d]]
        def wall(mat,v0,v1,expand):
            verts=[]
            for v in [v0,v1]:
                for x,y in loop:
                    verts.append((x*expand,y*expand,insole(y)-.018+v))
            return mesh('Foxing',verts,loop_faces(len(loop),2,True),mat,parent=p,smooth=True,bevel=.00035)
        wall(sole,.0003,.0038,1.035)
        wall(rubber,.0036,.0191,1.048)
        wall(stripe,.0119,.0142,1.054)
        wall(rubber,.0179,.0204,1.054)
        for k in [-1,1]:
            ridges=[]
            for j in range(58):
                yy=-.0805+j*.00269
                xx=k*curve_at(yy)[0]*1.033
                ridges.append([(xx,yy*1.038+xx*.025,.00085),(xx,yy*1.038,.00332)])
            ribbon('Side grooves',ridges,.00058,sole,p,0)
        # Toe reinforcement
        def topmat(ys,mat,s,offset=0):
            vs=[]
            for yy in ys:
                w,h,opening=curve_at(yy)
                a=1-acos(sat(opening/w))*2/pi if opening and mat!=inset else 0
                for i in range(17):
                    t=s*(a+(1-a)*i/16)
                    vs.append(arc_shoe(yy,t,offset))
            faces=grid(17,len(ys))
            if s<0:faces=[tuple(reversed(f)) for f in faces]
            return mesh('Canvas',vs,faces,mat,parent=p,smooth=True)
        toe=[y for y in sides if y<-.055]
        for k in [-1,1]:
            quarter(k,p)
            topmat(sides,upper,k)
            topmat(toe,rubber,k,.00042)
            topmat([y for y in sides if y>.009],inset,k,-.0098)
            topmat([y for y in sides if y>.069],darker,k,.00032)
            path('Toe seam',[arc_shoe(toe[-1],k*i/36,.00066) for i in range(37)],.00071,rubber,p)
        rim=[]
        for k in [1,-1]:
            for yy in [y for y in sides[::k] if .008<y<.094]:
                w,h,o=curve_at(yy);a=1-acos(sat(o/w))*2/pi
                rim.append(arc_shoe(yy,k*a,.00046))
        path('Collar',rim,.00226,thread,p,2,True)
        # Tongue, lace placket, seams
        ys=[-.054+.094*j/35 for j in range(36)]
        verts=[]
        for y in ys:
            lift=.0016+.0094*smooth((y-.008)/.029)
            for i in range(13):verts.append(arc_shoe(y,.62*(i/12-.5),lift))
        mesh('Tongue',verts,grid(13,len(ys)),tongue,parent=p,smooth=True)
        path('Tongue edge',verts[-13:],.00145,darker,p)
        for k in [-1,1]:
            pts=[arc_shoe(y,k*(.312+.115*smooth((y+.024)/.071)),.00188) for y in ys[:-4]]
            path('Eyestay',pts,.00253,upper,p)
            dashes=[]
            for i in range(0,len(pts)-2,2):
                v1,v2=pts[i],pts[i+1]
                dashes.append([v1+V((0,0,.0024)),v2+V((0,0,.0024))])
            ribbon('Hand stitching',dashes,.00039,thread,p,0)
            for i in range(16):
                dashes=[]
                for j in range(12):
                    yy=.035+i*.00149;lst=[]
                    for q in [0,.0018]:
                        lst.append(arc_shoe(yy+q,k*(.41+j*.036),.00045))
                    dashes.append(lst)
                if i in [0,2,14]:ribbon('Heel stitches',dashes,.000374,thread,p,0)
        def eye(y,k):return arc_shoe(y,k*(.283+.095*smooth((y+.021)/.065)),.0045)
        for j in range(5):
            y=-.039+j*.015
            for k in [-1,1]:
                pos=eye(y,k)
                torus('Eyelet',pos,.00324,.000835,eyelet,p,rad(-21,k*27,0),20)
                cyl('Inset',pos,.003,.00059,inset,p=p,q=rad(-21,k*27))
            for k in [-1,1]:
                if j==4:break
                out=[]
                for i in range(21):
                    t=i/20;yy=y+.015*t
                    pos=eye(yy,k*(1-t*2))
                    pos.z+=sin(pi*t)*(.00267 if k>0 else .0068)+.00105
                    out.append(pos)
                path('Cross lace',out,.00191,lace,p,2)
        path('First lace',[eye(-.039,k*.1) for k in range(-10,11)],.0018,lace,p)
        # Long loose loops on one side
        tails=[]
        if loose:
            for j in range(37):
                t=j/36
                vel=.043*sin(pi*t)*(.8+.17*cos(2*pi*t))
                tails.append(eye(.021,1)+V((t*.062,.02*sin(t*1.22*pi),-t*.064+vel)))
            tip=tails[-1]
            tails.extend([V((tip.x+.016*smooth(t),tip.y-.071*t,.0018+(tip.z-.0018)*(1-smooth(t*3)))) for t in (i/24 for i in range(1,25))])
        else:
            for j in range(42):
                t=j/41
                tails.append(eye(.021,1)+V((.032*sin(pi*t),.006+.013*sin(2*pi*t),.009*sin(pi*t)-.007*t)))
        path('Hanging lace',tails,.0017,lace,p)
    one(.177,.241,-59,True)
    one(.288,.384,29,False)


def skyline():
    """Night exterior at full scale. The mullions travel against the skyline."""
    rng=random.Random(80217)
    r=rng.uniform
    group={}
    def batch(name,m,x,y,z,width,depth,height,yaw=0):
        vs,fs=group.setdefault((name,m),([],[]))
        idx=len(vs);c,s=cos(yaw),sin(yaw)
        for d in (-height/2,height/2):
            for u,v in ((-1,-1),(1,-1),(1,1),(-1,1)):
                dx,dy=width*.5*u,depth*.5*v
                vs.append((x+c*dx-s*dy,y+s*dx+c*dy,z+d))
        fs.extend([tuple(idx+j for j in f) for f in loop_faces(4)])
    # The horizon glows over the rooftops. Individual windows use real
    # depth of field and the same iris as the objects in the room.
    sky_m=paint('Rain glow','152d41',.88,light='79bffe',power=.56)
    sky_m.cycles.emission_sampling='NONE'
    coord=node(sky_m,'ShaderNodeTexCoord')
    axis=node(sky_m,'ShaderNodeSeparateXYZ')
    ramp=node(sky_m,'ShaderNodeValToRGB').color_ramp
    ramp.elements.remove(ramp.elements[-1])
    for j,(z,tint) in enumerate([(.18,'bdb8ad'),(.35,'93bedb'),(.46,'6695c6'),(.60,'385782'),(.87,'102646')]):
        knot=ramp.elements.new(z) if j else ramp.elements[0]
        knot.position=z;knot.color=(*color(tint),1.)
    link(sky_m,coord.outputs['Generated'],axis.inputs[0])
    gradient=next(n for n in sky_m.node_tree.nodes if n.type=='VALTORGB')
    link(sky_m,axis.outputs['Z'],gradient.inputs[0])
    link(sky_m,gradient.outputs[0],pbr(sky_m).inputs['Emission Color'])
    batch('Storm sky',sky_m,0,244,50,600,2,300)
    palette=[('ffc181',2.25),('dbedff',2.48),('6395bb',.94),('ffc477',3.25),('a2b6dd',1.13)]
    bulbs=[paint('Apartment light','333f55',.57,light=c,power=k) for c,k in palette]
    blocks=[paint('Rainlit towers','151928',.91,light=color_,power=k) for color_,k in
            [('2c415b',.17),('345476',.18),('32445a',.24),('557ca8',.32),('648db9',.36)]]
    for m in blocks+bulbs:m.cycles.emission_sampling='NONE'
    for layer,radius in enumerate([170,99]):
        a=-1.02
        while a<1.04:
            y=radius*r(.85,1.11)
            w=r(.054,.147)*y
            depth=r(9.,18.)
            x=a*y+w*.5
            top=r(.111,.318 if not layer else .269)*y
            az=r(-.22,.26)
            c,s=cos(az),sin(az)
            def detail(x0,y0,z0,material,w,d,h):
                batch('Apartments',material,x+c*x0-s*y0,y+s*x0+c*y0,z0,w,d,h,az)
            block=rng.choice(blocks[:3] if layer else blocks[3:])
            detail(0,0,(top-28)*.5,block,w,depth,top+28)
            if r(0,1)<.78:
                detail(w*r(-.24,.24),-depth*.18,top+.72,block,w*r(.13,.52),depth*.28,1.53)
            if r(0,1)<.22:detail(w*.23,0,top+2.3,block,.15,.15,4.6)
            width=max(2,round(w/r(2.1,2.87)))
            pane_w=r(.59,1.11);pane_h=r(.72,1.3)
            floor_height=r(2.76,3.3)
            rows=int((top+5.)/floor_height)
            for row in range(rows):
                floor=top-(row+.6)*floor_height
                for column in range(width):
                    if r(0,1)>(.185 if not layer else .289):continue
                    ix=w*((column+.5)/width-.5)
                    light=rng.choice(bulbs if layer else bulbs[1:])
                    detail(ix,-depth*.5-.08,floor,light,pane_w,.18,pane_h*r(.82,1))
            a+=w/y+r(-.008,.049)
    for (name,m),(vs,fs) in group.items():
        ob=mesh(name,vs,fs,m)
        ob.visible_diffuse=False;ob.visible_shadow=False
    # A slight reflection of the room in the window.
    m=paint('Window reflection','0e1723',.139,.69)
    tree=m.node_tree
    out=tree.nodes.get('Material Output')
    mix=node(m,'ShaderNodeMixShader')
    clear=node(m,'ShaderNodeBsdfTransparent')
    mix.inputs[0].default_value=.036
    link(m,clear.outputs[0],mix.inputs[1])
    link(m,pbr(m).outputs[0],mix.inputs[2])
    link(m,mix.outputs[0],out.inputs['Surface'])
    mesh('Window glass',[(-.907,.921,.089),(.955,.921,.089),(.955,.921,1.844),(-.907,.921,1.844)],[(0,1,2,3)],m)


def extras():
    global drizzle,rainfall,cloth,street,cinder,sky_lights
    rr=random.Random(41170).uniform
    # Crocheted bedside mat with a rope edge in the spill from the lamp.
    yarn=patina('Mat','73513c',.83,870,.0012,.69,fuzz=.37)
    weft=patina('Golden twine','875536',.77,774,.00047,.44,fuzz=.3)
    dark=paint('Dark stitch','5d4537',.79)
    base=make('Crochet',pos=(-.229,.328,.00012))
    def wave(t,mul,rise):
        return (.342*mul*cos(t),.197*mul*sin(t),rise)
    n=136
    verts=[wave(i*TAU/n,1,z) for z in (0,.0047) for i in range(n)]
    mesh('Mat backing',verts,loop_faces(n),yarn,parent=base,bevel=.0018)
    for i in range(14):
        row=.781+i*.01553
        for j in range(2):
            h=164+i*4
            pts=[wave(t,row+.0033*sin(t*h+pi*j),.0047+.00077*cos(t*h+pi*j)) for t in (u*TAU/(4*h) for u in range(h*4))]
            path('Braided edge',pts,.00142,(weft if i%4 else dark) if j else yarn,base,0,True)
    loops=[]
    for j in range(321):
        t=TAU*j/321
        loops.append([wave(t+.0106*sin(pi*u/7),1.0+.061*u/7,.0029+.00109*cos(pi*u/5)) for u in range(8)])
    ribbon('Fringe',loops,.00068,yarn,base,0)
    # Cover the end of the bed. The hem falls around a round corner.
    m=patina('Blue linen','263b57',.74,680,.00064,.42,fuzz=.58)
    link(m,texture(m,'night').outputs[0],pbr(m).inputs['Base Color'])
    nx,ny=103,38
    vs=[];uv=[]
    for j in range(ny):
        v=j/(ny-1)
        for i in range(nx):
            u=i/(nx-1)
            x=.0011+.0057*cos(u*58+v*.41)+.016*sin(u*13.-v)
            y=.337+.680*u
            z=.063+v*.408+.021*sin(u*6.7-v*.41)+.009*sin(u*14)
            vs.append((x,y,z));uv.append((u*1.7,v*1.2))
    mesh('Hanging spread',vs,grid(nx,ny),m,smooth=True,uv=uv)
    path('Bound hem',vs[:nx],.0037,yarn)
    # Beyond the pane, distant street lights and rain. Static droplets
    # break up the passing car's reflection in the black glass of the phone.
    shade=paint('Window trim','243740',.62)
    skyline()
    for j in range(8):
        z=.77+j*.062
        box('Blind',(.04,.856,z),(1.824,.055,.0052),shade,.001,q=rad(26))
    # Curtain with a narrow edge moved by a draft.
    curtain=patina('Drapes','324961',.79,366,.00039,.44,fuzz=.39)
    nx,ny=58,35
    def drape(u,v,b):
        return (.687+.46*u+.066*max(0,(1-v)**4)*sin(4*u+.52+b),
                .789+.031*cos(u*33+v*.7)+.021*sin(u*61-v*.45)+.076*b*exp(-6*v)*cos(5*u+v*4),
                .033+v*1.66+.015*sin(u*19)+.011*sin(u*54+1.3))
    uv=[(i/(nx-1),j/(ny-1)) for j in range(ny) for i in range(nx)]
    cloth=mesh('Curtain',[drape(*a,-1) for a in uv],grid(nx,ny),curtain,smooth=True)
    cloth.shape_key_add(name='Rest')
    key=cloth.shape_key_add(name='Breeze')
    for a,pt in zip(uv,key.data):pt.co=drape(*a,1)
    drizzle=paint('Raindrops','315073',.12,.31,light='accaff',power=1.6)
    drizzle.cycles.emission_sampling='NONE'
    drops=[]
    for _ in range(1900):
        x=rr(-.764,.835);z=rr(.114,1.273);l=rr(.0005,.0052)
        drops.append([(x,.927,z),(x-l*.07,.927,z+l)])
    ribbon('Beads on glass',drops,.00068,drizzle,seg=0)
    sky_lights=paint('Rain','1d385d',.21,.04,light='bddaff',power=2.8)
    sky_lights.cycles.emission_sampling='NONE'
    streams=[]
    for _ in range(3600):
        x=rr(-.99,1.01);z=rr(.08,5.41);l=rr(.007,.047)
        streams.append([(x,.932,z),(x+.17*l,.932,z+l)])
    # Keep streaks above the sill even when some fall below the floor.
    rainfall=ribbon('Rain in headlamps',streams,.00055,sky_lights,seg=0)
    # A moving catch light, motivated by the storm, never the missing siren.
    street=lamp('Street reflection',(-.17,.743,.719),(.041,.045,.012),'bccde6',.68,.044,.369)
    global skim
    skim=lamp('Print reveal',(.001,.14,.009),(.031,.043,.013),'6698c8',.005,.012,.061)
    skim.data.diffuse_factor=0;skim.data.specular_factor=1.
    cinder=lamp('Cold edge',(.05,.27,.303),(-.11,.224,.159),'a1cffc',.27,.055,.183)
def weather(t):
    rainfall.location=(.019*sin(t*.85),0,-.317*t)
    cloth.data.shape_keys.key_blocks['Breeze'].value=sat(.5+.35*sin(t*1.13)+.11*sin(t*2.26+.4))
    drip=.42+.163*sin(3.2*t-.3)+.085*sin(7.86*t)+.11*sin(1.5*t+.5)
    pbr(drizzle).inputs['Emission Strength'].default_value=1.43*drip
    pbr(sky_lights).inputs['Emission Strength'].default_value=2.45*drip
    street.location.x=.05-.486*smooth((t-5.89)/3.27)
    street.data.energy=.53+1.37*smooth((t-7.16)/1.67)+.11*sin(t*6.24)
    cinder.data.energy=.17+.1*drip+.17*smooth((t-9.)/2.1)


def light_glass(which,i):
    # A thin moving reflection crosses the dormant screen. The light is
    # positioned from the reflected camera ray so the smudge is real gloss.
    facing=(handset.rotation_quaternion if handset.rotation_mode=='QUATERNION' else handset.rotation_euler).to_matrix()
    normal=facing @ Z
    if which=='call':
        u=smooth((i-95)/26)
        x=.0294-.0224*u
        impact=handset.location+facing @ V((x,.0364,.009247))
        skim.data.energy=.021*u
    elif which=='empty':
        u=smooth(i/62)
        impact=handset.location+facing @ V((.007-.039*u,.0364-.018*u,.009247))
        skim.data.energy=(1-u)*.009
    else:
        skim.data.energy=0
        return
    ray=(impact-cam.location).normalized()
    reflected=ray-2*normal.dot(ray)*normal
    skim.location=impact+.127*reflected
    skim.rotation_mode='QUATERNION'
    skim.rotation_quaternion=(-reflected).to_track_quat('-Z','Y')@Quaternion(Z,radians(11))


def loose_phone():
    sys.dont_write_bytecode=True
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    from fall import trajectory
    seq,impacts=trajectory()
    # Shutter samples use sub-frame quaternion keys, including the first
    # and second strikes. Frame one starts on the motion in the room.
    print('Impacts (sec, m/s)',[(round((6+t)/24,4),round(v,2)) for t,v in impacts],flush=True)
    handset.rotation_mode='QUATERNION'
    for t,pt,q in seq:
        handset.location=pt
        handset.rotation_quaternion=q
        handset.keyframe_insert(data_path='location',frame=7+t)
        handset.keyframe_insert(data_path='rotation_quaternion',frame=7+t)
    sc.render.motion_blur_shutter=.275

if __name__=='__main__':render(args())
