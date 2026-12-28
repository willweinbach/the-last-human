"""Verify a *reopened* Kestrel assembly, read only.

blender -b 'Kestrel Studio/Kestrel 07.blend' -t 3 --disable-autoexec \
    --python-exit-code 1 -P 'Kestrel Studio/Source/confirm_release.py'

The result and the exact relative media list are saved in 01 Audit/Release.json.
"""
from collections import Counter
from pathlib import Path
import hashlib
import json
import math
import os
import re
import traceback

import bpy
import numpy as np

DATA = bpy.data
HOME = Path(__file__).resolve().parents[1]
AUDIT = HOME / '01 Audit'
ROLES = ('Incident', 'Approach', 'Campus')
PATH_IDS = ('images', 'libraries', 'fonts', 'sounds', 'movieclips', 'volumes', 'cache_files')


def digest(content):
    value = json.dumps(content, sort_keys=True, separators=(',', ':'), ensure_ascii=False)
    return hashlib.sha256(value.encode('utf-8')).hexdigest()


def action_index(actions):
    # Same binary layout as audit.py and performances.py. Name suffixes on
    # independently animated copies of a rain rig do not identify a curve.
    rows = []
    for action in actions:
        count = 0
        h = hashlib.sha256()
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for fc in bag.fcurves:
                        h.update(str((fc.data_path, fc.array_index)).encode())
                        points = np.empty(len(fc.keyframe_points) * 2, np.float32)
                        fc.keyframe_points.foreach_get('co', points)
                        h.update(points.tobytes())
                        count += len(fc.keyframe_points)
        rows.append([action.name, count, h.hexdigest()])
    return sorted(rows)


def missing_curves(observed, approved):
    available = Counter((n, sha) for _, n, sha in observed)
    missing = []
    for name, count, sha in approved:
        key = (count, sha)
        if available[key]:
            available[key] -= 1
        else:
            missing.append(name)
    return missing


def references(tag='QC2'):
    """Read only the previously audited timeline, camera and action checks."""
    folder = AUDIT / tag
    assets = json.loads((folder / 'index.json').read_text())['assets']
    result = {}
    for role in ROLES:
        entry = next(a for a in assets if Path(a['source']).name.startswith(role + ' '))
        obj = json.loads((folder / entry['record']).read_text())
        scene, = obj['scenes']
        result[role] = dict(scene=scene['name'], frames=scene['frames'][:2],
                            camera=scene['camera'], cuts=scene['cuts'], actions=obj['actions'])
    return result


def check_design(scene, reference):
    if scene.name != reference['scene'] or not scene.camera or not scene.world:
        raise ValueError(('Missing camera or world', scene.name))
    if scene.camera.name != reference['camera'] or scene.camera.name not in scene.objects:
        raise ValueError(('Editorial camera', scene.name, scene.camera.name))
    if [scene.frame_start, scene.frame_end] != reference['frames']:
        raise ValueError(('Editorial range', scene.name))
    if sorted([[m.name, m.frame] for m in scene.timeline_markers]) != sorted(reference['cuts']):
        raise ValueError(('Editorial markers', scene.name))
    if scene.render.engine != 'CYCLES' or scene.render.resolution_percentage != 100:
        raise ValueError(('Render configuration changed', scene.name))


def snapshot():
    records = {}
    for scene in DATA.scenes:
        role = scene['kestrel_scene']
        if role in records:
            raise RuntimeError(('Duplicate scene', role))
        objects = list(scene.objects)
        roots = sorted(c.name for c in scene.collection.children)
        # Hash the actual role, identity, rig hierarchy and mesh topology of
        # every placed object without copying the terrain's vertex buffers.
        rows = []
        for ob in objects:
            mesh = ob.data if ob.type == 'MESH' else None
            rows.append([ob.name, ob.type, ob.parent.name if ob.parent else '',
                         ob.data.name if ob.data else '',
                         len(mesh.vertices) if mesh else 0, len(mesh.polygons) if mesh else 0,
                         [m.type for m in ob.modifiers], [c.type for c in ob.constraints]])
        render = scene.render
        records[role] = dict(
            name=scene.name, stage=scene['kestrel_stage'], world=scene.world.name,
            camera=scene.camera.name, render_path=render.filepath,
            frames=[scene.frame_start, scene.frame_end, scene.frame_current],
            cuts=sorted([[m.frame, m.name, m.camera.name if m.camera else ''] for m in scene.timeline_markers]),
            resolution=[render.resolution_x, render.resolution_y, render.resolution_percentage],
            fps=[render.fps, render.fps_base], samples=scene.cycles.samples,
            objects=len(objects), types=dict(Counter(o.type for o in objects)),
            hierarchy_sha256=digest(sorted(rows)), root_collections=roots,
        )
    actions = action_index(DATA.actions)
    return dict(scenes=records, objects=len(DATA.objects), meshes=len(DATA.meshes),
                materials=len(DATA.materials), cameras=len(DATA.cameras), lights=len(DATA.lights),
                actions=len(actions), action_sha256=digest(actions), keyframes=sum(r[1] for r in actions))


def packed(item):
    return bool(getattr(item, 'packed_file', None) or getattr(item, 'packed_files', None))


def external(item):
    path = getattr(item, 'filepath', '')
    if not path or path.startswith('<') or packed(item):
        return False
    return getattr(item, 'source', '') not in ('VIEWER', 'GENERATED')


def resolve_media(item):
    raw = item.filepath
    path = Path(bpy.path.abspath(raw)).resolve()
    if not path.is_file() or path.stat().st_size == 0:
        raise FileNotFoundError((item.name, raw))
    if (HOME / 'Media') not in path.parents:
        raise ValueError(('Outside project media', item.name, raw))
    return path


def media_list():
    # A sequence datablock stores only its first frame. Read the actual cue
    # nodes so a missing middle frame cannot be hidden by a correct first one.
    playback = {}
    for material in (*DATA.materials, *DATA.worlds):
        if not material.node_tree:
            continue
        for node in material.node_tree.nodes:
            if node.type not in ('TEX_IMAGE', 'TEX_ENVIRONMENT'):
                continue
            if not node.image:
                if any(socket.is_linked for socket in node.outputs):
                    raise ValueError(('Image node without texture', material.name, node.name))
                continue
            if node.image.source != 'SEQUENCE':
                continue
            u = node.image_user
            playback.setdefault(node.image, []).append([u.frame_start, u.frame_offset, u.frame_duration])
    files, sequences, packed_ids = set(), [], []
    for family in PATH_IDS:
        for item in getattr(DATA, family):
            if packed(item):
                packed_ids.append([family, item.name])
            elif family == 'images' and item.source in ('FILE', 'MOVIE', 'SEQUENCE', 'TILED') and not item.filepath:
                raise ValueError(('Image has no storage path', item.name))
            if not external(item):
                continue
            if not item.filepath.startswith('//'):
                raise ValueError(('Not portable', family, item.name, item.filepath))
            path = resolve_media(item)
            files.add(path)
            if getattr(item, 'source', '') != 'SEQUENCE':
                continue
            match = re.fullmatch(r'(.*?)(\d+)', path.stem)
            if not match or item not in playback:
                raise ValueError(('Unresolved playback', item.name))
            prefix, number = match.groups()
            for start, offset, count in playback[item]:
                if count < 1:
                    raise ValueError(('Empty playback', item.name))
                first = int(number) + offset
                for n in range(first, first + count):
                    f = path.with_name(prefix + str(n).zfill(len(number)) + path.suffix)
                    if not f.is_file() or f.stat().st_size == 0:
                        raise FileNotFoundError(f)
                    files.add(f)
                sequences.append(dict(name=item.name, first_frame=start, frames=count,
                                      folder=path.parent.relative_to(HOME).as_posix()))
    if len(sequences) != 5 or sum(q['frames'] for q in sequences) != 524:
        raise ValueError(('Unexpected playout lengths', sequences))
    return dict(archive_files=sorted(p.relative_to(HOME).as_posix() for p in files),
                archive_media_bytes=sum(p.stat().st_size for p in files),
                packed=sorted(packed_ids), sequences=sequences, missing=[])


def strips():
    linked = set()
    slots = 0
    for scene in DATA.scenes:
        if scene['kestrel_scene'] != 'Campus':
            continue
        for ob in scene.objects:
            for target in (ob, ob.data if ob.type in ('LIGHT', 'CAMERA') else None):
                ad = getattr(target, 'animation_data', None)
                if not ad:
                    continue
                for track in ad.nla_tracks:
                    for strip in track.strips:
                        if not strip.action or not strip.action.get('source_take'):
                            continue
                        if not strip.action_slot or strip.mute or track.mute:
                            raise ValueError(('Inactive take', strip.name))
                        linked.add(strip.action)
                        slots += 1
    original = {a for a in DATA.actions if a.get('source_take')}
    if len(original) != 205 or original != linked:
        raise ValueError(('Take coverage', len(original), len(linked)))
    return dict(actions=len(linked), slots=slots, takes=len({a['source_take'] for a in linked}))


def evaluate(scene):
    original = scene.frame_current
    samples = []
    moving = scene.objects.get('Unit B   /   Interior cuts') if scene['kestrel_scene'] == 'Campus' else None
    if scene['kestrel_scene'] == 'Campus' and not moving:
        raise ValueError('Missing Unit B camera')
    camera = moving or scene.camera
    poses = set()
    # Native frame evaluation without rendering, baking or changing the file.
    try:
        for frame in sorted({original, scene.frame_start, (scene.frame_end + scene.frame_start) // 2,
                             scene.frame_end}):
            scene.frame_set(frame)
            matrix = camera.matrix_world
            sample = [float(v) for row in matrix for v in row] + [float(camera.data.lens)]
            if (scene.frame_current != frame or not all(math.isfinite(v) for v in sample)
                    or sample[-1] <= 0 or abs(matrix.determinant()) < 1e-10):
                raise ValueError(('Camera evaluation', scene.name, frame))
            poses.add(tuple(round(v, 6) for v in sample))
            samples.append(dict(frame=frame, location=list(matrix.translation), lens=sample[-1]))
    finally:
        scene.frame_set(original)
    return dict(camera=camera.name, poses=len(poses), samples=samples)


def validate(report):
    if len(DATA.scenes) != 3 or DATA.libraries:
        raise ValueError(('Expected three local scenes', len(DATA.scenes), len(DATA.libraries)))
    unit, = [s for s in DATA.scenes if 'kestrel_assembly' in s]
    baseline = json.loads(unit['kestrel_assembly'])
    actual = snapshot()
    report.update(actual)
    report.update(stages=baseline['stages'], opening=bpy.context.scene.name)
    report['compared_with_save'] = actual == baseline['before']
    if actual != baseline['before']:
        report['before'] = baseline['before']
        differences = [k for k in actual if actual[k] != baseline['before'].get(k)]
        raise ValueError(('Save and reopen differ', differences))
    if baseline.get('finish_digest'):
        import sys
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import finishing
        evidence = finishing.witness()
        report['finish_digest'] = digest(evidence)
        if report['finish_digest'] != baseline['finish_digest']:
            original = json.loads((AUDIT/'Finishing.json').read_text())['snapshot']
            changed = [k for k in evidence if original[k] != evidence[k]]
            raise ValueError(('Finishing changed on reopen',changed))
        report['checked_finish_geometry'] = {name:len(evidence[name]['geometry']) for name in ROLES}
        report['brushed_metals']=len(evidence['metals'])
        report['cast_finishes']=len(evidence['surveys'])
        print('FINISH VERIFIED',report['checked_finish_geometry'],flush=True)
    design = references()
    for s in DATA.scenes:
        check_design(s, design[s['kestrel_scene']])
    missing = missing_curves(action_index(DATA.actions), [a for r in design.values() for a in r['actions']])
    if missing:
        raise ValueError(('Original animation mismatch', missing[:8]))
    report.update(media_list())
    def compute(path):
        h=hashlib.sha256()
        with path.open('rb') as src:
            for part in iter(lambda:src.read(4194304),b''):
                h.update(part)
        return h.hexdigest()
    inputs=report['archive_files']+[report['filename']]
    report['file_digests']={file:compute(HOME/file) for file in inputs}
    if (AUDIT/'Release'/'index.json').is_file():
        checked=references('Release')
        accepted=json.loads((AUDIT/'Release'/'index.json').read_text())['assets']
        assert sorted(Path(i['source']).name for i in accepted)==sorted(q['stage'] for q in baseline['stages'])
        for scene in DATA.scenes:
            check_design(scene, checked[scene['kestrel_scene']])
        missed=missing_curves(action_index(DATA.actions), [v for r in checked.values() for v in r['actions']])
        if missed:raise ValueError(('Latest curves absent',missed[:6]))
        report['release_curves']=sum(len(r['actions']) for r in checked.values())
    report['native_takes'] = strips()
    print('CHECKED', actual['objects'], 'objects,', actual['actions'], 'actions,',
          len(report['archive_files']), 'files', flush=True)
    evaluated = report['camera_checks'] = {}
    for role in ROLES:
        scene = next(s for s in DATA.scenes if s['kestrel_scene'] == role)
        test = evaluate(scene)
        # A background context can retain an inactive scene's old camera
        # matrices. Retry in its active window before reporting a static rig.
        if test['poses'] < 2 and bpy.context.window and bpy.context.scene != scene:
            original = bpy.context.window.scene
            try:
                bpy.context.window.scene = scene
                test = evaluate(scene)
            finally:
                bpy.context.window.scene = original
        if test['poses'] < 2:
            raise ValueError(('Animated camera is stationary at all sampled frames', role))
        evaluated[role] = test
        print('CAMERA', role, evaluated[role]['poses'], 'distinct sampled poses', flush=True)


def main():
    path = Path(DATA.filepath).resolve()
    dest = AUDIT / 'Release.json'
    report = dict(filename=path.name, bytes=path.stat().st_size,
                  blender=bpy.app.version_string, status='failed')
    try:
        validate(report)
        report['status'] = 'pass'
    except Exception:
        report['error'] = traceback.format_exc()
        raise
    finally:
        tmp = dest.with_suffix('.%d.tmp' % os.getpid())
        tmp.write_text(json.dumps(report, indent=2, ensure_ascii=False) + '\n')
        tmp.replace(dest)
        print('RELEASE', report['status'], dest, flush=True)


if __name__ == '__main__':
    main()
