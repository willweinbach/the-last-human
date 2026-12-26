import {stations, stationNames, type StationID, type Vec} from '../../shared/site.ts'
import {HEIGHT, basis, type Pose, type Walking} from '../../shared/walk.ts'
import type {Story} from '../../shared/story/protocol.ts'

const reach = 2.42

/** Acquire with the normal cone. A visible prompt can survive about ten
 * degrees of drift while the operator coasts to a stop. Recheck the broader
 * touch query for reach, front face, competing targets and occlusion. */
export function inReach(s: Story, w: Walking, touch: boolean, previous?: StationID) {
  const focus = w.nearStation(reach, touch)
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

/** Only actual station faces in reach. No extra world labels or click-through
 * across closed door panels, even when a second instrument is nearby. */
export function pick(w: Walking, s: Story, dir: Vec, touch: boolean) {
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
  return result
}
