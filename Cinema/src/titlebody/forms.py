"""Construction tools for a metrically scaled costume and portrait.

The design axes are width, drop and depth. The operator drawing is registered
on the back seam at (512, 960). One pattern division is 2/3 mm. Coordinates
are authored in rest pose then converted to Blender metres before rendering.
All macro wrinkles, curls, stitches and water beads are real geometry.
"""
import math
import numpy as np
import bpy
from scipy.interpolate import CubicSpline

UNIT = 1 / 1500
SPINE = np.array([512., 960., 0.])
PI = np.pi
TAU = 2 * PI
X = np.array([1., 0., 0.])
V = np.array([0., 1., 0.])
D = np.array([0., 0., 1.])
CROWN = 1.702
U = UNIT
F32 = np.float32


def xyz(x, v, d):
    return np.stack(np.broadcast_arrays(x, v, d), axis=-1)


def axis(a):
    """Design-space vector(s) to Blender axes."""
    return xyz(a[..., 0], a[..., 2], -a[..., 1])


def m(a):
    return axis(np.asarray(a, float) - SPINE) * U


def origin(ob):
    return np.array(ob['rest_design']) if ob else SPINE


def unit(a):
    a = np.asarray(a, float)
    return a / np.maximum(1e-8, np.linalg.norm(a, axis=-1, keepdims=True))


def ramp(t):
    t = np.clip(t, 0., 1.)
    return (3 - 2 * t) * t * t


def g(x):
    return np.exp(-np.square(x))


def groove(x):
    """Fold with a trough and a little returning fabric either side."""
    return (1 - 1.8 * x * x) * g(x)


def delta(a, b):
    return (a - b + PI) % TAU - PI


def item(name, data, parent=None, pos=None, collection=None):
    pos = origin(parent) if pos is None else np.array(pos, float)
    ob = bpy.data.objects.new(name, data)
    (collection or bpy.context.scene.collection).objects.link(ob)
    ob.parent = parent
    ob.location = axis(pos - origin(parent)) * U
    ob['rest_design'] = pos
    return ob


def group(name, parent=None, pos=None):
    ob = item(name, None, parent, pos)
    ob.empty_display_type = 'PLAIN_AXES'
    ob.empty_display_size = .026
    return ob


def points(obj, verts):
    return (axis(np.asarray(verts) - origin(obj)) * U).astype(F32)


def geom(name, vert, face, mat, parent, uv=None, smooth=True, pos=None):
    """Create a welded quad/triangle mesh. UV values here are material metres."""
    vert = np.asarray(vert)
    face = np.ascontiguousarray(face, dtype=np.int32)
    if not np.isfinite(vert).all():
        raise ValueError('Invalid surface ' + name)
    me = bpy.data.meshes.new(name)
    o = item(name, me, parent, pos)
    verts = points(o, vert).reshape(-1, 3)
    me.vertices.add(len(verts))
    me.vertices.foreach_set('co', verts.ravel())
    me.loops.add(face.size)
    me.loops.foreach_set('vertex_index', face.ravel())
    me.polygons.add(len(face))
    me.polygons.foreach_set('loop_start', np.arange(0, face.size, face.shape[1], dtype=np.int32))
    if smooth:
        me.polygons.foreach_set('use_smooth', np.full(len(face), True))
    me.update(calc_edges=True)
    me.materials.append(mat)
    if uv is not None:
        if uv.shape[-1] != 2:
            raise ValueError('Bad metric coordinates on ' + name)
        coords = uv.reshape(-1, 2)[face] if uv.size == len(verts) * 2 else uv
        if coords.size != face.size * 2:
            raise ValueError('Incomplete UV on ' + name)
        layer = me.uv_layers.new(name='Pattern')
        layer.data.foreach_set('uv', np.ascontiguousarray(coords.ravel(), dtype=F32))
    return o


def grid_faces(nu, nv, count=1, closed=False, flip=False):
    row = np.arange(nu * nv, dtype=np.int32).reshape(nu, nv)
    if closed:
        row = np.concatenate([row, row[:1]], axis=0)
    faces = np.stack([row[:-1, :-1], row[:-1, 1:], row[1:, 1:], row[1:, :-1]], -1)
    if flip:
        faces = faces[..., ::-1]
    if count != 1:
        faces = faces[None, ...] + (np.arange(count, dtype=np.int32) * nu * nv)[:, None, None, None]
    return faces.reshape(-1, 4)


def layer(ob, wall=0, bevel=0, segments=3, subd=0):
    if subd:
        mod = ob.modifiers.new('Sewn surface', 'SUBSURF')
        mod.levels = mod.render_levels = subd
    if wall:
        mod = ob.modifiers.new('Backing and edge', 'SOLIDIFY')
        mod.thickness = abs(wall) * U
        mod.offset = -math.copysign(1., wall)
        mod.use_even_offset = False
    if bevel:
        mod = ob.modifiers.new('Rolled edge', 'BEVEL')
        mod.width = bevel * U
        mod.segments = segments
        mod.harden_normals = True
        mod.limit_method = 'ANGLE'
        mod.angle_limit = math.radians(48.)
    return ob


def metric(a, b):
    return np.stack(np.broadcast_arrays(a, -np.asarray(b)), axis=-1) * U


def grid(name, verts, mat, parent, uv=None, closed=False, flip=False, **kw):
    """First axis along perimeter, second toward hem. Drop cross tangential points out."""
    nu, nv = verts.shape[:2]
    faces = grid_faces(nu, nv, closed=closed, flip=flip)
    if uv is not None and uv.shape[0] == nu + 1:
        uv = uv.reshape(-1, 2)[grid_faces(nu + 1, nv, flip=flip)]
    ob = geom(name, verts, faces, mat, parent, uv)
    return layer(ob, **kw)


def patch(name, evaluate, a, b, mat, parent, uv=None, closed=False, flip=False, **kw):
    u, v = np.meshgrid(a[:-1] if closed else a, b, indexing='ij')
    verts = evaluate(u, v)
    tc = None
    if uv:
        tc = uv(*np.meshgrid(a, b, indexing='ij'))
    return grid(name, verts, mat, parent, tc, closed, flip, **kw)


def arclen(p):
    return np.r_[0., np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=-1))]


def through(ctrl, n=48, periodic=False, even=False):
    p = np.array(ctrl, float)
    if periodic and not np.allclose(p[-1], p[0]):
        p = np.concatenate([p, p[:1]])
    t = arclen(p)
    s = CubicSpline(t / t[-1], p, bc_type='periodic' if periodic else 'natural')
    q = np.linspace(0, 1, n, endpoint=not periodic)
    if even:
        ti = np.linspace(0, 1, max(64, n * 2))
        arc = arclen(s(ti))
        q = np.interp(q, arc / arc[-1], ti)
    return s(q)


def basis(direction):
    w = unit(direction)
    ref = V if abs(np.dot(w, V)) < .76 else X
    ax = unit(np.cross(ref, w))
    return ax, np.cross(w, ax), w


def ring(name, center, direction, profile, mat, parent, n=28):
    """Spun profile, increasing axial distance. At both ends use small nonzero radii."""
    a, b, c = basis(direction)
    theta = np.arange(n)[:, None, None] * (TAU / n)
    data = np.array(profile)
    z = data[None, :, 0:1]
    r = data[None, :, 1:2]
    p = np.asarray(center) + (a * np.cos(theta) + b * np.sin(theta)) * r + c * z
    return grid(name, p, mat, parent, closed=True, flip=True)


def sphere(name, center, radii, mat, parent, orient=None, n=26, k=16):
    a, b, c = np.eye(3) if orient is None else orient
    t, v = np.meshgrid(np.arange(n) * TAU / n, np.linspace(-PI/2+.0001, PI/2-.0001, k), indexing='ij')
    p = (np.cos(t)[..., None] * radii[0] * a + np.sin(t)[..., None] * radii[1] * b) * np.cos(v)[..., None]
    p += np.sin(v)[..., None] * radii[2] * c
    return grid(name, center + p, mat, parent, closed=True, flip=True)


def pebble(name, centers, radii, axes, mat, parent, n=8, k=6):
    """Small groups of oblate drops or stitching knots sharing one mesh."""
    c = np.array(centers)
    r = np.array(radii)
    if not len(c):
        return None
    t, v = np.meshgrid(np.arange(n) * TAU / n, np.linspace(-PI/2+.005, PI/2-.005, k), indexing='ij')
    xyz0 = xyz(np.cos(t)*np.cos(v), np.sin(t)*np.cos(v), np.sin(v))
    transforms = np.array(axes) * r[..., None]
    p = np.einsum('ijk,lkm->lijm', xyz0, transforms) + c[:, None, None, :]
    return geom(name, p, grid_faces(n, k, len(c), True, True), mat, parent)


def slab(name, center, size, mat, parent, bevel=0, segments=4, axes=None):
    u = np.array([[-1,-1,-1], [1,-1,-1], [1,1,-1], [-1,1,-1],
                  [-1,-1,1], [1,-1,1], [1,1,1], [-1,1,1]], float)
    p = u * np.array(size) * .5
    if axes is not None:
        p = p @ np.asarray(axes)
    corners = [[3,2,1,0],[4,5,6,7],[0,1,5,4],[2,3,7,6],[3,0,4,7],[1,2,6,5]]
    ob = geom(name, np.asarray(center)+p, corners, mat, parent, smooth=False)
    return layer(ob, bevel=bevel, segments=segments)


def tube(name, path, r, mat, parent, n=9, closed=False, width=None, profile=None, normal=None):
    """Cable jacket, seam piping, wrap bead or clamp with a transported cross-section."""
    p = np.asarray(path, float)
    if closed:
        tangent = unit(np.roll(p, -1, axis=0) - np.roll(p, 1, axis=0))
    else:
        tangent = unit(np.gradient(p, axis=0))
    if normal is None:
        a = [basis(tangent[0])[0]]
        for t in tangent[1:]:
            a.append(a[-1] - t * np.dot(t, a[-1]))
        A = unit(a)
    else:
        A = unit(np.cross(np.broadcast_to(normal, p.shape), tangent))
    B = np.cross(tangent, A)
    theta = np.arange(n)[:, None, None] * (TAU / n)
    x, z = np.cos(theta), np.sin(theta)
    if profile is not None:
        x = np.sign(x)*np.abs(x)**profile
        z = np.sign(z)*np.abs(z)**profile
    R0 = np.broadcast_to(r, (len(p),))[None, :, None]
    R1 = R0 if width is None else np.broadcast_to(width, (len(p),))[None, :, None]
    verts = p + x * R0 * A + z * R1 * B
    if closed:
        verts = np.concatenate([verts, verts[:, :1]], axis=1)
    return grid(name, verts, mat, parent, closed=True, flip=True)


def fibers(name, hair, rad, mat, parent):
    """Real Cycles strand primitives. A vector of radii tapers the physical strands."""
    hair = np.asarray(hair)
    if hair.ndim != 3 or hair.shape[-1] != 3:
        raise ValueError('Expected a set of equal-length strands '+name)
    count, n, _ = hair.shape
    cu = bpy.data.hair_curves.new(name)
    obj = item(name, cu, parent)
    cu.add_curves([n] * count)
    cu.position_data.foreach_set('vector', points(obj, hair).ravel())
    rr = np.broadcast_to(rad, (count, n)) * U
    at = cu.attributes.new('radius', 'FLOAT', 'POINT')
    at.data.foreach_set('value', np.ascontiguousarray(rr.ravel(), dtype=F32))
    cu.materials.append(mat)
    cu.update_tag()
    return obj


def stitch(name, row, mat, parent, pitch=4.4, radius=.29, bias=0):
    """Lockstitch rows with the return thread running below the shell."""
    p = np.asarray(row)
    arc = arclen(p)
    take = np.arange(bias, arc[-1] - pitch * .94, pitch)
    if len(take) < 1:
        return
    q = np.clip(take[:, None] + np.array([0, .18, .69, .87]) * pitch, 0, arc[-1])
    hair = np.stack([np.interp(q, arc, pt) for pt in p.T], axis=-1)
    return fibers(name, hair, np.array([.52, 1., 1., .55]) * radius, mat, parent)


def surface_axes(fn, u, v):
    p = fn(u, v)
    a = unit(fn(u + .00015, v) - fn(u - .00015, v))
    b = unit(fn(u, v + .05) - fn(u, v - .05))
    n = unit(np.cross(b, a))
    return p, a, unit(np.cross(a, n)), n
