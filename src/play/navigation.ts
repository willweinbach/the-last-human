import {
  people,
  clamp,
  mix,
  rooms,
  walls,
  gates,
  gateNames,
  locations,
  stations,
  stationNames,
  approach,
  type StationID,
  type Agent,
  type Room,
  type Point,
  type Vec
} from '../../shared/site.ts'
import {Wayfinding, pathLength, nextRoom} from '../../shared/paths.ts'
import {angle, heading, Walking, RADIUS} from '../../shared/walk.ts'
import {landmarkFor} from '../../shared/story/directions.ts'
import {nextTask} from '../../shared/story/judgment.ts'
import {isFile, type Story} from '../../shared/story/protocol.ts'
import {numbered, shell, esc} from './view.ts'

export const stationCode = (id: StationID) => numbered(stationNames.indexOf(id) + 1)
export const tail = (path: Point[], metres: number, start = path[0]): Point => {
  for (let i = 1; i < path.length; i++) {
    const a = i === 1 ? start : path[i - 1],
      b = path[i],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      length = Math.hypot(dx, dz)
    if (metres < length) return [a[0] + (dx * metres) / length, a[1] + (dz * metres) / length]
    metres -= length
  }
  return path.at(-1) ?? [0, 0]
}
const rgb = (color: string) => [1, 3, 5].map(n => parseInt(color.slice(n, n + 2), 16) / 255) as Vec
const agentColor = {ada: rgb(people.ada.color), atlas: rgb(people.atlas.color), eve: rgb(people.eve.color)}

export class Navigation {
  field: Wayfinding
  path: Point[] = []
  pin?: StationID
  target?: StationID
  agent?: Agent
  bearing = 0
  metres = 0
  next = ''
  prompt = ''
  origin: Point = [0, 0]
  stamp = -1
  until = -1
  lights?: {p: Vec; color: Vec}
  private litAt = 0
  private followed?: StationID
  private silenced?: StationID
  private cursor = 0
  private planned = new Map<StationID, {tag: string; path: Point[]}>()
  constructor(walk: Walking) {
    this.field = new Wayfinding(walk)
  }
  mark(s: Story, id: StationID | undefined) {
    this.pin = id
    this.until = -1
    this.stamp = -1
    this.silenced = id ? undefined : this.followed
    this.cursor = s.log.length
  }
  reached(s: Story, id: StationID) {
    if (this.pin === id) this.pin = undefined
    if (this.followed === id) this.silenced = id
    this.stamp = -1
    this.cursor = s.log.length
  }
  hint(s: Story) {
    this.mark(s, undefined)
    this.until = s.t + 18
    return nextTask(s)
  }
  private updateTarget(s: Story, auto: boolean) {
    const m = s.active ? s.people[s.active] : undefined
    if (this.followed !== m?.guide || this.agent !== s.active) this.silenced = undefined
    while (this.cursor < s.log.length) {
      const b = s.log[this.cursor++]
      // Asking someone to light a particular route supersedes an earlier
      // pin or hint. An unsolicited change of task must not move a pin.
      if (
        b.from === s.active &&
        b.signal === 'guide' &&
        m?.guide &&
        m.history.some(turn => turn.speaker === 'you' && turn.at === b.at)
      ) {
        this.pin = undefined
        this.until = -1
        this.silenced = undefined
      }
    }
    this.followed = m?.guide
    this.agent = m?.guide ? s.active : undefined
    const guided = !this.silenced && m?.guide
    const lead = !this.pin && !guided && (auto || this.until > s.t) ? nextTask(s) : undefined
    const goal = this.pin ?? (guided || lead?.target)
    this.target = goal
    this.prompt = goal ? stations[goal].label : ''
    if (!goal) return
    // A file already in hand or a vote request can be handled over radio.
    // A physical pin still wins when the player wants to revisit a station.
    if (!this.pin && lead && (goal === 'vote' || (isFile(goal) && s.inventory.includes(goal)))) {
      this.prompt = lead.label
      this.target = undefined
    }
    if (goal === 'tape' && s.tape !== 'rack') {
      this.prompt = ''
      this.target = undefined
    }
  }
  /** A route preview must not move the active guide. Reuse the rest of
   * a route only while its next segment passes the shared capsule checks.
   * Locks, large moves, and movement away from a turn force a fresh plan. */
  route(id: StationID, s: Story): Point[] {
    const f = this.field,
      w = f.walk,
      from: Point = [w.x, w.z]
    f.update(s.gates)
    const saved = this.planned.get(id)
    const path = saved?.path
    const distance = (p: Point) => Math.hypot(p[0] - w.x, p[1] - w.z)
    const visible = (p: Point) => {
      const n = Math.ceil(distance(p) / 0.12)
      for (let i = 1; i <= n; i++) {
        if (
          !w.clear(
            w.x + ((p[0] - w.x) * i) / n,
            w.z + ((p[1] - w.z) * i) / n,
            RADIUS + 0.028,
            f.locks,
            RADIUS + 0.008
          )
        )
          return false
      }
      return true
    }
    if (path?.length && saved?.tag === f.lockTag) {
      const moved = distance(path[0])
      if (moved < 0.001) return path
      if (moved <= 1.4 && path.length >= 2) {
        const first = path[1],
          remaining = distance(first)
        const was = Math.hypot(first[0] - path[0][0], first[1] - path[0][1])
        const beyond = path.length > 2 && remaining <= 2.2 && visible(path[2])
        if (beyond || (remaining < was + 0.12 && (remaining > 0.75 || path.length === 2) && visible(first))) {
          const next = [from, ...path.slice(beyond ? 2 : 1)]
          saved.path = next
          return next
        }
      }
    }
    const next = f.plan(from, approach(id), s.gates)
    this.planned.set(id, {tag: f.lockTag, path: next})
    return next
  }
  update(s: Story, auto: boolean, force = false) {
    const w = this.field.walk
    const previous = this.target,
      lockTag = this.field.lockTag
    const moved = Math.hypot(w.x - this.origin[0], w.z - this.origin[1])
    if (force || this.stamp < 0 || s.t - this.stamp > 0.19 || moved > 0.68 || this.cursor !== s.log.length) {
      this.updateTarget(s, auto)
      const locks = gateNames.filter(id => s.gates[id]).join('/')
      if (force || this.stamp < 0 || previous !== this.target || moved > 0.12 || this.field.lockTag !== locks) {
        this.origin = [w.x, w.z]
        this.field.update(s.gates)
        this.path = this.target ? this.route(this.target, s) : []
        this.field.path = this.path
        const remaining = pathLength(this.path)
        // A quiet walk to Operations can take 28 seconds. Keep a requested
        // lead for the next turn only while walking directly along it.
        if (
          !auto && this.until > s.t && this.target && previous === this.target &&
          moved > 0.12 && this.metres - remaining > 0.8 * moved && Math.abs(this.bearing) < 0.65
        ) this.until = Math.max(this.until, s.t + 1.5)
        this.metres = remaining
        this.next = rooms[nextRoom(this.path, w.room, s.gates)].name
      }
      this.stamp = s.t
    }
    const old = this.lights
    this.lights = undefined
    if (!this.target) return
    // Keep the collision-checked plan intact. Only its first leg changes
    // length as we move between planner updates.
    const here: Point = [w.x, w.z]
    const node = stations[this.target],
      [from, next] = this.path
    const remaining = next
      ? this.metres + Math.hypot(next[0] - w.x, next[1] - w.z) - Math.hypot(next[0] - from[0], next[1] - from[1])
      : 0
    const reach = 1.2, lookAhead = 1.65, lead = 3.1
    const [x, z] = tail(this.path, lookAhead, here)
    const aim = clamp((lookAhead - remaining) / (lookAhead - reach))
    this.bearing = angle(heading(mix(x, node.p[0], aim) - w.x, mix(z, node.p[2], aim) - w.z) - w.yaw)
    if (this.agent && s.people[this.agent].guide === this.target) {
      const [x, z] = tail(this.path, lead, here)
      // Once the light reaches the end of the floor route, raise it above
      // the desk before moving it across to the control.
      const t = clamp((lead - remaining) / (lead - reach))
      const k = t * t * (3 - 2 * t)
      const p: Vec = [mix(x, node.p[0], k * k), mix(0.17, node.p[1], k * (2 - k)), mix(z, node.p[2], k * k)]
      const color = agentColor[this.agent]
      // Ease local adjustments when a shorter segment opens at a corner.
      // A new route must not sweep its light through the intervening walls.
      const step = 6.5 * (w.time - this.litAt)
      if (old && old.color === color && previous === this.target && lockTag === this.field.lockTag && step > 0) {
        const a = old.p
        const gap = Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2])
        if (step < gap && gap <= 1.4) {
          for (let i = 0; i < 3; i++) p[i] = mix(a[i], p[i], step / gap)
        }
      }
      this.litAt = w.time
      this.lights = {p, color}
    }
  }
}

export const shape = (x: number, z: number, yaw: number) => `translate(${x} ${z}) rotate(${(yaw * 180) / Math.PI})`
/** The SVG follows the level's metre grid. Omit wall strips, trim and low
 * clutter from the equipment footprints so walkable aisles stay legible. */
export function floorEquipment(w: Walking) {
  return w.solid
    .filter(b => b.hw > 0.16 && b.hd > 0.16 && b.high > 0.38)
    .map(
      b =>
        `<rect x="${-b.hw}" y="${-b.hd}" width="${b.hw * 2}" height="${b.hd * 2}" transform="${shape(b.x, b.z, -b.angle)}"/>`
    )
    .join('')
}
const roomTags: Record<Room, Point> = {
  ops: [0, -21.9],
  staff: [-12, 2.65],
  archive: [-12, -2.1],
  compute: [12, -2.1],
  plant: [12, 2.65],
  lobby: [0, 16.4],
  spine: [0, -4.55]
}
export function floorTags() {
  return locations
    .map(key => {
      const [x, z] = roomTags[key]
      return `<text text-anchor="middle" font-size="1.22" fill="${rooms[key].color}" transform="translate(${x} ${z}) rotate(${key === 'spine' ? -90 : 0})">${rooms[key].name}</text>`
    })
    .join('')
}
export function preview(s: Story, nav: Navigation, id?: StationID) {
  const target = id ?? nav.target
  const route = id ? nav.route(id, s) : nav.path
  const node = target && stations[target]
  return {
    route: route.join(' '),
    target,
    label: node ? node.label + ' · ' + Math.ceil(pathLength(route)) + ' m' : 'Select a station',
    hint: node && target ? landmarkFor(target) + ' ' + node.hint : 'Choose an instrument to see the walking route.'
  }
}

export function atlas(s: Story, route: Navigation) {
  const w = route.field.walk
  const selected = preview(s, route)
  const wallsSVG = walls
    .filter(v => !v.gate)
    .map(v => (v.axis === 'x' ? `M${v.fixed},${v.start}V${v.end}` : `M${v.start},${v.fixed}H${v.end}`))
    .join('')
  const area = locations
    .map(id => {
      const {
        bounds: [x, z, u, v],
        color
      } = rooms[id]
      return `<rect x="${x}" y="${z}" width="${u - x}" height="${v - z}" fill="${color}" opacity="${id === w.room ? 0.24 : 0.08}"/>`
    })
    .join('')
  const doors = gateNames
    .map(id => {
      const g = gates[id],
        locked = s.gates[id]
      return `<g transform="translate(${g.x} ${g.z}) rotate(${g.axis === 'x' ? 90 : 0})"><path d="M${-g.width / 2},0h${g.width}" stroke-width=".22" stroke="${locked ? '#ff566e' : '#78b9a6'}" stroke-dasharray="${locked ? '.24 .15' : 'none'}"/></g>`
    })
    .join('')
  const markers = stationNames
    .filter(id => id !== 'tape' || s.tape === 'rack')
    .map(id => {
      const {label, p, room} = stations[id]
      return `<g transform="translate(${p[0]} ${p[2]})" data-go="route/${id}" class="marker" data-id="${id}"><title>${esc(label)}</title>
      <circle class="hit" r="1.36" fill="transparent"/><circle r="1.06" fill="${route.target === id ? '#ff2847' : rooms[room].color}"/>
      <text font-size="1.16" y=".39" fill="#080a12" text-anchor="middle">${stationCode(id)}</text></g>`
    })
    .join('')
  return shell(
    'plan',
    'Site 07 &nbsp; / &nbsp; ' + rooms[s.room].name,
    'Floor plan',
    `
    <div class="map-grid scroll"><div class="diagram"><svg viewBox="-22.5 -25.6 45 49.6" role="img" aria-label="Floor plan with highlighted path, player position and numbered stations. North is up.">
      ${area}<g fill="#c5d6ea2a" stroke="#02071366" stroke-width=".09">${floorEquipment(w)}</g><path d="${wallsSVG}" fill="none" stroke="#adb9c8" stroke-width=".18"/>
      ${doors}<g class="room-tags">${floorTags()}</g>
      <polyline id="line" points="${route.path.join(' ')}" fill="none" stroke="#fff" stroke-width=".19" stroke-dasharray=".53 .24"/>
      ${markers}
      <path pointer-events="none" id="you" transform="${shape(w.x, w.z, w.yaw)}" d="M0,-1.4L.86,1 0,.65 -.86,1Z" fill="white" stroke="#101620" stroke-width=".17"/>
      <text x="20" y="-21" font-size="1.4" fill="#fff">N</text><path d="M20.4,-23.6v1.15m-.4,-.69 .4,-.5 .4,.5" fill="none" stroke="#fff" stroke-width=".12"/>
      </svg>
      <div class="map-preview"><b id="route-label">${selected.label}</b><p id="route-hint">${esc(selected.hint)}</p></div>
      <small><b>▲</b> You &nbsp; / &nbsp; <i></i> Locked passage</small></div>
      <div class="destinations">
        <p>Pick a station to mark a route.</p>
        ${locations
          .map(
            room => `<div class="room" style="--accent:${rooms[room].color}"><small>${rooms[room].name}</small>
          ${stationNames
            .filter(id => stations[id].room === room)
            .map(
              id =>
                `<button data-go="route/${id}" ${id === 'tape' && s.tape !== 'rack' ? 'disabled' : ''} aria-pressed="${route.target === id}"><b>${stationCode(id)}</b> ${stations[id].label}${s.seen.includes(id) ? ' ✓' : ''}</button>`
            )
            .join('')}</div>`
          )
          .join('')}
      </div>
    </div>
    <footer><button class="minor" data-go="hint">Next lead</button><button class="minor" data-go="clear">Clear pin</button></footer>`,
    'close'
  )
}
