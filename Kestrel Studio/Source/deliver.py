"""Assemble three native scenes. Open the Incident stage in Blender first.

blender -b 'Kestrel Studio/02 Stages/Incident v038.blend' -t 3 --disable-autoexec \
    --python-exit-code 1 -P 'Kestrel Studio/Source/deliver.py' -- \
    Incident_v038 Approach_v043 Campus_v003 [Kestrel_07]
"""
from pathlib import Path
import json
import os
import sys

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import merge
import mill
import confirm_release as audit

DATA = bpy.data
HOME = mill.home
STAGES = HOME / '02 Stages'


def stem(raw):
    name = raw.replace('_', ' ').strip().removesuffix('.blend')
    if not name or Path(name).name != name or name in ('.', '..'):
        raise ValueError('Specify a filename stem, without a directory.')
    return name


def plan():
    items = sys.argv[sys.argv.index('--') + 1:]
    if len(items) not in (3, 4):
        raise ValueError('Expected Incident, Approach and Campus stages with an optional output name.')
    paths = [STAGES / (stem(arg) + '.blend') for arg in items[:3]]
    for role, path in zip(audit.ROLES, paths):
        if not path.stem.startswith(role + ' ') or not path.is_file():
            raise FileNotFoundError((role, path))
    if Path(DATA.filepath).resolve() != paths[0].resolve() or len(DATA.scenes) != 1:
        raise RuntimeError('Open the specified standalone Incident stage first.')
    target = HOME / ((stem(items[3]) if len(items) == 4 else 'Kestrel 07') + '.blend')
    return paths, target


def startup(scene):
    # Keep the three render cameras independent. Show the camera framing in
    # solid mode, without starting three material previews on first open.
    if bpy.context.window and bpy.context.window.scene != scene:
        bpy.context.window.scene = scene
    for screen in DATA.screens:
        for area in screen.areas:
            if area.type != 'VIEW_3D':
                continue
            view = area.spaces.active
            view.shading.type = 'SOLID'
            view.shading.color_type = 'MATERIAL'
            view.shading.light = 'STUDIO'
            view.overlay.show_overlays = False
            view.clip_start = .01
            view.clip_end = max(6200., view.clip_end)
            view.lock_camera = False
            if hasattr(view, 'use_local_camera'):
                view.use_local_camera = False
            if view.region_3d:
                view.region_3d.view_perspective = 'CAMERA'
    bpy.context.view_layer.update()


def main():
    paths, target = plan()
    unit = bpy.context.scene
    sources = []
    design = audit.references()
    for role, path in zip(audit.ROLES, paths):
        print('UNIT', role, path.name, flush=True)
        if role == 'Incident':
            scene = unit
            actions = list(DATA.actions)
        else:
            seen = set(DATA.actions)
            scene = merge.load(path, role)
            actions = [a for a in DATA.actions if a not in seen]
        if scene is None or not scene.camera or scene.name != design[role]['scene']:
            raise RuntimeError(('Scene or camera missing', role, path))
        scene.use_fake_user = True
        scene.render.filepath = '//Output/' + role + '/'
        scene['kestrel_stage'] = path.stem
        scene['kestrel_scene'] = role
        sig = audit.action_index(actions)
        changes = audit.missing_curves(sig, design[role]['actions'])
        if changes:
            raise RuntimeError((role, 'Animation digest differs from approved stage', changes[:6]))
        sources.append(dict(stage=path.name, scene=scene.name,
                            objects=len(scene.objects), actions=len(actions),
                            keyframes=sum(x[1] for x in sig), action_sha256=audit.digest(sig)))
        print('ARCHIVE', sources[-1], flush=True)

    # Paths are still resolved in the original stage directory here. Keep
    # sequences, data maps and colour images independent where necessary.
    for image in list(DATA.images):
        if image.source in ('FILE', 'MOVIE', 'SEQUENCE') and not image.packed_file:
            merge.media('Incident', image, paths[0])
    merge.collapse()
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    startup(unit)
    if len(DATA.scenes) != 3 or len(DATA.actions) != sum(x['actions'] for x in sources):
        raise RuntimeError('An appended scene or animation was lost during cleanup.')
    for scene in DATA.scenes:
        role = scene['kestrel_scene']
        audit.check_design(scene, design[role])
    # The same manifest is checked again from a fresh Blender process. Store
    # it in the file so it travels even without the local review directory.
    before = audit.snapshot()
    manifest = dict(file=target.name, stages=sources, before=before)
    unit['kestrel_assembly'] = json.dumps(manifest, ensure_ascii=False, separators=(',', ':'))
    # A fully appended library can remain as an empty record in memory.
    # Only detach records whose users have all been made local. A fresh
    # process will independently reject leftover links and external paths.
    for lib in list(DATA.libraries):
        old = [(i.name, i.users) for i in DATA.user_map().keys() if i.library==lib]
        print("APPEND RECORD",lib.name,"linked",len(old),old[:8],flush=True)
        if not old:
            DATA.libraries.remove(lib)
    for family in audit.PATH_IDS:
        if family in ('images','libraries'):
            continue  # mill.save resolves images against the destination.
        for item in getattr(DATA, family):
            if not audit.external(item):
                continue
            path = audit.resolve_media(item)
            item.filepath = '//' + os.path.relpath(path, target.parent)
    # Retain the packed fonts as packed datablocks. Do not re-import them.
    mill.save(target, orphans=False)
    if Path(DATA.filepath).resolve() != target.resolve() or target.stat().st_size < 1:
        raise IOError('Blender did not finish writing the assembly.')
    print('SAVED', target.name, target.stat().st_size, 'bytes. Reopen with confirm_release.py.', flush=True)


if __name__ == '__main__':
    main()
