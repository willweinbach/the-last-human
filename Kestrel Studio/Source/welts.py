"""A lockstitch on the show side of each cushion, registered to the sewn edge."""
from functools import lru_cache
import numpy as np


def _unit(v):
    return v / np.maximum(1.e-15, np.linalg.norm(v, axis=-1, keepdims=True))


def _sew(edge, lower, upper, seed):
    # Project the piping centre onto the actual two neighbouring mesh rows.
    # Following a theoretical superellipse here would lift some of the thread
    # off the 96-sided cut, especially near the corners.
    seam = upper - lower
    length = np.linalg.norm(seam, axis=1)
    along = _unit(seam)
    offset = np.einsum('ij,ij->i', edge-lower, along) + .0057
    route = lower + along * np.clip(offset, .0001, length-.0001)[:, None]
    delta = np.roll(route, -1, axis=0) - route
    stations = np.r_[0., np.cumsum(np.linalg.norm(delta, axis=1))]
    pitch = .00564
    count = int(round(stations[-1]/pitch))
    pitch = stations[-1]/count
    rng = np.random.default_rng(27512+seed)
    mid = pitch*(np.arange(count) + rng.uniform(.486, .514, count))
    width = rng.uniform(.000196, .000213, count)[:,None]
    # Two diamond sections and two buried ends form a closed, rounded stitch.
    # The first and last points go into the cloth so no cap is exposed.
    def at(position):
        i = np.searchsorted(stations, position, side='right') - 1
        t = ((position-stations[i])/(stations[i+1]-stations[i]))[:,None]
        up = (1.-t)*along[i] + t*along[(i+1)%len(edge)]
        return route[i]+t*delta[i], _unit(np.cross(delta[i], up))
    a, an = at(mid - pitch*.433)
    u, un = at(mid - pitch*.259)
    v, vn = at(mid + pitch*.259)
    z, zn = at(mid + pitch*.433)
    turn = _unit(v-u)
    def loop(p, n):
        sideways = _unit(np.cross(turn, n))
        out = _unit(np.cross(sideways, turn))
        p = p + .000053*out
        return [p + width*out, p + width*sideways, p - width*out, p - width*sideways]
    verts = np.stack([a - an*.000152] + loop(u,un) + loop(v,vn) +
                     [z - zn*.000152], axis=1)
    return verts


@lru_cache(maxsize=1)
def _thread():
    from mill import mat, bsdf
    yarn = mat('14  |  Thread   •   flax grey', (.244,.252,.227), .592,
               stock='caseWeave', span=.032, bump=.000018, amp=.135, polish=.056)
    node = bsdf(yarn)
    node.inputs['Sheen Weight'].default_value = .32
    node.inputs['Sheen Roughness'].default_value = .582
    return yarn


def stitch(c, cable, parent=None):
    """Called just after loom(), in the same coordinates as the seating mesh."""
    from mill import D, Batch
    operator = parent is not None
    if operator:
        prefix = 'Intake · suspended ceiling and affidavit counter · '
        sources = [D.objects[prefix+key] for key in ('seat','seat.001')]
    else:
        sources = [D.objects['West lounge · waiting for Intake · seat']]
    panels = []
    for src in sources:
        buf = np.empty(len(src.data.vertices)*3, dtype='f')
        src.data.vertices.foreach_get('co', buf)
        panels.extend(buf.reshape(-1,25,96,3).astype('d'))
    assert len(cable) == len(panels)
    part = Batch()
    yarn = _thread()
    for index, (path, rings) in enumerate(zip(cable, panels)):
        pts = np.asarray([tuple(v) for v in path[:96]], dtype='d')
        row = _sew(pts, rings[11], rings[12], index + 100*operator)
        start = len(part.V)
        part.V.extend(row.reshape(-1,3).tolist())
        for i in range(start, len(part.V), 10):
            for j in range(4):
                a, b = i+1+j, i+1+(j+1)%4
                part.face((i,b,a), yarn, smooth=True)
                part.face((a,b,b+4,a+4), yarn, smooth=True)
                part.face((i+9,a+4,b+4), yarn, smooth=True)
    name = 'Operator   /   topstitch' if operator else 'Waiting   /   topstitch'
    result = part.emit(c, name, parent=parent)
    # Hard-surface crease flags in Batch are not appropriate for spun fibres.
    sharp = result.data.attributes.get('sharp_edge')
    if sharp is not None:
        result.data.attributes.remove(sharp)
    result['stitches'] = len(part.V)//10
    result['pitch_mm'] = 5.64
    result['welt_offset_mm'] = 5.7
    print(name, result['stitches'], 'stitches', result['stitches']*16, 'triangles')
    return result
