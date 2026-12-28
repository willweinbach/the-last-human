import type {Point, Room, Vec} from './site.ts'
import type {FileID} from './story/protocol.ts'

/** A loose copy of a record can be found away from its terminal. Signature
 * is different. Only the operator can sign at Intake. The renderer and
 * interaction ray use the centre of the front face, in metres. */
export type HiddenFile = Exclude<FileID, 'signature'>
// Map labels, radio directions and pickup prompts describe the same prop.
export const records = {
  call: {name: 'Pocket recorder', nearby: 'Under the headsets', detail: 'Read the transcript'},
  routes: {name: 'Dispatch card', nearby: 'By the east desk lamp', detail: 'Read the log'},
  order: {name: 'Folded order', nearby: 'Beside the file trays', detail: 'Unfold the order'},
  consent: {name: 'Signed form', nearby: 'Clipped to the cart', detail: 'Read the form'},
  echo: {name: 'Memory chip', nearby: 'Clipped to the cart', detail: 'Read the message'},
  signature: {name: 'Your signed report', detail: 'Read your report'}
} as const

export interface Discovery {
  room: Room
  p: Vec
  yaw: number
  flat: boolean
  width: number
  height: number
  depth: number
}

// The return counter worktops are 901.5 mm above the finished floor.
const top = 0.9015
// The two service carts have a horizontal grip 512 mm from the centre.
// Hang the clips on the aisle side of the rail, clear of the load.
function hanging(
  room: Room, x: number, z: number, angle: number,
  width: number, height: number, depth: number
): Discovery {
  const yaw = angle + Math.PI / 2
  const d = 0.54 + depth
  return {
    room, width, height, depth, yaw, flat: false,
    p: [x + Math.sin(yaw) * d, 1.032 - height / 2, z + Math.cos(yaw) * d]
  }
}

export const discoveries: Record<HiddenFile, Discovery> = {
  // Shift Office. Beneath the returned headsets and beside the file trays.
  call: {
    room: 'staff', p: [-3.678, top + 0.032, 9.848], yaw: -1.36, flat: true,
    width: 0.118, height: 0.206, depth: 0.032
  },
  order: {
    room: 'staff', p: [-20.402, top + 0.004, 4.714], yaw: 1.437, flat: true,
    width: 0.221, height: 0.272, depth: 0.004
  },
  // Operations. Next to the reading light on the east communications desk.
  routes: {
    room: 'ops', p: [10.66, top + 0.006, -18.067], yaw: -1.77, flat: true,
    width: 0.222, height: 0.142, depth: 0.006
  },
  consent: hanging('archive', -6.51, -4.16, 2.073, 0.251, 0.344, 0.015),
  echo: hanging('compute', 10.717, -7.702, -0.428, 0.142, 0.211, 0.031)
}
export const hiddenFiles = Object.keys(discoveries) as HiddenFile[]

// Only an agent's offered clue can be tracked. Stop in the open aisle on
// the approach side, never inside the desk or behind the cart.
export const clueApproach: Record<HiddenFile, Point> = {
  call: [-4.53, 9.85],
  order: [-19.55, 4.71],
  routes: [9.81, -18.07],
  consent: [-7.19, -5.39],
  echo: [12.01, -7.11]
}
