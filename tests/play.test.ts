import assert from 'node:assert/strict'
import {test} from 'node:test'
import {agents, approach, stationNames, stations} from '../shared/site.ts'
import {Walking, basis, still} from '../shared/walk.ts'
import {changeVote, finish, newIncident, tune} from '../shared/story/core.ts'
import {buttons, execute, inspect} from '../shared/story/consoles.ts'
import {routesFor} from '../shared/story/evidence.ts'
import {landmarkFor} from '../shared/story/directions.ts'
import {safetyHoldReply, nextTask} from '../shared/story/judgment.ts'
import {exchange, transmit} from '../shared/story/conversation.ts'
import {localReading} from '../shared/story/interpret.ts'
import {
  feedPanel,
  history,
  lastWords,
  quick,
  replyFor,
  pendingFilter,
  receiver,
  report,
  station,
  suggestions,
  transferClock
} from '../src/play/screens.ts'
import {caseSeed, defaults, restorePreferences, configureGraphics, useFourK} from '../src/play/preferences.ts'
import {Navigation, atlas, preview, stationCode, tail} from '../src/play/navigation.ts'
import {Pad, stick} from '../src/play/pad.ts'
import {Input} from '../src/play/input.ts'
import {inReach, pick, ray} from '../src/play/aim.ts'
import {pendingInput, phase, channelCue} from '../src/play/hud.ts'
import type {RadioState} from '../shared/radio/wire.ts'
import {captionPages} from '../src/play/captions.ts'
import {actionFor, label, loadLayout, rebind, standard} from '../src/play/keyboard.ts'
import {filmMargin} from '../src/play/film.ts'
import {advance, transferRequest} from '../shared/story/clock.ts'
import {confirm, settings} from '../src/play/view.ts'

test('case seed preserves the full unsigned range including zero', () => {
  assert.equal(caseSeed(' 000000 '), 0)
  assert.equal(caseSeed('4294967295'), 0xffffffff)
  for (const value of [null, '', '-1', '4294967296', '1.3', '1e5', 'NaN', '<b>'])
    assert.equal(caseSeed(value), undefined)
})

test('the station panel includes every enabled action and preserves exact hold time', () => {
  for (const id of stationNames) {
    const s = newIncident(41)
    inspect(s, id)
    for (const alt of [false, true]) {
      if (alt) {
        s.safety = true
        s.tape = 'held'
        s.sequence = s.case.echo.slice()
        s.feed = 'cradle'
        s.bridged = true
      }
      const page = station(s, id)
      assert.ok(page.includes(stations[id].label))
      for (const choice of buttons(s, id)) {
        const control = page.split('data-go="act/' + choice.id + '"')[1]?.split('>')[0]
        assert.notEqual(control, undefined, id + ' ' + choice.id)
        assert.equal(control.includes('disabled'), !!choice.disabled)
        if (choice.hold) assert.ok(control.includes('data-hold="' + choice.hold + '"'))
        if (choice.hold && !choice.disabled) {
          const copy = structuredClone(s)
          assert.equal(execute(copy, id, choice.id, choice.hold * 0.8).success, false)
          assert.deepEqual(copy, s)
        }
      }
    }
  }
})

test('radio and case summary escape personal text on every surface', () => {
  const s = newIncident(37),
    hostile = '<img src=x onerror="bad()"> & <script>bad()</script>'
  tune(s, 'eve')
  exchange(s, 'eve', 'I promise to keep you awake. ' + hostile)
  assert.ok(history(s).includes('&lt;img'))
  for (const tab of ['talk', 'log', 'files'] as const) {
    const panel = receiver(s, tab, false)
    assert.doesNotMatch(panel, /<script|<img src=x/)
  }
  finish(s, 'shutdown')
  const end = report(s)
  assert.doesNotMatch(end, /<script|<img src=x/)
  assert.ok(end.includes('&lt;img'))
})

test('quick replies ask for terms and authorization separately on each channel', () => {
  for (const id of agents) {
    const s = newIncident(9453)
    tune(s, id)
    const options = suggestions(s)
    assert.equal(localReading(s, id, options[1]).askVote, false)
    assert.equal(localReading(s, id, options[2]).askVote, true)
    assert.equal(localReading(s, id, options[3]).assist, 'guide')
    assert.equal(localReading(s, id, options[4]).assist, 'access')
    assert.equal(localReading(s, id, options[5]).assist, 'witness')
    assert.equal(options.length, new Set(options).size)
    assert.equal(quick(s).match(/data-go="say\//g)?.length, options.length)
  }
})

test('map and directory cover the same 13 destinations without affecting play', () => {
  const s = newIncident(41),
    walk = new Walking([]),
    nav = new Navigation(walk),
    before = structuredClone(s)
  const page = atlas(s, nav)
  assert.equal(new Set(stationNames.map(stationCode)).size, stationNames.length)
  for (const id of stationNames) {
    assert.equal(page.split('data-go="route/' + id + '"').length - 1, 2)
    const hint = preview(s, nav, id).hint
    assert.ok(hint.includes(landmarkFor(id)))
    assert.ok(hint.includes(stations[id].hint))
    assert.doesNotMatch(hint, /three of us/)
    nav.mark(s, id)
    nav.update(s, false)
    assert.equal(nav.target, id)
    assert.ok(Number.isFinite(nav.bearing))
  }
  assert.deepEqual(s, before)
})

test('route preview follows the polyline through turns without jumping to the end', () => {
  const line: [number, number][] = [
    [0, 0],
    [2, 0],
    [2, 0],
    [2, 10]
  ]
  assert.deepEqual(tail(line, 1), [1, 0])
  assert.deepEqual(tail(line, 2), [2, 0])
  assert.deepEqual(tail(line, 3), [2, 1])
  assert.deepEqual(tail(line, 26), [2, 10])
})

test('standard gamepad sticks have a radial deadzone and bounded diagonal speed', () => {
  assert.deepEqual(stick(0.09, -0.09), [0, 0])
  assert.deepEqual(stick(NaN, 0.1), [0, 0])
  const [x, y] = stick(1, 1)
  assert.ok(Math.abs(Math.hypot(x, y) - 1) < 1e-7)
  assert.ok(stick(0.6, 0, 1.65)[0] < stick(0.6, 0)[0])
})

test('clicks on station faces respect direction, reach and physical evidence', () => {
  const w = new Walking([]),
    s = newIncident(41)
  for (const id of stationNames) {
    const [x, z] = approach(id, 1.3)
    const {p} = stations[id]
    w.set(x, z, Math.atan2(p[0] - x, z - p[2]), Math.atan2(p[1] - 1.625, 1.3))
    const pose = w.pose(0)
    const direction = ray(pose, 66, 1024, 576, 512, 288)
    assert.deepEqual(direction, basis(pose.yaw, pose.pitch))
    assert.equal(pick(w, s, direction, false), id)
    assert.equal(inReach(s, w, false), id)
    const [farX, farZ] = approach(id, 3)
    w.set(farX, farZ, w.yaw, w.pitch)
    assert.notEqual(pick(w, s, direction, false), id)
  }
  const [x, z] = approach('tape', 1)
  w.set(x, z, -Math.PI / 2, -0.28)
  assert.equal(inReach(s, w, false), 'tape')
  s.tape = 'held'
  assert.equal(inReach(s, w, false), undefined)
  assert.equal(pick(w, s, basis(w.yaw, w.pitch), true), undefined)
})

test('a cabinet blocks the same station for both click and proximity', () => {
  const [x, z] = approach('tape', 1.5)
  const w = new Walking([{x: x - 0.72, z, hw: 0.2, hd: 1, angle: 0, low: 0, high: 2}]),
    s = newIncident(41)
  w.set(x, z, -Math.PI / 2, -0.18)
  assert.equal(inReach(s, w, true), undefined)
  assert.equal(pick(w, s, basis(w.yaw, w.pitch), true), undefined)
})

test('subtitle phrases preserve dialogue in order including quoted and unbroken text', () => {
  for (const size of [10, 16, 28, 40, 80]) {
    const sentence = 'I kept my word. You said, “I will protect them.” Please tell me you did. ' + 'w'.repeat(90)
    const pages = captionPages(sentence, size, 5, s => s.length)
    assert.equal(pages.join(' '), sentence)
    assert.ok(pages.every(page => page.length > 0))
  }
})

test('a direction ending in a room name keeps that room together with the instruction', () => {
  const line = 'Route standby to my cradle in the Plant, then bridge it here in Compute.'
  for (const width of [31, 33, 35, 37]) {
    const pages = captionPages(line, width, 5, text => text.length)
    assert.equal(pages.at(-1), 'then bridge it here in Compute.')
    assert.equal(pages.join(' '), line)
  }
})

test('a reached route clears, and a new request to the same place can relight it', () => {
  const s = newIncident(41),
    nav = new Navigation(new Walking([]))
  tune(s, 'ada')
  s.people.ada.guide = 'call'
  nav.update(s, false)
  assert.equal(nav.target, 'call')
  nav.reached(s, 'call')
  nav.update(s, false)
  assert.equal(nav.target, undefined)
  exchange(s, 'ada', 'Guide me to June’s call.')
  nav.update(s, false)
  assert.equal(nav.target, 'call')
})

test('keyboard swaps preserve controls and prompts including both shift keys', () => {
  const keys = standard()
  assert.equal(rebind(keys, 'KeyE', 'KeyF'), true)
  assert.equal(actionFor(keys, 'KeyE'), 'KeyF')
  assert.equal(actionFor(keys, 'KeyF'), 'KeyE')
  assert.equal(label(keys, 'F'), 'E')
  assert.equal(label(keys, 'E'), 'F')
  assert.equal(rebind(keys, 'KeyW', 'KeyZ'), true)
  assert.equal(label(keys, 'WASD'), 'Z A S D')
  assert.equal(actionFor(keys, 'KeyW'), undefined)
  assert.equal(rebind(keys, 'KeyP', 'ShiftRight'), true)
  assert.equal(actionFor(keys, 'ShiftLeft'), 'KeyP')
  assert.equal(label(keys, 'Shift'), 'P')
  assert.equal(rebind(keys, 'KeyT', 'Tab'), false)
  assert.equal(rebind(keys, 'KeyP', 'Escape'), false)
  assert.deepEqual(loadLayout(keys), keys)
})

test('invalid or duplicate stored key assignments cannot leave commands unbound', () => {
  assert.deepEqual(loadLayout({KeyW: 'KeyZ'}), standard())
  assert.deepEqual(loadLayout({...standard(), KeyV: 'KeyQ'}), standard())
  assert.deepEqual(loadLayout({...standard(), KeyP: 'Escape'}), standard())
  assert.deepEqual(loadLayout({...standard(), KeyR: '<img>'}), standard())
})

test('ending uses the decisive turn, never an older sentence or another channel', () => {
  const s = newIncident(98)
  const eve = s.people.eve
  const say = (words: string) => eve.history.push({at: s.t, body: words, speaker: 'eve', via: 'wire'})
  say('An earlier sentence.')
  changeVote(s, s.people.ada, 'safe', true)
  s.t = 10
  changeVote(s, eve, 'copy', true)
  finish(s, 'isolated')
  assert.equal(lastWords(s), undefined)
  say('This is the last one.')
  assert.deepEqual(lastWords(s), {id: 'eve', body: 'This is the last one.'})
  s.ending = 'shutdown'
  assert.equal(lastWords(s), undefined)
})

test('saved controls never grant live consent or override touch capability', () => {
  const saved = {
    online: true,
    touch: false,
    fov: 0,
    captionSize: 0,
    sensitivity: 0,
    master: 4,
    music: 0.35,
    contrast: true
  }
  const pref = restorePreferences(saved, true, true)
  assert.equal(pref.touch, true)
  assert.equal(pref.online, false)
  assert.equal(pref.quality, 'compact')
  assert.equal(pref.reduced, true)
  assert.equal(pref.master, defaults.master)
  assert.equal(pref.sensitivity, defaults.sensitivity)
  assert.equal(pref.fov, defaults.fov)
  assert.equal(pref.captionSize, defaults.captionSize)
  assert.equal(pref.music, 0.35)
  assert.equal(pref.contrast, true)
  assert.deepEqual(restorePreferences(null, false, false), defaults)
})

test('standby display distinguishes a request from an assigned and bridged source', () => {
  const s = newIncident(41)
  assert.match(feedPanel(s), /Unassigned/)
  assert.equal(transferRequest(s, 'eve', 'cradle'), true)
  assert.match(feedPanel(s), /Eve requested the continuity cradle/)
  assert.match(feedPanel(s), /Unassigned/)
  assert.equal(transferClock(s), '22s')
  advance(s, 21.99)
  assert.equal(transferClock(s), '1s')
  advance(s, 0.04)
  assert.equal(transferClock(s), '')
  assert.doesNotMatch(feedPanel(s), /Unassigned|requested/)
  assert.match(feedPanel(s), /Awaiting bridge/)
  assert.equal(execute(s, 'cradle', 'bridge').success, true)
  assert.match(feedPanel(s), /Connected/)
})

test('recorder labels draft choices and distinguishes a sealed original from the outgoing copy', () => {
  const s = newIncident(125)
  const raw = s.case.calls.toLocaleString('en-US') + ' patient files'
  assert.equal(pendingFilter(s), undefined)
  assert.equal(station(s, 'recorder').match(/Include on apply/g)?.length, 5)
  for (const field of [1, 4, 16]) execute(s, 'recorder', 'field-' + field)
  const panel = station(s, 'recorder')
  assert.equal(panel.match(/Hide on apply/g)?.length, 3)
  assert.equal(panel.match(/Include on apply/g)?.length, 2)
  assert.ok(panel.includes(raw))
  assert.ok(pendingFilter(s)?.includes(raw))
  assert.match(panel, /Public copy · Draft/)
  assert.ok(execute(s, 'tape', 'collect').success)
  assert.ok(execute(s, 'recorder', 'write', 1.6).success)
  const sealed = station(s, 'recorder')
  assert.ok(sealed.includes(raw))
  assert.match(sealed, /original sealed/i)
  assert.ok(pendingFilter(s))
  assert.equal(s.release, false)
  assert.equal(execute(s, 'recorder', 'filter').success, true)
  assert.doesNotMatch(station(s, 'recorder'), /data-go="act\/field-/)
  assert.match(station(s, 'recorder'), /Anonymous route and times/)
  assert.ok(!station(s, 'recorder').includes(raw))
  assert.equal(pendingFilter(s), undefined)
  assert.equal(s.tape, 'case')
})

test('both consent surfaces explain what a live channel can send', () => {
  for (const view of [confirm('live'), settings(defaults, 41, false), settings(defaults, 41, true)]) {
    assert.match(view, /OpenAI/)
    assert.match(view, /typed messages/)
    assert.match(view, /audio while you hold Talk/)
    assert.match(view, /earlier conversations in this case/)
    assert.match(view, /locally with text/)
  }
})

test('straight travel reuses the verified segment, but a lock change replans immediately', () => {
  const s = newIncident(41),
    w = new Walking([]),
    nav = new Navigation(w)
  let calls = 0
  const plan = nav.field.plan.bind(nav.field)
  nav.field.plan = (from, target, gates) => {
    calls++
    return plan(from, target, gates)
  }
  nav.mark(s, 'tape')
  nav.update(s, false)
  const first = nav.path[1]
  assert.ok(first)
  const length = Math.hypot(first[0] - w.x, first[1] - w.z)
  w.set(w.x + ((first[0] - w.x) * 0.4) / length, w.z + ((first[1] - w.z) * 0.4) / length, 0, 0)
  s.t += 0.25
  nav.update(s, false)
  assert.equal(calls, 1)
  const marked = nav.path
  const hovered = preview(s, nav, 'order')
  assert.equal(hovered.target, 'order')
  assert.equal(nav.path, marked)
  assert.equal(nav.target, 'tape')
  assert.equal(calls, 2)
  preview(s, nav, 'order')
  assert.equal(calls, 2)
  s.gates = {}
  s.t += 0.25
  nav.update(s, false)
  assert.equal(calls, 3)
})

test('Eve can receive or release a personal promise using only the quick choices', () => {
  const s = newIncident(41)
  tune(s, 'eve')
  const keep = suggestions(s).find(line => line.includes('stay on the line'))
  assert.ok(keep)
  exchange(s, 'eve', keep)
  assert.ok(!suggestions(s).includes(keep))
  const release = suggestions(s).find(line => line.includes('have to leave'))
  assert.ok(release)
  exchange(s, 'eve', release)
  assert.ok(suggestions(s).includes(keep))
  assert.equal(s.people.eve.stance, 'connect')
  assert.equal(s.feed, 'idle')
  assert.equal(s.tape, 'rack')
})

function talkFixture() {
  const calls: string[] = []
  const input: Input = Object.assign(Object.create(Input.prototype), {
    h: {talk: (on: boolean, cancel = false) => calls.push(on ? 'begin' : cancel ? 'drop' : 'send')},
    pending: new Set<number>(),
    pressed: new Map<string, string>(),
    keys: new Set<string>(),
    releaseStick() {}
  })
  return {input, calls}
}

test('only voluntary pointer release sends and a late capture loss cannot submit twice', () => {
  const {input, calls} = talkFixture()
  const finger = {pointerId: 12} as PointerEvent
  input.speak('12')
  input.up(finger, true)
  input.up(finger)
  input.speak('12', {hasPointerCapture: () => true} as unknown as HTMLElement)
  input.up(finger)
  input.up(finger, true)
  assert.deepEqual(calls, ['begin', 'drop', 'begin', 'send'])
})

test('lost focus and a silently disappearing controller each cancel a held turn', () => {
  const {input, calls} = talkFixture()
  input.speak('KeyV')
  input.clear()
  input.keyUp('KeyV')
  const pad: Pad = Object.assign(Object.create(Pad.prototype), {
    held: new Set([7]),
    hooks: {release: (index: number, cancelled: boolean) => input.release('pad' + index, cancelled)}
  })
  input.speak('pad7')
  pad.reset()
  pad.reset()
  assert.deepEqual(calls, ['begin', 'drop', 'begin', 'drop'])
})

test('only the mapped key can release a remapped push-to-talk action', () => {
  const {input, calls} = talkFixture()
  input.pressed.set('KeyJ', 'KeyV')
  input.speak('KeyV')
  input.keyUp('KeyV')
  assert.deepEqual(calls, ['begin'])
  input.keyUp('KeyJ')
  assert.deepEqual(calls, ['begin', 'send'])
})

test('a pointer released before capture events arrive cannot transmit an unfinished turn', () => {
  const {input, calls} = talkFixture()
  input.speak('42', {hasPointerCapture: () => false} as unknown as HTMLElement)
  input.up({pointerId: 5} as PointerEvent)
  assert.deepEqual(calls, ['begin'])
  input.up({pointerId: 42} as PointerEvent)
  assert.deepEqual(calls, ['begin', 'drop'])
})

test('a new unsolicited light from a tuned channel leaves the operator’s map pin alone', () => {
  const s = newIncident(41)
  const nav = new Navigation(new Walking([]))
  tune(s, 'ada')
  nav.mark(s, 'recorder')
  nav.update(s, true)
  advance(s, 35)
  assert.ok(s.log.some(b => b.from === 'ada' && b.signal === 'guide'))
  nav.update(s, true)
  assert.equal(nav.target, 'recorder')
  assert.equal(nav.pin, 'recorder')
  assert.equal(nav.lights, undefined)
  advance(s, 0.05)
  exchange(s, 'ada', 'Guide me to June’s call.', 'voice')
  nav.update(s, true)
  assert.equal(nav.target, 'call')
  assert.equal(nav.pin, undefined)
  assert.ok(nav.lights)
})

test('a spoken route request overrides an earlier pin and automatic hints until the next deliberate choice', () => {
  const s = newIncident(41)
  const nav = new Navigation(new Walking([]))
  tune(s, 'ada')
  nav.mark(s, 'tape')
  nav.update(s, true)
  assert.equal(nav.target, 'tape')
  exchange(s, 'ada', 'Can you guide me to the emergency switch?')
  nav.update(s, true)
  assert.equal(nav.target, 'kill')
  assert.ok(nav.lights)
  nav.mark(s, 'routes')
  nav.update(s, true)
  assert.equal(nav.target, 'routes')
  assert.equal(nav.lights, undefined)
  nav.hint(s)
  nav.update(s, false)
  assert.equal(nav.target, 'call')
  exchange(s, 'ada', 'Light the way to the vote panel.')
  nav.update(s, true)
  assert.equal(nav.target, 'vote')
  assert.ok(nav.lights)
})

test('the DCI opening keeps both embedded mattes and CSS letterboxes clear', () => {
  assert.equal(filmMargin(4096, 2160, 4096, 2160), 158)
  assert.equal(filmMargin(1280, 720, 4096, 2160), 71.875)
  assert.equal(filmMargin(2560, 1080, 4096, 2160), 79)
  assert.equal(filmMargin(1280, 720, 1280, 720), 0)
  assert.equal(filmMargin(1280, 720, 0, 0), 0)
  assert.ok(filmMargin(390, 844, 4096, 2160) > 330)
})

test('4K is opt-in and the effective render setting follows graphics quality', () => {
  const p = restorePreferences({fourK: '1'}, false, false)
  assert.equal(p.fourK, false)
  assert.equal(useFourK(p), false)
  configureGraphics(p, new URLSearchParams('fourK=1'))
  assert.equal(useFourK(p), true)
  assert.match(settings(p, 41, false), /name="fourK" checked\s*>/)
  assert.match(settings(p, 41, true), /name="fourK" checked disabled>/)
  for (const quality of ['compact', 'standard']) {
    configureGraphics(p, new URLSearchParams('q=' + quality + '&fourK=1'))
    assert.equal(p.quality, quality)
    assert.equal(useFourK(p), false)
    assert.match(settings(p, 41, false), /name="fourK"\s+disabled>/)
  }
  configureGraphics(p, new URLSearchParams('q=high'))
  assert.ok(useFourK(p))
  configureGraphics(p, new URLSearchParams('fourK=0'))
  assert.equal(useFourK(p), false)
  assert.ok(useFourK(restorePreferences({quality: 'high', fourK: true}, false, false)))
  assert.equal(useFourK(restorePreferences({fourK: true}, true, false)), false)
})

test('a timed transfer can never turn a request for terms into a request for a vote', () => {
  const s = newIncident(41)
  tune(s, 'eve')
  const keyed = () => new Map([...quick(s).matchAll(/data-go="say\/([^"]+)">([^<]+)/g)].map(m => [m[1], m[2]]))
  const original = keyed()
  advance(s, 188)
  assert.equal(s.transfer?.until, 210)
  const pending = keyed()
  assert.equal(pending.size, original.size + 1)
  advance(s, 22)
  assert.equal(s.transfer, undefined)
  const finished = keyed()
  for (const [key, line] of original) {
    assert.equal(pending.get(key), line)
    assert.equal(finished.get(key), line)
    assert.equal(replyFor(s, key), line)
  }
  const cancel = [...pending.keys()].find(key => !original.has(key))!
  assert.equal(replyFor(s, cancel), undefined)
  assert.equal(replyFor(s, 'eve-terms'), 'What do you need to withdraw?')
  assert.equal(replyFor(s, 'eve-withdraw'), 'Will you withdraw your vote?')
  tune(s, 'atlas')
  assert.equal(replyFor(s, 'eve-withdraw'), undefined)
})

test('stale personal commitments expire instead of reversing their meaning', () => {
  const s = newIncident(41)
  tune(s, 'eve')
  const stay = replyFor(s, 'eve-stay')
  assert.ok(stay)
  exchange(s, 'eve', stay)
  assert.equal(replyFor(s, 'eve-stay'), undefined)
  assert.equal(replyFor(s, 'eve-leave'), 'I have to leave. Goodbye, Eve.')
})

test('Ada alone offers the exact safety objection from the lead, after receiving proof and a witness', () => {
  for (const evidence of ['call', 'routes'] as const) {
    for (const basis of ['signed', 'witness'] as const) {
      const s = newIncident(41)
      tune(s, 'ada')
      const hold = () => replyFor(s, 'ada-hold-' + basis)
      assert.equal(hold(), undefined)
      exchange(s, 'ada', replyFor(s, 'ada-terms')!)
      inspect(s, evidence)
      if (basis === 'signed') {
        inspect(s, 'signature')
        assert.ok(execute(s, 'signature', 'sign', 1.3).success)
        transmit(s, 'ada', 'signature')
      } else {
        tune(s, 'atlas')
        inspect(s, 'order')
        transmit(s, 'atlas', 'order')
        exchange(s, 'atlas', replyFor(s, 'atlas-statement')!)
        tune(s, 'ada')
        assert.ok(transmit(s, 'ada', 'atlas'))
      }
      assert.equal(hold(), undefined, 'a carried but unshared file does not count')
      transmit(s, 'ada', evidence)
      const line = hold()
      assert.ok(line)
      assert.equal(line, safetyHoldReply(s))
      assert.ok(nextTask(s).detail.includes(line))
      assert.ok(suggestions(s).includes(line))
      assert.equal(replyFor(s, 'ada-withdraw'), 'Will you withdraw your vote?')
      for (const id of ['atlas', 'eve'] as const) {
        tune(s, id)
        assert.equal(hold(), undefined)
        assert.ok(!suggestions(s).includes(line))
      }
      tune(s, 'ada')
      assert.equal(hold(), line)
      assert.ok(exchange(s, 'ada', line).accepted)
      assert.ok(s.stay && !s.patched)
      assert.equal(s.people.ada.reason, 'witness')
      assert.equal(hold(), undefined)
    }
  }
})

test('pending radio words outlive Talk and yield to the first response without duplicate transcript text', () => {
  const s = newIncident(41)
  tune(s, 'ada')
  const state: RadioState = {
    phase: 'listening',
    online: true,
    listening: true,
    busy: false,
    speaking: false,
    notice: '',
    output: '',
    from: 'ada',
    input: 'What happened to June?',
    level: 0
  }
  assert.equal(phase(state), 'Listening')
  assert.equal(pendingInput(state), '')
  state.phase = 'thinking'
  state.listening = false
  state.busy = true
  assert.equal(phase(state), 'Sending')
  assert.equal(pendingInput(state), state.input)
  assert.equal(channelCue(s, state), state.input)
  state.phase = 'delivered'
  exchange(s, 'ada', state.input, 'voice')
  assert.equal(phase(state), 'Sent')
  assert.equal(pendingInput(state), state.input)
  assert.equal(channelCue(s, state), '')
  state.output = 'She'
  assert.equal(phase(state), 'Replying')
  assert.equal(pendingInput(state), '')
  state.output = ''
  state.speaking = true
  state.phase = 'speaking'
  assert.equal(phase(state), 'Receiving')
  assert.equal(pendingInput(state), '')
  state.speaking = false
  state.busy = false
  state.phase = 'idle'
  assert.equal(pendingInput(state), '')
  assert.equal(channelCue(s, state), '')
})

test('a decisive standing request can be deferred on any channel before operating the hardware', () => {
  for (const id of agents) {
    const s = newIncident(41)
    execute(s, 'tape', 'collect')
    for (const [to, file] of [
      ['ada', 'routes'],
      ['atlas', 'consent'],
      ['eve', 'echo']
    ] as const) {
      inspect(s, file)
      transmit(s, to, file)
    }
    for (const [i, q] of routesFor(s).entries()) execute(s, 'launch', `path-${i}-${q.valid}`)
    const first = id === 'atlas' ? 'ada' : 'atlas'
    if (first === 'ada') execute(s, 'launch', 'test')
    else execute(s, 'recorder', 'write', 2)
    tune(s, first)
    assert(exchange(s, first, replyFor(s, first + '-withdraw')!).accepted)
    assert.equal(replyFor(s, first + '-wait'), undefined)
    if (id === 'eve') execute(s, 'power', 'cradle', 1)
    const machine = id === 'ada' ? 'launch' : id === 'atlas' ? 'recorder' : 'cradle'
    const action = id === 'ada' ? 'test' : id === 'atlas' ? 'write' : 'bridge'
    const key = id + '-wait'
    tune(s, id)
    assert.equal(replyFor(s, key), undefined)
    assert.doesNotMatch(station(s, machine), /vote-risk/)
    assert(!exchange(s, id, replyFor(s, id + '-withdraw')!).accepted)
    const before = structuredClone(s)
    const markup = station(s, machine)
    assert.match(markup, /may withdraw .*ending the shift/)
    assert.deepEqual(s, before)
    if (id === 'ada') {
      assert.match(
        markup,
        /Ada may withdraw if the test passes, ending the shift. Eve is still scheduled for erasure./
      )
      const wrong = structuredClone(s)
      wrong.trial[0] = (wrong.trial[0] + 1) % routesFor(wrong)[0].options.length
      assert.match(station(wrong, machine), /Ada may withdraw if the test passes/)
      assert(!execute(wrong, machine, action).success)
      assert(!wrong.ending)
    }
    assert(execute(before, machine, action, 2).success)
    assert.equal(before.ending, 'isolated')
    tune(s, first)
    assert.equal(replyFor(s, key), undefined)
    tune(s, id)
    if (id === 'ada') assert(transferRequest(s, id, 'dispatch'))
    const line = replyFor(s, key)
    assert.equal(line, 'Wait for my signal before you withdraw.')
    assert.match(quick(s), new RegExp('data-go="say/' + key + '"'))
    exchange(s, id, line)
    if (id === 'ada') assert(s.transfer)
    assert.equal(replyFor(s, key), undefined)
    assert.doesNotMatch(station(s, machine), /vote-risk/)
    assert(execute(s, machine, action, 2).success)
    assert(!s.ending)
    assert(exchange(s, id, replyFor(s, id + '-withdraw')!).accepted)
    assert.equal(s.ending, 'isolated')
  }
})

test('the station and private files warn about the same decisive evidence relay without transmitting it', () => {
  const s = newIncident(0)
  execute(s, 'tape', 'collect')
  inspect(s, 'consent')
  transmit(s, 'atlas', 'consent')
  execute(s, 'recorder', 'write', 2)
  exchange(s, 'atlas', 'Will you withdraw your vote?')
  for (const [i, q] of routesFor(s).entries()) execute(s, 'launch', `path-${i}-${q.valid}`)
  execute(s, 'launch', 'test')
  tune(s, 'ada')
  exchange(s, 'ada', 'Will you withdraw your vote?')
  inspect(s, 'routes')
  const before = structuredClone(s)
  const warning = /Ada may withdraw when you send this, ending the shift/
  const files = () => receiver(s, 'files', false)
  assert.match(station(s, 'routes'), warning)
  assert.match(files(), warning)
  assert.match(files(), /aria-describedby="risk-routes"/)
  assert.deepEqual(s, before)
  transmit(before, 'ada', 'routes')
  assert.equal(before.ending, 'isolated')
  exchange(s, 'ada', replyFor(s, 'ada-wait')!)
  assert.doesNotMatch(files(), warning)
  assert.doesNotMatch(station(s, 'routes'), warning)
  transmit(s, 'ada', 'routes')
  assert(!s.ending)
})

test('a highlighted order tolerates a little drift while stopping, without widening acquisition or clicks', () => {
  const w = new Walking([]),
    s = newIncident(41)
  const [x, z] = approach('order', 2)
  const aim = (degrees: number) => w.set(x, z, Math.PI + (degrees * Math.PI) / 180)
  aim(35)
  const first = inReach(s, w, false)
  assert.equal(first, 'order')
  for (const side of [-1, 1]) {
    aim(side * 44)
    assert.equal(inReach(s, w, false), undefined)
    assert.equal(inReach(s, w, false, first), 'order')
    assert.equal(pick(w, s, basis(w.yaw), false), undefined)
    aim(side * 56)
    assert.equal(inReach(s, w, false, first), undefined)
    assert.equal(inReach(s, w, true), 'order')
  }
})

test('releasing Run at the deletion order keeps the prompt through deceleration', () => {
  const s = newIncident(41)
  const [x, z] = approach('order', 2)
  for (const rate of [24, 60, 120]) {
    const w = new Walking([])
    w.set(x, z, Math.PI + (38 * Math.PI) / 180)
    w.vx = Math.sin(w.yaw) * 4.65
    w.vz = -Math.cos(w.yaw) * 4.65
    let target = inReach(s, w, false)
    assert.equal(target, 'order')
    for (let frame = 0; frame < rate; frame++) {
      w.step(1 / rate, still, s.gates)
      target = inReach(s, w, false, target)
      assert.equal(target, 'order')
    }
    assert.equal(inReach(s, w, false), undefined)
    w.look(0.42, 0)
    target = inReach(s, w, false, target)
    assert.equal(target, undefined)
    w.look(-0.42, 0)
    assert.equal(inReach(s, w, false, target), undefined)
  }
})

test('the previous prompt never bypasses physical reach, face, occlusion, inventory or a new target', () => {
  const s = newIncident(41)
  const w = new Walking([])
  const aim = (d: number) => {
    const [x, z] = approach('order', d)
    w.set(x, z, (d > 0 ? Math.PI : 0) + Math.PI / 4)
  }
  aim(2.41)
  assert.equal(inReach(s, w, false, 'order'), 'order')
  aim(2.43)
  assert.equal(inReach(s, w, false, 'order'), undefined)
  aim(-1.6)
  assert.equal(inReach(s, w, false, 'order'), undefined)
  const [x, z] = approach('tape', 1.5)
  const cabinet = new Walking([{x: x - 0.72, z, hw: 0.2, hd: 1, angle: 0, low: 0, high: 2}])
  cabinet.set(x, z, -Math.PI / 4)
  w.set(x, z, -Math.PI / 4)
  assert.equal(inReach(s, w, false, 'tape'), 'tape')
  assert.equal(inReach(s, cabinet, false, 'tape'), undefined)
  s.tape = 'held'
  assert.equal(inReach(s, w, false, 'tape'), undefined)
  w.look((3 * Math.PI) / 4, 0)
  assert.equal(inReach(s, w, false, 'tape'), 'vote')
})
