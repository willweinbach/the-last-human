import {stations, stationNames, type StationID, type Vec} from '../../shared/site.ts'
import {deskHit, radioPoint} from '../../shared/desk-radio.ts'
import {discoveries} from '../../shared/discoveries.ts'
import {props, readables, isNote, type Readable} from '../../shared/room-notes.ts'
import {HEIGHT, basis, type Pose, type Walking} from '../../shared/walk.ts'
import type {Story} from '../../shared/story/protocol.ts'
import {clueFile, isClue, markerOwner, type Destination} from './map-targets.ts'

const reach = 2.42

export function pickRadio(w: Walking, touch: boolean, dir?: Vec, pose?: Pose) {
  if (w.room !== 'ops') return
  const eye: Vec = pose ? [pose.x, pose.y, pose.z] : [w.x, HEIGHT, w.z]
  const hit = deskHit(eye, dir ?? basis(w.yaw, w.pitch), touch)
  if (hit && !w.occluded(eye, radioPoint, 'launch')) return hit
}

// A file and its source terminal are separate physical targets, even though
// finding either one unlocks the same evidence. Project the ray into each
// item's own frame. No click-through at the back of a trolley or through a
// wall. Test the actual prop, not the cart's oversized collision envelope.
function findDiscovery(w: Walking, s: Story, dir: Vec, touch: boolean, centre: boolean, pose?: Pose, previous?: Readable) {
  if (s.ending) return
  const eye: Vec = pose ? [pose.x, pose.y, pose.z] : [w.x, HEIGHT, w.z]
  let best = Infinity, result: Readable | undefined
  for (const id of readables) {
    const {p, room, yaw, width, height, depth, flat} = props[id]
    const dx = eye[0] - p[0], dy = eye[1] - p[1], dz = eye[2] - p[2]
    if (room !== w.room || dx * dx + dy * dy + dz * dz > 2.24 ** 2 || (!isNote(id) && s.inventory.includes(id))) continue
    if (dx * dir[0] + dy * dir[1] + dz * dir[2] >= 0) continue
    const c = Math.cos(yaw), a = Math.sin(yaw)
    const z = a * dx + c * dz, vz = a * dir[0] + c * dir[2]
    const outward = flat ? dy : z
    if (outward <= 0.015) continue
    const x = c * dx - a * dz, vx = c * dir[0] - a * dir[2]
    const y = flat ? -z : dy, vy = flat ? -vz : dir[1]
    const margin = centre
      ? Math.hypot(dx, dy, dz) * ((touch ? 0.29 : 0.21) + (previous === id ? 0.08 : 0))
      : touch ? 0.075 : 0.018
    let enter = 0, exit = best
    function slab(offset: number, velocity: number, half: number) {
      if (Math.abs(velocity) < 1e-6) return Math.abs(offset) <= half
      const lo = (-half - offset) / velocity, hi = (half - offset) / velocity
      enter = Math.max(enter, Math.min(lo, hi))
      exit = Math.min(exit, Math.max(lo, hi))
      return enter <= exit
    }
    if (!slab(outward + depth / 2, flat ? dir[1] : vz, depth / 2 + margin) ||
        !slab(x, vx, width / 2 + margin) || !slab(y, vy, height / 2 + margin) ||
        w.occluded(eye, p)) continue
    best = enter
    result = id
  }
  return result
}

export function pickDiscovery(w: Walking, s: Story, dir: Vec, touch: boolean, pose?: Pose) {
  return findDiscovery(w, s, dir, touch, false, pose)
}

export function nearDiscovery(s: Story, w: Walking, touch: boolean, previous?: Readable) {
  return findDiscovery(w, s, basis(w.yaw, w.pitch), touch, true, undefined, previous)
}

// The last step of a route can put the object just below the frame.
// Prompt only when a vertical look alone would put this exact pin in reach.
export function clueTilt(s: Story, w: Walking, touch: boolean, target?: Destination) {
  if (!target || !isClue(target) || !markerOwner(s, target)) return
  const file = clueFile(target)
  const {p, room} = discoveries[file]
  if (w.room !== room) return
  const pitch = Math.atan2(p[1] - HEIGHT, Math.hypot(p[0] - w.x, p[2] - w.z))
  if (Math.abs(pitch - w.pitch) < .1 || findDiscovery(w, s, basis(w.yaw, pitch), touch, true) !== file) return
  return pitch > w.pitch ? 'up' : 'down'
}

// Only point up or down when changing pitch alone can acquire the object.
// Never widen the interaction cone or pick through the back of a cabinet.
export function aimTilt(s: Story, w: Walking, touch: boolean, target?: Destination) {
  if (s.ending) return
  const clue = clueTilt(s, w, touch, target)
  if (clue) return clue
  let best = Infinity, tilt: 'up' | 'down' | undefined
  const forward = basis(w.yaw)
  for (const id of stationNames) {
    if (id === 'tape' && s.tape !== 'rack') continue
    const {p, room} = stations[id]
    if (w.room !== room) continue
    const x = p[0] - w.x, z = p[2] - w.z
    const distance = Math.hypot(x, z)
    if (distance > reach || distance >= best || x * forward[0] + z * forward[2] < distance * .52) continue
    const pitch = Math.atan2(p[1] - HEIGHT, distance)
    if (Math.abs(pitch - w.pitch) < .08 || w.nearStation(reach, touch, pitch) !== id) continue
    tilt = pitch > w.pitch ? 'up' : 'down'
    best = distance
  }
  return tilt
}

export function nearbyStation(s: Story, w: Walking) {
  const eye: Vec = [w.x, HEIGHT, w.z]
  let nearest = Infinity, result: StationID | undefined
  for (const id of stationNames) {
    const {room, p, yaw} = stations[id]
    if (room !== w.room || (id === 'tape' && s.tape !== 'rack')) continue
    const x = p[0] - w.x, z = p[2] - w.z
    const d = Math.hypot(x, z)
    if (d > reach || d >= nearest || x * Math.sin(yaw) + z * Math.cos(yaw) > -.04 || w.occluded(eye, p, id)) continue
    nearest = d
    result = id
  }
  return result
}

/** Acquire with the normal cone. A visible prompt can survive about ten
 * degrees of drift while the operator coasts to a stop. Recheck the broader
 * touch query for reach, front face, competing targets and occlusion. */
export function inReach(s: Story, w: Walking, touch: boolean, previous?: StationID) {
  const focus = w.nearStation(reach, touch) ?? detailPick(w, s, basis(w.yaw, w.pitch), touch)
  if (focus === 'tape' && s.tape !== 'rack') return
  if (focus || touch || !previous) return focus
  if (previous === 'tape' && s.tape !== 'rack') return
  if (w.nearStation(reach, true) !== previous) return
  const {p} = stations[previous]
  const dx = p[0] - w.x,
    dy = p[1] - HEIGHT,
    dz = p[2] - w.z
  const dir = basis(w.yaw, w.pitch)
  const alignment = (dx * dir[0] + dy * dir[1] + dz * dir[2]) / Math.hypot(dx, dy, dz)
  if (alignment >= (Math.hypot(dx, dz) < 1 ? 0.36 : 0.6)) return previous
}

/** Convert a CSS-pixel position to a camera ray. The camera's YXZ convention,
 * current vertical lens, head roll and slight run zoom match the renderer. */
export function ray(pose: Pose, fov: number, width: number, height: number, x: number, y: number): Vec {
  const focal = (Math.tan(((fov + pose.rush * 3.9) * Math.PI) / 360) * 2) / height
  const fx = (x - width / 2) * focal,
    fy = (height / 2 - y) * focal
  const s = Math.sin(pose.roll),
    c = Math.cos(pose.roll)
  const px = fx * c - fy * s,
    py = fx * s + fy * c
  const forward = basis(pose.yaw, pose.pitch),
    right = basis(pose.yaw + Math.PI / 2),
    up = basis(pose.yaw, pose.pitch + Math.PI / 2)
  const length = Math.sqrt(1 + px * px + py * py)
  return forward.map((v, i) => (v + px * right[i] + py * up[i]) / length) as Vec
}

/** Invert ray() for the installed control, independent of render resolution. */
export function screenX(pose: Pose, fov: number, width: number, height: number, point: Vec) {
  const delta: Vec = [point[0] - pose.x, point[1] - pose.y, point[2] - pose.z]
  const depth = dot(delta, basis(pose.yaw, pose.pitch))
  if (depth <= 0) return
  const right = dot(delta, basis(pose.yaw + Math.PI / 2))
  const up = dot(delta, basis(pose.yaw, pose.pitch + Math.PI / 2))
  const focal = height / (2 * Math.tan(((fov + pose.rush * 3.9) * Math.PI) / 360))
  return width / 2 + ((right * Math.cos(pose.roll) + up * Math.sin(pose.roll)) * focal) / depth
}

/** Only actual station faces in reach. No extra world labels or click-through
 * across closed door panels, even when a second instrument is nearby. */
export function pick(w: Walking, s: Story, dir: Vec, touch: boolean, pose?: Pose) {
  const eye: Vec = [w.x, HEIGHT, w.z]
  let best = Infinity,
    result: StationID | undefined
  for (const id of stationNames) {
    if (id === 'tape' && s.tape !== 'rack') continue
    const {p, yaw, type} = stations[id]
    const dx = p[0] - w.x,
      dy = p[1] - HEIGHT,
      dz = p[2] - w.z
    if (Math.hypot(dx, dz) > reach || dx * Math.sin(yaw) + dz * Math.cos(yaw) > -0.04) continue
    const t = dx * dir[0] + dy * dir[1] + dz * dir[2]
    if (t < 0) continue
    const r = Math.hypot(dx - t * dir[0], dy - t * dir[1], dz - t * dir[2])
    const radius = type === 'console' || type === 'board' ? 0.53 : type === 'tape' ? 0.28 : 0.39
    if (r > radius + (touch ? 0.14 : 0.03) || w.occluded(eye, p, id)) continue
    const score = r + 0.13 * t
    if (score < best) {
      result = id
      best = score
    }
  }
  return result ?? detailPick(w, s, dir, touch, pose)
}

// A story object can sit well to one side of a station's main control.
// Dimensions are metres in the station's own frame (Y above floor).
// Keep the spaces between things empty, especially on the recording desk.
type Shape = {
  p: Vec
  axes: Vec[]
  half: number[]
  kind: 'face' | 'disc' | 'body' | 'oval' | 'hull'
}
const detail: Partial<Record<StationID, Shape[]>> = {}
const shields: Partial<Record<StationID, Shape[]>> = {}
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

// Mount with the level builder's yaw, pitch and roll, once at module load.
function part(
  id: StationID,
  kind: Shape['kind'],
  [x, y, z]: Vec,
  [w, h, d = 0, bevel = 0]: [number, number, number?, number?],
  yaw = 0,
  pitch = 0,
  roll = 0,
  block = false
) {
  const {p, yaw: mount} = stations[id]
  const X = Math.cos(mount),
    Z = Math.sin(mount)
  const a = Math.cos(mount + yaw),
    b = Math.sin(mount + yaw)
  const c = Math.cos(pitch),
    f = Math.sin(pitch),
    r = Math.cos(roll),
    t = Math.sin(roll)
  const shapes = ((block ? shields : detail)[id] ??= [])
  const axes: Vec[] = [
    [a * r + b * f * t, c * t, -b * r + a * f * t],
    [b * f * r - a * t, c * r, a * f * r + b * t],
    [b * c, -f, a * c]
  ]
  const half = [w / 2, h / 2, d / 2]
  // Extra diagonal slabs clip the rounded corners of moulded shells.
  if (bevel)
    for (const sign of [-1, 1]) {
      axes.push(axes[0].map((v, i) => v + sign * axes[1][i]) as Vec)
      half.push((w + h) / 2 - bevel)
    }
  const shape: Shape = {p: [p[0] + x * X + z * Z, y, p[2] - x * Z + z * X], axes, half, kind}
  shapes.push(shape)
  return shape
}

// Call 041, from humans/records, voice and traces. The tilted keypad
// sits on a level base. Rounded, overlapping sections follow the rise
// of the grip and the two flat transducers resting on the desk.
const flat = -Math.PI / 2
part('call', 'body', [-0.779, 0.812, 0.169], [0.197, 0.274, 0.039, 0.01], 0.016, flat + 0.102)
part('call', 'body', [-0.779, 0.782, 0.169], [0.176, 0.244, 0.025, 0.004], 0.016, flat)
const grip = 0.016 - 1.378
for (const side of [-1, 1]) {
  for (const [z, y, w, h, d, pitch] of [
    [0.084, 0.776, 0.065, 0.031, 0.065, 0],
    [0.086, 0.795, 0.067, 0.046, 0.071, 0.23],
    [0.055, 0.805, 0.048, 0.036, 0.08, 0.31]
  ]) {
    part(
      'call',
      'oval',
      [-0.82495 + side * z * Math.sin(grip), y, 0.35976 + side * z * Math.cos(grip)],
      [w, h, d],
      grip,
      side * pitch
    )
  }
}
part('call', 'oval', [-0.82495, 0.814, 0.35976], [0.037, 0.028, 0.113], grip)
// The two plugs stay with the handset and cradle. The loose cord is inert.
part('call', 'oval', [-0.949, 0.787, 0.386], [0.01, 0.01, 0.024], grip)
part('call', 'oval', [-0.885, 0.79, 0.241], [0.01, 0.01, 0.024], 0.016 + flat)
// The drawing has a slight curl towards the desk. The deck cheek,
// handle and lamp shade can mask portions of it at oblique angles.
part('call', 'face', [-0.7974, 1.167, -0.11], [0.369, 0.302], 0.192, -0.026, -0.037)
part('call', 'body', [-0.529, 1.036, -0.175], [0.035, 0.477, 0.377], 0, 0, 0, true)
part('call', 'body', [-0.529, 1.045, 0.0555], [0.02, 0.272, 0.02], 0, 0, 0, true)
part('call', 'body', [-0.529, 1.181, 0.032], [0.019, 0.019, 0.043], 0, 0, 0, true)
// The reading lamp crosses the drawing from the end of the desk.
// Match the bent shade and its little rolled lip in humans/terminal.ts.
// Clip against the same 28 facets around each change of taper.
function lamp(at: number): Vec {
  const z = 0.231 + at * Math.sin(0.362)
  return [-1.204 + Math.sin(0.602) * z, 1.386 - at * Math.cos(0.362), -0.148 + Math.cos(0.602) * z]
}
function shade(profile: [number, number][]) {
  const bottom = profile[0][0],
    top = profile.at(-1)![0],
    centre = (bottom + top) / 2
  const shell = part('call', 'hull', lamp(centre), [0.212, bottom - top, 0.212], 0.602, -0.362, 0, true)
  const [x, y, z] = shell.axes,
    apothem = Math.cos(Math.PI / 28)
  for (let i = 1; i < profile.length; i++) {
    const [a, r] = profile[i - 1],
      [b, q] = profile[i],
      slope = (q - r) / (a - b)
    for (let j = 0; j < 28; j++) {
      const angle = ((2 * j + 1) * Math.PI) / 28,
        c = Math.cos(angle),
        s = Math.sin(angle)
      shell.axes.push(x.map((v, k) => v * c + z[k] * s - slope * apothem * y[k]) as Vec)
      shell.half.push((r + (a - centre) * slope) * apothem)
    }
  }
}
part('call', 'oval', lamp(0.037), [0.076, 0.055, 0.076], 0.602, -0.362, 0, true)
shade([
  [0.176, 0.105],
  [0.16192, 0.104],
  [0.10048, 0.078],
  [0.06784, 0.055],
  [0.048, 0.033]
])
shade([
  [0.176, 0.10565],
  [0.1754, 0.106],
  [0.1714, 0.10448]
])

// Tilted screens and manual controls belonging to the same station.
// Gooseneck microphones can hide the side screens near their lower bezels.
part('launch', 'oval', [-0.603, 1.122, 0.473], [0.053, 0.053, 0.1], 0.197, -0.517, 0, true)
part('routes', 'oval', [0.869, 1.122, 0.476], [0.053, 0.053, 0.1], -0.25, -0.517, 0, true)
part('launch', 'face', [-0.872, 1.232, 0.078], [0.751, 0.422], 0.315, -0.093)
part('launch', 'body', [-0.032, 0.782, 0.36], [0.446, 0.139, 0.017, 0.003], -0.014, flat + 0.075)
part('launch', 'body', [-0.032, 0.798, 0.361], [0.43, 0.124, 0.012], -0.014, flat + 0.075)
part('routes', 'face', [-0.886, 1.146, -0.065], [0.722, 0.483], 0.302, -0.017, -0.017)
part('routes', 'face', [0.827, 1.119, 0.048], [0.678, 0.381], -0.263, -0.098)
part('order', 'face', [0.548, 1.053, 0.007], [0.52, 0.2925], -0.25, -0.093)
part('signature', 'body', [0.487, 0.993, 0.103], [0.28, 0.206, 0.033, 0.014], -0.076, flat + 0.114)
part('signature', 'body', [0.487, 0.974, 0.103], [0.28, 0.204, 0.025, 0.014], -0.076, flat)
part('signature', 'body', [-0.487, 1.025, -0.044], [0.207, 0.198, 0.134, 0.015], 0, flat)
part('signature', 'body', [-0.487, 1.1, -0.038], [0.194, 0.175, 0.018, 0.016], 0, flat)
part('signature', 'body', [-0.487, 1.111, -0.046], [0.154, 0.133, 0.008, 0.007], 0, flat)
part('echo', 'face', [0.566, 1.198, -0.314], [0.251, 0.141], 0.033)
part('echo', 'face', [0.4255, 1.337, 0.0161], [0.149, 0.084], 0, -0.075, 0.066)
part('power', 'face', [-0.421, 1.151, 0.048], [0.345, 0.194])
part('power', 'disc', [0, 1.067, 0.042], [0.336, 0.336])
part('power', 'disc', [0.424, 1.146, 0.077], [0.236, 0.236])
part('kill', 'face', [-0.692, 1.545, -0.037], [0.356, 0.2])
part('tape', 'face', [0, 1.703, 0.027], [0.419, 0.236])
for (const x of [-0.354, 0, 0.354]) part('vote', 'face', [x, 0.91, 0.007], [0.305, 0.595])
for (const x of [-0.989, 0.989]) {
  part('recorder', 'disc', [x, 1.466, -0.088], [0.652, 0.652])
  part('recorder', 'disc', [x, 1.466, -0.0415], [0.143, 0.143])
  // A sightline to the flange must pass through the protective window.
  for (const side of [-1, 1])
    part('recorder', 'body', [x + 0.364 * side, 1.231, -0.103], [0.034, 1.355, 0.225], 0, 0, 0, true)
}

function contact(shape: Shape, eye: Vec, dir: Vec, margin: number) {
  const {p, axes, half, kind} = shape
  const v: Vec = [eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]]
  if (kind === 'face' || kind === 'disc') {
    const n = dot(dir, axes[2])
    if (n >= -1e-6) return Infinity
    const t = -dot(v, axes[2]) / n
    if (t <= 0) return Infinity
    const x = (dot(v, axes[0]) + t * dot(dir, axes[0])) / (half[0] + margin)
    const y = (dot(v, axes[1]) + t * dot(dir, axes[1])) / (half[1] + margin)
    return (kind === 'disc' ? x * x + y * y : Math.max(Math.abs(x), Math.abs(y))) <= 1 ? t : Infinity
  }
  if (kind === 'oval') {
    let a = 0,
      b = 0,
      c = -1
    for (let i = 0; i < 3; i++) {
      const x = dot(v, axes[i]) / (half[i] + margin),
        d = dot(dir, axes[i]) / (half[i] + margin)
      a += d * d
      b += x * d
      c += x * x
    }
    const discriminant = b * b - a * c
    return b < 0 && discriminant >= 0 ? (-b - Math.sqrt(discriminant)) / a : Infinity
  }
  // Three slab pairs bound the box. Sloped hull sides each clip only one side.
  let near = 0,
    far = Infinity
  for (let i = 0; i < axes.length; i++) {
    const x = dot(v, axes[i]),
      d = dot(dir, axes[i]),
      r = half[i] + margin,
      lo = kind === 'hull' && i >= 3 ? -Infinity : -r
    if (Math.abs(d) < 1e-7) {
      if (x < lo || x > r) return Infinity
      continue
    }
    const a = (lo - x) / d,
      b = (r - x) / d
    near = Math.max(near, Math.min(a, b))
    far = Math.min(far, Math.max(a, b))
    if (near > far) return Infinity
  }
  return near
}

// A direct hit supplements the normal station query. Both the original
// station and the nearest struck surface must still be accessible.
function detailPick(w: Walking, s: Story, dir: Vec, touch: boolean, pose?: Pose) {
  const eye: Vec = pose ? [pose.x, pose.y, pose.z] : [w.x, HEIGHT, w.z]
  let best = Infinity,
    result: StationID | undefined
  for (const id of stationNames) {
    const shapes = detail[id]
    const {room, p, yaw} = stations[id]
    if (!shapes || w.room !== room || (id === 'tape' && s.tape !== 'rack')) continue
    const dx = p[0] - w.x,
      dz = p[2] - w.z
    if (dx * dx + dz * dz > reach * reach || dx * Math.sin(yaw) + dz * Math.cos(yaw) > -0.04) continue
    // A millimetre for the mouse, four for a fingertip.
    let t = best
    for (const shape of shapes) {
      const hit = contact(shape, eye, dir, touch ? 0.004 : 0.001)
      if (hit > 0 && hit < t) t = hit
    }
    if (t >= best || shields[id]?.some((block) => contact(block, eye, dir, 0) < t)) continue
    const hit: Vec = [eye[0] + t * dir[0], eye[1] + t * dir[1], eye[2] + t * dir[2]]
    if (Math.hypot(hit[0] - w.x, hit[2] - w.z) > reach || w.occluded(eye, p, id)) continue
    // A monitor or deck can obstruct a neighbour on its own desk.
    // Recessed rack instruments sit inside their host collision volume.
    const desk = room === 'staff' || room === 'ops' || room === 'lobby'
    if (w.occluded(eye, hit, desk ? undefined : id)) continue
    result = id
    best = t
  }
  return result
}
