"""Adjust Incident's suspended drops and outer hanger seats in the supplied scene.

Coordinates are metres in the unparented Incident aisle. No file, selection or
frame changes. Validate the complete layout before committing any coordinates.
"""

import numpy as np


_LEAD = "Overhead drop  /  cast boot"
_STEEL = "Strut hangers and cross rails"


def _require(ok, detail):
    if not ok:
        raise ValueError("Incident overhead layout — " + detail)


def _ease(x):
    t = np.clip(x, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _route(paths):
    """Ease below the return union, keeping both gland positions and tangents."""
    _require(paths.shape == (144, 19, 3), "expected 144 drops of 19 points")
    y = paths[:, 0, 1]
    rack = np.rint((y + 5.119) / .882).astype(int)
    lane = np.rint((y + 5.119 - rack * .882) / .071).astype(int) + 1
    side = np.sign(paths[:, 0, 0]).astype(int)
    expected = {(s, i, k) for s in (-1, 1) for i in range(24) for k in range(3)}
    _require(set(zip(side, rack, lane)) == expected, "unexpected rack, side or socket")

    # Recognise both the original cubic from aisle.py and an already routed copy.
    t = np.arange(19) / 18.0
    u = 1.0 - t
    x = 1.179*u**3 + 3*1.457*t*u**2 + 3*1.977*t**2*u + 1.977*t**3
    z = 3.059*u**3 + 3*3.035*t*u**2 + 3*(3.075 + .019*lane[:, None])*t**2*u + 2.806*t**3
    rows = -5.119 + .882*rack + .071*(lane - 1)
    _require(np.max(np.abs(paths[:, :, 1] - rows[:, None])) < .00001, "unexpected lead pitch")
    _require(np.max(np.abs(paths[:, :, 0] - side[:, None]*x)) < .00001, "unexpected lead span")

    a = np.abs(paths[:, :, 0])
    sag = .024 * _ease((a - 1.280) / .158) * _ease((1.934 - a) / .399)
    original = np.max(np.abs(paths[:, :, 2] - z), axis=1) < .00001
    revised = np.max(np.abs(paths[:, :, 2] - z + sag), axis=1) < .00001
    _require(np.all(original | revised), "unknown drop profile")
    out = paths.copy()
    out[original, :, 2] -= sag[original]
    out = out.astype(np.float32)
    _require(np.array_equal(out[:, :3], paths[:, :3]) and np.array_equal(out[:, -4:], paths[:, -4:]),
             "terminal tangent changed")
    _require(np.all(np.diff(out[:, :, 2], axis=1) < 0), "drop doubled back")

    # Closest point on each segment to the pipe axis. The largest union has
    # radius 94 mm. Reserve 13.71 mm for the jacket including the polyline joins.
    offset = out[:, :, [0, 2]].astype(float)
    offset[:, :, 0] = np.abs(offset[:, :, 0]) - 1.432
    offset[:, :, 1] -= 3.144
    delta = np.diff(offset, axis=1)
    start = offset[:, :-1]
    f = np.clip(-(start * delta).sum(2) / (delta * delta).sum(2), 0, 1)
    gap = np.linalg.norm(start + f[:, :, None]*delta, axis=2).min() - .094 - .01371
    _require(gap > .0058, "return pipe clearance")
    return out, float(gap)


def _supports(steel, paths):
    """Shift ten complete outer rods and nuts along their steel mounting faces."""
    x, y, z = steel.T
    ax = np.abs(x)
    out = steel.copy()
    count = 0
    minimum = 1.0
    for j in range(17):
        centre = -5.979 + j * 1.318
        distance = centre - paths[:, 0, 1].astype(float)
        nearest = float(distance[np.argmin(np.abs(distance))])
        # Move away from the adjacent cable on both sides. The inner rod stays
        # fixed. Half the shift on the two bottom channels centres both nuts.
        shift = round(np.copysign(.023, nearest) - nearest, 6) if abs(nearest) < .0206 else 0.
        _require(abs(shift) <= .02101, "hanger would exceed its mounting face")
        count += 2 * bool(shift)
        row = np.abs(y - centre) < .06
        rods = row & (ax > 1.220) & (ax < 1.249)
        channels = row & (z > 2.910) & (z < 2.944) & (
            (np.abs(ax - .576) < .00001) | (np.abs(ax - 1.256) < .00001) |
            (np.abs(ax - .6505) < .00001) | (np.abs(ax - 1.1815) < .00001))
        for side in (-1, 1):
            for members, size, move in ((rods, 60, shift), (channels, 16, shift / 2)):
                mask = members & (x * side > 0)
                _require(int(mask.sum()) == size, "hanger member count")
                current = float(y[mask].mean()) - centre
                if abs(current - move) < .000005:
                    continue
                _require(abs(current) < .000005, "unexpected mounting offset")
                out[mask, 1] += move
        # Nut circumradius 13.5 mm. Top and bottom seat half-widths 36.5 / 28.5 mm.
        _require(.0135 + abs(shift) < .0365 and .0135 + abs(shift)/2 < .0285, "nut seating")
        minimum = min(minimum, float(np.abs(paths[:, :, 1] - (centre + shift)).min()))
    _require(count == 10, "outer hanger count")
    gap = minimum - .007 - .01371
    _require(gap > .0022, "suspension rod clearance")
    return out.astype(np.float32), gap


def apply(scene):
    """Apply once or safely revisit a corrected Incident scene. Return measurements."""
    drops = sorted((ob for ob in scene.objects if ob.type == 'CURVE' and ob.name.startswith(_LEAD)),
                   key=lambda ob: ob.name)
    supports = [ob for ob in scene.objects if ob.type == 'MESH' and ob.name.startswith(_STEEL)]
    _require(len(drops) == 144 and len(supports) == 1, "missing or duplicate aisle geometry")
    frame = supports[0].data
    xyz = np.empty((len(frame.vertices), 3), dtype=np.float32)
    frame.vertices.foreach_get('co', xyz.ravel())
    controls = np.empty((len(drops), 19, 4), dtype=np.float32)
    for i, ob in enumerate(drops):
        curve = ob.data
        _require(len(curve.splines) == 1 and curve.splines[0].type == 'POLY' and
                 len(curve.splines[0].points) == 19 and abs(curve.bevel_depth - .0136) < .000001,
                 ob.name)
        curve.splines[0].points.foreach_get('co', controls[i].ravel())
    corrected, pipe_gap = _route(controls[:, :, :3].astype(float))
    placed, rod_gap = _supports(xyz.astype(float), corrected)

    changed = np.any(corrected != controls[:, :, :3], axis=(1, 2))
    controls[:, :, :3] = corrected
    for i, ob in enumerate(drops):
        if changed[i]:
            ob.data.splines[0].points.foreach_set('co', controls[i].ravel())
            ob.data.update_tag()
    moved = int(np.count_nonzero(placed[:, 1] != xyz[:, 1]))
    if moved:
        frame.vertices.foreach_set('co', placed.ravel())
        frame.update()
    return dict(drops_adjusted=int(changed.sum()), hanger_vertices_moved=moved,
                pipe_margin_mm=round(pipe_gap * 1000, 3), rod_margin_mm=round(rod_gap * 1000, 3))
