"""Darken the cut walls of the eight North Hall air registers in place.

The existing 3.3 mm sheet has 576 tapered holes per tile. At F01 the sight
line meets their bright cut faces before reaching the damper or subfloor.
Keep the zinc tops, screws, 18 fins, backing at -43 mm and caster plane.
Only the isolated wall vertices receive a satin, blackened finish.
"""
import re

import numpy as np


def _read(items, key, count, dtype='f'):
    data = np.empty((len(items), count), dtype=dtype)
    items.foreach_get(key, data.ravel())
    return data


def _rings(mesh):
    if (len(mesh.vertices), len(mesh.polygons), len(mesh.loops)) != (36519, 35160, 105480):
        raise ValueError(f'Unexpected register stock in {mesh.name}')
    slots = [i for i, mat in enumerate(mesh.materials) if mat and
             re.fullmatch(r'Surface\s*/\s*swirls(?:\.\d+)?', mat.name)]
    if len(slots) != 1:
        raise ValueError(f'Missing cut finish on {mesh.name}')
    z = _read(mesh.vertices, 'co', 3)[:, 2]
    triangles = _read(mesh.loops, 'vertex_index', 1, 'i').reshape(-1, 3)
    material = _read(mesh.polygons, 'material_index', 1, 'i').ravel()
    heights = z[triangles]
    # Fastener heads carry the same finish. Only the bore walls run all
    # the way from the running plane to the bottom of the folded sheet.
    wall = ((material == slots[0]) & (abs(heights.max(1)) < 1e-6) &
            (abs(heights.min(1) + .0033) < 1e-6))
    used = np.zeros(len(z), bool)
    used[triangles[wall]] = True
    top = np.flatnonzero(used & (abs(z) < 1e-6))
    bottom = np.flatnonzero(used & (abs(z + .0033) < 1e-6))
    if (wall.sum() != 576 * 32 or len(top) != 576 * 16 or len(bottom) != len(top)
            or used.sum() != len(top) + len(bottom) or used[triangles[~wall]].any()):
        raise ValueError(f'Bore isolation failed on {mesh.name}')
    for name in ('Reflectance', 'Instrument'):
        layer = mesh.color_attributes.get(name)
        if layer is None or layer.domain != 'POINT' or layer.data_type != 'FLOAT_COLOR':
            raise ValueError(f'Unexpected {name} stock on {mesh.name}')
    return top, bottom


def _finish(layer, top, bottom, mouth, throat):
    original = _read(layer.data, 'color', 4)
    expected = original.copy()
    # walk.addmesh encodes linear tint and roughness in Reflectance. The
    # red Instrument channel alone sets metallic weight. Keep all signals.
    if layer.name == 'Reflectance':
        for ids, (rgb, roughness) in ((top, mouth), (bottom, throat)):
            expected[ids, :3] = (np.array(rgb) / 255.) ** 2.2
            expected[ids, 3] = roughness
    else:
        expected[top, 0] = mouth
        expected[bottom, 0] = throat
    if np.array_equal(original, expected):
        return False
    layer.data.foreach_set('color', expected.ravel())
    if not np.array_equal(_read(layer.data, 'color', 4), expected):
        layer.data.foreach_set('color', original.ravel())
        raise RuntimeError(f'Could not verify {layer.name} after the register finish')
    return True


def apply(scene):
    """Return the number of holes changed. No scene selection or file I/O."""
    batches = range(372, 380)
    objects = [o for o in scene.objects if o.get('batch') in batches and
               o.get('source_room') == 'spine']
    if sorted(o['batch'] for o in objects) != list(batches):
        raise ValueError('Expected all eight North Hall registers in the Campus scene')
    plans = []
    for o in objects:
        if o.type != 'MESH' or o.mode != 'OBJECT' or o.data.users != 1:
            raise ValueError(f'Expected single-user register mesh on {o.name}')
        plans.append((o.data, *_rings(o.data)))
    changed = 0
    for mesh, top, bottom in plans:
        layers = mesh.color_attributes
        tint = _finish(layers['Reflectance'], top, bottom,
                       ((57, 65, 72), .575), ((25, 31, 36), .655))
        metal = _finish(layers['Instrument'], top, bottom, .34, .14)
        if tint or metal:
            mesh.update()
            changed += 576
    print('North Hall register bores finished', changed, flush=True)
    return changed
