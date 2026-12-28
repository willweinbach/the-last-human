"""Extract the original Blender sculpture for the animated title. See ada-mesh.mjs."""
from pathlib import Path
import sys
import bpy
from mathutils.bvhtree import BVHTree
from mathutils import Vector
import numpy as np

work = Path('.local/ada-export')
work.mkdir(exist_ok=True, parents=True)
materials = ['Portrait   /   ada', 'Void', 'Gunmetal', 'Fibre   /   Live', 'Carbon', 'Medical copper']
groups = {'ADA   /   Synthetic shell': 0, 'Sphere': 1, 'Coupling': 2, 'Nerves': 3,
          'Transducer': 4, 'Loom': 5, 'Band': 6, 'Induction': 7}
layout = np.dtype([('position', '<i2', 3), ('material', 'u1'), ('group', 'u1'),
                   ('normal', 'i1', 3), ('visibility', 'u1'), ('strand', '<i2', 3),
                   ('rim', 'u1'), ('variation', 'u1')])


def read(items, key, width=3, kind=np.float32):
    values = np.empty(len(items)*width, dtype=kind)
    items.foreach_get(key, values)
    return values.reshape(-1, width)


def quantize(points):
    assert np.max(np.abs(points)) < 8
    return np.rint(points * 4096).astype(np.int16)


def prepare_wires(obj):
    # Use Blender's original sweep and end caps with increased profile resolution.
    curve = obj.data
    curve.bevel_resolution = 2
    if not obj.name.startswith('Loom'):
        return
    for spline in curve.splines:
        points = read(spline.points, 'co', 4)
        # Turn the bottom of each earpiece bundle into the cable trunk.
        # Start with the original tangent, finish with a vertical one.
        t = np.linspace(0, 1, len(points))
        u = np.maximum(0, (t - .79) / .21)
        end = points[-1, :3].copy()
        end[2] = -4.95
        target = np.repeat(end[None, :], len(points), axis=0)
        target[:, 2] += (1-u)*2.85
        points[:, :3] += (target - points[:, :3]) * (u*u*(3-2*u))[:, None]
        spline.points.foreach_set('co', points.ravel())


def strand_coordinates(curve, positions, random):
    # Blender emits cap rings in reverse spline order before all side rings.
    count = len(curve.splines)
    steps = len(curve.splines[0].points)
    sides = len(positions) // (count * (steps + 2))
    paths = np.array([read(s.points, 'co', 4)[:, :3] for s in curve.splines])
    centers = np.concatenate((paths[::-1, [-1, 0]].reshape(-1, 3), paths.reshape(-1, 3)))
    rings = positions.reshape(-1, sides, 3)
    assert np.allclose(rings.mean(axis=1), centers, atol=1.e-5)
    angles = np.arange(sides) * 2*np.pi / sides
    lengths = np.linalg.norm(np.diff(paths, axis=1), axis=2).cumsum(axis=1)
    fraction = np.column_stack((np.zeros(count), lengths / lengths[:, -1, None]))
    phase = np.empty_like(rings)
    phase[:, :, 0] = np.cos(angles)
    phase[:, :, 1] = np.sin(angles)
    phase[:, :, 2] = np.concatenate((fraction[::-1, [-1, 0]].ravel(), fraction.ravel()))[:, None]
    seeds = random.integers(0, 256, count, dtype=np.uint8)
    variation = np.concatenate((np.repeat(seeds[::-1], 2), np.repeat(seeds, steps)))
    return np.rint(phase.reshape(-1, 3)*32767), np.repeat(variation, sides)


def extract(obj, graph, random):
    group = groups[obj.name.split('.')[0]]
    evaluated = obj.evaluated_get(graph)
    mesh = evaluated.to_mesh()
    mesh.calc_loop_triangles()
    order = read(mesh.loops, 'vertex_index', 1, np.int32).ravel()
    triangles = read(mesh.loop_triangles, 'loops', 3, np.int32)
    face_material = read(mesh.loop_triangles, 'material_index', 1, np.int32)
    slots = np.array([materials.index(mat.name) for mat in mesh.materials])
    positions = read(mesh.vertices, 'co')
    normal = read(mesh.corner_normals, 'vector')
    # Some of the thinnest bevels collapse to zero area in the original.
    # Supply an adjacent surface normal at those corners.
    missing = np.linalg.norm(normal, axis=1) < .5
    if missing.any():
        vertex_normals = read(mesh.vertices, 'normal')
        normal[missing] = vertex_normals[order[missing]]
        missing = np.linalg.norm(normal, axis=1) < .5
        normal[missing] = (0, 0, 1)
    normal /= np.linalg.norm(normal, axis=1, keepdims=True)
    assert np.allclose(obj.scale, 1)
    rotation = np.array(obj.matrix_local.to_3x3(), dtype=np.float32)
    vertices = np.zeros(len(order), dtype=layout)
    vertices['position'] = quantize(positions @ rotation.T + obj.matrix_local.translation[:])[order]
    vertices['group'] = group
    vertices['material'][triangles] = slots[face_material]
    vertices['normal'] = np.rint((normal @ rotation.T) * 127)
    vertices['visibility'] = 255
    if obj.type == 'CURVE':
        phase, seeds = strand_coordinates(obj.data, positions, random)
        vertices['strand'] = phase[order]
        vertices['variation'] = seeds[order]
    else:
        vertices['variation'] = random.integers(0, 256)

    # Preserve split normals across bevels and seams, weld identical corners.
    records, remap = np.unique(vertices.view('V20'), return_inverse=True)
    indices = remap.ravel()[triangles].astype('<u4')
    evaluated.to_mesh_clear()
    return records, indices


def export():
    scene = bpy.context.scene
    scene.frame_set(69)
    shell = scene.objects['ADA   /   Synthetic shell']
    shell.data.shape_keys.animation_data_clear()
    shell.data.shape_keys.key_blocks['Release'].value = 0
    for obj in scene.objects:
        if obj.type == 'CURVE':
            prepare_wires(obj)
    random = np.random.default_rng(78)
    graph = bpy.context.evaluated_depsgraph_get()
    base = 0
    with (work / 'vertices').open('wb') as vertices, (work / 'indices').open('wb') as indices:
        for obj in scene.objects:
            if obj.type in ('MESH', 'CURVE'):
                records, triangles = extract(obj, graph, random)
                records.tofile(vertices)
                (triangles + base).tofile(indices)
                base += len(records)
                print(obj.name, len(records), len(triangles))


def bake_rims(raw, triangles):
    # Detect cut walls using material boundaries, ignoring normal splits.
    shell = np.flatnonzero(raw['group'] == 0)
    faces = triangles[raw['group'][triangles[:, 0]] == 0]
    coordinates = raw['position'][shell]
    points, weld = np.unique(coordinates, axis=0, return_inverse=True)
    points = points[:, :3] / 4096
    vertex = np.zeros(len(raw), dtype=np.int32)
    vertex[shell] = weld.ravel()
    a = vertex[faces].ravel()
    b = np.roll(vertex[faces], -1, axis=1).ravel()
    pairs = np.sort(np.column_stack((a, b)), axis=1)
    edges, edge = np.unique(pairs, axis=0, return_inverse=True)
    materials = np.zeros(len(edges), dtype=np.uint8)
    np.bitwise_or.at(materials, edge.ravel(), 1 << raw['material'][faces.ravel()])
    # Exactly one bit means an ordinary edge within a surface.
    seams = edges[(materials & (materials - 1)) != 0]
    assert len(seams)
    distance = np.full(len(points), np.inf)
    distance[seams] = 0

    # Propagate over connected triangles so loose pieces cannot mark each other.
    falloff = .022
    a, b = edges.T
    lengths = np.linalg.norm(points[a] - points[b], axis=1)
    while True:
        previous = distance.copy()
        np.minimum.at(distance, a, previous[b] + lengths)
        np.minimum.at(distance, b, previous[a] + lengths)
        if not np.any((distance < previous) & (distance < 7 * falloff)):
            break
    raw['rim'][shell] = np.rint(255 * np.exp(-distance[vertex[shell]] / falloff))


def geometry():
    raw = np.fromfile(work / 'optimized', dtype=layout)
    triangles = np.fromfile(work / 'triangles', dtype='<u4').reshape(-1, 3)
    points = raw['position'] / 4096
    normals = raw['normal'] / 127
    normals /= np.maximum(1.e-6, np.linalg.norm(normals, axis=1, keepdims=True))
    scene = BVHTree.FromPolygons(points.tolist(), triangles.tolist(), all_triangles=True)
    return raw, triangles, points, normals, scene


def smooth(values, triangles, normals):
    # Only average over like-facing neighbors within the same material island.
    u = triangles.ravel()
    v = np.roll(triangles, -1, axis=1).ravel()
    weight = np.maximum(0, (normals[u]*normals[v]).sum(axis=1))**8
    total = np.bincount(u, weights=weight, minlength=len(values))
    for _ in range(2):
        neighbors = np.bincount(u, weights=weight * values[v], minlength=len(values))
        values = (values * 2 + neighbors) / (2 + total)
    return values


def bake_light(channel):
    # Rest-space spherical key, white rim, left strip and lower red light.
    x, y, z, radius = [(-2.4, -3., 2.6, 1.05), (2.35, 1.25, 1.45, .68),
                       (-2.3, 1.5, 1.7, .5), (1.45, .8, -1.85, .7)][channel]
    _, triangles, points, normals, scene = geometry()
    origins = points + .001 * normals
    axis = (x, y, z) - origins
    distance = np.linalg.norm(axis, axis=1)
    assert np.all(distance > radius)
    axis /= distance[:, None]
    tangent = np.cross(axis, np.eye(3)[np.argmin(np.abs(axis), axis=1)])
    tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
    bitangent = np.cross(axis, tangent)
    origins = list(map(Vector, origins.tolist()))

    # Stratify uniformly over the emitter's solid angle. Count clear paths
    # without Lambert or distance factors, which are evaluated in the shader.
    samples = 32
    phase = np.random.default_rng(581 + channel).uniform(0, 2*np.pi, len(points))
    cap = 1 - np.sqrt(1 - (radius / distance)**2)
    visible = np.zeros(len(points))
    for sample in range(samples):
        cos = 1 - cap * ((sample + .5) / samples)
        sin = np.sqrt(1 - cos*cos)
        angle = phase + 2.39996323 * sample
        rays = axis * cos[:, None]
        rays += tangent * (sin*np.cos(angle))[:, None] + bitangent * (sin*np.sin(angle))[:, None]
        # End each shadow ray at its first intersection with the light sphere.
        reach = distance*cos - np.sqrt(np.maximum(0, radius**2 - (distance*sin)**2))
        front = np.flatnonzero((rays*normals).sum(axis=1) > 0)
        for j, ray, limit in zip(front.tolist(), rays[front].tolist(), reach[front].tolist()):
            if scene.ray_cast(origins[j], Vector(ray), limit)[3] is None:
                visible[j] += 1
    result = np.rint(255 * smooth(visible, triangles, normals) / samples).astype(np.uint8)
    result.tofile(work / f'light-{channel}')


def bake_visibility():
    raw, triangles, points, normals, scene = geometry()
    samples = 20
    distance = .54
    bias = .001
    phase = np.random.default_rng(41).uniform(0, 2*np.pi, len(points))
    tangent = np.cross(normals, np.eye(3)[np.argmin(np.abs(normals), axis=1)])
    tangent /= np.maximum(1.e-6, np.linalg.norm(tangent, axis=1, keepdims=True))
    bitangent = np.cross(normals, tangent)
    origins = list(map(Vector, (points + normals*bias).tolist()))
    occlusion = np.zeros(len(points))
    for sample in range(samples):
        radius = np.sqrt((sample+.5)/samples)
        angle = phase + 2.39996323*sample
        rays = normals * np.sqrt(1-radius*radius)
        rays += tangent * (radius*np.cos(angle))[:, None] + bitangent * (radius*np.sin(angle))[:, None]
        for j, ray in enumerate(rays.tolist()):
            hit = scene.ray_cast(origins[j], Vector(ray), distance)[3]
            if hit is not None:
                occlusion[j] += (1-hit/distance)**2

    occlusion = smooth(occlusion, triangles, normals)
    raw['visibility'] = np.rint(255*(1-occlusion/samples)).clip(0,255)
    bake_rims(raw, triangles)
    raw.tofile(work / 'optimized')

if '--visibility' in sys.argv:
    bake_visibility()
elif '--light' in sys.argv:
    bake_light(int(sys.argv[sys.argv.index('--light') + 1]))
else:
    export()
