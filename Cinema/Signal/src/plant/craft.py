"""Physical set construction for SIGNAL's Plant unit. Coordinates are metres."""
from pathlib import Path
from math import sin, cos, pi, tau, radians
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / 'cache'
OUT = ROOT.parents[2] / 'work' / 'signal'
CACHE.mkdir(exist_ok=True, parents=True)

def rgb(code):
    code=code.lstrip('#')
    def channel(v):
        u=int(v,16)/255.
        return u/12.92 if u<=.04045 else ((u+.055)/1.055)**2.4
    return tuple(channel(code[i:i+2]) for i in range(0,6,2))

def mul(c,n): return tuple(max(0,v*n) for v in c)
def ease(x):
    x=max(0.,min(1.,x))
    return x*x*(3-2*x)
def window(f,a,b): return ease((f-a)/(b-a))

def make_material(name):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    return m,m.node_tree.nodes,m.node_tree.links.new

def metal(name,code,rough=.35,metal=.6,age=.7,brush=0.,glow=0.,coat=0.):
    if bpy.data.materials.get(name): return bpy.data.materials[name]
    m,n,join=make_material(name)
    c=rgb(code); m.diffuse_color=(*c,1)
    p=n.get('Principled BSDF')
    def setp(key,val): p.inputs[key].default_value=val
    setp('Base Color',(*c,1));setp('Roughness',rough);setp('Metallic',metal)
    if coat:
        setp('Coat Weight',coat)
        setp('Coat Roughness',.23)
    if glow:
        setp('Emission Color',(*c,1))
        setp('Emission Strength',glow)
    if age:
        def node(kind,x,y):
            z=n.new('ShaderNode'+kind);z.location=(x,y);return z
        def noise(vec,scale,detail,y):
            q=node('TexNoise',-680,y)
            q.inputs['Scale'].default_value=scale
            q.inputs['Detail'].default_value=detail
            q.inputs['Roughness'].default_value=.68
            join(vec,q.inputs[0]); return q.outputs['Fac']
        coords=node('TexCoord',-1210,40)
        v=coords.outputs['Object']
        broad=noise(v,15.,4,420)
        fine_v=v
        if brush:
            k=node('VectorMath',-936,-70); k.operation='MULTIPLY'
            join(v,k.inputs[0]); k.inputs[1].default_value=(.085,1,1) if brush>0 else (1,1,.085)
            fine_v=k.outputs[0]
        fine=noise(fine_v,860 if brush else 613,2,-30)
        patina=node('ValToRGB',-393,380)
        lo,hi=patina.color_ramp.elements
        lo.position=.195;hi.position=.765
        lo.color=(*mul(c,1.-.6*age),1)
        hi.color=(*mul(c,1.+.46*age),1)
        join(broad,patina.inputs[0]);join(patina.outputs[0],p.inputs['Base Color'])
        q=node('Math',-400,-19);q.operation='MULTIPLY_ADD'
        q.inputs[1].default_value=.43*age
        q.inputs[2].default_value=rough-.215*age
        join(fine,q.inputs[0]);join(q.outputs[0],p.inputs['Roughness'])
        bump=node('Bump',-146,-194)
        bump.inputs['Distance'].default_value=.00016 if not brush else .00008
        bump.inputs['Strength'].default_value=.24*age
        join(fine,bump.inputs['Height']);join(bump.outputs['Normal'],p.inputs['Normal'])
    return m

def lit(name,code,watts):
    m=metal(name,code,.275,.13,0.,glow=watts)
    return m,m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength']

def glazed(name,code='effbff',strength=.027):
    if bpy.data.materials.get(name): return bpy.data.materials[name]
    m,n,join=make_material(name)
    # A thin polycarbonate approximation with a Fresnel return and a real
    # clear transmission path. The two faces model two air interfaces.
    trans=n.new('ShaderNodeBsdfTransparent'); trans.location=(-320,270)
    trans.inputs['Color'].default_value=(*rgb(code),1)
    p=n.get('Principled BSDF'); p.location=(-250,0)
    p.inputs['Metallic'].default_value=1
    p.inputs['Base Color'].default_value=(.88,.9,1.,1.)
    p.inputs['Roughness'].default_value=.067
    m1=n.new('ShaderNodeMixShader'); m1.location=(90,200)
    out=n.get('Material Output'); out.location=(370,180)
    f=n.new('ShaderNodeFresnel');f.location=(-690,560)
    f.inputs['IOR'].default_value=1.38
    gloss=n.new('ShaderNodeMath');gloss.operation='MULTIPLY_ADD';gloss.location=(-415,610)
    gloss.inputs[1].default_value=.65;gloss.inputs[2].default_value=strength
    join(f.outputs[0],gloss.inputs[0]);join(gloss.outputs[0],m1.inputs[0])
    join(trans.outputs[0],m1.inputs[1]);join(p.outputs[0],m1.inputs[2]);join(m1.outputs[0],out.inputs['Surface'])
    return m

def make_obj(name,content,p=(0,0,0),parent=None):
    obj=bpy.data.objects.new(name,content);bpy.context.scene.collection.objects.link(obj)
    if parent is not None: obj.parent=parent
    obj.location=p
    return obj

def empty(name,p=(0,0,0),parent=None):return make_obj(name,None,p,parent)

def mesh(name,verts,polys,mat=None):
    m=bpy.data.meshes.new(name)
    m.from_pydata(verts,[],polys);m.update()
    if mat:m.materials.append(mat)
    return m

def web(name,verts,polys,mat,par=None):
    return make_obj(name,mesh(name,verts,polys,mat),parent=par)

def bevel(o,amt,segs=3):
    if amt>0:
        mod=o.modifiers.new('Radiused die','BEVEL');mod.width=amt
        mod.segments=segs; mod.harden_normals=True
        mod.limit_method='ANGLE'
        norm=o.modifiers.new('Broad planes','WEIGHTED_NORMAL');norm.keep_sharp=True
    return o

def box(name,p,extent,mat,r=0.,parent=None,seg=3):
    x,y,z=(v*.5 for v in extent)
    verts=[(x*i,y*j,z*k) for k in (-1,1) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    faces=[(0,3,2,1),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    return bevel(make_obj(name,mesh(name,verts,faces,mat),p,parent),r,seg)

def turn(name,p,axis,profile,mat,N=48,parent=None,phase=0,smooth=True,closed=False):
    # Section points measured as (axial offset,radius).
    v=[(r*cos(tau*i/N+phase),r*sin(tau*i/N+phase),d) for d,r in profile for i in range(N)]
    f=[]
    for layer in range(len(profile) if closed else len(profile)-1):
        row=layer*N; top=(layer+1)%len(profile)*N
        for i in range(N):
            j=(i+1)%N
            f.append((row+i,row+j,top+j,top+i))
    if not closed:
        f.extend((tuple(range(N-1,-1,-1)),tuple(range(len(v)-N,len(v)))))
    geo=mesh(name,v,f,mat)
    c=make_obj(name,geo,p,parent); c.rotation_euler=Vector(axis).to_track_quat('Z','Y').to_euler()
    if smooth:
        for i in range(len(f)-(0 if closed else 2)):geo.polygons[i].use_smooth=True
    return c

def rod(name,a,b,r,mat,parent=None,N=36,lip=0):
    a,b=Vector(a),Vector(b); length=(b-a).length
    section=[(0,r),(length,r)] if not lip else [
        (0,r-lip),(.29*lip,r-.29*lip),(lip,r),(length-lip,r),(length-.29*lip,r-.29*lip),(length,r-lip)]
    return turn(name,a,b-a,section,mat,N,parent,smooth=N>12)

def pipe(name,points,r,mat,parent=None,res=2,bezier=False):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D'
    c.bevel_depth=r;c.bevel_resolution=res;c.resolution_u=9;c.use_fill_caps=True
    s=c.splines.new('BEZIER' if bezier else 'POLY')
    if bezier:
        s.bezier_points.add(len(points)-1)
        for pt,p in zip(s.bezier_points,points):
            pt.co=p;pt.handle_left_type=pt.handle_right_type='AUTO'
    else:
        s.points.add(len(points)-1)
        for pt,p in zip(s.points,points):pt.co=(*p,1)
    c.materials.append(mat)
    return make_obj(name,c,parent=parent)

def spring(name,a,b,r,wire,wind,mat,parent=None,steps=27):
    a,b=Vector(a),Vector(b);D=b-a
    basis=D.to_track_quat('Z','Y').to_matrix()
    count=max(int(wind*steps),1)
    return pipe(name,[a+D*(i/count)+basis@Vector((r*cos(tau*wind*i/count),r*sin(tau*wind*i/count),0)) for i in range(count+1)],wire,mat,parent,res=2)

def letter(value,p,w,h,mat,parent=None,face='DIN Alternate Bold',raised=.00016,pitch=0,tracking=1.09):
    font=bpy.data.curves.new(value,'FONT')
    file=Path('/System/Library/Fonts/Supplemental')/(face+'.ttf')
    if file.exists():
        font.font=bpy.data.fonts.load(str(file),check_existing=True)
    font.body=value;font.size=1.
    font.align_x='CENTER';font.align_y='CENTER'
    font.space_character=tracking
    font.resolution_u=8;font.materials.append(mat)
    o=make_obj(value,font,p,parent); o.rotation_euler[0]=pi/2+pitch
    # Actual ink box dimensions independent of font ascender and descender.
    bpy.context.view_layer.update()
    bounds=o.bound_box
    x0,y0=min(q[0] for q in bounds),min(q[1] for q in bounds)
    x1,y1=max(q[0] for q in bounds),max(q[1] for q in bounds)
    sy=h/max(y1-y0,.00001)
    sx=min(w/max(x1-x0,.00001),sy*1.2)
    o.scale=(sx,sy,sy)
    o.location -= o.rotation_euler.to_matrix()@Vector(((x0+x1)*.5*sx,(y0+y1)*.5*sy,0))
    if raised: font.extrude=raised/sy
    return o

def area(name,p,target,watts,code,size,spec=1.,spread=159):
    light=bpy.data.lights.new(name,'AREA')
    light.shape='RECTANGLE'
    light.size,light.size_y=size
    light.energy=watts
    light.color=rgb(code);light.specular_factor=spec
    light.spread=radians(spread)
    lamp=make_obj(name,light,p)
    aim(lamp,target)
    return lamp

def point(name,p,watts,code,r):
    light=bpy.data.lights.new(name,'POINT')
    light.energy=watts;light.color=rgb(code);light.shadow_soft_size=r
    return make_obj(name,light,p)

def aim(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()

def fastener(p,r,finish,dark,parent=None,angle=0,hex=False):
    x,y,z=p
    rod('Washer',(x,y+.0001,z),(x,y-.17*r,z),1.19*r,finish,parent,N=32,lip=.045*r)
    if hex:
        body=turn('Chamfered nut',(x,y,z),(0,-1,0),[(.16*r,r*.9),(.25*r,r),(.72*r,r),(.848*r,r*.86)],finish,6,parent,angle,smooth=False)
        bevel(body,.036*r,2)
        thread=metal('Tempered steel threads','655f58',.332,.86,.53)
        turn('Nut bore',(x,y,z),(0,-1,0),[(.836*r,.58*r),(.87*r,.56*r)],dark,32,parent)
        # The locknut sits one and a half threads below the cut end.
        turn('Exposed threads',(x,y,z),(0,-1,0),[(.858*r,.46*r),(.912*r,.51*r),(.974*r,.45*r),
            (1.041*r,.51*r),(1.096*r,.445*r),(1.13*r,.408*r)],thread,32,parent)
        return body
    turn('Oval fillister',(x,y,z),(0,-1,0),[(.13*r,.93*r),(.18*r,r),(.46*r,r),(.65*r,.82*r),(.677*r,.69*r)],finish,32,parent)
    for s in (0,1):
        tool=box('Phillips recess',(x,y-.685*r,z),((1.39 if s else .922)*r,.039*r,.217*r),dark,.016*r,parent)
        tool.rotation_euler[1]=angle+s*pi/2
