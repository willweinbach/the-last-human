import assert from 'node:assert/strict'
import {test} from 'node:test'
import {clueApproach} from '../shared/discoveries.ts'
import {noteApproach} from '../shared/note-placements.ts'
import {isNote, notes, props, readables} from '../shared/room-notes.ts'
import {agents, stations} from '../shared/site.ts'
import {execute, inspect} from '../shared/story/consoles.ts'
import {transmit} from '../shared/story/conversation.ts'
import {newIncident} from '../shared/story/core.ts'
import {basis, heading, Walking} from '../shared/walk.ts'
import {CloseUp} from '../src/play/close-up.ts'
import {inspection, viewObject} from '../src/play/inspection.ts'
import {standard} from '../src/play/keyboard.ts'
import {currentObjective} from '../src/play/objective.ts'
import {quick, station} from '../src/play/screens.ts'
import {controls} from '../src/play/view.ts'

test('the lens centres every paper and loose clue without cropping or moving the player', () => {
  const w = new Walking([])
  for (const id of readables) {
    const {p, width, height} = props[id]
    const [x, z] = isNote(id) ? noteApproach[id] : clueApproach[id]
    w.set(x, z, heading(p[0] - x, p[2] - z) + .15)
    const original = w.pose(0)
    for (const aspect of [16 / 9, 390 / 844, 844 / 390]) {
      const zoom = CloseUp.pickup(w, id)
      const frame = zoom.frame(original, 66, aspect, 0, true, true)
      assert.ok(frame, id)
      const {pose, fov} = frame
      const eye = [pose.x, pose.y, pose.z]
      const distance = Math.hypot(...p.map((v, i) => v - eye[i]))
      const ray = basis(pose.yaw, pose.pitch)
      assert.ok(p.every((v, i) => Math.abs(eye[i] + distance * ray[i] - v) < 1e-6), id)
      const span = 2 * distance * Math.tan(fov * Math.PI / 360)
      assert.ok(Math.abs(Math.max(height / .84, width / (.92 * aspect)) - span) < 1e-6, id)
      assert.equal(zoom.frame(original, 66, aspect, 0, false, true), undefined)
      assert.deepEqual(w.pose(0), original)
    }
  }
})

test('readable props retain accessible text and a way out, only the pocket recorder plays', () => {
  const s = newIncident(41)
  const before = structuredClone(s)
  for (const id of readables) {
    const view = viewObject(s, id)
    assert.deepEqual(view.match(/data-go="[^"]+"/g), id === 'call'
      ? ['data-go="play-file/call"', 'data-go="close"'] : ['data-go="close"'])
    if (id === 'call') assert.match(view, /data-go="play-file\/call" data-shortcut="E"/)
    assert.match(view, /data-shortcut="E"/)
    assert.match(view, /class="sr" id="object-text"/)
    if (isNote(id)) assert.ok(view.includes(notes[id].title))
    assert.doesNotMatch(view, /<footer|clue-actions|clue-options|station-tools|class="sheet/)
  }
  assert.deepEqual(s, before)
})

test('mounted files offer their primary action directly and keep delivery a separate decision', () => {
  for (const id of ['signature', 'call', 'echo', 'order', 'consent', 'routes'] as const) {
    const s = newIncident(41)
    inspect(s, id)
    const before = structuredClone(s)
    const view = station(s, id)
    assert.ok(view.includes(`data-face="${id}"`))
    const [action, tools] = view.split('<details data-read="tools">')
    assert.doesNotMatch(action, /send-/)
    if (id === 'signature') {
      assert.match(action, /data-go="face\/sign" data-hold="1.25"/)
      assert.match(action, /data-go="act\/sign" data-hold="1.25"/)
      assert.match(action, /Sign as /)
      assert.doesNotMatch(tools, /send-/)
      assert.equal(execute(s, id, 'sign', 1.24).success, false)
      assert.equal(execute(s, id, 'sign', 1.25).success, true)
      const filed = station(s, id)
      assert.doesNotMatch(filed, /data-hold|act\/sign/)
      assert.match(filed, /Read<\/button>/)
      assert.match(filed, /Send to · Operator Affidavit/)
      continue
    }
    assert.match(action, /data-go="face\/use"/)
    const go = id === 'call' ? 'act/play' : id === 'echo' ? 'echo-play' : 'read-station'
    assert.ok(action.includes(`data-go="${go}"`))
    assert.match(tools, /Send to · /)
    assert.equal(tools.match(/data-go="act\/send-/g)?.length, 3)
    assert.deepEqual(s, before)
  }
})

test('the register is private on entry and the same three recipients are available on demand', () => {
  const s = newIncident(41)
  inspect(s, 'consent')
  const before = structuredClone(s)
  const view = station(s, 'consent')
  assert.match(view, /<details data-read="tools">\s*<summary aria-label="Send to · Consent Register"/)
  assert.match(view, /Full text/)
  assert.match(view, /Leave our names out/)
  for (const page of [view, inspection(s, 'consent', true)]) {
    assert.doesNotMatch(page, /See what the families|Apply privacy filter|keep only Time stamps|Read &amp; send|clue-actions/i)
  }
  for (const id of agents) {
    assert.ok(view.includes(`data-go="act/send-${id}"`))
    assert.deepEqual(s.people[id].heard, [])
  }
  assert.deepEqual(s, before)
  assert.ok(transmit(s, 'eve', 'consent'))
  assert.match(station(s, 'consent'), /act\/send-eve"[^>]*disabled/)
  assert.deepEqual(agents.filter(id => s.people[id].heard.includes('consent')), ['eve'])
})

test('the signed insert stays fully in frame even from an oblique approach', () => {
  const w = new Walking([])
  const [x, , z] = stations.consent.p
  w.set(x - .7, z + 1.3, .4)
  const zoom = CloseUp.station(w, 'consent')
  for (const aspect of [390 / 844, 4 / 3, 16 / 9]) {
    const frame = zoom.frame(w.pose(0), 66, aspect, 0, true, true)
    assert.ok(frame)
    const {pose, fov} = frame
    const depth = Math.hypot(pose.y - 1.134, pose.z - z - .026)
    const halfHeight = depth * Math.tan(fov * Math.PI / 360)
    assert.ok(Math.abs(pose.pitch + .653) < 1e-5)
    assert.ok(.304 / 2 < halfHeight)
    assert.ok(Math.abs(x + .012 - pose.x) + .171 / 2 < halfHeight * aspect)
  }
})

test('the guide and quick replies respect a NO vote even when a threat blocks the digit', () => {
  const s = newIncident(41)
  s.active = 'ada'
  s.people.ada.stance = 'withdraw'
  assert.match(currentObjective(s).detail, /Ask for a digit/)
  s.people.ada.threats = 1
  s.safety = true
  assert.match(currentObjective(s).detail, /Ada voted no. Close the switch cover/)
  assert.doesNotMatch(quick(s), /say\/ada-(withdraw|terms|grid)"/)
  const guide = controls(false, standard(), s)
  assert.match(guide, /Change One More Vote/)
  assert.doesNotMatch(guide, /She wants to choose who gets help/)
  s.unlocked = true
  assert.doesNotMatch(controls(false, standard(), s), /enter Ada’s digit/)
})
