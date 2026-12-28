import {clamp, mix, stations, type Vec} from '../../shared/site.ts'
import {props, type Readable} from '../../shared/room-notes.ts'
import {angle, heading, type Pose, type Walking} from '../../shared/walk.ts'
import type {FileID} from '../../shared/story/protocol.ts'

// Centre and dimensions of the readable prop in each station's model frame.
const mounted: Record<FileID, {centre: Vec; width: number; height: number}> = {
  call: {centre: [-.8, .83, .24], width: .28, height: .36},
  consent: {centre: [-.128, 1.134, .026], width: .171, height: .304},
  order: {centre: [0, 1.02, 0], width: .333, height: .449},
  routes: {centre: [0, 1.12, .02], width: .773, height: .435},
  echo: {centre: [0, 1.18, 0], width: .686, height: .447},
  signature: {centre: [0, 1.14, .03], width: .72, height: .48}
}

type Subject = {p: Vec; width: number; height: number; binder?: boolean}

export class CloseUp {
  static station(walking: Walking, id: FileID) {
    const {p, yaw} = stations[id]
    const {centre: [x, y, z], width, height} = mounted[id]
    const c = Math.cos(yaw), s = Math.sin(yaw)
    return new CloseUp(walking, {p: [p[0] + x * c + z * s, y, p[2] - x * s + z * c], width, height, binder: id === 'consent'})
  }

  static pickup(walking: Walking, id: Readable) {
    return new CloseUp(walking, props[id], id)
  }

  readonly prop?: Readable
  private eye: Vec
  private distance: number
  private subject: Subject
  private amount = 0

  private constructor(walking: Walking, subject: Subject, prop?: Readable) {
    this.subject = subject
    if (subject.binder) {
      // Match the slope of the open register in level/vaults/consent.ts.
      const [x, y, z] = subject.p
      this.distance = .62
      this.eye = [x, y + this.distance * Math.sin(.653), z + this.distance * Math.cos(.653)]
      return
    }
    const {x, y, z} = walking.pose(0)
    const eye: Vec = [x, y, z]
    if (prop) {
      // Read square to the paper even when looking across a desk or rack.
      // The ray was checked on entry. Keep the lens on the near side of
      // the mount and never move the collision capsule.
      this.prop = prop
      const {p, flat, yaw} = props[prop]
      const reach = Math.max(.32, subject.height * 1.42)
      const normal: Vec = flat ? [0, 1, 0] : [Math.sin(yaw), 0, Math.cos(yaw)]
      this.eye = [p[0] + normal[0] * reach, p[1] + normal[1] * reach, p[2] + normal[2] * reach]
      this.distance = reach
      return
    }
    const delta: Vec = [subject.p[0] - x, subject.p[1] - y, subject.p[2] - z]
    const distance = Math.hypot(...delta)
    const advance = Math.min(.72, distance * .42)
    const closer = eye.map((v, i) => v + advance * delta[i] / Math.max(.001, distance)) as Vec
    // The viewpoint can lean in over furniture. Keep the player's feet and
    // collision capsule in place, and fall back to lens zoom if the path is blocked.
    const blocked = walking.occluded(eye, closer)
    this.eye = blocked ? eye : closer
    this.distance = Math.max(.08, blocked ? distance : distance - advance)
  }

  frame(pose: Pose, lens: number, aspect: number, dt: number, active: boolean, reduced: boolean) {
    const direction = active ? 1 : -1
    this.amount = reduced ? Number(active) : clamp(this.amount + direction * dt / .38)
    if (this.amount === 0) return

    const t = this.amount * this.amount * (3 - 2 * this.amount)
    const [x, y, z] = this.eye
    const {p, width, height, binder} = this.subject
    // Leave space to the right for the optional actions. In portrait,
    // centre the signed insert instead of scaling down the entire binder.
    const offset = binder ? .14 * clamp((2.04 - aspect) / 1.14) : 0
    const dx = p[0] - x, dz = p[2] - z
    const prop = this.prop && props[this.prop]
    const yaw = prop ? -prop.yaw : heading(dx, dz)
    const pitch = prop ? (prop.flat ? -Math.PI / 2 : 0) : Math.atan2(p[1] - y, Math.hypot(dx, dz))
    const span = Math.max(height / (prop ? .84 : binder ? .78 : .67), width / (aspect * (prop ? .92 : .82)))
    const fov = 360 / Math.PI * Math.atan(span / (2 * this.distance))
    return {
      pose: {
        x: mix(pose.x, x + offset, t), y: mix(pose.y, y, t), z: mix(pose.z, z, t),
        yaw: pose.yaw + angle(yaw - pose.yaw) * t, pitch: mix(pose.pitch, pitch, t),
        roll: mix(pose.roll, 0, t), rush: mix(pose.rush, 0, t)
      },
      fov: mix(lens, fov, t)
    }
  }
}
