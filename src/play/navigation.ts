import {
  agents,
  agentName,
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
  stationCode,
  approach,
  type StationID,
  type Agent,
  type Room,
  type Point,
  type Vec
} from '../../shared/site.ts'
import {Wayfinding, pathLength, nextRoom} from '../../shared/paths.ts'
import {clueApproach, records} from '../../shared/discoveries.ts'
import {angle, heading, Walking, RADIUS} from '../../shared/walk.ts'
import type {Story} from '../../shared/story/protocol.ts'
import {titleCase} from '../../shared/title-case.ts'
import {shell, esc} from './view.ts'
import {stationIcon} from './station-icons.ts'
import {currentObjective, objectiveDestination, requestedLead, type Objective} from './objective.ts'
import {clueFile, clueTarget, destination, isClue, mapNode, markerOwner, type Destination} from './map-targets.ts'

export {stationCode}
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

export type RouteState = {
  pin?: Destination
  followingTip?: boolean
  silenced?: StationID
  hintUntil?: number
  hintLevel?: number
}
export const hintLifetime = 18

function hintContext(s: Story) {
  const task = requestedLead(s)
  const robot = agents.find(a => task.detail.startsWith('For ' + agentName(a) + ' · ')) ?? s.active ?? 'ada'
  const key = [robot, task.target, task.label, task.detail].join('|')
  return {task, robot, key}
}

export class Navigation {
  field: Wayfinding
  path: Point[] = []
  pin?: Destination
  target?: Destination
  agent?: Agent
  bearing = 0
  metres = 0
  next = ''
  objective?: Objective
  origin: Point = [0, 0]
  stamp = -1
  until = -1
  lights?: {p: Vec; color: Vec}
  private litAt = 0
  private followed?: StationID
  private tracking?: Agent
  private followingTip = false
  private codeReady = false
  private hintKey = ''
  private hintLevel = 0
  private silenced?: StationID
  private cursor = 0
  private planned = new Map<Destination, {tag: string; path: Point[]}>()
  constructor(walk: Walking) {
    this.field = new Wayfinding(walk)
  }
  checkpoint(s: Story): RouteState {
    return {
      pin: this.pin, followingTip: this.followingTip, silenced: this.silenced,
      hintUntil: this.until > s.t ? this.until : undefined,
      // Save only the step for the current lead, never its wording.
      hintLevel: this.hintKey && this.hintKey === hintContext(s).key ? this.hintLevel : undefined
    }
  }
  restore(s: Story, saved: RouteState) {
    this.mark(s, saved.pin)
    this.hintLevel = saved.hintLevel ?? 0
    this.hintKey = this.hintLevel ? hintContext(s).key : ''
    // An automatically followed tip can yield to the next robot. A diamond
    // the player explicitly chose must stay put, even after a reload.
    this.followingTip = !!(saved.followingTip && this.pin && isClue(this.pin))
    if (!this.pin) {
      this.until = saved.hintUntil ?? -1
      if (s.active && saved.silenced && saved.silenced === s.people[s.active].guide) {
        this.agent = s.active
        this.followed = this.silenced = saved.silenced
      }
    }
  }
  mark(s: Story, id: Destination | undefined) {
    if (id && !destination(s, id)) return
    this.pin = id
    this.codeReady = s.unlocked || agents.every(a => s.people[a].digit !== undefined)
    this.followingTip = false
    this.tracking = id && markerOwner(s, id)
    this.until = -1
    this.stamp = -1
    this.silenced = id ? undefined : this.followed
    this.cursor = s.log.length
  }
  reached(s: Story, id: StationID) {
    if (this.pin === id || this.pin === 'clue-' + id) {
      this.pin = undefined
      this.tracking = undefined
      this.followingTip = false
    }
    if (this.followed === id) this.silenced = id
    this.stamp = -1
    this.cursor = s.log.length
  }
  hint(s: Story): Objective {
    const {task, robot, key} = hintContext(s)
    this.hintLevel = key === this.hintKey ? Math.min(3, this.hintLevel + 1) : 1
    this.hintKey = key
    this.stamp = -1
    if (this.hintLevel === 1 && task.target !== 'kill') {
      const detail = {
        ada: 'Ada decides who answers an ambulance call. She still has June’s on her mind.',
        atlas: 'Atlas wants a witness. He knows what the boss left out of the report.',
        eve: 'Eve remembers June’s voice. She needs a way to stay awake.'
      }[robot]
      return {target: 'vote', label: agentName(robot), detail}
    }
    // Let a lead guide an uncommitted player. Asking for advice never
    // clears a map choice or a route explicitly requested over radio.
    if (!this.pin && !s.people[robot].guide) this.until = s.t + hintLifetime
    if (this.hintLevel === 2 && task.target !== 'kill') {
      const target = objectiveDestination(s, task)
      const place = stations[target ?? task.target]
      const detail = target ? `${rooms[place.room].name} · ${titleCase(place.label)}` :
        `${agentName(robot)} · Channel ${people[robot].channel} · ${people[robot].tag}`
      return {...task, detail}
    }
    return task
  }
  private updateTarget(s: Story, auto: boolean) {
    const m = s.active ? s.people[s.active] : undefined
    if (this.followed !== m?.guide || this.agent !== s.active) this.silenced = undefined
    while (this.cursor < s.log.length) {
      const b = s.log[this.cursor++]
      // A robot's first clue draws the path immediately, even with automatic
      // objectives off. Only a newer tip can replace an automatic route.
      // Never displace a route the player picked or requested by name.
      const offered = b.signal === 'clue-pin'
      const requested = b.signal === 'map-mark' && b.detail === 'clue'
      const guiding = m?.guide && m.mark === m.guide && !this.silenced
      if ((requested || (offered && ((!this.pin && !guiding) || this.followingTip))) &&
          b.target && b.from && s.people[b.from].cluePin === b.target) {
        this.pin = clueTarget(b.target)
        this.tracking = b.from
        this.followingTip = offered
        this.until = -1
      }
      if (b.signal === 'map-mark' && b.detail === 'requested' && b.target && b.from &&
          s.people[b.from].mark === b.target) {
        this.pin = b.target
        this.tracking = b.from
        this.followingTip = false
        this.until = -1
      }
      // Asking someone to light a particular route supersedes an earlier
      // pin or hint. An unsolicited change of task must not move a pin.
      if (
        b.from === s.active &&
        b.signal === 'guide' &&
        m?.guide &&
        m.history.some(turn => turn.speaker === 'you' && turn.at === b.at)
      ) {
        this.pin = undefined
        this.tracking = undefined
        this.followingTip = false
        this.until = -1
        this.silenced = undefined
      }
    }
    // A third digit retires stale leads once. A pin the operator sets
    // afterwards, including in this frame, always wins.
    const complete = s.unlocked || agents.every(a => s.people[a].digit !== undefined)
    if (complete && !this.codeReady) {
      const guided = this.pin || m?.guide || this.until > s.t
      if (guided || auto) this.mark(s, 'kill')
    }
    this.codeReady = complete
    if (this.tracking && this.pin) {
      // Two channels can independently mark the same console.
      this.tracking = markerOwner(s, this.pin)
      if (!this.tracking) {
        this.pin = undefined
        this.followingTip = false
        this.silenced = m?.guide
      }
    }
    this.followed = m?.guide
    this.agent = m?.guide ? s.active : undefined
    this.objective = this.until > s.t && this.hintLevel >= 3 ? requestedLead(s) : currentObjective(s)
    const guided = !this.silenced ? m?.guide : undefined
    // The suggested next action may be on the radio. A map pin takes precedence.
    const lead = this.until > s.t ? objectiveDestination(s, requestedLead(s)) :
      auto ? objectiveDestination(s, this.objective) : undefined
    const goal = this.pin ?? (guided || lead)
    this.target = goal === 'tape' && s.tape !== 'rack' ? undefined : goal
  }
  /** A route preview must not move the active guide. Reuse the rest of
   * a route only while its next segment passes the shared capsule checks.
   * Locks, large moves, and movement away from a turn force a fresh plan. */
  route(id: Destination, s: Story): Point[] {
    if (isClue(id) && !markerOwner(s, id)) return []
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
    const stop = isClue(id) ? clueApproach[clueFile(id)] : approach(id)
    const next = f.plan(from, stop, s.gates)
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
    const node = mapNode(this.target),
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

export function playerMarker(x: number, z: number, yaw: number, map: 'pause' | 'drawer' | 'minimap') {
  const clip = `operator-portrait-${map}`
  return `<g class="map-player" transform="translate(${x} ${z})" pointer-events="none">
    <defs><clipPath id="${clip}"><circle r="1.24"/></clipPath></defs>
    <path class="map-player-heading" transform="${shape(0, 0, yaw)}" d="M0,-1.9 .46,-1.24 -.46,-1.24Z"/>
    <circle class="map-player-rim" r="1.4"/>
    <circle class="map-player-backdrop" r="1.25"/>
    <g clip-path="url(#${clip})">
      <svg x="-1.24" y="-1.24" width="2.48" height="2.48" viewBox="315 0 430 430">
        <image href="/interface/operator.webp" width="1024" height="1560"/>
      </svg>
    </g>
  </g>`
}

export const floorWalls = walls
  .filter(wall => !wall.gate)
  .map(wall => wall.axis === 'x'
    ? `M${wall.fixed},${wall.start}V${wall.end}`
    : `M${wall.start},${wall.fixed}H${wall.end}`)
  .join('')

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
  archive: [-12, -1.75],
  compute: [12, -1.75],
  plant: [12, 2.65],
  lobby: [0, 16.4],
  spine: [0, -4.55]
}
// The north-up cutaway and its interactive overlays share this metre grid.
const directoryOrder: Room[] = ['ops', 'spine', 'archive', 'compute', 'staff', 'plant', 'lobby']
const floorView = [-22.5, -25.6, 45, 49.6] as const
const floorCutaway = new URL('./floor-plan.webp', import.meta.url).href

function floorTags(backplate: boolean) {
  return locations
    .map(key => {
      const [x, z] = roomTags[key]
      const name = rooms[key].name
      const width = name.length * .91 + 1.05
      return `<g transform="translate(${x} ${z}) rotate(${key === 'spine' ? -90 : 0})">
      ${backplate ? `<rect class="room-name-plate" x="${-width / 2}" y="-1.67" width="${width}" height="2.35" rx=".32"/>` : ''}
      <text text-anchor="middle" font-size="1.72">${name}</text></g>`
    })
    .join('')
}

function pinLabel(id: Destination, owners: readonly Agent[]) {
  if (!owners.length) return ''
  const name = agentName(owners[0]) + (owners.length > 1 ? ' +' + (owners.length - 1) : '')
  const width = .81 * name.length + .72
  // Keep shared badges clear of North Hall and inside the cutaway.
  const x = id === 'vote' ? width/2 : id === 'kill' ? Math.min(0, 2.42 - width/2)
    : id === 'clue-order' ? 1.35 : id === 'clue-call' ? -.85 : id === 'clue-echo' ? .8 : 0
  // The Archive Vault and Compute Hall labels sit below the cart clues.
  const y = id === 'vote' || id === 'clue-echo' || id === 'clue-consent' ? -2.12 : 2.12
  return `<g class="marker-agent" aria-hidden="true">
    ${isClue(id) ? '' : `<circle r="1.18" stroke="${people[owners[0]].color}" stroke-width=".2" fill="none"/>`}
    <rect x="${x-width/2}" y="${y-.83}" width="${width}" height="1.66" rx=".3" fill="${people[owners[0]].color}"/>
    <text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="1.30">${name}</text></g>`
}

function radioPins(s: Story) {
  const pins: {agent: Agent; id: Destination}[] = []
  for (const agent of agents) {
    const file = s.people[agent].cluePin
    if (file && !s.inventory.includes(file)) pins.push({agent, id: clueTarget(file)})
  }
  for (const agent of agents) {
    const id = s.people[agent].mark
    if (id && (id !== 'tape' || s.tape === 'rack')) pins.push({agent, id})
  }
  return pins
}

function pinDirectory(s: Story, route: Navigation) {
  const rows = radioPins(s).map(({agent, id}) => {
    const source = agentName(agent)
    const {room, label} = mapNode(id)
    const clue = isClue(id)
    const hint = clue ? `<span class="map-nearby">${records[clueFile(id)].nearby}</span>` : ''
    const name = source + '’s ' + (clue ? 'clue' : 'pin')
    return `<div class="map-contact segments${clue ? ' map-clue' : ''}" style="--contact:${people[agent].color}">
      <button data-go="route/${id}" aria-pressed="${route.target === id}" title="Track ${name}">
        <b aria-hidden="true">${isClue(id) ? '◆' : stationIcon(id)}</b><span><strong>${source}</strong><span class="map-sector"> · ${rooms[room].name}</span><br>${esc(titleCase(label))}${hint}</span>
      </button>
      <button data-go="unpin/${agent}/${id}" aria-label="Remove ${name}" title="Remove ${name}">×</button>
    </div>`
  }).join('')
  return rows ? `<section class="map-contacts" aria-label="Pins from the radio">${rows}</section>` : ''
}

export function floorPlan(s: Story, route: Navigation, layout: 'drawer' | 'pause' = 'drawer') {
  const w = route.field.walk
  const paused = layout === 'pause'
  const [left, top, width, height] = floorView
  const area = locations
    .map(id => {
      const [x, z, u, v] = rooms[id].bounds
      return `<rect x="${x}" y="${z}" width="${u - x}" height="${v - z}" class="floor-room${id === w.room ? ' present' : ''}"/>`
    })
    .join('')
  const doors = gateNames
    .map(id => {
      const g = gates[id],
        locked = s.gates[id]
      return `<g transform="translate(${g.x} ${g.z}) rotate(${g.axis === 'x' ? 90 : 0})"><path class="floor-passage" d="M${-g.width / 2},0h${g.width}" stroke-width=".25" stroke="${locked ? '#ff566e' : '#bcc0c4'}" stroke-dasharray="${locked ? '.24 .15' : 'none'}"/></g>`
    })
    .join('')
  const markers = stationNames
    .filter(id => id !== 'tape' || s.tape === 'rack')
    .map(id => {
      const {label, p} = stations[id]
      const owners = agents.filter(agent => s.people[agent].mark === id)
      const name = esc(titleCase(label)) + (owners.length ? ' · Marked by ' + owners.map(agentName).join(', ') : '')
      const control = paused ? ` role="button" tabindex="0" aria-label="${name}" aria-pressed="${route.pin === id}"` : ''
      return `<g transform="translate(${p[0]} ${p[2]})" data-go="route/${id}" class="marker" data-id="${id}" data-active="${route.target === id}"${control}><title>${name}</title>
      <circle r="1.4" fill="transparent"/>
      <circle class="marker-pin" r="1.23"/>
      ${stationIcon(id)}${pinLabel(id, owners)}</g>`
    })
    .join('')
  const clues = radioPins(s).map(({id, agent}) => {
    if (!isClue(id)) return ''
    const {p, label, room} = mapNode(id)
    const name = esc(`${agentName(agent)}’s clue · ${label} · ${rooms[room].name}`)
    const control = paused ? ` role="button" tabindex="0" aria-label="${name}" aria-pressed="${route.pin === id}"` : ''
    return `<g transform="translate(${p[0]} ${p[2]})" data-go="route/${id}" class="marker marker-clue" data-id="${id}" data-active="${route.target === id}"${control}>
      <title>${name}</title>
      <circle r="1.1" fill="transparent"/>
      <path d="M0 -1.15 1.15 0 0 1.15 -1.15 0Z" fill="${people[agent].color}" stroke="#10151c" stroke-width=".22"/>
      ${pinLabel(id, [agent])}</g>`
  }).join('')
  const blocks = `<g class="floor-blocks">${floorEquipment(w)}</g>`
  const cutaway = `<image class="floor-cutaway" href="${floorCutaway}" x="${left}" y="${top}" width="${width}" height="${height}" preserveAspectRatio="none" pointer-events="none"/>`
  const diagram = `<svg viewBox="${floorView.join(' ')}" role="${paused ? 'group' : 'img'}" aria-label="Overhead view with your position, station symbols and a solid turquoise route. North is up. Dashed red lines mark locked passages.">
      <g class="floor-surfaces">
        ${paused ? area + blocks : blocks + cutaway + area}
        <path class="floor-walls" d="${floorWalls}" fill="none"/>
      </g>
      ${doors}
      <polyline data-map-path points="${route.path.join(' ')}" fill="none" stroke="#65f6de" stroke-width=".3" stroke-linecap="round" stroke-linejoin="round"/>
      <g class="room-tags">${floorTags(!paused)}</g>
      ${markers}${clues}
      ${playerMarker(w.x, w.z, w.yaw, layout)}
      </svg>`
  if (paused) return `<div class="pause-map">
    <div class="diagram">${diagram}</div>
  </div>`
  const directory = `<div class="destinations">
        ${pinDirectory(s, route)}
        ${directoryOrder
          .map(
            room => `<div class="room" data-room="${room}"><small>${rooms[room].name}</small>
          ${stationNames
            .filter(id => stations[id].room === room)
            .map(
              id =>
                `<button data-go="route/${id}" ${id === 'tape' && s.tape !== 'rack' ? 'disabled' : ''} aria-pressed="${route.target === id}"><b>${stationIcon(id)}</b> ${esc(titleCase(stations[id].label))}${s.seen.includes(id) ? ' ✓' : ''}</button>`
            )
            .join('')}</div>`
          )
          .join('')}
      </div>`
  return `<div class="map-grid scroll">
        <div class="diagram">${diagram}<small><b>●</b> You &nbsp; / &nbsp; <em></em> Route &nbsp; / &nbsp; <i></i> Locked Passage</small></div>
        ${directory}
      </div>`
}

export function atlas(s: Story, route: Navigation, navigation = '') {
  return shell(
    'plan',
    'Site 07 &nbsp; / &nbsp; ' + rooms[s.room].name,
    'Floor plan',
    `${floorPlan(s, route)}
    <footer><button class="minor" data-go="hint">Get a Hint</button><button class="minor" data-go="clear">${route.pin && markerOwner(s, route.pin) ? 'Stop Tracking' : 'Clear Pin'}</button></footer>`,
    'close',
    navigation
  )
}
