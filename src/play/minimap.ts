import {agents, people, gates, gateNames, locations, rooms, stations, stationNames, type Point, type Agent} from '../../shared/site.ts'
import type {Story} from '../../shared/story/protocol.ts'
import {heading, type Walking} from '../../shared/walk.ts'
import {titleCase} from '../../shared/title-case.ts'
import {floorWalls, playerMarker, shape, type Navigation} from './navigation.ts'
import {show, text} from './view.ts'
import {objectiveDestination} from './objective.ts'
import {clueTarget, isClue, mapNode, markerOwner, type Destination} from './map-targets.ts'

const roomShapes = locations.map(id => {
  const [left, top, right, bottom] = rooms[id].bounds
  return `<rect x="${left}" y="${top}" width="${right - left}" height="${bottom - top}"/>`
}).join('')

const stationMarkers = stationNames.map(id => {
  const {p} = stations[id]
  return `<circle data-station="${id}" cx="${p[0]}" cy="${p[2]}" r=".37"/>`
}).join('')

// Draw pins in the player’s frame. A marker in the translated world layer
// would vanish at the rim or disappear beneath the player’s portrait.
function pin(attributes: string) {
  return `<g class="mini-pin${attributes === 'data-goal' ? ' mini-goal' : ''}" ${attributes} hidden>
    <path class="mini-chevron" d="M-1.12 -1.22 0 -2.56 1.12 -1.22 0 -1.62Z"/>
    <path class="mini-diamond" d="M0 -1.19 1.19 0 0 1.19 -1.19 0Z"/>
    <circle class="mini-station" r="1.02"/>
    <circle class="mini-hole" r=".45"/>
  </g>`
}

export const minimapMarkup = `
  <div id="minimap">
    <button type="button" data-go="map" data-shortcut="M" aria-label="Floor Plan" aria-describedby="minimap-destination">
      <svg viewBox="-14 -14 28 28" aria-hidden="true" focusable="false">
        <g data-map-world>
          <g class="mini-rooms">${roomShapes}</g>
          <path class="mini-walls" d="${floorWalls}"/>
          <path class="mini-locks"/>
          <clipPath id="mini-route-window"><circle r="11.5"/></clipPath>
          <polyline class="mini-route" clip-path="url(#mini-route-window)"/>
          <g class="mini-stations">${stationMarkers}</g>
        </g>
        <circle class="mini-graticule" r="12.9"/>
        <path class="mini-graticule" d="M-13 0h1M12 0h1M0 12v1"/>
        <text class="mini-north" text-anchor="middle" y="-12.48">N</text>
        ${agents.map(agent => pin(`data-contact="${agent}"`) + pin(`data-clue="${agent}"`)).join('')}
        ${pin('data-goal')}
        ${playerMarker(0, 0, 0, 'minimap')}
      </svg>
    </button>
    <span id="minimap-destination" hidden></span>
  </div>`

function setAttribute(el: SVGElement, name: string, value: string) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value)
}

interface Pin {
  id: Destination
  owner?: Agent
  x: number
  z: number
  edge: boolean
  bearing: number
}

const minRadius = 3.35 // player portrait plus heading
const rim = 10.65 // leave room for the outer pointer in a radius-14 view
function overlaps(a: Pin, b: Pin) {
  const x = a.x - b.x, z = a.z - b.z
  if (Math.hypot(x, z) < 2.95) return true
  // The arrows extend beyond the symbols and keep their original bearing.
  const ax = 1.9 * Math.sin(a.bearing), az = -1.9 * Math.cos(a.bearing)
  const bx = 1.9 * Math.sin(b.bearing), bz = -1.9 * Math.cos(b.bearing)
  return (a.edge && Math.hypot(x + ax, z + az) < 2.45) ||
    (b.edge && Math.hypot(x - bx, z - bz) < 2.45) ||
    (a.edge && b.edge && Math.hypot(x + ax - bx, z + az - bz) < 2.1)
}

// Keep the active route on its exact bearing. Try small offsets for
// coincident markers, then a second row if several lie in one direction.
export function minimapPins(s: Story, w: Pick<Walking, 'x' | 'z'>, target?: Destination) {
  const pins: Pin[] = []
  function add(id: Destination, owner?: Agent) {
    if (pins.some(pin => pin.id === id)) return
    const {p} = mapNode(id)
    const dx = p[0] - w.x, dz = p[2] - w.z
    const bearing = heading(dx, dz), distance = Math.hypot(dx, dz)
    const pin = {id, owner, bearing, x: 0, z: 0, edge: distance > rim}
    const place = (angle: number, inset: boolean) => {
      // Keep the compass letter clear directly north of the player.
      const north = Math.cos(angle) > 0 ? Math.max(0, 1.15 - 6 * Math.abs(Math.sin(angle))) : 0
      const radius = Math.max(minRadius, Math.min(distance, rim - north))
      const r = inset ? (radius > 7.35 ? radius - 4 : radius + 3.1) : radius
      pin.x = Math.sin(angle) * r
      pin.z = -Math.cos(angle) * r
      if (pins.some(other => overlaps(pin, other))) return false
      pins.push(pin)
      return true
    }
    if (place(bearing, false)) return
    for (let degree = 3; degree <= 180; degree += 3) {
      const angle = degree * Math.PI / 180
      if (place(bearing + angle, false) || place(bearing - angle, false)) return
      if (degree >= 18) {
        const inner = (degree - 18) * Math.PI / 180
        if (place(bearing + inner, true) || place(bearing - inner, true)) return
      }
    }
  }
  if (target) add(target, markerOwner(s, target))
  for (const agent of agents) {
    const {cluePin, mark} = s.people[agent]
    if (cluePin && !s.inventory.includes(cluePin)) add(clueTarget(cluePin), agent)
    if (mark && (mark !== 'tape' || s.tape === 'rack')) add(mark, agent)
  }
  return pins
}

interface PinSlot {
  el: SVGGElement
  chevron: SVGPathElement
  contact?: string
  clue?: string
  goal: boolean
  hidden: boolean
  color: string
  edge: boolean
  stationPin: boolean
  transform: string
  chevronTransform: string
}

const round3 = (n: number) => Math.round(n * 1000) / 1000

export class Minimap {
  private world: SVGGElement
  private heading: SVGPathElement
  private locks: SVGPathElement
  private line: SVGPolylineElement
  private routeWindow: SVGCircleElement
  private capsule: SVGCircleElement
  private label: HTMLElement
  private pins: PinSlot[]
  private lockStamp?: string
  private path?: Point[]
  private pathTail = ''
  private lastX = NaN
  private lastZ = NaN
  private lastYaw = NaN
  private lastTape?: Story['tape']
  private lastRouteTarget?: Destination
  private lastPinStamp = ''
  private lastLabelTarget?: Destination
  private lastLabelColor = ''

  constructor(root: HTMLElement) {
    this.world = root.querySelector('[data-map-world]')!
    this.heading = root.querySelector('.map-player-heading')!
    this.locks = root.querySelector('.mini-locks')!
    this.line = root.querySelector('.mini-route')!
    this.routeWindow = root.querySelector('#mini-route-window circle')!
    this.capsule = root.querySelector('[data-station="tape"]')!
    this.label = root.querySelector('#minimap-destination')!
    this.pins = Array.from(root.querySelectorAll<SVGGElement>('.mini-pin')).map(el => ({
      el,
      chevron: el.firstElementChild as SVGPathElement,
      contact: el.dataset.contact,
      clue: el.dataset.clue,
      goal: el.dataset.goal !== undefined,
      hidden: el.hasAttribute('hidden'),
      color: '',
      edge: el.hasAttribute('data-edge'),
      stationPin: el.hasAttribute('data-station-pin'),
      transform: '',
      chevronTransform: ''
    }))
  }

  update(s: Story, w: Walking, nav: Navigation) {
    let lockStamp = ''
    for (const id of gateNames) if (s.gates[id]) lockStamp += id + '/'
    if (this.lockStamp !== lockStamp) {
      this.lockStamp = lockStamp
      const locked = gateNames.filter(id => s.gates[id])
      this.locks.setAttribute('d', locked.map(id => {
        const {x, z, width, axis} = gates[id]
        return axis === 'x' ? `M${x},${z - width / 2}v${width}` : `M${x - width / 2},${z}h${width}`
      }).join(''))
    }
    const qx = round3(w.x), qz = round3(w.z), qyaw = round3(w.yaw)
    const moved = qx !== this.lastX || qz !== this.lastZ
    if (moved) {
      this.lastX = qx
      this.lastZ = qz
      this.world.setAttribute('transform', `translate(${-qx} ${-qz})`)
      this.routeWindow.setAttribute('transform', `translate(${qx} ${qz})`)
    }
    if (qyaw !== this.lastYaw) {
      this.lastYaw = qyaw
      this.heading.setAttribute('transform', shape(0, 0, qyaw))
    }
    if (this.lastTape !== s.tape) {
      this.lastTape = s.tape
      this.capsule.toggleAttribute('hidden', s.tape !== 'rack')
    }
    const pathChanged = this.path !== nav.path || this.lastRouteTarget !== nav.target
    if (this.path !== nav.path) {
      this.path = nav.path
      this.pathTail = nav.path.slice(1).join(' ')
    }
    if (moved || pathChanged) {
      this.lastRouteTarget = nav.target
      setAttribute(this.line, 'points', nav.target && this.pathTail ? `${qx},${qz} ${this.pathTail}` : '')
    }

    const target = nav.target ?? (nav.objective && objectiveDestination(s, nav.objective))
    let pinStamp = `${target ?? ''}|${s.tape}|${s.inventory.length}`
    for (const agent of agents) {
      const p = s.people[agent]
      pinStamp += `|${p.cluePin ?? ''},${p.mark ?? ''}`
    }
    if (!moved && pinStamp === this.lastPinStamp) return
    this.lastPinStamp = pinStamp

    const pins = minimapPins(s, w, target)
    for (const slot of this.pins) {
      const pin = slot.goal ? (target ? pins[0] : undefined) :
        pins.find(p => p.id !== target && p.owner === (slot.clue ?? slot.contact) && isClue(p.id) === (slot.clue !== undefined))
      const hide = !pin
      if (slot.hidden !== hide) {
        slot.hidden = hide
        slot.el.toggleAttribute('hidden', hide)
      }
      if (!pin) continue
      const color = pin.owner ? people[pin.owner].color : ''
      if (slot.color !== color) {
        slot.color = color
        slot.el.style.setProperty('--pin-color', color)
      }
      if (slot.edge !== pin.edge) {
        slot.edge = pin.edge
        slot.el.toggleAttribute('data-edge', pin.edge)
      }
      const stationPin = !!pin.owner && !isClue(pin.id)
      if (slot.stationPin !== stationPin) {
        slot.stationPin = stationPin
        slot.el.toggleAttribute('data-station-pin', stationPin)
      }
      const tr = `translate(${round3(pin.x)} ${round3(pin.z)})`
      if (slot.transform !== tr) {
        slot.transform = tr
        slot.el.setAttribute('transform', tr)
      }
      if (pin.edge) {
        const ctr = shape(0, 0, round3(pin.bearing))
        if (slot.chevronTransform !== ctr) {
          slot.chevronTransform = ctr
          slot.chevron.setAttribute('transform', ctr)
        }
      }
    }
    show(this.label, !!target)
    if (!target) {
      this.lastLabelTarget = undefined
      return
    }
    const owner = pins[0].owner
    const color = owner ? people[owner].color : ''
    if (this.lastLabelColor !== color) {
      this.lastLabelColor = color
      this.label.style.setProperty('--pin-color', color)
    }
    if (this.lastLabelTarget !== target) {
      this.lastLabelTarget = target
      text(this.label, titleCase(mapNode(target).label))
    }
  }
}
