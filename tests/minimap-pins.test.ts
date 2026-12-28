import assert from 'node:assert/strict'
import {test} from 'node:test'
import {clueApproach, hiddenFiles} from '../shared/discoveries.ts'
import {spawn} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {heading} from '../shared/walk.ts'
import {clueTarget, mapNode} from '../src/play/map-targets.ts'
import {minimapPins} from '../src/play/minimap.ts'

test('volunteered clues stay visible even when no route is selected', () => {
  const s = newIncident(41)
  s.people.ada.cluePin = 'call'
  s.people.atlas.cluePin = 'order'
  s.people.eve.cluePin = 'echo'
  const pins = minimapPins(s, spawn)
  assert.deepEqual(pins.map(p => [p.owner, p.id, p.edge]), [
    ['ada', 'clue-call', false], ['atlas', 'clue-order', true], ['eve', 'clue-echo', true]
  ])
  for (const pin of pins) {
    const {p} = mapNode(pin.id)
    assert.equal(pin.bearing, heading(p[0] - spawn.x, p[2] - spawn.z))
    assert(Math.hypot(pin.x, pin.z) + (pin.edge ? 2.7 : 1.4) < 14)
  }
})

test('the active clue stays clear of the player portrait and heading at every pickup point', () => {
  const s = newIncident(41)
  for (const file of hiddenFiles) {
    s.people.ada.cluePin = file
    const id = clueTarget(file)
    const [x, z] = clueApproach[file]
    const pins = minimapPins(s, {x, z}, id)
    assert.equal(pins.length, 1)
    assert.equal(pins[0].owner, 'ada')
    assert.equal(pins[0].edge, false)
    assert(Math.hypot(pins[0].x, pins[0].z) > 1.9 + 1.3)
    const {p} = mapNode(id)
    const expected = heading(p[0] - x, p[2] - z)
    assert(Math.abs(heading(pins[0].x, pins[0].z) - expected) < 1e-6)
  }
})

test('an active route keeps its bearing among distant clues and requested station pins', () => {
  const s = newIncident(41)
  s.people.ada.cluePin = 'routes'
  s.people.atlas.cluePin = 'consent'
  s.people.eve.cluePin = 'echo'
  s.people.ada.mark = 'launch'
  s.people.atlas.mark = 'echo'
  s.people.eve.mark = 'cradle'
  for (const w of [spawn, {x: -4, z: 21}, {x: 0, z: -22}, {x: 19, z: 8}]) {
    const pins = minimapPins(s, w, 'kill')
    assert.equal(pins.length, 7)
    const {p} = mapNode('kill')
    assert.equal(pins[0].id, 'kill')
    assert(Math.abs(heading(pins[0].x, pins[0].z) - heading(p[0] - w.x, p[2] - w.z)) < 1e-6)
    for (const [i, pin] of pins.entries()) {
      for (const other of pins.slice(i + 1)) {
        assert(Math.hypot(other.x - pin.x, other.z - pin.z) >= 2.9)
      }
    }
  }
})

test('a shared station draws once and collected items disappear from the minimap', () => {
  const s = newIncident(41)
  s.people.ada.mark = 'power'
  s.people.atlas.mark = 'power'
  s.people.ada.cluePin = 'call'
  s.people.eve.mark = 'tape'
  s.inventory.push('call')
  s.tape = 'held'
  const pins = minimapPins(s, spawn, 'power')
  assert.deepEqual(pins.map(p => p.id), ['power'])
})
