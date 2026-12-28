"""Fit the shared stationary inlet casting to all six fan positions in each AHU."""

from math import cos, pi, sin, sqrt


_INLET = "AHU   /   Spun inlets and square spigots"
_ORIGINAL = (1916, 1844)
# Existing slots on the spun inlet, in the order built by airside.plugfan.
_ALLOY, _BLACK, _ZINC, _STEEL = range(4)


def _solid(loops, material, recess=False):
    """One capped, closed section. Account for handedness in the four corners."""
    n = len(loops[0])
    vertices = [v for loop in loops for v in loop]
    faces = [tuple(reversed(range(n)))]
    for start in range(0, len(vertices) - n, n):
        for i in range(n):
            a, b = start + i, start + (i + 1) % n
            faces.append((a, b, b + n, a + n))
    faces.append(tuple(range(len(vertices) - n, len(vertices))))
    # The first cap must face away from the next section.
    p, q, r = loops[0][:3]
    u, v, w = (q[i] - p[i] for i in range(3))
    x, y, z = (r[i] - p[i] for i in range(3))
    normal = (v*z - w*y, w*x - u*z, u*y - v*x)
    if sum(normal[i] * (loops[1][0][i] - p[i]) for i in range(3)) < 0:
        faces = [face[::-1] for face in faces]
    slots = [material] * len(faces)
    if recess:
        slots[-n-1:] = [_BLACK] * (n + 1)
    return vertices, faces, slots


def _fastener(x, y, z, direction, phase):
    # Captive washer and hex head with a blind socket. All dimensions in metres.
    def loop(radius, depth, count):
        return [(x + radius*cos(phase + i*2*pi/count), y + direction*depth,
                 z + radius*sin(phase + i*2*pi/count)) for i in range(count)]
    yield _solid([loop(.014, d, 18) for d in (-.0006, .004)], _BLACK)
    section = [(.011, .0035), (.011, .012), (.0057, .012), (.0057, .008)]
    yield _solid([loop(r, d, 6) for r, d in section], _ALLOY, recess=True)


def _parts():
    """Wheel-local XZ is the impeller plane. The inlet faces negative Y."""
    unit = 1 / sqrt(2)
    for sx, sz in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        # The original 430 mm stud ends at Y = -248 mm. The folded shoe sits
        # on that end face and the outer lip of the dark entrance band.
        shoe = []
        for y, lo, hi, w in (
            (-.3595, .4065, .4455, .019),
            (-.3520, .4065, .4520, .023),
            (-.3345, .4065, .4520, .023),
            (-.3150, .4160, .4440, .018),
            (-.2595, .4160, .4440, .018),
            (-.2472, .4185, .4415, .014),
        ):
            c = .004
            rim = [(lo+c, -w), (hi-c, -w), (hi, -w+c), (hi, w-c),
                   (hi-c, w), (lo+c, w), (lo, w-c), (lo, -w+c)]
            shoe.append([(sx*(r-t)*unit, y, sz*(r+t)*unit) for r, t in rim])
        yield _solid(shoe, _ZINC)
        yield from _fastener(sx*.429*unit, -.3595, sz*.429*unit, -1, .19*sx)

        # The brace ends at radius 572 mm. The diagonal seat catches its end
        # and bears on both webs at |X| = 459.5 mm and |Z| = 463.5 mm.
        corner = [(.460, .354), (.460, .444), (.440, .464),
                  (.350, .464), (.345, .459), (.455, .349)]
        yield _solid([[(sx*x, y, sz*z) for x, z in corner]
                      for y in (.196, .256)], _STEEL)
        yield from _fastener(sx*.438, .256, sz*.392, 1, .31*sz)
        yield from _fastener(sx*.390, .256, sz*.442, 1, .27*sx)


def apply(scene):
    """Edit each local inlet mesh once, including Blender-suffixed appended copies."""
    import bmesh

    users = [ob for ob in scene.objects if ob.type == 'MESH' and ob.data.name.startswith(_INLET)]
    meshes = {ob.data.as_pointer(): ob.data for ob in users}
    if not meshes:
        raise ValueError("No shared AHU inlet found in " + scene.name)
    parts = list(_parts())
    nv, nf = (sum(len(part[i]) for part in parts) for i in (0, 1))
    complete = (_ORIGINAL[0] + nv, _ORIGINAL[1] + nf)
    changed = 0
    for mesh in meshes.values():
        size = len(mesh.vertices), len(mesh.polygons)
        if size == complete:
            continue
        if size != _ORIGINAL or len(mesh.materials) != 4:
            raise ValueError("Unexpected AHU inlet layout on " + mesh.name)
        bm = bmesh.new()
        try:
            bm.from_mesh(mesh)
            for points, faces, slots in parts:
                verts = [bm.verts.new(point) for point in points]
                for face, slot in zip(faces, slots):
                    polygon = bm.faces.new([verts[i] for i in face])
                    polygon.material_index = slot
                    polygon.smooth = False
            bm.normal_update()
            if (len(bm.verts), len(bm.faces)) != complete:
                raise ValueError("Incomplete AHU supports on " + mesh.name)
            bm.to_mesh(mesh)
            mesh.update()
            changed += 1
        finally:
            bm.free()
    return dict(wheels=len(users), shared_meshes=len(meshes), modified=changed,
                added_vertices=changed*nv, added_faces=changed*nf)
