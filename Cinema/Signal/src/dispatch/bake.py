"""Save ordinary, editable Blender animations using the same per-frame script.

No drivers or Python are required to scrub the saved files. Curves used as
lettering become editable meshes to keep private system font files off disk
in the deliverable. The moving in-world displays use the adjacent PNG strips.
"""
import os
from pathlib import Path

import bpy


def channels(scene):
    """Every animatable value the lighting and dolly callbacks change."""
    camera=scene.camera
    yield camera, 'location', 'Dolly'
    yield camera, 'rotation_euler', 'Geared head'
    yield camera.data, 'lens', 'Lens'
    for prop in ('focus_distance','aperture_fstop'):
        yield camera.data.dof,prop,'Focus'
    for ob in scene.objects:
        if ob.type=='LIGHT':
            yield ob,'location','Position'
            yield ob,'rotation_euler','Direction'
            yield ob.data,'energy','Illumination'
            yield ob.data,'color','Illumination'
        elif ob.name.startswith(('Rain curtain','Droplet')):
            yield ob,'location','Rain'
    for m in bpy.data.materials:
        if m.node_tree:
            p=m.node_tree.nodes.get('Principled BSDF')
            if p:yield p.inputs['Emission Strength'],'default_value','Emission'


def keyframes(scene,shoot):
    length=scene.frame_end
    controls=list(channels(scene))
    samples=[[] for _ in controls]
    for n in range(1,length+1):
        scene.frame_set(n)
        shoot(n,(n-1)/(length-1))
        for (owner,key,_),values in zip(controls,samples):
            val=getattr(owner,key)
            values.append(float(val) if isinstance(val,(float,int)) else tuple(val))
    bpy.context.preferences.edit.keyframe_new_interpolation_type='LINEAR'
    paths=0
    for (owner,key,group),values in zip(controls,samples):
        if len(set(values))<2:continue
        paths+=1
        for n,value in enumerate(values,1):
            setattr(owner,key,value)
            ok=owner.keyframe_insert(data_path=key,frame=n,group=group)
            if not ok:raise RuntimeError(f'Keyframe failed at frame {n}, {owner}.{key}')
    reference=(samples[0],samples[1],samples[3],samples[4])
    print('Dispatch animation channels',paths,flush=True)
    return reference


def emboss(scene):
    graph=bpy.context.evaluated_depsgraph_get()
    source=[o for o in scene.objects if o.type=='FONT']
    meshes={}
    for o in source:
        if o.data not in meshes:
            meshes[o.data]=bpy.data.meshes.new_from_object(o.evaluated_get(graph),depsgraph=graph)
        glyph=bpy.data.objects.new(o.name,meshes[o.data])
        glyph.matrix_world=o.matrix_world.copy()
        glyph['printed_words']=o.data.body
        scene.collection.objects.link(glyph)
    for o in source:
        bpy.data.objects.remove(o,do_unlink=True)
    for curve in list(bpy.data.curves):
        if curve.users==0:bpy.data.curves.remove(curve)
    for font in list(bpy.data.fonts):
        if font.users==0 and font.filepath!='<builtin>':bpy.data.fonts.remove(font)


def make_relative(scene,folder):
    strips=[]
    for m in bpy.data.materials:
        if not m.node_tree:continue
        for tex in m.node_tree.nodes:
            if tex.type!='TEX_IMAGE' or not tex.image:continue
            im=tex.image
            source=Path(im.filepath)
            if source.name.startswith(('intercept-','night-')):
                first=source.parent/(source.name.split('-')[0]+'-0001.png')
                im.filepath=str(first)
                im.source='SEQUENCE'
                tex.image_user.frame_duration=scene.frame_end
                tex.image_user.frame_start=1
                tex.image_user.frame_offset=0
                tex.image_user.use_cyclic=False
                tex.image_user.use_auto_refresh=True
                strips.append(first.name)
                source=first
            elif not im.packed_file:
                im.pack()
            im.filepath='//'+os.path.relpath(source,folder)
    return strips


def markers(scene,shot):
    steps={
      'intercept':[(1,'Incoming call'),(25,'Ada blocks dispatch'),(33,'Archive stays live')],
      'proof':[(1,'File edge'),(41,'Focus on 041')],
      'radio':[(1,'Carrier'),(13,'Ada'),(25,'Atlas'),(36,'Eve'),(46,'Talk')],
      'room':[(1,'Empty station'),(28,'Leave the window'),(91,'Microphone')],
    }
    for frame,name in steps[shot]:scene.timeline_markers.new(name,frame=frame)


def validate(scene,shot,reference,strips):
    camera=scene.camera
    assert camera.animation_data, 'Camera lost its animation'
    assert len(reference[0])==scene.frame_end
    for n in (1,scene.frame_end//2,scene.frame_end):
        scene.frame_set(n)
        v=camera.data.dof
        for expected,actual in zip(reference,(tuple(camera.location),tuple(camera.rotation_euler),v.focus_distance,v.aperture_fstop)):
            a,b=expected[n-1],actual
            error=max(abs(x-y) for x,y in zip(a,b)) if isinstance(b,tuple) else abs(a-b)
            if error>1e-5:raise RuntimeError(f'Camera mismatch at frame {n}: {error:.7f}')
        for name in strips:
            image=bpy.data.images.get(name)
            if not image or image.source!='SEQUENCE':
                raise RuntimeError(f'Image sequence lost: {name}')
    for image in bpy.data.images:
        if image.source in ('FILE','SEQUENCE') and image.users:
            assert image.filepath.startswith('//'),image.filepath
            source=Path(bpy.path.abspath(image.filepath))
            if not image.packed_file:
                assert source.is_file(),source
            if image.source=='SEQUENCE':
                for k in range(1,scene.frame_end+1):
                    f=source.with_name(source.name.replace('0001',str(k).zfill(4)))
                    if not f.is_file():raise FileNotFoundError(f)
    if shot in ('room','intercept'):assert len(strips)==1


def bake(scene,shoot,folder,shot):
    filepath=folder/(shot+'-camera.blend')
    temp=folder/f'.{shot}-{os.getpid()}.blend'
    reference=keyframes(scene,shoot)
    markers(scene,shot)
    scene.frame_set(1)
    scene.name='Kestrel 07 / '+shot.upper()
    scene['picture_gate']='4096 x 1844 centered in 4096 x 2160'
    scene['camera_source']='Cinema/Signal/src/dispatch/stage.py'
    scene.render.filepath='//preview/'
    # Open the source in the actual lens and retain the live shot's camera guides.
    scene.camera.data.show_passepartout=True
    scene.camera.data.passepartout_alpha=.94
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
                area.spaces.active.overlay.show_overlays=False
                area.spaces.active.shading.color_type='TEXTURE'
    emboss(scene)
    strips=make_relative(scene,folder)
    bpy.ops.wm.save_as_mainfile(filepath=str(temp),compress=True,relative_remap=False)
    bpy.ops.wm.open_mainfile(filepath=str(temp),load_ui=False)
    validate(bpy.context.scene,shot,reference,strips)
    if filepath.exists():
        # Preserve any manual edits before writing another camera revision.
        previous=folder/(shot+'-camera-'+str(filepath.stat().st_mtime_ns)+'.blend')
        filepath.rename(previous)
    temp.rename(filepath)
    print('Verified and saved',filepath,flush=True)
