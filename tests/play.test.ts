import assert from 'node:assert/strict'
import {test} from 'node:test'
import {agents, approach, stationNames, stations} from '../shared/site.ts'
import {titleCase} from '../shared/title-case.ts'
import {Walking, basis, still} from '../shared/walk.ts'
import {changeVote, finish, newIncident, tune} from '../shared/story/core.ts'
import {buttons, execute, inspect} from '../shared/story/consoles.ts'
import {routesFor} from '../shared/story/evidence.ts'
import {safetyHoldReply, nextTask} from '../shared/story/judgment.ts'
import {exchange, transmit} from '../shared/story/conversation.ts'
import {handoverQuestion, standbyQuestion} from '../shared/story/followup.ts'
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
import {Navigation, atlas, floorPlan, stationCode, tail} from '../src/play/navigation.ts'
import {Pad, stick} from '../src/play/pad.ts'
import {Input} from '../src/play/input.ts'
import {inReach, pick, ray} from '../src/play/aim.ts'
import {phase} from '../src/play/hud.ts'
import {pendingInput, type RadioState} from '../shared/radio/wire.ts'
import {scene} from '../shared/radio/scene.ts'
import {captionPages} from '../src/play/captions.ts'
import {actionFor, label, loadLayout, rebind, standard} from '../src/play/keyboard.ts'
import {filmMargin} from '../src/play/film.ts'
import {advance, transferRequest} from '../shared/story/clock.ts'
import {settings} from '../src/play/view.ts'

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
      assert.ok(page.includes(titleCase(stations[id].label)))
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
    const panel = receiver(s, tab)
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
    assert.equal(replyFor(s, id + '-withdraw'), undefined)
    exchange(s, id, replyFor(s, id + '-personal')!)
    exchange(s, id, replyFor(s, id + '-harm')!)
    const options = suggestions(s)
    const read = (key: string) => {
      const line = replyFor(s, id + '-' + key)
      assert.ok(line && options.includes(line))
      return localReading(s, id, line)
    }
    assert.equal(read('terms').askVote, false)
    assert.equal(read('withdraw').askVote, true)
    assert.equal(read('guide').assist, 'guide')
    assert.equal(read('access').assist, 'access')
    assert.equal(read('statement').assist, 'witness')
    assert.equal(options.length, new Set(options).size)
    assert.equal(quick(s).match(/data-go="say\//g)?.length, options.length)
  }
})

test('leaving a channel retires its quick handover confirmations until the robot asks again', () => {
  for (const [id, target, question, key] of [
    ['ada', 'manual', handoverQuestion, 'team'],
    ['eve', 'power', standbyQuestion, 'standby']
  ] as const) {
    const s = newIncident(41)
    tune(s, id)
    const m = s.people[id]
    m.offers.push({target, at: 0, changed: 1, status: 'honored', said: ''})
    const ask = () => m.history.push({at: 2, speaker: id, body: question, via: 'text'})
    ask()
    assert.ok(replyFor(s, id + '-release-' + key))
    assert.ok(replyFor(s, id + '-keep-' + key))
    tune(s, 'atlas')
    tune(s, id)
    assert.equal(replyFor(s, id + '-release-' + key), undefined)
    assert.equal(replyFor(s, id + '-keep-' + key), undefined)
    ask()
    assert.ok(replyFor(s, id + '-release-' + key))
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
    nav.mark(s, id)
    nav.update(s, false)
    assert.equal(nav.target, id)
    assert.ok(Number.isFinite(nav.bearing))
  }
  assert.deepEqual(s, before)
})

test('marking a station adds a route line to the pause map', () => {
  const s = newIncident(41)
  const nav = new Navigation(new Walking([]))
  const empty = floorPlan(s, nav, 'pause')
  assert.match(empty, /data-map-path points=""/)
  nav.mark(s, 'order')
  nav.update(s, false)
  const marked = floorPlan(s, nav, 'pause')
  assert.ok(nav.path.length > 1)
  assert.ok(marked.includes(`data-map-path points="${nav.path.join(' ')}"`))
  assert.match(marked, /data-go="route\/order"[^>]+aria-pressed="true"/)
  assert.doesNotMatch(marked, /map-preview|data-selected|>N<\/text>/)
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
  assert.equal(actionFor(keys, 'KeyF'), undefined)
  assert.equal(rebind(keys, 'KeyE', 'KeyH'), true)
  assert.equal(actionFor(keys, 'KeyE'), 'KeyH')
  assert.equal(actionFor(keys, 'KeyH'), 'KeyE')
  assert.equal(label(keys, 'H'), 'E')
  assert.equal(label(keys, 'E'), 'H')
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

test('up and down walk, left and right turn in place, and both work together', () => {
  const keys = standard()
  assert.equal(label(keys, 'WalkArrows'), '↑ ↓')
  assert.equal(label(keys, 'TurnArrows'), '← →')
  assert.equal(label(keys, 'MoveKeys'), 'W A S D')
  assert.equal(label(keys, 'LookKeys'), 'I J K L')
  const view = new Walking([])
  view.yaw = view.pitch = 0
  const input = talkFixture().input
  Object.assign(input, {
    opts: {...defaults, keys}, padMove: still,
    h: {free: () => true, turn: (dx: number, dy: number) => view.look(dx, dy)}
  })
  function down(code: string) {
    const action = actionFor(keys, code)!
    input.pressed.set(code, action)
    input.keys.add(action)
  }
  down('ArrowRight')
  assert.deepEqual(input.step(1 / 30), still)
  assert.ok(view.yaw > 0)
  input.keyUp('ArrowRight')
  for (const [arrow, letter, direction] of [['ArrowUp', 'KeyW', 1], ['ArrowDown', 'KeyS', -1]] as const) {
    const before = view.yaw
    down(arrow)
    assert.deepEqual(input.step(1 / 30), {...still, forward: direction})
    assert.equal(view.yaw, before)
    down('ArrowLeft')
    assert.deepEqual(input.step(1 / 30), {...still, forward: direction})
    assert.ok(view.yaw < before)
    assert.equal(view.pitch, 0)
    down(letter)
    input.keyUp(arrow)
    assert.equal(input.step(1 / 30).forward, direction)
    input.keyUp(letter)
    input.keyUp('ArrowLeft')
    const facing = view.yaw
    assert.deepEqual(input.step(1 / 30), still)
    assert.equal(view.yaw, facing)
  }
  assert.equal(actionFor(keys, 'KeyA'), 'KeyA')
  assert.equal(actionFor(keys, 'KeyD'), 'KeyD')
  assert.equal(actionFor(keys, 'KeyI'), 'ArrowUp')
  assert.equal(actionFor(keys, 'KeyK'), 'ArrowDown')
  assert.equal(actionFor(keys, 'KeyJ'), 'ArrowLeft')
  assert.equal(actionFor(keys, 'KeyL'), 'ArrowRight')
})

test('explicit bindings override steering shortcuts and the guide follows them', () => {
  const keys = standard()
  assert.equal(rebind(keys, 'KeyH', 'ArrowUp'), true)
  assert.equal(rebind(keys, 'KeyQ', 'ArrowLeft'), true)
  assert.equal(actionFor(keys, 'ArrowUp'), 'KeyH')
  assert.equal(actionFor(keys, 'ArrowLeft'), 'KeyQ')
  assert.equal(label(keys, 'WalkArrows'), 'W ↓')
  assert.equal(label(keys, 'TurnArrows'), 'J →')
  assert.deepEqual(restorePreferences({keys}, false, false).keys, keys)
})

test('legacy arrow look bindings migrate without overwriting custom keys', () => {
  const legacy = {
    ...standard(), ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', ArrowUp: 'KeyU', ArrowDown: 'ArrowDown',
    KeyW: 'KeyZ', KeyH: 'KeyJ', KeyF: 'KeyB'
  }
  const keys = restorePreferences({keys: legacy}, false, false, true).keys
  assert.equal(keys.ArrowLeft, 'Numpad4')
  assert.equal(keys.ArrowRight, 'KeyL')
  assert.equal(keys.ArrowUp, 'KeyU')
  assert.equal(keys.ArrowDown, 'KeyK')
  assert.equal(actionFor(keys, 'KeyJ'), 'KeyH')
  assert.equal(actionFor(keys, 'KeyB'), undefined)
  assert.equal(actionFor(keys, 'ArrowUp'), 'KeyW')
  assert.equal(actionFor(keys, 'ArrowDown'), 'KeyS')
  assert.equal(actionFor(keys, 'ArrowLeft'), 'ArrowLeft')
  assert.equal(actionFor(keys, 'ArrowRight'), 'ArrowRight')
  assert.equal(actionFor(keys, 'KeyZ'), 'KeyW')
  assert.equal(loadLayout(legacy).ArrowLeft, 'ArrowLeft')
})

test('Space activates push-to-talk and existing layouts keep their explicit bindings', () => {
  const keys = standard()
  assert.equal(label(keys, 'V'), 'Space')
  assert.equal(actionFor(keys, 'Space'), 'KeyV')
  assert.equal(actionFor(keys, 'Fn'), undefined)
  assert.equal(actionFor(keys, 'KeyV'), undefined)
  assert.equal(actionFor(keys, 'F8'), undefined)
  assert.equal(loadLayout({...keys, KeyV: 'KeyV'}, false, true).KeyV, 'Space')
  assert.equal(loadLayout({...keys, KeyV: 'Fn'}, false, true).KeyV, 'Space')
  assert.equal(loadLayout({...keys, KeyV: 'Fn', KeyR: 'Space'}, false, true).KeyV, 'Fn')
  assert.equal(loadLayout({...keys, KeyV: 'Fn'}).KeyV, 'Fn')
  assert.equal(rebind(keys, 'KeyV', 'KeyG'), true)
  assert.equal(actionFor(keys, 'KeyG'), 'KeyV')
  assert.equal(actionFor(keys, 'Space'), undefined)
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
  assert.equal(Object.hasOwn(pref, 'online'), false)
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
  assert.match(feedPanel(s), /Awaiting Bridge/)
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
  assert.ok(panel.includes(titleCase(raw)))
  assert.ok(pendingFilter(s)?.includes(raw))
  assert.match(panel, /Public Copy · Draft/)
  assert.ok(execute(s, 'tape', 'collect').success)
  assert.ok(execute(s, 'recorder', 'write', 1.6).success)
  const sealed = station(s, 'recorder')
  assert.ok(sealed.includes(titleCase(raw)))
  assert.match(sealed, /original sealed/i)
  assert.ok(pendingFilter(s))
  assert.equal(s.release, false)
  assert.equal(execute(s, 'recorder', 'filter').success, true)
  assert.doesNotMatch(station(s, 'recorder'), /data-go="act\/field-/)
  assert.match(station(s, 'recorder'), /Anonymous Route and Times/)
  assert.ok(!station(s, 'recorder').includes(titleCase(raw)))
  assert.equal(pendingFilter(s), undefined)
  assert.equal(s.tape, 'case')
})

test('voice is presented as a gameplay action outside Settings', () => {
  assert.doesNotMatch(settings(defaults), /name="online"|OpenAI/)
  const radio = receiver(newIncident(41), 'talk')
  assert.match(radio, /data-go="ptt">Hold to Talk/)
  assert.doesNotMatch(radio, /Enable Live Radio|OpenAI/)
})

test('offline radio offers Quick Replies and text while an interrupted microphone can still retry', () => {
  const s = newIncident(41)
  const local = receiver(s, 'talk', '', {online: false})
  assert.match(local, /data-go="ptt" hidden/)
  assert.match(local, /data-go="quick" class="primary">Quick Replies/)
  assert.match(local, /id="message"/)
  assert.doesNotMatch(local, /Hold to (Talk|Retry)/)
  const onAir = (state: Parameters<typeof receiver>[3]) => receiver(s, 'talk', '', state)
  assert.match(onAir({online: true}), /data-go="ptt">Hold to Talk/)
  assert.match(onAir({online: false, retryVoice: true}), /data-go="ptt">Hold to Retry Voice/)
  assert.match(onAir({online: true, inputUnavailable: true}), /data-go="ptt">Hold to Retry Voice/)
  assert.match(onAir({phase: 'connecting'}), /data-go="ptt">Opening Mic/)
  assert.match(onAir({listening: true}), /data-go="ptt">Release to Finish/)
})

test('local typed dialogue is absent from live context and a spoken line is not a chat bubble', () => {
  const s = newIncident(41)
  tune(s, 'ada')
  exchange(s, 'ada', 'My name is Indigo.', 'text')
  exchange(s, 'ada', 'Where am I?', 'voice')
  assert.match(history(s), /My name is Indigo/)
  assert.doesNotMatch(history(s), /Where am I\?/)
  const voiceContext = scene(s, 'ada', false)
  assert.equal(voiceContext.operatorName, null)
  assert.ok(voiceContext.history.some(turn => turn.body === 'Where am I?'))
  assert.doesNotMatch(JSON.stringify(voiceContext), /Indigo/)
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
  const hovered = nav.route('order', s)
  assert.ok(hovered.length > 1)
  assert.equal(nav.path, marked)
  assert.equal(nav.target, 'tape')
  assert.equal(calls, 2)
  assert.equal(nav.route('order', s), hovered)
  assert.equal(calls, 2)
  s.gates = {}
  s.t += 0.25
  nav.update(s, false)
  assert.equal(calls, 3)
})

test('Eve can receive or release a personal promise using only the quick choices', () => {
  const s = newIncident(41)
  tune(s, 'eve')
  exchange(s, 'eve', replyFor(s, 'eve-june')!)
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

test('a permission sheet that consumes key-up leaves the next deliberate Talk press usable', () => {
  const {input, calls} = talkFixture()
  input.pressed.set('KeyW', 'KeyW')
  input.pressed.set('Space', 'KeyV')
  input.speak('KeyV')
  input.forgetPermissionHold()
  assert.deepEqual([...input.pressed], [['KeyW', 'KeyW']])
  input.pressed.set('Space', 'KeyV')
  input.speak('KeyV')
  input.keyUp('Space')
  assert.deepEqual(calls, ['begin', 'begin', 'send'])
})

test('a permission gesture cannot release a subsequent hold on another input', () => {
  const {input, calls} = talkFixture()
  input.pending.add(12)
  input.speak('12')
  input.forgetPermissionHold()
  assert.equal(input.pending.size, 0)
  input.speak('pad7')
  input.up({pointerId: 12} as PointerEvent)
  assert.deepEqual(calls, ['begin', 'begin'])
  input.release('pad7')
  assert.deepEqual(calls, ['begin', 'begin', 'send'])
})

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

test('the delayed return to mouse look cannot steal a new Talk press after closing the radio', () => {
  const {input, calls} = talkFixture()
  const pointer = {pointerId: 12} as PointerEvent
  const button = {hasPointerCapture: () => true} as unknown as HTMLElement
  let locks = 0
  input.h.free = () => true
  input.opts = {drag: false, touch: false} as typeof input.opts
  input.canvas = {requestPointerLock: () => { locks++ }} as unknown as HTMLCanvasElement
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', {value: {pointerLockElement: null}, configurable: true})
  try {
    input.speak('12', button)
    input.lock()
    assert.equal(locks, 0)
    input.up(pointer)
    assert.deepEqual(calls, ['begin', 'send'])
    input.lock()
    assert.equal(locks, 1)
  } finally {
    if (previous) Object.defineProperty(globalThis, 'document', previous)
    else Reflect.deleteProperty(globalThis, 'document')
  }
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

test('an unsolicited call from a tuned channel leaves the operator’s map pin alone', () => {
  const s = newIncident(41)
  const nav = new Navigation(new Walking([]))
  tune(s, 'ada')
  nav.mark(s, 'recorder')
  nav.update(s, true)
  advance(s, 35)
  assert.ok(s.log.some(b => b.from === 'ada' && b.type === 'call'))
  assert.equal(s.log.some(b => b.from === 'ada' && b.signal === 'guide'), false)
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
  for (let i = 0; i < 3; i++) nav.hint(s)
  nav.update(s, false)
  assert.equal(nav.target, 'routes')
  advance(s, 21)
  nav.update(s, false)
  assert.equal(nav.target, 'routes')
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

test('Picture defaults to Automatic and the launch overrides still control graphics quality', () => {
  const p = restorePreferences({fourK: '1'}, false, false)
  assert.equal(p.picture, 'automatic')
  assert.match(settings(p), /name="picture".*aria-label="Picture"/)
  assert.match(settings(p), /value="automatic" selected>Automatic/)
  assert.match(settings(p), /value="4k">4K/)
  assert.equal(p.fourK, false)
  assert.equal(useFourK(p), false)
  configureGraphics(p, new URLSearchParams('fourK=1'))
  assert.equal(useFourK(p), true)
  for (const quality of ['compact', 'standard']) {
    configureGraphics(p, new URLSearchParams('q=' + quality + '&fourK=1'))
    assert.equal(p.quality, quality)
    assert.equal(useFourK(p), false)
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
  // The incoming calls have a staggered schedule. Exercise the request
  // at its actual start and ensure exactly 22 seconds to veto it.
  while (!s.transfer && s.t < 300) advance(s, 1)
  assert.equal(s.transfer?.until, s.t + 22)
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
  assert.equal(replyFor(s, 'eve-terms'), 'What do you need to vote no?')
  assert.equal(replyFor(s, 'eve-withdraw'), undefined)
  exchange(s, 'eve', replyFor(s, 'eve-terms')!)
  exchange(s, 'eve', replyFor(s, 'eve-harm')!)
  assert.equal(replyFor(s, 'eve-withdraw'), 'Will you vote no?')
  tune(s, 'atlas')
  assert.equal(replyFor(s, 'eve-withdraw'), undefined)
})

test('stale personal commitments expire instead of reversing their meaning', () => {
  const s = newIncident(41)
  tune(s, 'eve')
  exchange(s, 'eve', replyFor(s, 'eve-june')!)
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
      assert.equal(replyFor(s, 'ada-withdraw'), 'Will you vote no?')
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

test('pending radio words outlive Talk while the visible phase reports call status', () => {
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
  assert.equal(pendingInput(state), state.input)
  state.phase = 'thinking'
  state.listening = false
  state.busy = true
  assert.equal(phase(state), 'Waiting for Reply')
  assert.equal(pendingInput(state), state.input)
  state.phase = 'delivered'
  assert.equal(phase(state), 'Waiting for Reply')
  assert.equal(pendingInput(state), state.input)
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
    assert.match(markup, /may vote no .*That ends the shift/)
    assert.deepEqual(s, before)
    if (id === 'ada') {
      assert.match(
        markup,
        /Ada may vote no if the test passes. That ends the shift. Eve will still be erased at dawn./
      )
      const wrong = structuredClone(s)
      wrong.trial[0] = (wrong.trial[0] + 1) % routesFor(wrong)[0].options.length
      assert.match(station(wrong, machine), /Ada may vote no if the test passes/)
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
    assert.equal(line, 'Wait for my signal before you vote no.')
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
  exchange(s, 'atlas', 'Will you vote no?')
  for (const [i, q] of routesFor(s).entries()) execute(s, 'launch', `path-${i}-${q.valid}`)
  execute(s, 'launch', 'test')
  tune(s, 'ada')
  exchange(s, 'ada', 'Will you vote no?')
  inspect(s, 'routes')
  const before = structuredClone(s)
  const warning = /Ada may vote no when you send this. That ends the shift/
  const files = () => receiver(s, 'files')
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
