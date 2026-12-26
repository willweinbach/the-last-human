"""Measure temporal variation across moving native 16-bit Cycles frames.

From Cinema, using the production Python environment with NumPy and OpenCV

    python src/temporal-check.py ada atlas eve --triplet --report work/check/temporal
    python src/temporal-check.py --ready --pairs 6 --triplet
    python src/temporal-check.py atlas --at 124 125 --triplet --probe 3426 872

Use negative-check.mjs for complete frame inventory and global cadence. This
check samples opaque surfaces inside the film gate. It prints median and P90
variation on a 0–255 luma scale, retaining native precision. Inspect the
reported points in motion. Changing reflections, controlled light cues,
subpixel aliasing and sample noise can all produce high numbers.
"""
import argparse
import json
import os
from dataclasses import dataclass
from pathlib import Path

# Limit library pools before importing them. Run alongside the render queue.
for key in ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS', 'BLIS_NUM_THREADS',
            'MKL_NUM_THREADS', 'VECLIB_MAXIMUM_THREADS', 'NUMEXPR_NUM_THREADS',
            'OPENCV_FOR_THREADS_NUM'):
    os.environ[key] = '1'
os.environ['OPENCV_OPENCL_RUNTIME'] = 'disabled'
if hasattr(os, 'setpriority') and os.getpriority(os.PRIO_PROCESS, 0) < 15:
    os.setpriority(os.PRIO_PROCESS, 0, 15)

import cv2 as cv
import numpy as np

cv.ocl.setUseOpenCL(False)
cv.setNumThreads(0)  # Disable worker dispatch, including on macOS with GCD.
if cv.getNumThreads() > 1 or cv.ocl.useOpenCL():
    raise RuntimeError('A serial CPU backend is required')

W, H, SAFE = 4096, 2160, 1844
BAR = (H - SAFE) // 2
R = 18
SIZE = R * 2 + 1
BATCH = 384  # Bounded working memory and fewer than 32767 rows per cv.remap.
CORE = np.s_[:, 7:-7, 7:-7]
OFFSETS = np.float32([[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]])
G = np.arange(-R, R + 1, dtype=np.float32)
X, Y = np.meshgrid(G, G)
LX, LY = (v[7:-7, 7:-7].astype(np.int32) for v in (X, Y))
LUT = np.rint(np.sqrt(np.arange(65536, dtype=np.float32)) * (255 / np.sqrt(65535))).astype('u1')
SURFACES = ('flat', 'texture')


@dataclass
class Frame:
    number: int
    y: np.ndarray
    track: np.ndarray
    clear: np.ndarray | None


def read(path, number, alpha=False):
    raw = cv.imread(str(path), cv.IMREAD_UNCHANGED)
    if (raw is None or raw.dtype != np.uint16 or raw.shape[:2] != (H, W)
            or raw.ndim != 3 or raw.shape[2] not in (3, 4) or (alpha and raw.shape[2] != 4)):
        raise ValueError(f'Invalid native 16-bit negative {path}')
    film = raw[BAR:-BAR]
    clear = None
    if raw.shape[2] == 4:
        # Require ~99.8% opacity throughout a 47 px square in both frames.
        clear = cv.erode(np.uint8(film[:, :, 3] >= 65404), np.ones((47, 47), np.uint8))
    weights = np.float32([[.0722, .7152, .2126, 0]])[:, :film.shape[2]]
    y = cv.transform(film, weights)
    # Use shadow-lifted 8-bit values only for motion. Measure original luma.
    return Frame(number, y, LUT[y], clear)


def eligible(frame, p):
    x, y = np.rint(p).astype(np.int32).T
    keep = (x >= 23) & (x < W - 23) & (y >= 23) & (y < SAFE - 23)
    if frame.clear is not None:
        keep[keep] = frame.clear[y[keep], x[keep]] > 0
    return keep


def grid(frame, stride):
    x, y = [np.arange((s % stride + stride) // 2, s, stride) for s in (W, SAFE)]
    p = np.stack(np.meshgrid(x, y), -1).reshape(-1, 2).astype(np.float32)
    return p[eligible(frame, p)]


def motion(a, b, p):
    """Fit a local affine displacement with five bidirectional tracks."""
    pts = (p[:, None, :] + OFFSETS).reshape(-1, 2)
    opts = dict(winSize=(29, 29), maxLevel=3, minEigThreshold=1e-5,
                criteria=(cv.TERM_CRITERIA_EPS | cv.TERM_CRITERIA_COUNT, 18, .01))
    to, valid, _ = cv.calcOpticalFlowPyrLK(a.track, b.track, pts, None, **opts)
    back, returned, _ = cv.calcOpticalFlowPyrLK(b.track, a.track, to, None, **opts)
    err = np.linalg.norm(pts - back, axis=1).reshape(-1, 5)
    good = (valid & returned).reshape(-1, 5).astype(bool) & (err < .45)
    d = (to - pts).reshape(-1, 5, 2)
    shift = np.median(d, axis=1)
    slope = np.stack([d[:, 1] - d[:, 2], d[:, 3] - d[:, 4]], axis=1) / 24
    mismatch = np.linalg.norm(d - (shift[:, None, :] + OFFSETS @ slope), axis=-1)
    ok = (good[:, 0] & (good.sum(1) >= 4) & (mismatch.max(1) < .42)
          & (np.abs(slope).max((1, 2)) < .09) & (np.linalg.norm(shift, axis=1) < 118))
    ok[ok] = eligible(b, p[ok] + shift[ok])
    # Keep weak, smooth areas as fixed-coordinate controls only.
    shift[~ok] = 0
    slope[~ok] = 0
    return ok, shift, slope


def sample(frame, x, y):
    values = cv.remap(frame.y, x.reshape(-1, SIZE), y.reshape(-1, SIZE), cv.INTER_CUBIC)
    return values.reshape(-1, SIZE, SIZE).astype(np.float32) * (1. / 257.)


def fixed(frame, p):
    x, y = p.astype(np.int32).T
    return frame.y[y[:, None, None] + LY, x[:, None, None] + LX] * (1. / 257.)


def displacement(shift, slope, axis):
    return (shift[:, axis, None, None] + X * slope[:, 0, axis, None, None]
            + Y * slope[:, 1, axis, None, None])


def registered(a, b, p, rig):
    # Split fractional motion symmetrically for comparable interpolation.
    _, shift, slope = rig
    dx, dy = (np.rint(shift)[:, k, None, None] for k in (0, 1))
    rx, ry = (displacement(shift - np.rint(shift), slope, k) * .5 for k in (0, 1))
    x, y = p[:, 0, None, None] + X, p[:, 1, None, None] + Y
    return sample(a, x - rx, y - ry), sample(b, x + dx + rx, y + dy + ry)


def smooth(patches, width=13, sigma=2.2):
    # The 7 px guard exceeds the filter radius. Retain the central 23 px.
    z = cv.GaussianBlur(patches.reshape(-1, SIZE), (width, width), sigma)
    return z.reshape(patches.shape)[CORE]


def median(z):
    return np.median(z, axis=(1, 2))


def mad(z):
    return 1.4826 * median(np.abs(z - median(z)[:, None, None]))


def structure(patches):
    broad = smooth(patches)
    fine = patches[CORE] - broad
    p, q = np.percentile(broad, [10, 90], axis=(1, 2))
    strength = np.percentile(np.abs(fine), 90, axis=(1, 2))
    c = broad - broad.mean((1, 2), keepdims=True)
    c /= np.maximum(np.sqrt(np.mean(c * c, (1, 2), keepdims=True)), .001)
    return broad, fine, q - p, strength, c


def measure(a, b, p, rig):
    ok, shift, _ = rig
    src, dst = registered(a, b, p, rig)
    l0, h0, w0, s0, c0 = structure(src)
    l1, h1, w1, s1, c1 = structure(dst)
    span = np.maximum(w0, w1)
    strength = np.maximum(s0, s1)
    corr = (c0 * c1).mean((1, 2))
    flat = (span < 6) & (strength < 3.75)
    edge = (span >= 45) | (strength >= 15)
    bias = median((dst - src)[CORE])
    coarse = mad(l1 - l0)
    extreme = (np.minimum(median(l0), median(l1)) <= 4) | (np.maximum(median(l0), median(l1)) >= 250)
    changed = (~flat & (corr < .80)) | (np.abs(bias) > 8) | (coarse > 6)

    # Separate tracked surfaces from edges, light cues and weak tracks.
    group = np.where(flat, 'flat', 'texture').astype('<U12')
    group[edge] = 'edge'
    group[changed] = 'change'
    group[extreme] = 'extreme'
    group[~ok] = 'lost'
    group[~ok & eligible(b, p) & flat & ~extreme & (np.abs(bias) < 3)] = 'untracked'
    return dict(frame=np.full(len(p), a.number), x=p[:, 0].astype(int), y=p[:, 1].astype(int) + BAR,
                dx=shift[:, 0], dy=shift[:, 1], motion=np.linalg.norm(shift, axis=1), y0=median(l0),
                span=span, hp90=strength, corr=corr, bias=bias, low=coarse, fine=mad(h1 - h0),
                base=mad((dst - src)[CORE]), fixed=mad(fixed(b, p) - fixed(a, p)), group=group, flow=ok)


def middle(frame, p, rig=None):
    # Reduce both pixel-phase effects and broad gradients for triplets.
    x, y = p[:, 0, None, None] + X, p[:, 1, None, None] + Y
    if rig is not None:
        _, shift, slope = rig
        x += displacement(shift, slope, 0)
        y += displacement(shift, slope, 1)
    z = sample(frame, x, y)
    return smooth(z, 7, .90) - smooth(z)


def combine(records):
    return {k: np.concatenate([record[k] for record in records]) for k in records[0]}


def analyze(a, b, p, prev=None):
    lead = motion(a, b, p)
    trail = motion(a, prev, p) if prev is not None else None
    records = []
    for start in range(0, len(p), BATCH):
        j = slice(start, start + BATCH)
        q = p[j]
        ahead = [v[j] for v in lead]
        data = measure(a, b, q, ahead)
        if trail is not None:
            behind = [v[j] for v in trail]
            back = measure(a, prev, q, behind)
            ok = np.isin(data['group'], SURFACES) & np.isin(back['group'], SURFACES)
            for key in ('curve', 'irregular', 'linear'):
                data[key] = np.full(len(q), np.nan, dtype=np.float32)
            if ok.any():
                left = middle(prev, q[ok], [v[ok] for v in behind])
                center = middle(a, q[ok])
                right = middle(b, q[ok], [v[ok] for v in ahead])
                data['curve'][ok] = np.abs(.5 * (back['bias'][ok] + data['bias'][ok]))
                data['irregular'][ok] = mad(.5 * (left + right) - center)
                data['linear'][ok] = mad(.5 * (right - left))
        records.append(data)
    return combine(records)


def number(v):
    if isinstance(v, (int, np.integer)):
        return int(v)
    return round(float(v), 4) if np.isfinite(v) else None


def point(data, i):
    result = {k: number(v[i]) for k, v in data.items() if k not in ('group', 'flow')}
    result.update(group=str(data['group'][i]), flow=bool(data['flow'][i]))
    return result


def summary(data, peaks=1):
    result = dict(total=len(data['x']), tracks=int(data['flow'].sum()))
    for name in (*SURFACES, 'edge', 'change', 'extreme', 'untracked', 'lost'):
        subset = np.where(data['group'] == name)[0]
        rec = result[name] = {'n': len(subset)}
        if not len(subset) or name == 'lost':
            continue
        for key in ('y0', 'motion', 'bias', 'fixed', 'base', 'low', 'fine', 'hp90', 'curve', 'irregular', 'linear'):
            if key not in data:
                continue
            v = data[key][subset]
            v = v[np.isfinite(v)]
            if key == 'curve':
                rec['triplets'] = len(v)
            if len(v):
                rec[key] = [number(q) for q in np.percentile(v, [50, 90])]
        if name in SURFACES:
            top = subset[np.argsort(data['fine'][subset])[-peaks:][::-1]]
            rec['candidates'] = [point(data, i) for i in top]
    return result


def select(available, args):
    eligible_frames = sorted(i for i in available if i+1 in available and (not args.triplet or i-1 in available))
    if args.at:
        missing = set(args.at) - set(eligible_frames)
        if missing:
            raise ValueError(f'Missing requested frame or neighbor for {sorted(missing)}')
        return sorted(set(args.at))
    n = args.pairs
    if 0 < n < len(eligible_frames):
        return [eligible_frames[int((i+.5) * len(eligible_frames) / n)] for i in range(n)]
    return eligible_frames


def audit(shot, args):
    name = shot['name']
    start = shot.get('in', 1)
    count = shot['end'] - shot['start']
    directory = args.cinema / 'work' / args.reel / shot.get('actor', name)
    files = {i: directory / f'{i:04}.png' for i in range(start, start+count)}
    available = {i for i, path in files.items() if path.is_file()}
    picks = select(available, args)
    if not picks:
        if args.ready:
            return False
        raise ValueError(f'No complete sample for {name} in {directory}')
    cache, records, samples = {}, [], []
    for i in picks:
        needed = [i, i+1] + ([i-1] if args.triplet else [])
        cache = {j: f for j, f in cache.items() if j in needed}
        for j in needed:
            if j not in cache:
                cache[j] = read(files[j], j, shot.get('stage') in ('portrait', 'title'))
        current = cache[i]
        p = grid(current, args.stride)
        if not len(p):
            raise ValueError(f'No opaque area sampled at {files[i]} with stride {args.stride}')
        data = analyze(current, cache[i+1], p, cache.get(i-1))
        record = dict(source=i, editFrame=shot['start'] + i - start, summary=summary(data))
        if args.probe:
            # A requested point stays separate from the evenly sampled statistics.
            x, y = args.probe
            q = np.float32([[x, y-BAR]])
            rec = dict(x=x, y=y, group='outside opaque area')
            if eligible(current, q)[0]:
                rec = point(analyze(current, cache[i+1], q, cache.get(i-1)), 0)
            record['probe'] = rec
            print(f"{name} {i} ({x},{y})", rec['group'], 'fine', rec.get('fine', 'unmeasured'))
        records.append(data)
        samples.append(record)

    stats = summary(combine(records), 3)
    line = [f"{name} samples {len(picks)}, files {len(available)}/{count}",
            f"{stats['tracks']}/{stats['total']} tracked"]
    for key in SURFACES:
        rec = stats[key]
        if rec['n']:
            med, p90 = rec['fine']
            line.append(f"{key} {rec['n']} fine {med:.2f}/{p90:.2f}")
            if 'curve' in rec:
                line.append(f"light P90 {rec['curve'][1]:.2f} ({rec['triplets']})")
        else:
            line.append(f'{key} unmeasured')
    print(' | '.join(line), flush=True)
    if args.report:
        report = dict(shot=name, reel=args.reel, planned=count, available=len(available),
                      stride=args.stride, triplet=args.triplet, selected=picks,
                      units='Y in 0–255, native pixels, summaries [P50, P90]',
                      summary=stats, samples=samples)
        args.report.mkdir(parents=True, exist_ok=True)
        path = args.report / f'{args.reel}-{name}.json'
        path.write_text(json.dumps(report, allow_nan=False, indent=2) + '\n')
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('shots', nargs='*', help='Names from edit.json')
    parser.add_argument('--cinema', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--ready', action='store_true', help='All shots with a complete sample on disk')
    parser.add_argument('--reel', default='master', help='Negative folder under Cinema/work')
    parser.add_argument('--pairs', type=int, default=4, help='Samples per shot, zero for every available pair')
    parser.add_argument('--at', type=int, nargs='+', help='Source frame numbers to use instead of --pairs')
    parser.add_argument('--triplet', action='store_true', help='Also compare each source with its previous frame')
    parser.add_argument('--stride', type=int, default=64, help='Grid spacing in native pixels (48 to 256)')
    parser.add_argument('--probe', type=int, nargs=2, metavar=('X', 'Y'), help='Inspect a point from the top left')
    parser.add_argument('--report', type=Path, help='Optional directory for numerical JSON reports')
    args = parser.parse_args()
    if bool(args.shots) == args.ready or (args.ready and args.at):
        parser.error('List shot names, or use --ready alone for shot selection')
    if not (48 <= args.stride <= 256) or args.pairs < 0:
        parser.error('Expected --stride 48 to 256 and nonnegative --pairs')
    if args.probe and not (0 <= args.probe[0] < W and 0 <= args.probe[1] < H):
        parser.error('Expected --probe X Y in 4096 by 2160 native coordinates')
    if not args.reel.replace('-', '').replace('_', '').isalnum():
        parser.error('Use a plain folder name for --reel')
    edit = json.loads((args.cinema / 'edit.json').read_text())
    if (edit['width'], edit['height'], edit['safe']) != (W, H, SAFE):
        parser.error('Expected the DCI 4K master and 1844 px active height')
    shots = {s['name']: s for s in edit['shots']}
    missing = set(args.shots) - shots.keys()
    if missing:
        parser.error(f'Unknown shots {sorted(missing)}')
    try:
        if not sum(audit(shots[k], args) for k in (shots if args.ready else args.shots)):
            parser.error('No complete samples on disk')
    except (ValueError, OSError) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
