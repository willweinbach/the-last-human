"""Survey the real Dispatch set at the angles of the Operations glazing.

Run from Blender 5.3.1 with factory defaults and script auto-run disabled.
Only the exterior collection of room-v002 is read. This produces editable
geometry and two native UHD passes, no resampling of a movie frame.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import sys

import bpy

ORIGINAL = 'c9ee835fc0d59cb7d3df2819af8ae8dd31b08beec1aadd84fd92fd8f32a94fde'
COLLECTION = 'Exterior | Weather and skyline'
WORLD = (-.31, -2.133, 1.368)
SIZE = (3840, 2160)


def checksum(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def architecture(source):
    if checksum(source) != ORIGINAL:
        raise ValueError('Expected the verified room-v002 camera master')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with bpy.data.libraries.load(str(source), link=False) as (data, target):
        assert COLLECTION in data.collections
        target.collections = [COLLECTION]
    group, = target.collections
    scene = bpy.context.scene
    scene.collection.children.link(group)
    # Keep even the antennae, louvers and parapets. The rain is animated
    # locally on each real window. The storm sky comes from the valley.
    for obj in tuple(group.objects):
        if obj.name.startswith(('Droplet', 'Rivulet', 'Rain ', 'Sky over Kestrel')):
            bpy.data.objects.remove(obj, do_unlink=True)
    towers = sum(obj.name.startswith('Waterfront tower') for obj in group.objects)
    assert towers == 102
    assert sum(obj.name.startswith('Windows ') for obj in group.objects) == 4
    assert not group.library and all(obj.library is None for obj in group.objects)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 12
    scene.cycles.max_bounces = 0
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.cycles.device = 'CPU'
    scene.cycles.seed = 1631
    scene.render.use_persistent_data = True
    scene.render.resolution_x, scene.render.resolution_y = SIZE
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '16'
    scene.render.image_settings.compression = 12
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0
    scene.world = None
    scene.render.use_motion_blur = False
    cam = bpy.data.cameras.new('Courtyard survey')
    eye = bpy.data.objects.new('Reference | Operations', cam)
    scene.collection.objects.link(eye)
    scene.camera = eye
    eye.location = WORLD
    eye.rotation_euler = (math.pi/2, 0, 0)
    cam.type = 'PANO'
    cam.panorama_type = 'EQUIRECTANGULAR'
    # Inverse of tools/level/fenestration/curtain.ts horizon().
    cam.longitude_min = -math.pi/(4*.974)
    cam.longitude_max = -cam.longitude_min
    cam.latitude_min = -(.256/1.1)
    cam.latitude_max = .744/1.1
    cam.clip_end = 2500
    # Preserve the four window temperatures, the unlit glazing, metal
    # reveals and parapet returns of the editorial set. A second pass
    # drops only light sources. It never erases the actual architecture.
    switching = {}
    for obj in group.objects:
        if not obj.name.startswith(('Windows ', 'Air traffic light')):
            continue
        for material in obj.data.materials:
            if material is None or material.name in switching:
                continue
            principled = material.node_tree.nodes.get('Principled BSDF')
            level = principled.inputs['Emission Strength']
            switching[material.name] = level
    assert len(switching) >= 4
    return scene, group, switching


def main(source, directory):
    assert bpy.app.version == (5, 3, 1) and bpy.app.build_hash == b'6dba84d904e6'
    directory.mkdir(parents=True, exist_ok=True)
    scene, group, switching = architecture(source)
    master = directory / 'Waterfront-v001.blend'
    if master.exists():
        raise FileExistsError(master)
    for name, light in switching.items():
        lit = light.default_value
        for frame, power in [(1, lit), (2, 0.)]:
            light.default_value = power
            light.keyframe_insert(data_path='default_value', frame=frame)
    scene.frame_start, scene.frame_end = 1, 2
    scene.frame_set(1)
    bpy.data.orphans_purge(do_recursive=True)
    # Appending a group leaves a Library ID for its source. Keep no
    # linked objects in this independent shot, including indirect blocks.
    linked = [d for d in bpy.data.user_map() if d.library]
    if linked:
        raise ValueError([d.name for d in linked[:5]])
    bpy.data.batch_remove(ids=tuple(bpy.data.libraries))
    assert not bpy.data.libraries
    assert not any(i.users and i.source == 'FILE' for i in bpy.data.images)
    temp = directory / 'Waterfront.pending.blend'
    bpy.ops.wm.save_as_mainfile(filepath=str(temp), compress=True, copy=True)
    temp.replace(master)
    record = {'original': ORIGINAL, 'scene': checksum(master), 'blender': bpy.app.build_hash.decode(),
              'projection': 'EQUIRECTANGULAR', 'size': SIZE, 'samples': scene.cycles.samples,
              'objects': len(group.objects), 'loads': len(switching), 'exposures': {}}
    print('SURVEY', record, flush=True)
    for frame, name in [(1, 'lit'), (2, 'dark')]:
        scene.frame_set(frame)
        path = directory / (name+'.png')
        assert not path.exists()
        tmp = path.with_suffix('.pending.png')
        scene.render.filepath = str(tmp)
        assert 'FINISHED' in bpy.ops.render.render(write_still=True)
        tmp.replace(path)
        record['exposures'][name] = checksum(path)
    tmp = directory / 'survey.pending.json'
    tmp.write_text(json.dumps(record, indent=2)+'\n')
    tmp.replace(directory / 'survey.json')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('directory', type=Path)
    opts = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    main(opts.source.resolve(), opts.directory.resolve())

