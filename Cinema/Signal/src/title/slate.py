"""The closing logo is dimensional type in a light stage.

The actual Anton and Chakra Petch outlines form two workpieces. All motion,
including very short shears of physical strips, is baked into the blend file.
"""
import argparse, math, sys, time
from pathlib import Path
import bpy as b
from mathutils import Vector, Matrix
import bmesh

ROOT=Path(__file__).resolve().parents[3]
BASE=ROOT/'work/signal'
TMP=BASE/'title-study'
FPS=24
END=144
cfg=argparse.ArgumentParser()
cfg.add_argument('--width', type=int, default=1024)
cfg.add_argument('--samples', type=int, default=9)
cfg.add_argument('--marks', type=int, nargs='+')
cfg.add_argument('--master',action='store_true')
cfg.add_argument('--gpu',action='store_true')
cfg.add_argument('--threads',type=int,default=2)
cfg.add_argument('--save',action='store_true')
cfg.add_argument('--setup',action='store_true')
cfg.add_argument('--resume',action='store_true')
args=cfg.parse_args(sys.argv[sys.argv.index('--')+1:])
b.ops.wm.read_factory_settings(use_empty=True)
S=b.context.scene
S.name='27 • The Last Human'
S.world=b.data.worlds.new('Absorbing stage')
S.world.use_nodes=True
S.world.node_tree.nodes['Background'].inputs[1].default_value=0
R=S.render
R.engine='CYCLES'
R.fps=FPS
R.threads_mode='FIXED'
R.threads=args.threads
R.resolution_percentage=100
R.resolution_x=4096 if args.master else args.width
R.resolution_y=round(R.resolution_x*2160/4096)
R.image_settings.file_format='PNG'
R.image_settings.color_mode='RGB'
R.image_settings.color_depth='16' if args.master else '8'
R.image_settings.compression=11
R.use_persistent_data=True
S.frame_start=1
S.frame_end=END
S.cycles.tile_size=4096
S.cycles.samples=args.samples
S.cycles.use_adaptive_sampling=True
S.cycles.adaptive_min_samples=4
S.cycles.adaptive_threshold=.048
S.cycles.max_bounces=3
S.cycles.diffuse_bounces=1
S.cycles.glossy_bounces=2
S.cycles.use_animated_seed=False
S.cycles.use_denoising=True
S.cycles.denoising_quality='HIGH'
S.cycles.denoising_use_gpu=args.gpu
S.cycles.device='GPU' if args.gpu else 'CPU'
if args.gpu:
    prefs=b.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='METAL'
    prefs.get_devices()
    for dev in prefs.devices:
        dev.use=dev.type=='METAL'
S.view_settings.view_transform='AgX'
S.view_settings.look='AgX - Medium High Contrast'
S.view_settings.exposure=-.23
out=BASE/'title' if args.master else TMP/f'preview-{args.width}'
out.mkdir(parents=True,exist_ok=True)
R.filepath=str(out)+'/'


def make(name,data):
    obj=b.data.objects.new(name,data)
    S.collection.objects.link(obj)
    return obj


def metal(name,albedo,hi,rough,mix,grain):
    mat=b.data.materials.new(name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    surf=nodes.get('Principled BSDF')
    surf.inputs['Base Color'].default_value=(*albedo,1)
    surf.inputs['Metallic'].default_value=mix
    surf.inputs['Roughness'].default_value=rough
    surf.inputs['Coat Weight'].default_value=.22
    surf.inputs['Coat Roughness'].default_value=.19
    def node(kind,x,y):
        v=nodes.new('ShaderNode'+kind)
        v.location=(x,y)
        return v
    xyz=node('NewGeometry',-1480,0)
    mapping=node('VectorMath',-1260,-160)
    mapping.operation='MULTIPLY'
    mapping.inputs[1].default_value=(1.,17.,1.)
    link(xyz.outputs['Position'],mapping.inputs[0])
    scratch=node('TexNoise',-1040,-160)
    scratch.inputs['Scale'].default_value=41.
    scratch.inputs['Detail'].default_value=2.
    scratch.inputs['Roughness'].default_value=.6
    link(mapping.outputs[0],scratch.inputs[0])
    bump=node('Bump',-520,-220)
    bump.inputs['Strength'].default_value=grain
    bump.inputs['Distance'].default_value=.0017
    link(scratch.outputs['Fac'],bump.inputs['Height'])
    link(bump.outputs['Normal'],surf.inputs['Normal'])
    n=node('TexNoise',-1040,220)
    n.inputs['Scale'].default_value=8.7
    n.inputs['Detail'].default_value=6.5
    n.inputs['Roughness'].default_value=.69
    link(xyz.outputs['Position'],n.inputs[0])
    ramp=node('ValToRGB',-650,310)
    ramp.color_ramp.elements[0].position=.22
    ramp.color_ramp.elements[0].color=(*albedo,1)
    ramp.color_ramp.elements[1].position=.77
    ramp.color_ramp.elements[1].color=(*hi,1)
    link(n.outputs['Fac'],ramp.inputs['Fac'])
    link(ramp.outputs[0],surf.inputs['Base Color'])
    value=node('MapRange',-680,14)
    value.inputs[3].default_value=rough-.08
    value.inputs[4].default_value=rough+.09
    link(scratch.outputs['Fac'],value.inputs[0])
    link(value.outputs[0],surf.inputs['Roughness'])
    return mat

face=metal('Brushed platinum • fronts',(.46,.485,.515),(.76,.775,.80),.288,.738,.053)
edge=metal('Black nickel • bevels',(.14,.145,.155),(.45,.48,.5),.235,.85,.035)
under=metal('Oxide red • backing',(.23,.002,.009),(.56,.008,.014),.34,.68,.051)
prefix=metal('Fine ceramic • top line',(.54,.59,.64),(.76,.78,.81),.30,.39,.036)


def letter(c,idx,font,size,depth,bevel,mat):
    curve=b.data.curves.new('Cut '+str(idx),'FONT')
    curve.body=c
    curve.font=font
    curve.resolution_u=10
    curve.extrude=depth
    curve.bevel_depth=bevel
    curve.bevel_resolution=4
    curve.size=size
    curve.fill_mode='BOTH'
    obj=make(c,curve)
    b.context.view_layer.update()
    deps=b.context.evaluated_depsgraph_get()
    mesh=b.data.meshes.new_from_object(obj.evaluated_get(deps))
    b.data.objects.remove(obj,do_unlink=True)
    b.data.curves.remove(curve)
    geom=bmesh.new()
    geom.from_mesh(mesh)
    bmesh.ops.remove_doubles(geom,verts=list(geom.verts),dist=.000003)
    geom.normal_update()
    for poly in geom.faces:
        poly.material_index=0 if poly.normal.z>.997 else 1
        poly.smooth=abs(poly.normal.z)<.998
    geom.to_mesh(mesh)
    geom.free()
    mesh.materials.append(mat)
    mesh.materials.append(edge)
    return mesh


def title(name,fontfile,text,cap,track,y,extrude,bevel,mat):
    font=b.data.fonts.load(str(TMP/(fontfile+'.ttf')))
    probe=letter('H',0,font,1.,0.,0.,mat)
    unit=max(v.co.y for v in probe.vertices)-min(v.co.y for v in probe.vertices)
    b.data.meshes.remove(probe)
    x=0
    items=[]
    for i,c in enumerate(text):
        if c==' ':
            x+=cap*.58
            continue
        mesh=letter(c,i,font,cap/unit,extrude,bevel,mat)
        xmin=min(v.co.x for v in mesh.vertices)
        xmax=max(v.co.x for v in mesh.vertices)
        for v in mesh.vertices:
            v.co.x+=x-xmin
            v.co.y+=y
            v.co.z-=extrude+bevel
        x+=xmax-xmin+track
        items.append(make(c,mesh))
    for o in items:
        o.select_set(True)
    b.context.view_layer.objects.active=items[0]
    b.ops.object.join()
    obj=b.context.view_layer.objects.active
    obj.name=name
    obj.data.name=name
    for v in obj.data.vertices:
        v.co.x-=(x-track)*.5
    b.ops.object.select_all(action='DESELECT')
    b.data.fonts.remove(font)
    return obj,x-track

letters,width=title('Human','anton','HUMAN',.8,.039,-.526,.049,.0042,face)
small,w=title('The Last','chakra-petch','THE LAST',.186,.101,.384,.022,.0023,prefix)
print('TYPE WIDTH',width,w)
# A second, coated rear casting shows through during the two mechanical slips.
shell=make('Oxide rear casting',letters.data.copy())
shell.data.materials.clear()
shell.data.materials.append(under)
for polygon in shell.data.polygons:
    polygon.material_index=0
shell.location.z=-.116
slabs=[]
cuts=[-1.,-.319,-.302,.027,.122,1.]
for i in range(len(cuts)-1):
    m=letters.data.copy()
    bm=bmesh.new()
    bm.from_mesh(m)
    for pos,keep_positive in [(cuts[i],True),(cuts[i+1],False)]:
        geom=list(bm.verts)+list(bm.edges)+list(bm.faces)
        bmesh.ops.bisect_plane(bm,geom=geom,plane_co=(0,pos,0),plane_no=(0,1,0),dist=.0000001,
                                clear_inner=keep_positive,clear_outer=not keep_positive)
    bm.normal_update()
    bm.to_mesh(m)
    bm.free()
    m.name=f'Cut plane {i+1}'
    o=make(f'HUMAN • sliver {i+1}',m)
    slabs.append(o)
b.data.objects.remove(letters,do_unlink=True)

cam=make('55 mm • retreat',b.data.cameras.new('55 mm'))
S.camera=cam
cam.data.lens=55
cam.data.sensor_width=36
cam.data.dof.use_dof=True
cam.data.dof.aperture_fstop=4
cam.data.dof.aperture_blades=9


def bank(name,color,width,length):
    d=b.data.lights.new(name,'AREA')
    d.shape='RECTANGLE'
    d.size=width
    d.size_y=length
    d.color=color
    return make(name,d)


key=bank('Daylight through upper flag',(.91,.953,1),4.3,.84)
fill=bank('Ice bounce',(.69,.81,1),4.4,1.55)
stripe=bank('Traveling white line',(1.,.945,.88),.21,3.9)
rim=bank('Lower warning lamp',(1,.009,.023),3.6,.21)
blade=bank('Edge light',(.73,.81,1),.27,2.6)
runner=bank('Red tracking lamp',(1,.008,.012),.24,2.5)


def orientation(eye,roll=0):
    axis=eye.normalized()
    right=Vector((0,1,0)).cross(axis).normalized()
    up=axis.cross(right)
    return (Matrix((right,up,axis)).transposed() @ Matrix.Rotation(roll,3,'Z')).to_euler()


def set_lamp(obj,location,power,target=(0,0,0),roll=0):
    obj.location=location
    obj.rotation_mode='XYZ'
    obj.rotation_euler=orientation(Vector(location)-Vector(target),roll)
    obj.data.energy=max(0,power)
    for prop in ('location','rotation_euler'):
        obj.keyframe_insert(prop,frame=i)
    obj.data.keyframe_insert('energy',frame=i)


def smooth(x,a,b):
    t=max(0,min(1,(x-a)/(b-a)))
    return t*t*(3-2*t)


for i in range(1,END+1):
    t=(i-1)/(END-1)
    settle=math.exp(-.104*i)
    shrink=math.exp(-.012*(i-1))
    width_gate=4.91-1.14*settle-.47*shrink
    yaw=math.radians(-32*settle-1.38*(1-t))
    pitch=math.radians(8.6*settle+1.8*(1-t))
    target=Vector((-.44*settle,.029-.034*settle,-.008))
    radius=width_gate*55/36
    eye=Vector((math.sin(yaw)*math.cos(pitch),math.sin(pitch),math.cos(yaw)*math.cos(pitch)))
    cam.location=target+eye*radius
    cam.rotation_euler=orientation(eye)
    cam.data.dof.focus_distance=radius+.76*settle
    cam.data.dof.keyframe_insert('focus_distance',frame=i)
    cam.keyframe_insert('location',frame=i)
    cam.keyframe_insert('rotation_euler',frame=i)
    init=smooth(i,1,19)
    die=1-smooth(i,111,138)
    power=(.065+.935*init)*die
    spark={3:.06,4:.18,5:.075,6:.036,11:-.044,12:.014,16:.011,17:-.011,
           59:-.012,60:-.045,61:.018,62:.004,110:.009,111:-.025,112:.01}.get(i,0.)
    for j,o in enumerate(slabs):
        amt=[0,-1.25,0,1,0][j]*spark
        o.location.x=amt
        o.location.z=abs(amt)*.24
        o.keyframe_insert('location',frame=i)
    set_lamp(key,(-1.7+3.34*t,1.48-.62*t,2.1),power*(132+43*math.sin(t*6)),roll=-.16)
    set_lamp(fill,(.62,-1.16+1.04*t,2.8),power*31)
    set_lamp(stripe,(-2.38+5.6*smooth(i,0,125),.31,1.3),power*78,roll=-.39)
    set_lamp(blade,(-2.95,.86,.39),die*(89+218*settle))
    set_lamp(rim,(.25,-1.2,-.055),die*(18+45*settle+110*abs(spark)))
    set_lamp(runner,(2.12-4.55*smooth(i,1,29),-.16,.29),die*(29*settle+19*abs(spark)))
for number,name in [(1,'Reveal'),(19,'Lock on'),(60,'Signal slip'),(111,'Last current'),(139,'Black')]:
    S.timeline_markers.new(name,frame=number)
S.frame_set(33)
if args.save:
    b.context.preferences.filepaths.save_version=0
    b.ops.wm.save_as_mainfile(filepath=str(ROOT/'Signal'/'Title.blend'),compress=True)
if not args.setup:
    for i in args.marks or range(1,END+1):
        target=out/f'{i:04d}.png'
        if args.resume and target.exists():
            continue
        S.frame_set(i)
        scratch=out/f'partial-{i:04d}.png'
        R.filepath=str(scratch)
        start=time.monotonic()
        b.ops.render.render(write_still=True)
        scratch.replace(target)
        print('Printed',target,round(time.monotonic()-start,2),flush=True)
