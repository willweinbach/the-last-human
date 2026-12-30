"""Physical-scale surface scans and the short pile on the rabbit."""
from pathlib import Path
import bpy
import numpy as np
from sets import mat, ASSETS, obj


def field(bs, slot, value):
    port=bs.inputs[slot]
    for wire in list(port.links):
        bs.id_data.links.remove(wire)
    port.default_value=value


def adjust(tree, socket, a, b=0):
    node=tree.nodes.new('ShaderNodeMath')
    node.operation='MULTIPLY_ADD'
    if socket.is_linked:tree.links.new(socket.links[0].from_socket,node.inputs[0])
    else:node.inputs[0].default_value=socket.default_value
    node.inputs[1].default_value=a
    node.inputs[2].default_value=b
    node.use_clamp=True
    tree.links.new(node.outputs[0],socket)
    node.location=(socket.node.location.x-308,socket.node.location.y-298)


def cloth(m, fabric, *, depth=.00083, size=.274, shade=(1,1,1), mix=.36, wood=False):
    """Triplanar mapping in the garment's rest space keeps fibres on folds."""
    t=m.node_tree
    new,link=t.nodes.new,t.links.new
    shader=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED')
    src=new('ShaderNodeTexCoord')
    src.location=-2470,-1470
    mapping=new('ShaderNodeMapping')
    mapping.vector_type='POINT'
    mapping.inputs['Rotation'].default_value=(0,0,1.5707963 if wood else .035)
    mapping.inputs['Scale'].default_value=(1/size,)*3
    mapping.location=-2130,-1490
    link(src.outputs['Object'],mapping.inputs[0])
    uv=mapping.outputs[0]
    if wood:
        # Stagger boards on their long axis, keeping all three maps registered.
        rand=new('ShaderNodeObjectInfo'); rand.location=-2400,-1910
        vec=new('ShaderNodeVectorMath');vec.operation='ADD';vec.location=-1930,-1500
        link(uv,vec.inputs[0]);link(rand.outputs['Random'],vec.inputs[1])
        uv=vec.outputs[0]
    images={}
    for index,key in enumerate(('diff','disp','rough')):
        texture=new('ShaderNodeTexImage')
        path=next(ASSETS.glob(f'{fabric}_{key}_*k.jpg'))
        texture.image=bpy.data.images.load(str(path),check_existing=True)
        if key!='diff':texture.image.colorspace_settings.name='Non-Color'
        texture.projection='BOX'
        texture.projection_blend=.32
        texture.location=-1620,-1010-index*355
        link(uv,texture.inputs[0])
        images[key]=texture.outputs['Color']
    tint=new('ShaderNodeVectorMath')
    tint.operation='MULTIPLY'; tint.location=-1215,-1010
    link(images['diff'],tint.inputs[0])
    tint.inputs[1].default_value=shade
    base=shader.inputs['Base Color']
    mod=new('ShaderNodeMixRGB')
    mod.location=-924,-1110;mod.blend_type='MIX' if wood else 'MULTIPLY'
    mod.inputs[0].default_value=mix
    if base.is_linked:link(base.links[0].from_socket,mod.inputs[1])
    else:mod.inputs[1].default_value=base.default_value
    link(tint.outputs[0],mod.inputs[2]);link(mod.outputs[0],base)
    bump=new('ShaderNodeBump')
    bump.inputs['Strength'].default_value=.71
    bump.inputs['Distance'].default_value=depth
    bump.location=-1024,-1360
    link(images['disp'],bump.inputs['Height'])
    normal=shader.inputs['Normal']
    if normal.is_linked:link(normal.links[0].from_socket,bump.inputs['Normal'])
    link(bump.outputs['Normal'],normal)
    grain=new('ShaderNodeMath')
    grain.operation='MULTIPLY_ADD';grain.location=-1040,-1700
    link(images['rough'],grain.inputs[0]);grain.inputs[1].default_value=.57
    grain.inputs[2].default_value=.17 if wood else .35
    link(grain.outputs[0],shader.inputs['Roughness'])
    field(shader,'Coat Weight',.011 if wood else 0)
    field(shader,'Sheen Weight',0 if wood else .23)
    field(shader,'Specular IOR Level',.325 if wood else .18)
    return m


def normal(a):
    return a/np.maximum(1e-9,np.linalg.norm(a,axis=-1,keepdims=True))


def wisps(name,points,radius,material):
    count,steps,_=points.shape
    curves=bpy.data.hair_curves.new(name)
    curves.add_curves([steps]*count)
    curves.attributes['position'].data.foreach_set('vector',np.ascontiguousarray(points,'f').reshape(-1))
    sizes=curves.attributes.new('radius','FLOAT','POINT')
    sizes.data.foreach_set('value',np.ascontiguousarray(np.broadcast_to(radius,(count,steps)),'f').reshape(-1))
    curves.materials.append(material)
    return obj(name,curves,(0,0,0))


def pile(s):
    # Static toy. Sink each root inside the velour to avoid floating flyaways.
    rng=np.random.default_rng(4107)
    strands=[]
    def gauss(size):return rng.normal(size=size)
    for o in list(s.objects):
        if o.type!='MESH' or 'Ochre plush' not in o.material_slots:continue
        mesh=o.data
        pts=np.array([o.matrix_world@v.co for v in mesh.vertices])
        ns=np.array([o.matrix_world.to_3x3().inverted().transposed()@v.normal for v in mesh.vertices])
        tri=np.array([t.vertices[:] for t in mesh.loop_triangles])
        a,b,c=pts[tri].transpose(1,0,2)
        areas=.5*np.linalg.norm(np.cross(b-a,c-a),axis=1)
        count=round(areas.sum()*1180000)
        face=tri[rng.choice(len(tri),count,p=areas/areas.sum())]
        weights=rng.dirichlet([1,1,1],count)[...,None]
        pos=(pts[face]*weights).sum(axis=1)
        n=normal((ns[face]*weights).sum(axis=1))
        tangent=normal(np.cross(n,gauss(n.shape)))
        # Small swirls across the nap, gravity, and a few long pulled loops.
        comb=np.c_[np.sin(pos[:,2]*445),np.cos(pos[:,0]*325),np.sin(pos[:,1]*215)-1.51]
        direction=normal(n+comb*.32+tangent*.53)
        factor=.83 if 'Head' in o.name else 1.
        extent=factor*(.00152+.00127*rng.random((count,1))+.0017*rng.random((count,1))**11)
        bend=extent*gauss(n.shape)*.081
        strands.append(np.stack([pos-.00029*n,pos+extent*.34*n+bend,
                        pos+extent*(.3*n+.46*direction)-bend,
                        pos+extent*direction+bend+[0,0,-.00031]],axis=1))
    points=np.vstack(strands)
    rng.shuffle(points)
    for group,c in zip(np.split(points,[int(len(points)*.24),int(len(points)*.86)]),
                      [(.37,.114,.026),(.574,.252,.078),(.86,.554,.214)]):
        wool=mat('Rabbit   /   brushed mohair',c,.81)
        bs=wool.node_tree.nodes['Principled BSDF']
        bs.inputs['Sheen Weight'].default_value=.32
        bs.inputs['Specular IOR Level'].default_value=.143
        wisps('Nap   /   guard and down',group,np.array([.000053,.000045,.000030,.000006]),wool)


def room(s):
    table=bpy.data.materials
    cloth(table['Oak'],'white_oak_veneer',size=.462,wood=True,
          depth=.000812,shade=(.723,.626,.489),mix=.91)
    cloth(table['Mat'],'rough_linen',size=.396,depth=.00143,shade=(2.8,2.,1.29))
    cloth(table['Garnet kerchief'],'rough_linen',size=.195,depth=.00045,shade=(2.7,1.88,1.48))
    for label in ('Ochre plush','Muslin inset','Mended cloth','Quilt · washed indigo','Pink corduroy'):
        m=table.get(label)
        if m and any(f.type=='BSDF_PRINCIPLED' for f in m.node_tree.nodes):
            cloth(m,'rough_linen',size=.214,depth=.00062,mix=.43,shade=(3.2,1.94,1.34))
    paper=table['Paper · soft ivory stock']
    bs=next(n for n in paper.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    field(bs,'Specular IOR Level',.115)
    field(bs,'Sheen Weight',.075)
    field(bs,'Roughness',.82)
    mobile=table['Mobile · aluminosilicate glass and OLED']
    bs=next(n for n in mobile.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    adjust(mobile.node_tree,bs.inputs['Roughness'],1.29,.017)
    pile(s)
