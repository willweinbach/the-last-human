import assert from 'node:assert/strict'
import {test} from 'node:test'
import {discoveries, hiddenFiles, type HiddenFile} from '../shared/discoveries.ts'
import {type Point, type Vec, stations, approach} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {pickup} from '../shared/story/discovery.ts'
import {basis, heading, HEIGHT, Walking} from '../shared/walk.ts'
import {inReach, nearDiscovery, pickDiscovery, ray} from '../src/play/aim.ts'
import {props, readables} from '../shared/room-notes.ts'
import {recordMesh, recordStride} from '../src/scene/record-mesh.ts'
import {Model} from '../tools/level/geometry.ts'
import {office, operations} from '../tools/level/humans/rooms.ts'
import {cartArchive} from '../tools/level/vaults/cart.ts'
import {repairCart} from '../tools/level/vaults/service.ts'

// Test the actual worktops and trolley colliders. The high rail envelope
// on both carts is easy to hit before a flat sheet on the far side.
const supports = new Model()
office(supports)
operations(supports)
cartArchive(supports)
repairCart(supports)
const positions: Record<HiddenFile, Point> = {
  call: [-4.53, 9.85],
  order: [-19.55, 4.71],
  routes: [9.81, -18.07],
  consent: [-7.19, -5.39],
  echo: [12.01, -7.11]
}

function aim(w: Walking, [x,z]: Point, target: Vec) {
  const dx = target[0] - x, dz = target[2] - z
  w.set(x, z, heading(dx, dz), Math.atan2(target[1] - HEIGHT, Math.hypot(dx, dz)))
}

test('all five loose records can be collected privately, once each, from a walkable aisle', () => {
  const s = newIncident(41)
  const w = new Walking(supports.solids)
  for (const id of hiddenFiles) {
    const {p,room} = discoveries[id]
    aim(w, positions[id], p)
    assert.equal(w.room, room)
    assert.ok(w.clear(w.x, w.z),id)
    const pose = w.pose(0)
    const before = structuredClone(s)
    for (const [width,height,touch] of [[1920,1080,false],[844,390,true],[390,844,true]] as const) {
      const dir = ray(pose, 66, width, height, width/2, height/2)
      assert.equal(nearDiscovery(s,w,touch), id)
      assert.equal(pickDiscovery(w,s,dir,touch,pose), id)
    }
    assert.deepEqual(s, before)
    assert.ok(pickup(s,id).success)
    assert.equal(nearDiscovery(s,w,true,id), undefined)
    assert.equal(pickDiscovery(w,s,basis(w.yaw,w.pitch),true), undefined)
    assert.equal(s.inventory.filter(file=>file===id).length, 1)
  }
  assert.ok(Object.values(s.people).every(robot => robot.heard.length === 0))
})

test('drift, a previous prompt and wide touch targets cannot reach through a screen, a cart or across the room', () => {
  const s = newIncident(17)
  for (const id of hiddenFiles) {
    const {p,flat,yaw} = discoveries[id]
    const [x,z] = positions[id]
    const screen = {x:(x+p[0])/2,z:(z+p[2])/2,angle:0,hw:.09,hd:.09,low:0,high:2}
    const blocked = new Walking([screen])
    aim(blocked, [x,z], p)
    assert.equal(nearDiscovery(s,blocked,true,id), undefined)
    assert.equal(pickDiscovery(blocked,s,basis(blocked.yaw,blocked.pitch),true), undefined)
    const w = new Walking([])
    aim(w, [x,z], p)
    w.yaw += Math.PI
    assert.equal(nearDiscovery(s,w,true,id), undefined)
    assert.equal(pickDiscovery(w,s,basis(w.yaw,w.pitch),true), undefined)
    aim(w, [x + 2*(x-p[0]), z + 2*(z-p[2])], p)
    assert.equal(nearDiscovery(s,w,true,id), undefined)
    if (!flat) {
      aim(w, [p[0]-Math.sin(yaw),p[2]-Math.cos(yaw)], p)
      assert.equal(nearDiscovery(s,w,true,id), undefined)
      assert.equal(pickDiscovery(w,s,basis(w.yaw,w.pitch),true), undefined)
    }
  }
})

test('the source stations stay accessible with or without a loose copy', () => {
  const s = newIncident(41)
  const w = new Walking([])
  for (const id of hiddenFiles) {
    aim(w,approach(id),stations[id].p)
    assert.equal(nearDiscovery(s,w,true), undefined)
    assert.equal(inReach(s,w,false), id)
    pickup(s,id)
    assert.equal(inReach(s,w,false), id)
  }
})

test('each readable object has a physical face at the interaction point and a separate index range', () => {
  const {vertices,indices,pieces} = recordMesh()
  assert.ok(vertices.every(Number.isFinite))
  assert.ok(vertices.length/recordStride < 65536)
  assert.deepEqual(pieces.map(part=>part.id), readables)
  let end = 0
  for (const {first,count,id} of pieces) {
    const {p,flat} = props[id]
    assert.equal(first,end)
    assert.equal(count%3,0)
    end += count
    let minY = Infinity, ink = Infinity
    for (const i of indices.subarray(first,end)) {
      const at = i*recordStride
      assert.ok(at+recordStride<=vertices.length)
      minY = Math.min(minY,vertices[at+1])
      if (vertices[at+12]>0)
        ink = Math.min(ink, Math.hypot(vertices[at]-p[0],vertices[at+1]-p[1],vertices[at+2]-p[2]))
    }
    assert.ok(ink<.014,id)
    if (flat) assert.ok(Math.abs(minY-.9015)<.0001,id+' sits on the worktop')
  }
  assert.equal(end,indices.length)
})
