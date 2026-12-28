import assert from 'node:assert/strict'
import {test} from 'node:test'
import {stations, type Point, type StationID, type Vec} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {HEIGHT, Walking, basis, heading} from '../shared/walk.ts'
import {inReach, pick, ray, screenX} from '../src/play/aim.ts'

test('the station drawer locates a control under the same pixel as the interaction ray', () => {
  for (const [width, height, fov] of [[390, 848, 82], [844, 390, 73], [1920, 1080, 58], [4096, 2160, 86]]) {
    for (const [yaw, pitch, roll, rush] of [[0, 0, 0, 0], [3.9, -0.46, -0.017, 1], [-2.1, 0.27, 0.009, 0.3]]) {
      const pose = {x: 7.2, y: HEIGHT, z: -3.9, yaw, pitch, roll, rush}
      const origin = [pose.x, pose.y, pose.z]
      for (const [u, v] of [[0.07, 0.8], [0.5, 0.5], [0.88, 0.25]]) {
        const dir = ray(pose, fov, width, height, u * width, v * height)
        const point = origin.map((n, i) => n + dir[i] * 1.7) as Vec
        const projected = screenX(pose, fov, width, height, point)
        assert.ok(projected !== undefined && Math.abs(projected - u * width) < 0.001)
        assert.equal(screenX(pose, fov, width, height, origin.map((n, i) => n - dir[i]) as Vec), undefined)
      }
    }
  }
})

// Measure from the station's front, in metres above the floor. Aim at the
// installed objects independently of any interaction shapes.
function world(id: StationID, [x, y, z]: Vec): Vec {
  const {p, yaw} = stations[id]
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  return [p[0] + x * c + z * s, y, p[2] - x * s + z * c]
}

function aim(w: Walking, id: StationID, point: Vec, [u, v]: Point) {
  const [x, , z] = world(id, [u, HEIGHT, v])
  const [a, b, c] = world(id, point)
  w.set(x, z, heading(a - x, c - z), Math.atan2(b - HEIGHT, Math.hypot(a - x, c - z)))
  return basis(w.yaw, w.pitch)
}

const receiver: Vec = [-0.825, 0.809, 0.36]
const phone: Vec = [-0.779, 0.83, 0.169]
const june: Vec = [-0.798, 1.167, -0.112]

test('Call 041 can be opened by either earpiece, the loose grip, the keypad or June’s drawing', () => {
  const s = newIncident(41),
    before = structuredClone(s),
    w = new Walking([])
  const positions: Point[] = [
    [-0.65, 0.81],
    [-0.9, 1.38],
    [0, 1.5],
    [0.35, 0.88],
    [-1.45, 0.88]
  ]
  const objects: Vec[] = [[-0.908, 0.797, 0.378], receiver, [-0.743, 0.797, 0.342], phone, june]
  for (const at of positions)
    for (const point of objects) {
      const dir = aim(w, 'call', point, at)
      for (const touch of [false, true]) assert.equal(pick(w, s, dir, touch), 'call')
      assert.equal(inReach(s, w, false), 'call')
    }
  assert.deepEqual(s, before)
})

test('near the desk, E follows the exact evidence even when looking outside the deck cone', () => {
  const w = new Walking([]),
    s = newIncident(41)
  for (const point of [receiver, phone, june]) {
    aim(w, 'call', point, [-0.65, 0.81])
    assert.equal(w.nearStation(2.42, false), undefined)
    assert.equal(inReach(s, w, false), 'call')
  }
})

test('the gaps, bare cork, lamp shade and background remain inert', () => {
  const s = newIncident(41),
    w = new Walking([])
  const misses: [Point, Vec][] = [
    [
      [-0.82, 0.79],
      [-0.85, 0.764, 0.31]
    ], // between the receiver and the case
    [
      [0, 1.5],
      [-0.609, 0.84, 0.173]
    ],
    [
      [0, 1.5],
      [-0.798, 0.764, 0.458]
    ],
    [
      [0, 1.5],
      [-1.008, 1.167, -0.071]
    ],
    [
      [-1.45, 0.88],
      [-0.862, 1.17, -0.11]
    ], // shade between eye and drawing
    [
      [0, 1.5],
      [0.811, 0.951, -0.114]
    ]
  ]
  for (const [at, point] of misses) {
    const dir = aim(w, 'call', point, at)
    for (const touch of [false, true]) assert.equal(pick(w, s, dir, touch), undefined, String(point))
  }
  // The deck handle cuts across one corner from the right.
  assert.equal(pick(w, s, aim(w, 'call', [-0.64, 1.074, -0.11], [0.35, 0.88]), false), undefined)
})

test('from the end of the desk, the lamp hides the centre while the lower drawing corner stays usable', () => {
  const s = newIncident(41),
    w = new Walking([])
  for (const [u, v] of [
    [-1.64, 0.58],
    [-1.64, 1.18],
    [-1.51, 0.88]
  ]) {
    for (const touch of [false, true]) {
      assert.equal(pick(w, s, aim(w, 'call', [-0.8, 1.167, -0.11], [u, v]), touch), undefined)
      assert.equal(pick(w, s, aim(w, 'call', [-0.96, 1.04, -0.076], [u, v]), touch), 'call')
    }
  }
})

test('the rolled lamp rim covers the drawing only while it lies across the line of sight', () => {
  const s = newIncident(41),
    w = new Walking([])
  const centre: Vec = [-0.8, 1.167, -0.11]
  // Moving back a centimetre at the end of the desk or sideways by
  // five millimetres beside the shade clears the same point on the page.
  const views: [Point, Point][] = [
    [
      [-1.845, 1.39],
      [-1.845, 1.4]
    ],
    [
      [-1.57, 1.17],
      [-1.565, 1.17]
    ]
  ]
  for (const [hidden, visible] of views) {
    for (const touch of [false, true]) {
      assert.equal(pick(w, s, aim(w, 'call', centre, hidden), touch), undefined)
      assert.equal(pick(w, s, aim(w, 'call', centre, visible), touch), 'call')
    }
  }
})

test('a windscreen or the side of the archive window can mask part of an instrument', () => {
  const s = newIncident(41),
    w = new Walking([])
  const blocked: [StationID, Point, Vec][] = [
    ['launch', [0, 2.25], [-0.751, 1.03, 0.0584]],
    ['routes', [0, 1.35], [1.1391, 0.9367, 0.1506]],
    ['recorder', [0, 0.85], [-0.6735, 1.5287, -0.088]]
  ]
  for (const [id, at, point] of blocked) assert.equal(pick(w, s, aim(w, id, point, at), false), undefined, id)
})

test('the station and its secondary object must each be in reach, facing the operator', () => {
  const s = newIncident(41),
    w = new Walking([])
  const bad: [StationID, Vec, Point][] = [
    ['call', receiver, [-0.798, 2.35]], // close to the loose handset, too far from the deck
    ['call', june, [0, 2.3]], // close to the deck, too far from the drawing
    ['call', phone, [-0.7, -0.86]],
    ['launch', [-1.17, 1.14, 0.1837], [-1.9, 0.15]] // behind the angled portrait
  ]
  for (const [id, point, at] of bad) {
    const dir = aim(w, id, point, at)
    for (const touch of [false, true]) assert.equal(pick(w, s, dir, touch), undefined)
  }
})

test('the station face, sightline and moving door leaves all block a secondary click independently', () => {
  const s = newIncident(41)
  const at: Point = [-0.65, 0.81]
  const eye = world('call', [at[0], HEIGHT, at[1]])
  const blocker = (target: Vec, object?: string) => {
    const [x, y, z] = target.map((v, i) => (v + eye[i]) * 0.5)
    return {x, z, hw: 0.05, hd: 0.041, low: y - 0.09, high: y + 0.09, angle: 0.39, object}
  }
  const object = world('call', receiver),
    anchor = stations.call.p
  const panel = new Walking([])
  panel.panels.push(new Walking([blocker(object)]).static[0])
  const blocked = [
    new Walking([blocker(anchor)]),
    new Walking([blocker(object)]),
    new Walking([blocker(object, 'station/call')]),
    panel
  ]
  assert.equal(blocked[0].occluded(eye, object), false)
  assert.equal(blocked[1].occluded(eye, anchor), false)
  for (const w of blocked) {
    const dir = aim(w, 'call', receiver, at)
    for (const touch of [false, true]) assert.equal(pick(w, s, dir, touch), undefined)
    assert.equal(inReach(s, w, false), undefined)
  }
})

test('station-specific instruments open the right panel without extending into the surrounding furniture', () => {
  const s = newIncident(41),
    w = new Walking([])
  const instruments: [StationID, Vec[], Vec][] = [
    [
      'launch',
      [
        [-0.872, 1.232, 0.078],
        [-0.032, 0.785, 0.36]
      ],
      [-1.072, 0.89, 0.369]
    ],
    [
      'routes',
      [
        [-0.887, 1.146, -0.069],
        [0.827, 1.119, 0.048]
      ],
      [-0.887, 1.439, -0.069]
    ],
    ['order', [[0.548, 1.053, 0.007]], [0.904, 1.053, 0.007]],
    [
      'signature',
      [
        [0.487, 0.993, 0.103],
        [-0.487, 1.067, -0.062]
      ],
      [0.72, 0.967, 0.113]
    ],
    [
      'power',
      [
        [-0.421, 1.151, 0.046],
        [0, 1.067, 0.042],
        [0.424, 1.146, 0.04]
      ],
      [0.532, 1.246, 0.077]
    ],
    ['kill', [[-0.692, 1.545, -0.039]], [-0.692, 1.704, -0.039]],
    [
      'vote',
      [
        [-0.354, 0.72, 0.014],
        [0, 0.72, 0.014],
        [0.354, 0.72, 0.014]
      ],
      [0.354, 0.585, 0.014]
    ],
    ['tape', [[0, 1.703, 0]], [0.25, 1.789, 0.027]],
    [
      'recorder',
      [
        [-0.989, 1.466, -0.055],
        [0.989, 1.466, -0.055]
      ],
      [-1.248, 1.724, -0.088]
    ],
    [
      'echo',
      [
        [0.564, 1.198, -0.321],
        [0.471, 1.337, 0.0161]
      ],
      [0.764, 1.198, -0.321]
    ]
  ]
  for (const [id, objects, gap] of instruments)
    for (const touch of [false, true]) {
      for (const point of objects) assert.equal(pick(w, s, aim(w, id, point, [0, 1.94]), touch), id, id)
      assert.equal(pick(w, s, aim(w, id, gap, [0, 1.94]), touch), undefined, id)
    }
  s.tape = 'held'
  const dir = aim(w, 'tape', [0, 1.703, 0.027], [0, 1.94])
  for (const touch of [false, true]) assert.equal(pick(w, s, dir, touch), undefined)
  assert.equal(inReach(s, w, false, 'tape'), undefined)
})

test('an off-centre handset click is measured from the moving camera', () => {
  const w = new Walking([]),
    s = newIncident(41)
  aim(w, 'call', [-0.52, 0.86, 0.23], [-0.22, 1.45])
  w.pace = 0.27
  w.sway = 1
  w.run = 0.95
  w.time = 0.94
  w.roll = 0.01
  const pose = w.pose()
  const grip = ray(pose, 66, 1440, 810, 585, 438),
    desk = ray(pose, 66, 1440, 810, 585, 452)
  assert.equal(pick(w, s, grip, false, pose), 'call')
  assert.equal(pick(w, s, desk, false, pose), undefined)
})
