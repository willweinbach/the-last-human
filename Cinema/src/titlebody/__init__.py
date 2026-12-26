"""Rear-view operator for the 144-frame The Last Human title.

From Cinema with PYTHONPATH=src:
    import titlebody
    scene = titlebody.build()
    scene.frame_set(72)
A saved file is optional. All animation lives in ordinary Blender keyframes.
No handlers, automatic device selection or external scene are required.
"""
from collections import Counter
import bpy
from . import camera, surfaces, garment, anatomy, groom, equipment, wisp, hands, performance, relief
from .forms import CROWN,U


def build(*, width=4096, samples=1024, threshold=.035, threads=4, quick=False,
          crop=False, head=False, exposure=.10, use_border=True, detail=1.,
          red=1., frame=1):
    """Assemble and return the full Cycles scene. CPU unless the caller changes it.
    quick=True is an in-memory mip for small light studies and cannot be certified.
    """
    s = camera.shoot(width,samples,threshold,threads,quick,crop,head,exposure,use_border)
    camera.light(s,balance=red)
    a = surfaces.build()
    r = camera.rig()
    garment.dress(a,r)
    anatomy.head(a,r)
    for side in [-1,1]:
        hands.hand(a,r,side)
    groom.arrange(a,r,detail)
    wisp.draw(a,r,detail)
    equipment.dress(a,r)
    relief.clear()
    camera.movement(r)
    performance.articulate(r)
    s['crown_m'] = CROWN
    s['pattern_pitch_m'] = U
    s['guide_crop'] = '2.222222222:1 centred over the DCI frame'
    s['behind'] = 'THE LAST HUMAN independent lettering plate'
    s['groom_density'] = detail
    s.frame_set(frame)
    bpy.context.view_layer.update()
    return s


def inspect(s=None, strict=True):
    """Check connected render surfaces and delivery settings."""
    s = s or bpy.context.scene
    counts = Counter(o.type for o in s.objects)
    physical = [o for o in s.objects if o.type in ['MESH','CURVES','CURVE']]
    missing = [o.name for o in physical if not o.data.materials]
    if missing:
        raise ValueError('Unassigned surfaces '+', '.join(missing))
    catalog = {}
    needs_uv = set()
    for ob in physical:
        for mat in ob.data.materials:
            if mat is None or mat.node_tree is None:
                raise ValueError('Unbound surface on '+ob.name)
            if mat.name in needs_uv and (ob.type!='MESH' or not ob.data.uv_layers):
                raise ValueError('Missing metric coordinates on '+ob.name)
            if mat.name in catalog:
                continue
            active = [n for n in mat.node_tree.nodes if n.type=='OUTPUT_MATERIAL' and n.is_active_output]
            if len(active)!=1 or not active[0].inputs['Surface'].is_linked:
                raise ValueError('Unrouted material on '+mat.name)
            # Trace the shader all the way back. A texture present in an
            # unused or disconnected subgraph does not satisfy this check.
            stack=active[:]
            routed=set()
            while stack:
                node=stack.pop()
                if node in routed:
                    continue
                routed.add(node)
                for socket in node.inputs:
                    stack.extend(link.from_node for link in socket.links if link.is_valid)
            tex=[x for x in routed if x.type=='TEX_IMAGE']
            if any(not x.image or not x.outputs['Color'].is_linked for x in tex):
                raise ValueError('Disconnected photograph on '+mat.name)
            names = sorted(set(x.image.name for x in tex))
            if len(names) < 2:
                raise ValueError('An unpaired surface on '+mat.name)
            catalog[mat.name] = names
            uv = any(n.type=='TEX_COORD' and n.outputs['UV'].is_linked for n in mat.node_tree.nodes)
            if uv:
                needs_uv.add(mat.name)
            if uv and (ob.type!='MESH' or not ob.data.uv_layers):
                raise ValueError('Missing bonded coordinates on '+ob.name)
    images = {i.name:tuple(i.size) for i in bpy.data.images if i.source=='FILE' and i.users}
    wrong = [name for name,size in images.items() if sorted(size)!=[2160,3840]]
    if strict:
        if s.get('test_lights_only') or wrong:
            raise ValueError('Unverified sources '+str(wrong))
        if s.render.resolution_x!=4096 or s.render.resolution_y!=2160:
            raise ValueError('Expected a full DCI master')
        if s.render.use_motion_blur or s.camera.data.dof.use_dof:
            raise ValueError('The entire operator must stay in focus')
        if s.render.use_crop_to_border or s.render.image_settings.color_mode!='RGBA' or not s.render.film_transparent:
            raise ValueError('Deliver an uncropped transparent frame')
        if s.render.fps!=24 or s.render.fps_base!=1. or s.frame_start!=1 or s.frame_end!=144:
            raise ValueError('The insert must cover six seconds at 24 fps')
        if s.view_settings.view_transform!='AgX':
            raise ValueError('Expected AgX display transform')
        if s.render.resolution_percentage!=100:
            raise ValueError('Expected native resolution')
        if not s.cycles.use_adaptive_sampling or not s.cycles.use_denoising:
            raise ValueError('Adaptive sampling and denoising must stay enabled')
        if not 512<=s.cycles.samples<=2048 or s.render.engine!='CYCLES':
            raise ValueError('Expected a production Cycles render')
    strands = sum(len(o.data.curves) for o in physical if o.type=='CURVES')
    points = sum(len(o.data.points) for o in physical if o.type=='CURVES')
    verts = sum(len(o.data.vertices) for o in physical if o.type=='MESH')
    polys = sum(len(o.data.polygons) for o in physical if o.type=='MESH')
    return dict(objects=dict(counts), geometry=len(physical), vertices=verts, faces=polys,
                strands=strands, strand_points=points, physical_materials=len(catalog),
                image_files=len(images), source_dimensions=images, surfaces=catalog)
