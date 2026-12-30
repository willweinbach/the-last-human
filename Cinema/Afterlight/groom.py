"""Make coiffure flyaways and knitted cuff fibres from the dressed mesh.
Generate in the character's rest coordinates (centimetres). Skin the roots
to the same joints as the cloth so they follow the offer and withdrawal.
No hair cache or external files are needed in the resulting Blender camera.
"""
from math import pi

import bpy
import numpy as np


def normal(a):
    return a/np.maximum(1e-8, np.linalg.norm(a, axis=-1, keepdims=True))


def layout(mesh):
    v = np.empty(len(mesh.vertices)*3, 'f')
    n = np.empty_like(v)
    mesh.vertices.foreach_get('co', v)
    mesh.vertices.foreach_get('normal', n)
    uv = np.empty(len(mesh.loops)*2, 'f')
    ix = np.empty(len(mesh.loops), 'i')
    mesh.uv_layers.active.data.foreach_get('uv', uv)
    mesh.loops.foreach_get('vertex_index', ix)
    # The supplied GLB carries the albedo, tangent normal and roughness atlases.
    tex = next(node.image for node in mesh.materials[0].node_tree.nodes
               if node.type=='TEX_IMAGE' and node.image.colorspace_settings.name=='sRGB')
    w, h = tex.size
    raw = np.empty(len(tex.pixels), 'f')
    tex.pixels.foreach_get(raw)
    target = np.zeros((len(mesh.vertices), 2),'f')
    target[ix] = uv.reshape(-1, 2)
    x, y = (target * [w, h]).astype('i').T
    colour = raw.reshape(h,w,4)[y%h,x%w,:3]
    assert len(mesh.polygons)*3==len(ix)
    return v.reshape(-1,3), n.reshape(-1,3), ix.reshape(-1,3), colour


def root_samples(v,n,triangles,region,count,rng):
    candidates = triangles[np.all(region[triangles], axis=1)]
    a, b, c = v[candidates].transpose(1,0,2)
    weights = np.linalg.norm(np.cross(b-a, c-a), axis=1).astype('d')
    t = candidates[rng.choice(len(candidates),count,p=weights/weights.sum())]
    areas = rng.dirichlet([1,1,1],count)
    def project(attribute):
        return (attribute[t]*areas[:,:,None]).sum(axis=1)
    return project(v), normal(project(n)), t, areas


def weave(body,rig,name,centres,radius,t,blend,material):
    count, steps, _ = centres.shape
    tangent = normal(np.gradient(centres, axis=1))
    angle = (np.arange(3)*2*pi/3)[None,None,:,None]
    reference = np.eye(3)[np.argmin(abs(tangent[:,0,:]), axis=1)]
    side = normal(np.cross(tangent, reference[:,None,:]))
    up = normal(np.cross(tangent, side))
    offsets = np.cos(angle)*side[:,:,None,:]+np.sin(angle)*up[:,:,None,:]
    vertices = (centres[:,:,None,:]+offsets*radius[:,:,None,None]).astype('f').reshape(-1,3)
    # A tapered, triangular section gives a true silhouette at the sleeve edge.
    layer = np.arange(len(vertices), dtype='i').reshape(count,steps,3)
    a = layer[:,:-1,:]
    b = np.roll(a,-1,axis=-1)
    quads = np.stack([a,b,b+3,a+3],axis=3).reshape(-1,4)
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(vertices))
    mesh.vertices.foreach_set('co',vertices.ravel())
    mesh.loops.add(quads.size)
    mesh.loops.foreach_set('vertex_index',quads.ravel())
    mesh.polygons.add(len(quads))
    mesh.polygons.foreach_set('loop_start', np.arange(0,quads.size,4,dtype='i'))
    mesh.polygons.foreach_set('use_smooth', np.ones(len(quads),bool))
    mesh.update(calc_edges=True)
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = body.parent
    obj.matrix_parent_inverse = body.matrix_parent_inverse
    obj.matrix_basis = body.matrix_basis
    if name.startswith('Copper'):
        obj.vertex_groups.new(name='Head').add(list(range(len(vertices))),1,'REPLACE')
    else:
        # Interpolate the donor triangle's weights. The sleeve covers part
        # of the hand so parenting the entire thing to the ulna would slide.
        groups = {}
        lookup = {}
        for j in np.unique(t):
            lookup[j] = [(k.group,k.weight) for k in body.data.vertices[j].groups]
        for i, (indices, areas) in enumerate(zip(t,blend)):
            weights = {}
            for j, factor in zip(indices, areas):
                for g,w in lookup[j]:
                    weights[g] = weights.get(g,0)+w*factor
            for group,w in weights.items():
                k = round(w*1024)
                if k:
                    groups.setdefault((group,k),[]).extend(range(i*steps*3,(i+1)*steps*3))
        for (group,k), ids in groups.items():
            joint = body.vertex_groups[group].name
            g = obj.vertex_groups.get(joint) or obj.vertex_groups.new(name=joint)
            g.add(ids,k/1024,'REPLACE')
    mod = obj.modifiers.new('Follow the performance','ARMATURE')
    mod.object = rig
    mod.use_deform_preserve_volume = True
    return obj


def finish(rig,body,shot):
    from sets import mat
    v, n, tris, dye = layout(body.data)
    x, y, z = v.T
    red, green, blue = dye.T
    if shot in ('on-pair','out-line','on-horizon'):
        rng = np.random.default_rng(30030)
        length = 10
        count = 15600 if shot=='on-pair' else 9600
        mask = (red<.46) & (green<.35) & ((z>148)|((z>138)&(y>-.8)))
        roots, axis, t, blend = root_samples(v,n,tris,mask,count,rng)
        random = lambda: rng.random((count,1))
        sweep = np.array([0,.49,.68])+rng.normal(0,.56,(count,3))
        left = normal(np.cross(sweep,axis))
        along = np.cross(axis,left)
        # Coils alternate directions and escape the bun at the hairline.
        arc = .58+1.54*random()**2+2.12*random()**11
        u = np.linspace(0,1,length)[None,:]
        phase = random()*pi*2
        turn = u*(2.8+5.9*random())+phase
        side = (np.cos(turn)-np.cos(phase))*.141*arc
        normal_offset = ((.109+.225*random())*np.sin(pi*u)+
                         .118*(np.sin(turn)-np.sin(phase)))*arc-.051
        forward = u*arc*(.83+.17*np.cos(turn))
        points = (roots[:,None,:]+along[:,None,:]*forward[:,:,None]
                  +left[:,None,:]*side[:,:,None]+axis[:,None,:]*normal_offset[:,:,None])
        points[:,:,2] -= .084*(arc*u)**2
        radius = (.0083+random()**1.8*.0101)*(1-.88*u**2)
        shade = mat('Chestnut • soft highlights',(.049,.013,.004),.28,coat=.13)
        # Fine bundles are just a fraction of the pixel footprint.
        # Warm forward scatter keeps the individual edge curls in silhouette.
        bs=shade.node_tree.nodes.get('Principled BSDF')
        bs.inputs['Sheen Weight'].default_value=.33
        bs.inputs['Sheen Tint'].default_value=(.86,.41,.155,1)
        bs.inputs['Transmission Weight'].default_value=.14
        weave(body,rig,'Copper flyaways',points,radius,t,blend,shade)
    if shot in ('on-gift','out-tap'):
        rng = np.random.default_rng(4112)
        mask = ((x<-27)&(z<101)&(z>78)&(red>.57)&(blue<.245)&(green>.32))
        count, length = 26100, 5
        roots, axis, t, blend = root_samples(v,n,tris,mask,count,rng)
        random = lambda: rng.random((count,1))
        along = normal(np.cross(rng.normal(0,1,(count,3)),axis))
        side = np.cross(axis,along)
        u = np.linspace(0,1,length)[None,:]
        width = .065+.19*random()
        high = (.064+.072*random()+.14*random()**12)
        lift = high*np.sin((.64+.47*random())*pi*u)-.014
        loop = (.21*width*np.sin(u*pi*2.1))[:,:,None]
        centres = (roots[:,None,:]+along[:,None,:]*(width*u)[:,:,None]
                   +axis[:,None,:]*lift[:,:,None]+side[:,None,:]*loop)
        radius = (.00385+.00394*random())*(1-.81*u**3)
        cotton = mat('Saffron wool • brushed nap',(.685,.301,.022),.756)
        bs = cotton.node_tree.nodes.get('Principled BSDF')
        bs.inputs['Sheen Weight'].default_value=.56
        bs.inputs['Sheen Tint'].default_value=(1,.629,.217,1)
        weave(body,rig,'Cuff • merino',centres,radius,t,blend,cotton)
