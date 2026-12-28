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

export class Minimap {
  private world: SVGGElement
  private heading: SVGPathElement
  private locks: SVGPathElement
  private line: SVGPolylineElement
  private routeWindow: SVGCircleElement
  private capsule: SVGCircleElement
  private label: HTMLElement
  private pins: SVGGElement[]
  private lockStamp?: string
  private path?: Point[]
  private pathTail = ''

  constructor(root: HTMLElement) {
    this.world = root.querySelector('[data-map-world]')!
    this.heading = root.querySelector('.map-player-heading')!
    this.locks = root.querySelector('.mini-locks')!
    this.line = root.querySelector('.mini-route')!
    this.routeWindow = root.querySelector('#mini-route-window circle')!
    this.capsule = root.querySelector('[data-station="tape"]')!
    this.label = root.querySelector('#minimap-destination')!
    this.pins = Array.from(root.querySelectorAll<SVGGElement>('.mini-pin'))
  }

  update(s: Story, w: Walking, nav: Navigation) {
    const locked = gateNames.filter(id => s.gates[id])
    const lockStamp = locked.join('/')
    if (this.lockStamp !== lockStamp) {
      this.lockStamp = lockStamp
      this.locks.setAttribute('d', locked.map(id => {
        const {x, z, width, axis} = gates[id]
        return axis === 'x' ? `M${x},${z - width / 2}v${width}` : `M${x - width / 2},${z}h${width}`
      }).join(''))
    }
    setAttribute(this.world, 'transform', `translate(${-w.x} ${-w.z})`)
    setAttribute(this.heading, 'transform', shape(0, 0, w.yaw))
    this.capsule.toggleAttribute('hidden', s.tape !== 'rack')
    if (this.path !== nav.path) {
      this.path = nav.path
      this.pathTail = nav.path.slice(1).join(' ')
    }
    setAttribute(this.line, 'points', nav.target && this.pathTail ? `${w.x},${w.z} ${this.pathTail}` : '')
    setAttribute(this.routeWindow, 'transform', `translate(${w.x} ${w.z})`)

    const target = nav.target ?? (nav.objective && objectiveDestination(s, nav.objective))
    const pins = minimapPins(s, w, target)
    for (const el of this.pins) {
      const {contact, clue, goal} = el.dataset
      const pin = goal !== undefined ? (target ? pins[0] : undefined) :
        pins.find(p => p.id !== target && p.owner === (clue ?? contact) && isClue(p.id) === (clue !== undefined))
      el.toggleAttribute('hidden', !pin)
      if (!pin) continue
      const color = pin.owner ? people[pin.owner].color : ''
      if (el.style.getPropertyValue('--pin-color') !== color) el.style.setProperty('--pin-color', color)
      el.toggleAttribute('data-edge', pin.edge)
      el.toggleAttribute('data-station-pin', !!pin.owner && !isClue(pin.id))
      setAttribute(el, 'transform', `translate(${pin.x} ${pin.z})`)
      if (pin.edge) setAttribute(el.firstElementChild as SVGPathElement, 'transform', shape(0, 0, pin.bearing))
    }
    show(this.label, !!target)
    if (!target) return
    const owner = pins[0].owner
    const color = owner ? people[owner].color : ''
    if (this.label.style.getPropertyValue('--pin-color') !== color) this.label.style.setProperty('--pin-color', color)
    text(this.label, titleCase(mapNode(target).label))
  }
}
