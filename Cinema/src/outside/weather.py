"""Distant terrain, canopy, wet air and weather at 02:16."""
from .fabricate import *
from .surfaces import scan,load
from random import Random
from . import watershed,rainfall

def atmosphere(s,shop,density):
    bg=s.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.084,.133,.191,1)
    bg.inputs[1].default_value= .707
    shop.lamp('Cloud break',(-36,12,39),(1,-5,0),(.638,.791,1),2870,49,29)
    shop.lamp('High cloud',(29,-29,28),(1,1.6,3),(.531,.692,.928),891,44,23)
    # Distant mountain pass registered in angular coordinates on the cyclorama.
    plate=scan('stormWood','forest')
    m=bpy.data.materials.new('EXT · Pacific ridge')
    m['physical_source']=plate
    m.cycles.emission_sampling='NONE'
    tree=m.node_tree
    tree.nodes.remove(tree.nodes.get('Principled BSDF'))
    tex=tree.nodes.new('ShaderNodeTexImage')
    tex.image=load(plate,True)
    tex.location=(-630,0)
    emission=tree.nodes.new('ShaderNodeEmission')
    emission.inputs['Strength'].default_value=.43 if plate=='stormWood' else .87
    # The cloud deck remains fixed to the distant terrain. Mix the second
    # generated overcast exposure only above the mountain shoulder.
    m['wear_source']='clouds'
    node=tree.nodes.new
    link=tree.links.new
    uv=node('ShaderNodeTexCoord')
    split=node('ShaderNodeSeparateXYZ')
    link(uv.outputs['UV'],split.inputs[0])
    height=node('ShaderNodeMapRange')
    height.interpolation_type='SMOOTHERSTEP'
    height.inputs[1].default_value=.346
    height.inputs[2].default_value=.711
    height.inputs[3].default_value=0
    height.inputs[4].default_value=.277
    link(split.outputs['Y'],height.inputs[0])
    high=node('ShaderNodeTexImage')
    high.image=load('clouds',True)
    mix=node('ShaderNodeMixRGB')
    link(height.outputs[0],mix.inputs[0])
    link(tex.outputs[0],mix.inputs[1])
    link(high.outputs[0],mix.inputs[2])
    link(mix.outputs[0],emission.inputs[0])
    tree.links.new(emission.outputs[0],tree.nodes.get('Material Output').inputs[0])
    v=[];f=[];uv=[]
    for i in range(141):
        a=-.315+1.54*(i/140-.5)
        for j in range(2):
            v.append((11+295*sin(a),-39+295*cos(a),295*(j-.298)*.888))
            uv.append((i/140,j))
        if i:
            f.append((i*2-2,i*2,i*2+1,i*2-1))
    o=stage.mesh('Mountain saddle · horizon',v,f,m)
    o.visible_diffuse=False
    o.visible_shadow=False
    d=o.data
    layer=d.uv_layers.new()
    for loop in d.loops:
        layer.data[loop.index].uv=uv[loop.vertex_index]
    if density:
        m=bpy.data.materials.new('EXT · Suspended water')
        tree=m.node_tree
        tree.nodes.remove(tree.nodes.get('Principled BSDF'))
        node=tree.nodes.new('ShaderNodeVolumeScatter')
        node.inputs['Color'].default_value=(.74,.817,.91,1)
        node.inputs['Density'].default_value=density
        node.inputs['Anisotropy'].default_value=.42
        tree.links.new(node.outputs[0],tree.nodes.get('Material Output').inputs['Volume'])
        shop.mat['fog']=m
        shop.box('fog',(0,22,16),(216,160,48))
        shop.flush('Marine layer')

def trees(g):
    """Whorled growth, rain-weighted tips and broken leaders on the exposed ridge."""
    rng=Random(15573)
    for idx in range(5):
        height=20
        stem=rng.uniform(.16,.39)
        g.post('bark',0,0,0,height,stem,8,.009)
        age=rng.uniform(.48,1.24)
        z0=rng.uniform(1.4,5.7)
        for tier in range(43):
            z=z0+(height-z0)*(tier/43)**.941
            rel=(height-z)/(height-z0)
            reach=(3.4+.7*sin(age*6))*rel**.733*rng.uniform(.73,1.21)
            if rng.random()<.066 and tier<34:continue
            for k in range(rng.randint(3,6)):
                a=tier*2.39+k*1.193+rng.uniform(-.54,.54)
                ray=Vector((cos(a),sin(a),0))
                normal=Vector((-ray.y,ray.x,0))
                h=reach*rng.uniform(.72,1.21)
                p=Vector((0,0,z+rng.uniform(-.153,.153)*rel))
                slope=rng.uniform(-.25,.12)+.18*(1-rel)
                sag=rng.uniform(.05,.185)*age
                def point(t):
                    return p+ray*(t*h)+Vector((0,0,h*t*(slope-4*sag*(1-t))))
                twigs=[]
                faces=[]
                for i in range(9):
                    t=(i+.5)/9
                    start=point(t)
                    gap=h*(1-t*.74)
                    width=.275*gap
                    a0=len(twigs)
                    twigs.extend([point(i/9)-normal*.037*gap,point(i/9)+normal*.037*gap,point((i+1)/9)])
                    faces.append((a0,a0+1,a0+2))
                    for j in BOTH:
                        reach2=width*rng.uniform(.36,1.43)
                        vec=normal*reach2*j+ray*h*.206+Vector((0,0,-reach2*rng.uniform(.09,.81)))
                        shoulder=start+vec*.567
                        tip=start+vec
                        spread=ray*reach2*.25+Vector((0,0,.243*reach2))
                        n=len(twigs)
                        twigs.extend([start,shoulder-spread,tip,shoulder+spread])
                        faces.extend([(n,n+1,n+2),(n,n+2,n+3)])
                        for m in range(3):
                            center=start+vec*((m+rng.random())/3)
                            tang=ray*reach2*rng.uniform(.047,.326)
                            n=len(twigs)
                            twigs.extend([center-tang,center+tang,center+vec*.281+Vector((0,0,-reach2*rng.uniform(.22,.92)))])
                            faces.append((n,n+1,n+2))
                g.geo('fir' if rng.random()<.82 else 'moss',twigs,faces)
        parts=g.flush('Douglas fir %02d'%idx)
        for t in range(18):
            x=rng.uniform(-121,83)
            y=rng.uniform(55,117)
            if t<7:
                x=rng.choice(BOTH)*rng.uniform(39,73)
                y=rng.uniform(-8,54)
            if t in (7,8):x,y=-33-rng.uniform(1,10),rng.uniform(6,36)
            z=watershed.floor(x,y)+rng.uniform(-.44,-.229)
            rot=rng.uniform(-.043,.043),rng.uniform(-.051,.051),rng.random()*pi*2
            h=rng.uniform(.58,1.54)
            w=h*rng.uniform(.79,1.15)
            for template in parts:
                o=template if t==0 else stage.object3(template.name,template.data)
                o.scale=(w,w,h)
                o.rotation_euler=rot
                o.location=(x,y,z)
    watershed.plot(g)

def precipitation(g,amount=1.):
    """Four gusting populations with short, exposure-integrated water paths."""
    for j,centers,sizes in rainfall.populations(amount):
        cloud,faces=rainfall.unpack(j,centers,sizes)
        mesh=bpy.data.meshes.new('Falling rain · %d'%j)
        mesh.vertices.add(len(cloud))
        mesh.vertices.foreach_set('co',cloud.ravel())
        mesh.loops.add(faces.size)
        mesh.loops.foreach_set('vertex_index',faces.ravel())
        mesh.polygons.add(len(faces))
        mesh.polygons.foreach_set('loop_start',np.arange(0,faces.size,3,dtype=np.int32))
        mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
        mesh.materials.append(g.mat['drops'])
        mesh.update()
        o=stage.object3('Wind driven rain · %d'%j,mesh)
        o.visible_shadow=False
        o.visible_diffuse=False
        for frame in range(-3,127,3):
            stage.key(o,'location',frame,rainfall.shift(j,frame))

def light_scatter(base,lamp,amount):
    """Compact estimate of direct refracted light in a drop.

    A small emitter can subtend far less than one path sample on a moving,
    half-pixel drop. Evaluate its incident cos(theta)/r² term at the real hit
    position. Only the camera ray sees this contribution. No extra light
    enters the scene, and drops outside the illuminated cone remain dark.
    """
    m=base.copy()
    m.name='EXT · droplets below '+lamp.name
    m.cycles.emission_sampling='NONE'
    tree=m.node_tree
    link=tree.links.new
    def make(typ,x,y):
        node=tree.nodes.new('ShaderNode'+typ)
        node.location=(x,y-2387)
        return node
    def math(op,a,b,x,y):
        node=make('Math',x,y)
        node.operation=op
        for i,val in enumerate((a,b)):
            if isinstance(val,(int,float)):node.inputs[i].default_value=val
            else:link(val,node.inputs[i])
        return node.outputs[0]
    geo=make('NewGeometry',-2273,0)
    delta=make('VectorMath',-1988,0)
    delta.operation='SUBTRACT'
    link(geo.outputs['Position'],delta.inputs[0])
    delta.inputs[1].default_value=lamp.location
    distance=make('VectorMath',-1738,-228)
    distance.operation='DOT_PRODUCT'
    for side in (0,1):link(delta.outputs[0],distance.inputs[side])
    normalized=make('VectorMath',-1738,78)
    normalized.operation='NORMALIZE'
    link(delta.outputs[0],normalized.inputs[0])
    align=make('VectorMath',-1496,78)
    align.operation='DOT_PRODUCT'
    link(normalized.outputs[0],align.inputs[0])
    align.inputs[1].default_value=lamp.rotation_euler.to_matrix()@Vector((0,0,-1))
    axis=make('MapRange',-1243,105)
    axis.interpolation_type='SMOOTHERSTEP'
    link(align.outputs['Value'],axis.inputs[0])
    axis.inputs[1].default_value=.381
    axis.inputs[2].default_value=.906
    d2=math('ADD',distance.outputs['Value'],1.46,-1463,-251)
    angular=math('DIVIDE',axis.outputs[0],d2,-995,51)
    gain=math('MULTIPLY',angular,amount*lamp.data.energy/(4*pi),-775,31)
    power=math('MINIMUM',gain,5.33,-555,0)
    ray=make('LightPath',-789,-296)
    # Twofold compensation for finite coverage leaves the brightest
    # glints below the previous broad, opaque, snow-like highlights.
    compensated=math('MULTIPLY',power,2.04,-379,125)
    out=math('MULTIPLY',compensated,ray.outputs['Is Camera Ray'],-156,12)
    bs=tree.nodes.get('Principled BSDF')
    bs.inputs['Emission Color'].default_value=(*lamp.data.color,1.)
    link(out,bs.inputs['Emission Strength'])
    return m

def local_squalls(g,amount):
    """Importance-place finer simulated droplets near practical sources."""
    if amount<=0:return
    rng=np.random.default_rng(28441)
    lights=[o for o in bpy.context.scene.objects if o.type=='LIGHT' and o.name.startswith('Gate apron')]
    for j,lamp in enumerate(lights):
        n=6900
        speed=7.62+j*.45
        wind=1.81+j*.22
        x,y,z=lamp.location
        h=rng.uniform(.0,z+speed*5.27,n)
        t=(h-z*.64)/speed
        a,b=rng.normal(0,1.51,(2,n))
        cx=x-wind*t+a
        cy=y-.21*t+b
        centers=np.stack((cx,cy,h),axis=1)[:,None,:]
        axis=Vector((wind,.21,-speed)).normalized()
        right=axis.cross(Vector(Y)).normalized()
        side=axis.cross(right)
        # The faster glints stretch across a short segment of the fall.
        basis=np.array([axis*6.6,right,side,-right,-side,-axis*6.6])
        r=rng.uniform(.00108,.00226,(n,1,1))
        verts=(centers+basis[None,:,:]*r).reshape(-1,3)
        faces=np.array([(0,1,2),(0,2,3),(0,3,4),(0,4,1),(5,2,1),(5,3,2),(5,4,3),(5,1,4)])
        faces=(faces[None,:,:]+np.arange(n)[:,None,None]*6).reshape(-1,3)
        from .water import insert_mesh
        o=insert_mesh('Rain in light · '+str(j),verts,faces,light_scatter(g.mat['drops'],lamp,amount))
        o.visible_shadow=False
        o.visible_diffuse=False
        o.visible_glossy=False
        for f in range(-6,128,3):
            t=(f-1)/24
            stage.key(o,'location',f,(wind*t+.18*sin(1.91*t+.84*j),.21*t,-speed*t))
