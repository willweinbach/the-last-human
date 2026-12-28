"""Campus v003 internal running fits. Call apply() on the reopened campus.

Keep all pivots, transforms, materials, travel and camera data. The caller saves
the new edition. Dimensions in the mesh are metres. No file writes here.
"""
from pathlib import Path
import json
import numpy as np


FANS = ((82, 348, 347), (83, 349, 347), (84, 351, 350))
SLIDES = ((100, 148, 138), (116, 199, 190))
DRIVES = FANS + SLIDES + ((78, 338, 337),)
N = 48
BORE = .04770


def require(ok, label):
    if not ok:
        raise ValueError('Plant geometry mismatch ' + str(label))


def mask_count(mask, count, label):
    require(mask.sum() == count, (label, int(mask.sum()), count))
    return mask


def select(points, triangles, material, name):
    out = np.zeros(len(points), bool)
    out[triangles[material == name]] = True
    return out


def fit_controls(meshes, origins):
    """Return four coordinate patches. Preserve the selector's 7 mm rear bevel."""
    result = {}
    p, f, mat = meshes[337]
    x, y, z = (p - origins[78]).T
    collar = select(p, f, mat, 'lead') & (np.hypot(y, z) < .052) & (abs(x) < .013)
    mask_count(collar, 148, 'selector elastomer')
    face = mask_count(collar & (abs(x + .009) < .000003), 74, 'selector seat')
    result[337] = p.copy()
    result[337][face, 0] += .0032
    p, f, mat = meshes[338]
    x = p[:, 0] - origins[78][0]
    boss = mask_count(select(p, f, mat, 'iron'), 148, 'selector boss')
    pointer = mask_count(select(p, f, mat, 'aluminum'), 48, 'selector pointer')
    rear = pointer & ((abs(x - .0005) < .000003) | (abs(x + .0065) < .000003))
    mask_count(rear, 24, 'pointer rear and shoulder')
    result[338] = p.copy()
    result[338][rear, 0] -= .00665
    # The selector turns about X, so the axial separation holds throughout.
    seat = result[337][face, 0].min()
    for ix, gap in ((boss, .0002), (pointer, .00035)):
        require(abs(seat - result[338][ix, 0].max() - gap) < .000003, 'selector gap')

    for actor, moving, fixed in SLIDES:
        p, f, mat = meshes[fixed]
        x, y, z = (p - origins[actor]).T
        pocket = (abs(x) < .075) & (abs(abs(y) - .122) < .035) & (z < -.25) & (z > -.318)
        pan = mask_count(pocket & select(p, f, mat, 'iron'), 96, (actor, 'base'))
        pad = mask_count(pocket & select(p, f, mat, 'lead'), 96, (actor, 'pad'))
        top = mask_count(pan & (z > -.27), 48, (actor, 'base upper bevel'))
        # Shorten the base at the top only. Retain the formed pad thickness.
        result[fixed] = p.copy()
        result[fixed][top | pad, 2] -= .00210
        q, g, tags = meshes[moving]
        shoe = mask_count(select(q, g, tags, 'enamel'), 175, (actor, 'carriage'))
        bottom = q[shoe, 2].min() - .220
        for ix, gap in ((pan, .00060), (pad, .00010)):
            require(abs(bottom - result[fixed][ix, 2].max() - gap) < .000003, (actor, gap))
        fins = pocket & select(p, f, mat, 'copperPipe')
        require(result[fixed][pad, 2].min() - p[fins, 2].max() > .00039, (actor, 'fins'))
    return result


def check_barrel(p, f):
    # A closed annulus has paired directed edges, positive volume and no caps
    # across its axis. Check the finished polygon flats against the round shaft.
    edges = np.concatenate((f[:, (0, 1)], f[:, (1, 2)], f[:, (2, 0)]))
    key = edges[:, 0] * len(p) + edges[:, 1]
    rev = edges[:, 1] * len(p) + edges[:, 0]
    require(len(np.unique(key)) == len(key) and np.array_equal(np.sort(key), np.sort(rev)),
            'hub edges')
    a, b, c = p[f].transpose(1, 0, 2)
    area = np.cross(b - a, c - a)
    require(np.linalg.norm(area, axis=1).min() > 1e-8 and np.sum(area * a) > 0, 'hub winding')
    uv = p[:, (0, 2)]
    a, b = uv[edges[:, 0]], uv[edges[:, 1]]
    d = b - a
    t = np.clip(-np.sum(a * d, axis=1) / np.maximum(1e-15, np.sum(d * d, axis=1)), 0, 1)
    gap = np.linalg.norm(a + d * t[:, None], axis=1).min() - .047243
    require(.00035 < gap < .00036, ('bore clearance', gap))
    return float(gap)


def bore(p, f, tags, origin, uv, normals):
    """Keep the exterior triangles. Join duplicated stock seams and replace
    the two centre fans with annular lands, two lead-ins and a running bore.
    Vertex sources carry the original reflectance and instrument attributes.
    """
    original = tags == 'titan'
    mask_count(original, 384, 'hub triangles')
    hub = select(p, f, tags, 'titan')
    mask_count(hub, 294, 'hub points')
    require(not hub[f[~original]].any(), 'hub isolation')
    x, y, z = (p - origin).T
    r = np.hypot(x, z)
    axis = mask_count(hub & (r < .000003), 2, 'hub centres')
    caps = mask_count(axis[f].any(axis=1), 96, 'hub discs')
    angle = np.rint(np.arctan2(z, x) * N / (2 * np.pi)).astype(int) % N
    rings = []
    alias = np.arange(len(p))
    for depth, radius in ((-.037, .080194), (-.023224, .095677),
                          (.061672, .095677), (.075, .086943)):
        ix = np.flatnonzero(hub & (abs(y + depth) < .000003) & (abs(r - radius) < .000003))
        ring = np.full(N, len(p))
        np.minimum.at(ring, angle[ix], ix)
        require((ring < len(p)).all(), ('barrel profile', depth))
        alias[ix] = ring[angle[ix]]
        rings.append(ring)
    outer = ~caps
    keep, remap = np.unique(alias[f[outer]], return_inverse=True)
    remap = remap.reshape(-1, 3)
    require(len(keep) == len(p) - 102, 'barrel seam count')
    t = np.arange(N) * (2 * np.pi / N)
    radial = np.column_stack((np.cos(t), np.zeros(N), np.sin(t)))
    profile = ((-.037, .04815), (-.03655, BORE), (.07455, BORE), (.075, .04815))
    inside = [origin + radial * radius - (0, depth, 0) for depth, radius in profile]
    vertices = np.vstack([p[keep], *inside]).astype('f')
    source = np.concatenate([keep, *([rings[0]] * 4)])
    loop = [np.searchsorted(keep, rings[0]), *np.arange(len(keep), len(vertices)).reshape(4, N),
            np.searchsorted(keep, rings[-1])]
    faces, tex, norm = [], [], []
    for band in range(5):
        left, right = loop[band:band+2]
        if band in (0, 4):
            # Preserve the two original planar UV projections on the lands.
            cap = caps & (np.mean(y[f], axis=1) > 0 if band == 0 else np.mean(y[f], axis=1) < 0)
            mask_count(cap, N, 'cap UV')
            ids = f[cap].ravel()
            old = uv[cap].reshape(-1, 2)
            center = old[axis[ids]].mean(axis=0)
            rim = np.empty((N, 2))
            rim[angle[ids[~axis[ids]]]] = old[~axis[ids]]
            small = center + (rim - center) * (.04815 / (.080194 if band == 0 else .086943))
            uv0, uv1 = (rim, small) if band == 0 else (small, rim)
            smooth = np.tile((0, 1 if band == 0 else -1, 0), (N, 1))
        else:
            # One full unwrap with the lap at zero angle.
            u = np.arange(N + 1) / N * (2 * np.pi * BORE * 7.14)
            uv0, uv1 = [np.column_stack((u, np.full_like(u, (a + .037) * 12.7)))
                        for a, _ in profile[band-1:band+1]]
            smooth = -radial + (0, 2 - band, 0)
            smooth /= np.linalg.norm(smooth, axis=1)[:, None]
        for i in range(N):
            j = (i + 1) % N
            k = j if band in (0, 4) else i + 1
            quad = np.array([left[i], right[i], right[j], left[j]])
            coords = np.array([uv0[i], uv1[i], uv1[k], uv0[k]])
            ns = smooth[[i, i, j, j]]
            for tri in ([0, 1, 2], [0, 2, 3]):
                faces.append(quad[tri])
                tex.append(coords[tri])
                norm.append(ns[tri])
    tri = np.vstack((remap, faces)).astype('i')
    parent = np.concatenate((np.flatnonzero(outer), np.full(len(faces), np.flatnonzero(caps)[0])))
    gap = check_barrel(vertices.astype(float) - origin, tri[tags[parent] == 'titan'])
    return (vertices, tri, source, parent, np.vstack((uv[outer], tex)).astype('f'),
            np.vstack((normals[outer], norm)).astype('f'), gap)


def array(items, field, size, dtype='f'):
    out = np.empty((len(items), size), dtype=dtype)
    items.foreach_get(field, out.ravel())
    return out


def geometry(obj, graph):
    """Read evaluated triangles before editing. Edits require a direct stock mesh."""
    raw = obj.data
    require(raw.users == 1 and not obj.modifiers and not raw.shape_keys, obj.name)
    evaluated = obj.evaluated_get(graph).data
    p = array(evaluated.vertices, 'co', 3)
    require(np.array_equal(p, array(raw.vertices, 'co', 3)), (obj.name, 'evaluated coordinates'))
    evaluated.calc_loop_triangles()
    faces = array(evaluated.loop_triangles, 'vertices', 3, 'i')
    slots = array(evaluated.loop_triangles, 'material_index', 1, 'i').ravel()
    names = np.array([m.name.split('/')[-1].strip() if m else '' for m in evaluated.materials])
    return p.astype(float), faces, names[slots]


def prepare_rotor(d, stock, origin):
    p, f, tags = stock
    require(len(d.uv_layers) == 1 and d.uv_layers.get('Surface') is not None, d.name)
    require({a.name for a in d.color_attributes} == {'Reflectance', 'Instrument'}, d.name)
    require(np.array_equal(f.ravel(), array(d.loops, 'vertex_index', 1, 'i').ravel()),
            (d.name, 'triangle correspondence'))
    require(len(d.polygons) == len(f) and d.has_custom_normals, d.name)
    uv = array(d.uv_layers['Surface'].data, 'uv', 2).reshape(-1, 3, 2)
    normals = array(d.corner_normals, 'vector', 3).reshape(-1, 3, 3)
    result = bore(p, f, tags, origin, uv, normals)
    vertices, faces, source, parent, new_uv, new_normals, gap = result
    require(np.isfinite(new_uv).all() and np.isfinite(new_normals).all(), d.name)
    require(np.linalg.norm(new_normals, axis=2).min() > .99, (d.name, 'normals'))
    properties = {}
    for a in d.color_attributes:
        require(a.domain == 'POINT' and a.data_type == 'FLOAT_COLOR', a.name)
        properties[a.name] = array(a.data, 'color', 4)[source]
    slots = array(d.polygons, 'material_index', 1, 'i').ravel()[parent]
    smooth = array(d.polygons, 'use_smooth', 1, '?').ravel()[parent]
    print('Bench', d.name, 'shaft gap at flats, mm', round(gap * 1000, 4), flush=True)
    return vertices, faces, new_uv, new_normals, properties, slots, smooth


def write_rotor(d, vertices, faces, uv, normals, colors, slots, smooth):
    # Use the same mesh datablock, slot order and corner convention as walk.addmesh.
    materials = tuple(d.materials)
    d.clear_geometry()
    require(tuple(d.materials) == materials, (d.name, 'materials'))
    d.vertices.add(len(vertices))
    d.vertices.foreach_set('co', vertices.ravel())
    d.loops.add(faces.size)
    d.loops.foreach_set('vertex_index', faces.ravel())
    d.polygons.add(len(faces))
    d.polygons.foreach_set('loop_start', np.arange(0, faces.size, 3, dtype='i'))
    d.update(calc_edges=True)
    d.polygons.foreach_set('material_index', slots.ravel())
    d.polygons.foreach_set('use_smooth', smooth.ravel())
    layer = d.uv_layers.get('Surface') or d.uv_layers.new(name='Surface')
    layer.data.foreach_set('uv', uv.ravel())
    for name, values in colors.items():
        layer = d.color_attributes.get(name)
        if layer is None:
            layer = d.color_attributes.new(name=name, type='FLOAT_COLOR', domain='POINT')
        layer.data.foreach_set('color', values.ravel())
    d.normals_split_custom_set(normals.reshape(-1, 3))
    d.update()
    require(d.has_custom_normals and len(d.vertices) == 2064 and len(d.polygons) == 2980,
            (d.name, 'finished hub'))
    require(array(d.polygons, 'area', 1).min() > 1e-13, (d.name, 'face area'))
    require(np.array_equal(array(d.polygons, 'material_index', 1, 'i').ravel(), slots), d.name)


def apply():
    """Check all six mechanisms first. Change seven meshes, leaving saving to the caller."""
    import bpy
    data = json.loads((Path(__file__).resolve().parents[1] / 'Work/Site/site.json').read_text())
    scene = bpy.context.scene
    require(scene.get('campus'), scene.name)
    graph = bpy.context.evaluated_depsgraph_get()
    batches = {o['batch']: o for o in scene.objects if 'batch' in o}
    pivots = {o['actuator_id']: o for o in scene.objects if 'actuator_id' in o}
    require(len(pivots) == 117, 'drive count')
    meshes, origins = {}, {}
    for actor, moving, fixed in DRIVES:
        x, y, z = data['actors'][actor]['p']
        origin = origins[actor] = np.array((x, -z, y))
        obj = batches[moving]
        require(obj.parent == pivots[actor] and batches[fixed].parent is None, (actor, 'owner'))
        neutral = np.eye(4)
        neutral[:3, 3] = -origin
        require(np.allclose(np.array(obj.matrix_local), neutral, atol=.000003, rtol=0), obj.name)
        require(np.allclose(np.array(batches[fixed].matrix_world), np.eye(4), atol=.000003, rtol=0),
                batches[fixed].name)
        for key in (moving, fixed):
            if key not in meshes:
                meshes[key] = geometry(batches[key], graph)
    patches = fit_controls(meshes, origins)
    rotors = {}
    for actor, moving, fixed in FANS:
        p, f, mat = meshes[fixed]
        x, y, z = (p - origins[actor]).T
        radius = np.hypot(x, z)
        shaft = select(p, f, mat, 'casting') & (radius < .048) & (
            (abs(y - .063) < .000003) | (abs(y + .082) < .000003))
        mask_count(shaft, 148, (actor, 'fixed shaft'))
        require(abs(radius[shaft].max() - .047243) < .000003, (actor, 'shaft radius'))
        rotors[moving] = prepare_rotor(batches[moving].data, meshes[moving], origins[actor])
    for key, plan in rotors.items():
        write_rotor(batches[key].data, *plan)
    for key, points in patches.items():
        d = batches[key].data
        d.vertices.foreach_set('co', points.astype('f').ravel())
        d.update()
    bpy.context.view_layer.update()
    print('Plant fits applied', sorted([*patches, *rotors]), flush=True)
