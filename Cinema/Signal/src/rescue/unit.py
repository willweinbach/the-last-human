"""Signal / The run and the empty bay. Geometry and motion in SI units."""
from pathlib import Path
import sys
import bpy
import math
from math import pi, sin, cos, sqrt, radians, tan, exp
from mathutils import Vector, Matrix, Euler, Quaternion
from random import Random
from functools import lru_cache
from rescue_edit import N,FPS
ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/'work'/'signal'
TEST=OUT/'.rescue'
SCANS=ROOT.parent/'output'/'imagegen'
sys.path[1:1]=[str(ROOT/'src'), str(ROOT/'src'/'outside')]
import stage
from fabricate import Shop, BOTH, circle
FIRE=(1.,.011,.004)
WARM=(1.,.486,.17)
SODIUM=(1.,.286,.057)
DAY=(.74,.875,1.)
ARC=(.44,.688,1.)
BOUNCE=(.58,.735,1.)
MILK=(1.,.813,.56)
BLACK=(.009,.013,.019)
WHITE=(.707,.712,.704)
SIGN=(.51,.015,.006)
BLUE=(.012,.032,.058)
PIN=(.353,.217,.055)
V=17.85
Z=(0.,0.,1.)
def clamp(t):return max(0.,min(1.,t))
def ease(t):return (3.-2.*clamp(t))*clamp(t)**2
def mix(a,b,t):return a+(b-a)*t
def stagezero(shot,w,samples,gpu=False):
    global s,OFFSET
    OFFSET=N["run-wide"] if shot=="run-close" else 0
    s=stage.start('SIGNAL / Rescue / '+shot,w,samples,False)
    s.render.resolution_y=round(w*1080/2048)
    s.render.image_settings.color_mode='RGB'
    s.render.image_settings.color_depth='16'
    s.render.image_settings.compression=10
    s.world.cycles.sampling_method='MANUAL'
    s.world.cycles.sample_map_resolution=256
    s.cycles.tile_size=4096
    s.cycles.use_auto_tile=False
    s.render.use_motion_blur=True
    s.render.motion_blur_shutter=.41 if shot=='run-wide' else .184 if shot=='run-close' else .46
    s.cycles.device='CPU'
    if gpu:
        stage.device()
        s.render.compositor_device='GPU'
        s.render.compositor_precision='AUTO'
        if s.cycles.device!='GPU':raise RuntimeError('Metal requested, but Cycles is in CPU mode')
    s.cycles.denoising_use_gpu=gpu
    bpy.context.preferences.edit.keyframe_new_interpolation_type='LINEAR'
    s.cycles.use_adaptive_sampling=samples>16
    s.cycles.adaptive_min_samples=min(samples,6)
    s.cycles.adaptive_threshold=.065
    s.cycles.use_denoising=True
    s.cycles.denoising_prefilter='FAST'
    s.cycles.denoising_quality='BALANCED'
    s.cycles.max_bounces=4
    s.cycles.diffuse_bounces=1
    s.cycles.glossy_bounces=3
    s.cycles.transmission_bounces=2
    s.cycles.transparent_max_bounces=12
    s.cycles.sample_clamp_indirect=5.75
    s.cycles.sample_clamp_direct=185.
    s.cycles.use_animated_seed=False
    s.cycles.seed=701
    s.render.threads_mode='FIXED'
    requested=int(sys.argv[sys.argv.index('-t')+1]) if '-t' in sys.argv else 2
    s.render.threads=max(1,min(2,requested))
    s.frame_end=N[shot]
    s.view_settings.exposure=-.634 if shot!='bay' else -1.224
    s.view_settings.look='AgX - Medium High Contrast'
    stage.view.data.sensor_fit='HORIZONTAL'
    stage.view.data.clip_start=.04
    stage.view.data.clip_end=470
    stage.view.data.dof.use_dof=True
    stage.view.data.dof.aperture_blades=8
    stage.view.data.dof.aperture_ratio=1.34
    return s

def paint(name,rgb,metal=.1,rough=.32,coat=.05,light=0):
    return stage.lit('R7 · '+name,rgb,metal,rough,coat,emit=light)
# These means and contrast ranges are also used when opening the scene on
# a workstation without the project's high-resolution material cache.
SURFACES={
    'asphalt':(65,29,71.),'roadPools':(94,42,3.73),'rubber':(68,31,24.),
    'fleetTopcoat':(213,23,35.),'rain':(24,51,98.),'concrete':(175,24,8.),
    'highwayPaint':(156,62,18.),'rainCrete':(104,50,4.8),'floorWear':(170,34,7.4),
}
def finish_detail(m,key,vector):
    center,delta,frequency=SURFACES[key]
    t=m.node_tree
    noise=t.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=frequency
    noise.inputs['Detail'].default_value=6.
    noise.inputs['Roughness'].default_value=.614
    t.links.new(vector,noise.inputs['Vector'])
    low=max(.0,(center-delta)/255.)
    high=min(1.,(center+delta)/255.)
    return mapped(m,noise.outputs['Fac'],.233,.767,low,high)

def image_nodes(m,key,span=1.,floor=False):
    """A scan is a material sample mapped at a fixed physical size."""
    tree=m.node_tree;link=tree.links.new;new=tree.nodes.new
    co=new('ShaderNodeTexCoord')
    scale=new('ShaderNodeVectorMath');scale.operation='MULTIPLY'
    scale.inputs[1].default_value=(1/span,(16./9 if floor else 1.)/span,16./(9.*span))
    link(co.outputs['Object'],scale.inputs[0])
    file=SCANS/(key+'.png')
    if not file.is_file():
        print('Using procedural surface for',key,flush=True)
        return finish_detail(m,key,scale.outputs[0])
    pic=new('ShaderNodeTexImage')
    pic.image=bpy.data.images.load(str(file),check_existing=True)
    pic.image.colorspace_settings.name='Non-Color'
    pic.interpolation='Linear'
    if not floor:pic.projection='BOX';pic.projection_blend=.15
    link(scale.outputs[0],pic.inputs[0])
    gray=new('ShaderNodeRGBToBW');link(pic.outputs[0],gray.inputs[0])
    return gray.outputs[0]

def mapped(m,source,x0,x1,a,b,target=None):
    n=m.node_tree.nodes.new('ShaderNodeMapRange')
    for j,v in enumerate((x0,x1,a,b),1):n.inputs[j].default_value=v
    links=m.node_tree.links
    links.new(source,n.inputs[0])
    if target is not None:links.new(n.outputs[0],target)
    return n.outputs[0]
def shot_skin(m,key,span,center,delta,amplitude,relief,floor=False,coat=0.):
    tree=m.node_tree;link=tree.links.new;new=tree.nodes.new
    bs=tree.nodes.get('Principled BSDF')
    gray=image_nodes(m,key,span,floor)
    x0=(center-delta)/255;x1=(center+delta)/255
    if amplitude:
        tint=new('ShaderNodeVectorMath');tint.operation='SCALE'
        tint.inputs[0].default_value=tuple(bs.inputs['Base Color'].default_value)[:3]
        mapped(m,gray,x0,x1,1-amplitude,1+amplitude,tint.inputs['Scale'])
        link(tint.outputs[0],bs.inputs['Base Color'])
        rough=bs.inputs['Roughness'].default_value
        spread=min(.17,amplitude*.54)
        mapped(m,gray,x0,x1,max(.06,rough-spread),min(.95,rough+spread),bs.inputs['Roughness'])
    if relief:
        bump=new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.58
        bump.inputs['Distance'].default_value=relief
        link(gray,bump.inputs['Height'])
        link(bump.outputs[0],bs.inputs['Normal'])
        if coat:link(bump.outputs[0],bs.inputs['Coat Normal'])
    if coat:
        bs.inputs['Coat Weight'].default_value=coat
        bs.inputs['Coat Roughness'].default_value=.095
        bs.inputs['Coat IOR'].default_value=1.335
    return m

def wet(m,span=14):
    shot_skin(m,'asphalt',2.58,65,29,.53,.0095,True,.8)
    b=m.node_tree.nodes.get('Principled BSDF')
    pool=image_nodes(m,'roadPools',span,True)
    mapped(m,pool,.27,.519,.09,.91,b.inputs['Coat Weight'])
    mapped(m,pool,.218,.49,.291,.072,b.inputs['Coat Roughness'])
    bump=next(n for n in m.node_tree.nodes if n.type=='BUMP')
    mapped(m,pool,.26,.5,.96,.16,bump.inputs['Strength'])
    return m

def palette(running=True):
    mat={}
    def add(n,*v):mat[n]=paint(n,*v);return mat[n]
    shot_skin(add('ivory',WHITE,.185,.242,.45),'fleetTopcoat',2.,213,23,.069,.0003,False,.7)
    add('letter',(.007,.019,.047),.13,.28,.58)
    shot_skin(add('red',SIGN,.19,.235,.6),'fleetTopcoat',1.3,214,18,.14,.00029,False,.7)
    add('gold',PIN,.65,.26,.3)
    add('navy',BLUE,.24,.262,.54)
    add('badge',(.015,.122,.245),.07,.28,.61)
    add('linen',(.81,.794,.686),.03,.335,.21)
    add('black',(.006,.008,.012),.1,.245,.16)
    add('shadow',(.0013,.0019,.0028),0,.89)
    add('seal',(.013,.016,.018),.07,.441,.14)
    shot_skin(add('rubber',(.024,.026,.029),.012,.516,.16),'rubber',.36,68,31,.34,.0012,False,.24)
    add('tread',(.016,.019,.021),.035,.355,.19)
    add('chrome',(.69,.712,.725),.942,.115,.29)
    add('alloy',(.529,.552,.564),.804,.238,.18)
    add('steel',(.216,.224,.228),.721,.283,.09)
    add('iron',(.072,.077,.079),.73,.351,.25)
    add('graphite',(.035,.038,.04),.57,.306,.21)
    add('zinc',(.338,.346,.345),.68,.359,.22)
    add('brass',(.425,.262,.073),.7,.324,.26)
    add('reflector',(.61,.12,.009),.3,.215,.286)
    add('pewter',(.154,.178,.187),.568,.194,.571)
    add('lens-red',(.27,.003,.001),.28,.12,.74)
    add('lens-white',(.444,.488,.52),.77,.227,.69)
    for n,r in [('screen',(.018,.035,.045)),('sidewindow',(.008,.018,.022)),('glass',(.013,.027,.037))]:
        p=add(n,r,.45,.094,.707)
        shot_skin(p,'rain',1.3,24,51,.23,.00047,False,.788)
    for n,c,e in [('lamp',DAY,129),('park',WARM,15),('marker',SODIUM,9),('tail',FIRE,10),
                  ('head-pass',ARC,18),('tail-pass',FIRE,8)]:
        add(n,c if running else tuple(.079*u for u in c),.32,.142,.36,e if running else 0)
    for k in 'AB':
        for n,c in [('red',FIRE),('ice',DAY)]:
            dark=tuple(.11*u for u in c)
            add('pulse'+n+k,dark,.16,.193,.23,.25 if running else 0)
            add('pixel'+n+k,tuple(.192*u for u in c),.33,.211,.47,.445 if running else 0)
            for name in ('pulse','pixel'):
                bs=mat[name+n+k].node_tree.nodes.get('Principled BSDF')
                bs.inputs['Emission Color'].default_value=(*c,1.)
    for n,c,e in [('amber',WARM,9),('sodium',SODIUM,32),('cool',ARC,5),('warm',MILK,6),
                  ('white',DAY,15),('cold',DAY,3),('live',FIRE,12),('green',(.017,.89,.43),6),
                  ('cyan',(.12,.718,.95),12),('led',(.276,.391,.474),.71)]:
        add('emit-'+n,c,.1,.164,.08,e)
    wet(add('road',(.041,.045,.049),.035,.48))
    shot_skin(add('white',(.582,.576,.529),.035,.415),'highwayPaint',1.64,156,62,.7,.003,True,.5)
    shot_skin(add('yellow',(.769,.339,.043),.045,.395),'highwayPaint',1.43,156,62,.5,.0031,True,.53)
    for i,t in enumerate((.077,.171,.232,.32)):
        shot_skin(add('cast'+str(i),(t,t*.96,t*.872),.013,.56,.148),'rainCrete',5.81,104,50,.554,.0061)
    shot_skin(add('pavement',(.146,.143,.14),.042,.451,.273),'concrete',3.12,175,24,.364,.004,True,.489)
    shot_skin(add('floor',(.113,.134,.15),.085,.34,.285),'floorWear',3.21,170,34,.339,.0017,True,.627)
    add('brick',(.13,.07,.048),.034,.52,.03)
    add('mortar',(.244,.235,.203),.063,.68)
    add('rust',(.251,.079,.033),.47,.342,.066)
    add('hazard',(.714,.295,.025),.18,.24,.44)
    add('pine',(.113,.159,.112),.17,.51)
    add('teal',(.037,.132,.127),.16,.29)
    for i,t in enumerate((.021,.037,.083,.158,.193)):
        add('city'+str(i),(t*.83,t*.91,t),.226,.365,.14)
    for i,t in enumerate((.012,.022,.053,.076)):
        add('glaze'+str(i),(t*.72,t,t*1.317),.486,.176,.271)
    for i,t in enumerate((.093,.239,.451,.873,1.61,3.15,5.0)):
        for k,rgb in [('c',ARC),('w',WARM),('n',MILK),('r',(1.,.2,.096))]:
            add('window'+k+str(i),tuple(q*.44 for q in rgb),.27,.19,.18,t)
    wet_glass(mat,running)
    road_dust(mat,running)
    from formed import coach_materials
    coach_materials(mat,running)
    return mat

class Rig(Shop):
    def __init__(self,mat):
        super().__init__(mat);self.added=[]
        self.skins={}
    def skin(self,material,points,faces):
        # Rolled metal, blown glass, machined coves and curved bodywork.
        # Separate normal islands at seams keep broad highlights continuous.
        vv,ff=self.skins.setdefault(material,([],[]))
        offset=len(vv)
        vv.extend(tuple(self.pt(p)) for p in points)
        ff.extend(tuple(offset+i for i in face) for face in faces)
    def parent(self,name,root,smooth=False):
        objects=self.flush(name)+self.added
        for material,(vertices,faces) in self.skins.items():
            if faces:objects.append(stage.mesh(name+' · formed '+material,vertices,faces,self.mat[material],smooth=True))
        self.skins.clear()
        for obj in objects:
            obj.parent=root
            if smooth and obj.type=='MESH':
                for face in obj.data.polygons:face.use_smooth=True
        self.added=[]
        return objects
    def tag(self,body,mat,p,width,height,normal=(0,-1,0),up=(0,0,1),font='DIN Alternate Bold',tracking=1.,depth=.00056):
        """Ordinary raised cut vinyl. Size by lettering extents rather than font em."""
        letters=bpy.data.curves.new('Panel lettering','FONT')
        letters.body=body;letters.align_x='CENTER';letters.align_y='CENTER'
        letters.space_character=tracking
        letters.font=typeface(font)
        letters.extrude=depth
        letters.resolution_u=5
        letters.materials.append(self.mat[mat])
        ob=stage.object3('R7 · '+body,letters)
        bpy.context.view_layer.update()
        lo=Vector([min(pt[k] for pt in ob.bound_box) for k in range(3)])
        hi=Vector([max(pt[k] for pt in ob.bound_box) for k in range(3)])
        n=Vector(normal).normalized();u=Vector(up).normalized();r=u.cross(n).normalized();u=n.cross(r).normalized()
        sc=Matrix.Diagonal((width/(hi.x-lo.x),height/(hi.y-lo.y),1.,1.))
        tr=Matrix.Translation(Vector(p))@Matrix((r,u,n)).transposed().to_4x4()
        ob.matrix_world=self.matrix@tr@sc@Matrix.Translation(-.5*(hi+lo))
        self.added.append(ob)
        return ob
    def lamp(self,name,p,target,rgb,power,w,h=None,spread=pi,gloss=1):
        ob=super().lamp(name,p,target,rgb,power,w,h,spread,gloss)
        self.added.append(ob);return ob
    def point(self,*args,**kw):
        ob=super().point(*args,**kw);self.added.append(ob);return ob
    def spot(self,name,p,target,rgb,power,radius=.05,angle=.77,soft=.7):
        d=bpy.data.lights.new(name,'SPOT')
        d.color=rgb;d.energy=power;d.shadow_soft_size=radius;d.spot_size=angle;d.spot_blend=soft
        ob=stage.object3(name,d,self.pt(p))
        ob.rotation_euler=((self.pt(target)-ob.location).to_track_quat('-Z','Y')).to_euler()
        self.added.append(ob)
        return ob
    def glasspane(self,mat,coords):
        self.geo(mat,coords,[tuple(range(len(coords)))])
    def closed(self,mat,r,pts):
        self.wire(mat,r,pts+[pts[0]],1)

@lru_cache(None)
def typeface(fname):
    path=Path('/System/Library/Fonts/Supplemental')/(fname+'.ttf')
    return bpy.data.fonts.load(str(path),check_existing=True) if path.exists() else bpy.data.fonts[0]

def move(p,parent=None):
    return stage.object3(p,None,(0,0,0),parent)
def pulse(i,b=False):
    # Alternating bank burst, one period every 0.58 seconds.
    t=(i+(7 if b else 0))%14
    return (.008,.155,1.,.955,.49,.957,.765,.182,.056,.014,.006,.005,.002,.004)[t]
def key(ob,field,frame,value):stage.key(ob,field,frame,value)
def absolute_frame(frame):return frame+OFFSET
def drive_y(frame):return -V*(absolute_frame(frame)-1)/FPS
def pin_camera(frame,eye,look,lens,focus,stop=3.8,roll=0):
    c=stage.view
    stage.cam(eye,look,lens,0,roll,frame)
    c.data.dof.use_dof=True
    c.data.dof.aperture_fstop=stop
    v=(Vector(look)-Vector(eye)).normalized()
    key(c.data.dof,'focus_distance',frame,max(.09,(Vector(focus)-Vector(eye)).dot(v)))


def wet_glass(mat,running):
    for name in ('screen','sidewindow'):
        m=mat[name];t=m.node_tree
        output=t.nodes.get('Material Output');bs=t.nodes.get('Principled BSDF')
        e=t.nodes.new('ShaderNodeBsdfTransparent')
        e.inputs[0].default_value=(.376,.465,.541,1.) if running else (.278,.335,.451,1.)
        mix=t.nodes.new('ShaderNodeMixShader')
        mix.inputs[0].default_value=.61 if name=='screen' else .509
        t.links.new(bs.outputs[0],mix.inputs[1])
        t.links.new(e.outputs[0],mix.inputs[2])
        t.links.new(mix.outputs[0],output.inputs['Surface'])
        bs.inputs['Metallic'].default_value=.16
        bs.inputs['Coat Roughness'].default_value=.084
        for bump in (n for n in t.nodes if n.type=='BUMP'):
            bump.inputs['Distance'].default_value=.00066 if running else .000121
    mat['dial']=paint('Dash instruments',(.059,.435,.504),.16,.113,.41,3.165 if running else 0.)
    mat['tracker']=paint('Traffic witness',(.575,.368,.164),.16,.222,.358,1.818 if running else 0.)
    mat['fibre']=paint('Woven upholstery',(.077,.079,.088),.027,.513,.128)
    mat['webbing']=paint('Seat belt',(.032,.034,.038),.027,.578,.041)

def road_dust(mat,running):
    """A larger drop of mud is likelier to reach the sill than the shoulder."""
    for name in ('ivory','red','navy','chrome'):
        m=mat[name];tree=m.node_tree
        new=tree.nodes.new;link=tree.links.new
        bs=tree.nodes.get('Principled BSDF')
        old=bs.inputs['Base Color']
        attr=new('ShaderNodeTexCoord')
        sep=new('ShaderNodeSeparateXYZ')
        link(attr.outputs['Object'],sep.inputs[0])
        h=sep.outputs[2]
        noise=new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=9.71;noise.inputs['Detail'].default_value=4.
        fine=new('ShaderNodeTexNoise');fine.inputs['Scale'].default_value=198.;fine.inputs['Detail'].default_value=2.
        link(attr.outputs['Object'],noise.inputs['Vector']);link(attr.outputs['Object'],fine.inputs['Vector'])
        def op(a,b,key):
            m=new('ShaderNodeMath');m.operation=key
            link(a,m.inputs[0]);link(b,m.inputs[1]);return m.outputs[0]
        depth=mapped(m,h,.329,1.037,(.31 if name=='chrome' else .56) if running else .113,.017)
        amount=mapped(m,noise.outputs[0],.304,.706,.193,1.)
        speck=mapped(m,fine.outputs[0],.401,.654,.204,1.)
        factor=op(op(amount,speck,'MULTIPLY'),depth,'MULTIPLY')
        tint=new('ShaderNodeMixRGB');tint.blend_type='MIX'
        if old.links:link(old.links[0].from_socket,tint.inputs[1])
        else:tint.inputs[1].default_value=old.default_value
        tint.inputs[2].default_value=(.079,.063,.043,1.)
        link(factor,tint.inputs[0]);link(tint.outputs[0],old)
        rough=bs.inputs['Roughness']
        if rough.links:
            prev=rough.links[0].from_socket
        else:
            value=new('ShaderNodeValue');value.outputs[0].default_value=rough.default_value;prev=value.outputs[0]
        link(op(prev,factor,'ADD'),rough)

