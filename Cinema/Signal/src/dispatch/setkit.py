"""Machined parts for the operations room. SI units, local positive Z up."""
import math, random
from contextlib import contextmanager
from pathlib import Path
from math import sin, cos, pi, radians
import bpy, bmesh
from mathutils import Matrix, Vector, Euler

ROOT = Path(__file__).resolve().parents[3] / 'work' / 'signal'
ART = ROOT / 'intercept' / 'art-machined'
FONT = Path('/System/Library/Fonts/Supplemental')
FONT_STYLE = {'plain':'DIN Alternate Bold.ttf','narrow':'DIN Condensed Bold.ttf','mono':'Andale Mono.ttf','bold':'Arial Bold.ttf'}
tau=pi*2
WHITE=(1,1,1)
BLACK=(0,0,0)
BASE=Matrix.Identity(4)
CUBE_CACHE={}
CYL_CACHE={}
FONT_CACHE={}
ASSET_CACHE={}
MAP_CACHE={}
U = (0,0,1)
V = (0,-1,0)
W = (1,0,0)
DOWN = (0,0,-1)
def eased(t):
    t=max(0,min(1,t))
    return t*t*(3-2*t)

def remap(t,x,y):
    return eased((t-x)/(y-x))

def linear(hexcode):
    if not isinstance(hexcode,str):
        return hexcode
    return tuple((int(hexcode[i:i+2],16)/255.)**2.2 for i in range(0,6,2))

def frame(at=BLACK,angles=BLACK):
    return Matrix.Translation(at)@Euler(angles,'XYZ').to_matrix().to_4x4()

@contextmanager
def rig(at=BLACK,angles=BLACK):
    global BASE
    previous=BASE
    BASE=BASE@frame(at,angles)
    try:
        yield BASE
    finally:
        BASE=previous

def material(name,rgb,metal=.0,rough=.45,emission=0.,coat=.0,texture=None):
    mat=bpy.data.materials.new(name)
    color=linear(rgb)
    mat.diffuse_color=(*color,1)
    mat.use_nodes=True
    tree=mat.node_tree
    p=tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    if emission>0:
        p.inputs['Emission Color'].default_value=(*color,1)
        p.inputs['Emission Strength'].default_value=emission
        mat.cycles.emission_sampling='NONE'
    if coat:
        p.inputs['Coat Weight'].default_value=coat
        p.inputs['Coat Roughness'].default_value=.19
    if texture:
        # Local object coordinates give every part the same grain size.
        scale,depth,bias,contrast=texture
        coord=tree.nodes.new('ShaderNodeTexCoord')
        coord.location=(-960,-250)
        noise=tree.nodes.new('ShaderNodeTexNoise')
        noise.location=(-500,-300)
        noise.inputs['Detail'].default_value=3.5
        noise.inputs['Roughness'].default_value=.71
        if isinstance(scale,tuple):
            anis=tree.nodes.new('ShaderNodeVectorMath')
            anis.operation='MULTIPLY'
            anis.location=(-750,-300)
            anis.inputs[1].default_value=scale
            tree.links.new(coord.outputs['Object'],anis.inputs[0])
            tree.links.new(anis.outputs[0],noise.inputs['Vector'])
            noise.inputs['Scale'].default_value=1
        else:
            tree.links.new(coord.outputs['Object'],noise.inputs['Vector'])
            noise.inputs['Scale'].default_value=scale
        bump=tree.nodes.new('ShaderNodeBump')
        bump.location=(-240,-300)
        bump.inputs['Strength'].default_value=.28
        bump.inputs['Distance'].default_value=depth
        tree.links.new(noise.outputs[0],bump.inputs['Height'])
        tree.links.new(bump.outputs[0],p.inputs['Normal'])
        if contrast:
            ramp=tree.nodes.new('ShaderNodeValToRGB')
            ramp.location=(-380,280)
            lo,hi=ramp.color_ramp.elements
            lo.position=.28;hi.position=.72
            lo.color=(*(c*(1-contrast) for c in color),1)
            hi.color=(*(c*(1+contrast) for c in color),1)
            tree.links.new(noise.outputs[0],ramp.inputs['Fac'])
            tree.links.new(ramp.outputs[0],p.inputs['Base Color'])
        if bias:
            val=tree.nodes.new('ShaderNodeMath')
            val.operation='MULTIPLY_ADD'
            val.location=(-240,100)
            val.inputs[1].default_value=bias*2
            val.inputs[2].default_value=rough-bias
            tree.links.new(noise.outputs[0],val.inputs[0])
            tree.links.new(val.outputs[0],p.inputs['Roughness'])
    return mat

def strength(mat,value):
    mat.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=value

def plate(filename,level=1.8,glare=.23,print_only=False):
    key=(filename,level,glare,print_only)
    if key in MAP_CACHE:return MAP_CACHE[key]
    mat=material(filename,'1a2330',.09,glare,0 if print_only else level,0 if print_only else .25)
    tree=mat.node_tree
    p=tree.nodes.get('Principled BSDF')
    tex=tree.nodes.new('ShaderNodeTexImage')
    tex.location=(-470,50)
    tex.image=bpy.data.images.load(str(ART/(filename+'.png')),check_existing=True)
    tex.interpolation='Linear'
    tree.links.new(tex.outputs[0],p.inputs['Base Color' if print_only else 'Emission Color'])
    # The service slip has a paper tooth. On the glass only the reflections
    # vary with trace oils left by a cloth or the heel of the operator's hand.
    uv=tree.nodes.new('ShaderNodeTexCoord')
    uv.location=(-970,-280)
    grain=tree.nodes.new('ShaderNodeTexNoise')
    grain.location=(-760,-280)
    grain.inputs['Scale'].default_value=3160 if print_only else 46
    grain.inputs['Detail'].default_value=3.5
    tree.links.new(uv.outputs['Object'],grain.inputs['Vector'])
    if print_only:
        bump=tree.nodes.new('ShaderNodeBump')
        bump.location=(-240,-280)
        bump.inputs['Distance'].default_value=.000075
        bump.inputs['Strength'].default_value=.38
        tree.links.new(grain.outputs['Fac'],bump.inputs['Height'])
        tree.links.new(bump.outputs['Normal'],p.inputs['Normal'])
    else:
        distribution=tree.nodes.new('ShaderNodeMath')
        distribution.location=(-260,-260)
        distribution.operation='MULTIPLY_ADD'
        distribution.inputs[1].default_value=.21
        distribution.inputs[2].default_value=glare-.105
        tree.links.new(grain.outputs['Fac'],distribution.inputs[0])
        tree.links.new(distribution.outputs[0],p.inputs['Roughness'])
        p.inputs['Coat Roughness'].default_value=.196
    MAP_CACHE[key]=mat
    return mat

def update_tex(mat,name):
    tex=next(n for n in mat.node_tree.nodes if n.type=='TEX_IMAGE')
    path=str(ART/(name+'.png'))
    image=tex.image
    if image.filepath!=path:
        image.filepath=path
        image.reload()

def new(name,obj,at=BLACK,angles=BLACK,mat=None):
    ob=bpy.data.objects.new(name,obj)
    bpy.context.scene.collection.objects.link(ob)
    ob.matrix_world=BASE@frame(at,angles)
    if mat and not obj.materials: obj.materials.append(mat)
    return ob

def mesh(name,vertices,faces):
    m=bpy.data.meshes.new(name)
    m.from_pydata(vertices,[],faces)
    m.update()
    return m

def cube(name,at,size,mat,r=.0,a=BLACK,n=3):
    size=tuple(size)
    key=(size,mat,r,n)
    if key not in CUBE_CACHE:
        x,y,z=(s*.5 for s in size)
        verts=[(sx*x,sy*y,sz*z) for sz in (-1,1) for sy in (-1,1) for sx in (-1,1)]
        faces=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)]
        m=mesh(name,verts,faces)
        if r>0:
            bm=bmesh.new(); bm.from_mesh(m)
            bmesh.ops.bevel(bm,geom=list(bm.edges),offset=min(r,.475*min(size)),segments=n,profile=.5,affect='EDGES',harden_normals=True)
            bm.normal_update()
            for f in bm.faces:
                f.smooth=max(abs(float(c)) for c in f.normal)<.99999
            bm.to_mesh(m);bm.free()
        CUBE_CACHE[key]=m
    return new(name,CUBE_CACHE[key],at,a,mat)

def rounded(name,at,size,mat,r=.005,bevel=.001,n=7,a=BLACK):
    """Rounded planform, with independent machine radius around each lip."""
    r=min(r,size[0]*.499,size[1]*.499)
    key=(tuple(size),mat,r,bevel,n)
    if key not in CUBE_CACHE:
        w,h,d=(s*.5 for s in size)
        verts=[];faces=[]
        b=min(bevel,d*.95,r*.95)
        for z,shrink in [(-d,b),(-d+.134*b,.5*b),(-d+.5*b,.134*b),(-d+b,0),
                         (d-b,0),(d-.5*b,.134*b),(d-.134*b,.5*b),(d,b)]:
            for j in range(4):
                for k in range(n+1):
                    theta=(j+k/n)*pi*.5
                    verts.append(((w-r)*(1 if j in (0,3) else -1)+(r-shrink)*cos(theta),
                                  (h-r)*(1 if j<2 else -1)+(r-shrink)*sin(theta),z))
        m=4*(n+1)
        for i in range(m*7):
            t=i+1 if (i+1)%m else i+1-m
            faces.append((i,t,t+m,i+m))
        faces.extend([tuple(reversed(range(m))),tuple(range(m*7,m*8))])
        data=mesh(name,verts,faces)
        for p in list(data.polygons)[:-2]:p.use_smooth=True
        CUBE_CACHE[key]=data
    return new(name,CUBE_CACHE[key],at,a,mat)

def lathe(name,at,sections,mat,n=56,axis=U):
    key=(tuple(sections),mat,n)
    if key not in CYL_CACHE:
        verts=[(r*cos(i*tau/n),r*sin(i*tau/n),z) for z,r in sections for i in range(n)]
        faces=[]
        for i in range(len(verts)-n):
            j=i+1 if (i+1)%n else i+1-n
            faces.append((i,j,j+n,i+n))
        if abs(sections[0][0]-sections[-1][0])>1e-9:
            faces.extend([tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))])
        m=mesh(name,verts,faces)
        for p in list(m.polygons)[:-2]:p.use_smooth=True
        CYL_CACHE[key]=m
    a=Vector(axis).to_track_quat('Z','Y').to_euler()
    return new(name,CYL_CACHE[key],at,a,mat)

def cyl(name,at,r,d,mat,b=.0003,n=40,axis=U):
    b=min(b,r*.4,d*.45)
    prof=((-d*.5,r),(d*.5,r)) if not b else (
        (-d*.5,r-b),(-d*.5+.293*b,r-.293*b),(-d*.5+b,r),
        (d*.5-b,r),(d*.5-.293*b,r-.293*b),(d*.5,r-b))
    return lathe(name,at,prof,mat,n,axis)

def ring(name,at,r,b,mat,axis=U,n=64):
    return lathe(name,at,tuple((b*sin(i*tau/12),r+b*cos(i*tau/12)) for i in range(13)),mat,n,axis)

def ball(name,at,r,mat,scale=(1,1,1),n=20):
    prof=tuple((r*sin(pi*(k/12-.499)),r*cos(pi*(k/12-.499))) for k in range(13))
    ob=lathe(name,at,prof,mat,n)
    ob.scale=scale
    return ob

def cord(name,points,r,mat,segments=5,bend=True):
    cv=bpy.data.curves.new(name,'CURVE');cv.dimensions='3D'
    cv.bevel_depth=r;cv.bevel_resolution=4 if segments>=6 else 2;cv.resolution_u=segments
    if bend:
        spline=cv.splines.new('BEZIER');spline.bezier_points.add(len(points)-1)
        for q,x in zip(spline.bezier_points,points):
            q.co=x;q.handle_left_type='AUTO';q.handle_right_type='AUTO'
    else:
        spline=cv.splines.new('POLY');spline.points.add(len(points)-1)
        for q,x in zip(spline.points,points):q.co=(*x,1)
    cv.use_fill_caps=True
    return new(name,cv,mat=mat)

def segment(name,a,b,r,mat,n=16):
    u=Vector(a);v=Vector(b)
    return cyl(name,(u+v)*.5,r,(v-u).length,mat,min(.0005,r*.22),n,axis=v-u)

def mark(body,at,h,mat,style='plain',a=BLACK,align='CENTER',tracking=1.08):
    if style not in FONT_CACHE:
        FONT_CACHE[style]=bpy.data.fonts.load(str(FONT/FONT_STYLE[style]))
    key=(body,h,mat,style,align,tracking)
    if key not in ASSET_CACHE:
        curve=bpy.data.curves.new('Inlay '+body,'FONT')
        curve.body=body;curve.font=FONT_CACHE[style]
        curve.size=h*1.35;curve.align_x=align;curve.align_y='CENTER'
        curve.space_character=tracking;curve.resolution_u=7
        ASSET_CACHE[key]=curve
    return new('Legend / '+body,ASSET_CACHE[key],at,a,mat)

def picture(name,at,w,h,mat,a=BLACK):
    coords=[(0,0),(1,0),(1,1),(0,1)]
    m=mesh(name,[((x-.5)*w,(y-.5)*h,0) for x,y in coords],[(0,1,2,3)])
    uv=m.uv_layers.new()
    for u,p in zip(uv.data,coords):u.uv=p
    return new(name,m,at,a,mat)

def area(name,at,aim,color,power,w,h=None):
    src=bpy.data.lights.new(name,'AREA')
    src.color=linear(color);src.energy=power
    src.shape='RECTANGLE';src.size=w;src.size_y=h or w
    angles=(Vector(aim)-Vector(at)).to_track_quat('-Z','Y').to_euler()
    return new(name,src,at,angles)

def spotlight(name,at,aim,color,power,cone,soft=.04):
    src=bpy.data.lights.new(name,'SPOT')
    src.color=linear(color);src.energy=power
    src.spot_size=radians(cone);src.spot_blend=.67;src.shadow_soft_size=soft
    a=(Vector(aim)-Vector(at)).to_track_quat('-Z','Y').to_euler()
    return new(name,src,at,a)

def point(name,at,color,power,r):
    data=bpy.data.lights.new(name,'POINT')
    data.color=linear(color);data.energy=power;data.shadow_soft_size=r
    return new(name,data,at)

def lens(at,look,focal,focus,aperture,roll=0):
    cam=bpy.context.scene.camera
    direction=(Vector(look)-Vector(at)).normalized()
    cam.location=at
    base=direction.to_track_quat('-Z','Y').to_matrix()
    cam.rotation_euler=(base@Matrix.Rotation(radians(roll),3,'Z')).to_euler()
    cam.data.lens=focal;cam.data.sensor_width=36
    cam.data.sensor_fit='HORIZONTAL'
    cam.data.clip_start=.008
    cam.data.dof.use_dof=True
    cam.data.dof.focus_distance=(Vector(focus)-Vector(at)).dot(direction)
    cam.data.dof.aperture_blades=9
    cam.data.dof.aperture_fstop=aperture

def mix(a,b,q):return Vector(a).lerp(Vector(b),q)


def rim_path(w,h,r,n=8):
    """Rounded rectangular profile ordered around a closed machining path."""
    r=min(r,w*.499,h*.499)
    for side in range(4):
        for i in range(n+1):
            theta=pi*.5*(side+i/n)
            x=(w*.5-r)*(1 if side in (0,3) else -1)+r*cos(theta)
            y=(h*.5-r)*(1 if side<2 else -1)+r*sin(theta)
            yield x,y


def gasket(name,at,w,h,r,section,mat,n=8):
    """Sweep a thin sealing bead around a shaped opening."""
    with rig(at):
        knots=[(x,y,0) for x,y in rim_path(w,h,r,n)]
        edge=cord(name,knots,section,mat,3,False)
        edge.data.splines[0].use_cyclic_u=True
        return edge


def cap(name,at,w,h,d,r,mat,slope=.0013,shoulder=.0008,n=7):
    """Moulded keytop with tapered walls and two independent shoulder radii.
    Origin is the bottom of the skirt, with a flat area for the legend.
    """
    key=('cap',w,h,d,r,mat,slope,shoulder,n)
    if key not in CUBE_CACHE:
        fillet=min(d*.13,shoulder*.75)
        verts=[]; faces=[]
        profile=((0,fillet),(.24*fillet,.25*fillet),(fillet,0),
                 (d-1.40*shoulder,max(0,slope-.10*shoulder)),
                 (d-shoulder,slope),(d-.50*shoulder,slope+.134*shoulder),
                 (d-.134*shoulder,slope+.5*shoulder),(d,slope+shoulder))
        for z,offset in profile:
            for x,y in rim_path(w-2*offset,h-2*offset,max(.0002,r-.46*offset),n):
                verts.append((x,y,z))
        span=(n+1)*4
        last=len(verts)-span
        for i in range(last):
            j=i+1 if (i+1)%span else i+1-span
            faces.append((i,j,j+span,i+span))
        faces.extend([tuple(reversed(range(span))),tuple(range(last,last+span))])
        obj=mesh(name,verts,faces)
        for poly in list(obj.polygons)[:-2]:poly.use_smooth=True
        CUBE_CACHE[key]=obj
    return new(name,CUBE_CACHE[key],at,mat=mat)


def hairlines(name,at,size,z,angle,count,mat,seed,scale=1,bow=.1):
    """Clipped, tapered scratches grouped along the direction of contact.
    One mesh per scuffed region rather than marks distributed over the set.
    """
    rng=random.Random(seed)
    verts=[]; faces=[]
    for _ in range(count):
        x,y=(rng.uniform(-s*.5,s*.5) for s in size)
        heading=angle+rng.uniform(-.36,.36)
        length=(.00026+.0084*rng.random()**3)*scale
        width=(.000014+.000061*rng.random()**2)*scale
        bend=rng.uniform(-bow,bow)
        for j in range(6):
            f=j/5
            t=(f-.5)*length
            b=length*(f-.5)**2*bend
            w=width*(.022+sin(f*pi)**.52)*rng.uniform(.5,1)
            q=len(verts)
            for side in (-1,1):
                v=b+w*side
                verts.append((x+t*cos(heading)-v*sin(heading),y+t*sin(heading)+v*cos(heading),z))
            if j:faces.append((q-2,q,q+1,q-1))
    return new(name,mesh(name,verts,faces),at,mat=mat)


def winds(name,points,r,turns,thick,mat,shaft):
    """Wound jacket on a flexible arm with parallel-transport cross sections."""
    from mathutils.geometry import interpolate_bezier
    track=[]
    pts=[Vector(q) for q in points]
    for i,(a,b) in enumerate(zip(pts,pts[1:])):
        before=pts[max(0,i-1)]
        after=pts[min(i+2,len(pts)-1)]
        track.extend(interpolate_bezier(a,a+(b-before)/6,b-(after-a)/6,b,23)[:-1])
    track.append(pts[-1])
    cord(name+' core',track,r-.21*thick,shaft,2,False)
    length=[0.]
    for a,b in zip(track,track[1:]):
        length.append(length[-1]+(a-b).length)
    up=Vector((0,1,0));j=0;spiral=[]
    for k in range(turns*18+1):
        t=k/(turns*18)
        target=length[-1]*t
        while j<len(track)-2 and length[j+1]<target:j+=1
        dist=length[j+1]-length[j]
        direction=(track[j+1]-track[j])/dist
        radial=direction.cross(up).normalized()
        up=radial.cross(direction).normalized()
        theta=t*tau*turns
        p=track[j]+direction*(target-length[j])
        spiral.append(p+r*(up*cos(theta)+radial*sin(theta)))
    return cord(name,spiral,thick,mat,3,False)


def perforated(name,at,columns,rows,pitch,hole,depth,finish,inner,n=16):
    """Form a rolled metal punch and its inner wall inside every vent.
    The top is an actual open mesh, allowing the felt below to catch light.
    """
    vertices=[];faces=[];wall=[]
    for j in range(rows):
        for i in range(columns):
            x=(i-(columns-1)/2)*pitch[0]
            y=(j-(rows-1)/2)*pitch[1]
            k=len(vertices)
            for profile in range(4):
                for a in range(n):
                    theta=tau*a/n;u=cos(theta);v=sin(theta)
                    if profile==0:
                        d=max(abs(u),abs(v))
                        dx=.5*pitch[0]*u/d;dy=.5*pitch[1]*v/d;z=0
                    else:
                        factor=(1.102,1.,1.)[profile-1]
                        dx=.5*hole[0]*u*factor;dy=.5*hole[1]*v*factor
                        z=(0,-.26*depth,-depth)[profile-1]
                    vertices.append((x+dx,y+dy,z))
            for profile in range(3):
                for a in range(n):
                    u=k+profile*n+a;v=k+profile*n+(a+1)%n
                    if profile==2:wall.append(len(faces))
                    faces.append((u,v,v+n,u+n))
    data=mesh(name,vertices,faces)
    data.materials.append(finish);data.materials.append(inner)
    for i in wall:data.polygons[i].material_index=1
    return new(name,data,at)
