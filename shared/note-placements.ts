import type {Discovery} from './discoveries.ts'
import {locations, type Point, type Room} from './site.ts'

const south = 0, east = Math.PI / 2, north = Math.PI, west = -east

// The printed face sits just clear of the mount's collision envelope. The
// backplate reaches through that clearance to the actual glass, metal or wall.
function mounted(room: Room, x: number, z: number, yaw: number, depth: number): Discovery {
  return {room, p: [x, 1.55, z], yaw, width: .34, height: .43, depth, flat: false}
}

export const notePlacements: Record<Room, Discovery> = {
  spine: mounted('spine', 1.5625, 9.297, west, .099),        // Rack above the repair cart
  lobby: mounted('lobby', -2.37, 18.937, north, .008),       // Intake window left of the affidavit
  compute: mounted('compute', 5.185, -4.304, north, .093),   // First rack on the right
  staff: mounted('staff', -3.527, 4.2625, south, .007),      // End of the locker bank
  plant: mounted('plant', 5.024, 4.928, south, .071),        // First transformer on the left
  archive: mounted('archive', -3.137, -8.34, west, .0118),    // Partition by the hall exit
  ops: mounted('ops', 1.986, -13.4515, north, .05)           // Lining beside the headset returns
}

export const noteApproach = Object.fromEntries(locations.map(room => {
  const {p, yaw} = notePlacements[room]
  return [room, [p[0] + Math.sin(yaw) * 1.25, p[2] + Math.cos(yaw) * 1.25]]
})) as Record<Room, Point>
