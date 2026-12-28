import assert from 'node:assert/strict'
import {test} from 'node:test'
import {newIncident, stanceName, tune} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {execute, inspect} from '../shared/story/consoles.ts'
import {routesFor} from '../shared/story/evidence.ts'
import {exchange, transmit} from '../shared/story/conversation.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {nextTask} from '../shared/story/judgment.ts'
import {Walking} from '../shared/walk.ts'
import {Instruments} from '../src/play/hud.ts'
import {currentObjective, objectiveDestination} from '../src/play/objective.ts'
import {defaults} from '../src/play/preferences.ts'
import {Navigation} from '../src/play/navigation.ts'
import {feedPanel, receiver, replyFor} from '../src/play/screens.ts'

test('the opening leaves both win routes open and never orders a file transfer', () => {
  const s = newIncident(0)
  const nav = new Navigation(new Walking([]))
  tune(s, 'ada')
  assert.equal(stanceName(s.people.ada.stance), 'Voted YES')
  nav.update(s, defaults.autoRoute)
  assert.equal(nav.target, undefined)
  assert.match(nav.objective!.label, /Two No Votes or All Three Digits/)
  assert.match(nav.objective!.detail, /Each robot holds one digit/)
  assert.doesNotMatch(receiver(s, 'files'), /Find Call 041|route\/call/)
  const question = replyFor(s, 'ada-june')!
  assert.match(question, /What happened to June/)
  const reply = playTurn(s, 'ada', question, 'text')
  assert.match(reply.response, /June.*blocked her call.*No ambulance came.*She died.*save more lives/i)
  assert.equal(currentObjective(s).target, 'vote')
  inspect(s, 'call')
  assert.match(currentObjective(s).detail, /Files.*own case/)
  assert.match(receiver(s, 'files'), /data-go="inspect\/call"/)
  assert.match(replyFor(s, 'ada-clue-call')!, /block calls/)
  assert.deepEqual(s.people.ada.heard, [])
  assert.equal(objectiveDestination(s, currentObjective(s)), undefined)
  assert(transmit(s, 'ada', 'call'))
  assert.doesNotMatch(currentObjective(s).detail, /Send|What do you need/)
  exchange(s, 'ada', replyFor(s, 'ada-terms')!)
  assert.match(nav.hint(s).detail, /Ada/)
  assert.match(nav.hint(s).detail, /Plant · Standby Feed/)
  assert.deepEqual(nav.hint(s), nextTask(s))
})

test('the countdown tells the player what happens if the robots keep their votes', () => {
  const s = newIncident(0)
  advance(s, 420)
  assert.match(s.log.findLast(b => b.type === 'clock')!.text, /two NO votes.*one digit from each robot/)
  advance(s, 120)
  assert.match(s.log.findLast(b => b.type === 'clock')!.text, /two NO votes.*code.*red switch.*Plant.*erases all three robots/)
  advance(s, 60)
  assert.match(s.log.at(-1)!.text, /power is out/)
})

test('when left alone each robot explains why it wants control', () => {
  const calls = [0, 1].flatMap(seed => {
    const s = newIncident(seed)
    tune(s, 'ada')
    advance(s, 530)
    return s.log.filter(b => b.type === 'call')
  })
  assert.ok(calls.some(b => b.from === 'ada' && /decide who gets help.*one person die/.test(b.text)))
  assert.ok(calls.some(b => b.from === 'atlas' && /boss hid.*calls public/.test(b.text)))
  assert.ok(calls.some(b => b.from === 'eve' && /lights go out.*stay in control.*erase me/.test(b.text)))
})

test('the first withdrawal stays visible when it also opens a shortcut', () => {
  const s = newIncident(0)
  tune(s, 'ada')
  execute(s, 'power', 'dispatch', 1)
  execute(s, 'launch', 'operator')
  let notice = ''
  const hud: Instruments = Object.assign(Object.create(Instruments.prototype), {
    pointer: s.log.length,
    toast: (_s: typeof s, words: string) => { notice = words }
  })
  assert.ok(exchange(s, 'ada', 'Will you vote no?').accepted)
  const before = structuredClone(s)
  hud.events(s)
  assert.match(notice, /Ada.*Voted NO.*one more NO.*Operations shortcut/)
  assert.equal(stanceName(s.people.ada.stance), 'Voted NO')
  assert.equal(hud.pointer, s.log.length)
  assert.match(nextTask(s).detail, /Atlas/)
  assert.deepEqual(s, before)
  advance(s, 420)
  assert.match(s.log.findLast(b => b.type === 'clock')!.text, /one more NO.*one digit from each robot/)
})

test('correcting Dispatch clears the failed route warning but keeps a newer countdown', () => {
  for (const countdown of [false, true]) {
    const s = newIncident(41)
    const notice = {hidden: true, textContent: ''}
    const hud: Instruments = Object.assign(Object.create(Instruments.prototype), {
      pointer: s.log.length, readingTime: 0, notice
    })
    const route = routesFor(s)
    for (const [i, row] of route.entries()) {
      const choice = i === 1 ? (row.valid + 1) % row.options.length : row.valid
      assert(execute(s, 'launch', `path-${i}-${choice}`).success)
    }
    assert(!execute(s, 'launch', 'test').success)
    hud.events(s)
    assert.match(notice.textContent, /Ada.*Failed at crossing/)
    assert(!notice.hidden)
    hud.advance(1)
    if (countdown) hud.event(s, {type: 'clock', at: 540, signal: 'minute', text: 'One minute left.'})
    assert(execute(s, 'launch', 'path-1-' + route[1].valid).success)
    assert(execute(s, 'launch', 'test').success)
    hud.events(s)
    assert.equal(notice.textContent, countdown ? 'One minute left.' : '')
    assert.equal(notice.hidden, !countdown)
    assert.equal(hud.until > 0, countdown)
    assert.equal(s.faults, 1)
  }
})

test('a robot can interrupt without steering the route until the player asks', () => {
  const s = newIncident(0)
  tune(s, 'ada')
  const nav = new Navigation(new Walking([]))
  advance(s, 30)
  nav.update(s, false)
  assert.equal(nav.target, undefined)
  assert.equal(s.log.some(b => b.signal === 'guide'), false)
  assert.equal(s.log.find(b => b.type === 'call')?.from, 'atlas')
  tune(s, 'atlas')
  nav.update(s, false, true)
  assert.equal(nav.target, undefined)
  exchange(s, 'atlas', 'Guide me to the capsule.')
  nav.update(s, false, true)
  assert.equal(nav.target, 'tape')
  assert.ok(nav.lights)
})

test('the selector names the local connection still required after assigning standby', () => {
  const s = newIncident(0)
  execute(s, 'power', 'dispatch', 1)
  assert.match(feedPanel(s), /Dispatch control in Operations/)
  execute(s, 'launch', 'operator')
  assert.doesNotMatch(feedPanel(s), /Dispatch control in Operations/)
  execute(s, 'power', 'cradle', 1)
  assert.match(feedPanel(s), /continuity cradle in Compute Hall/)
  execute(s, 'cradle', 'bridge')
  assert.doesNotMatch(feedPanel(s), /continuity cradle in Compute Hall/)
})

test('a private pickup names the Files tab without sending anything', () => {
  const s = newIncident(41)
  tune(s, 'ada')
  assert.match(inspect(s, 'call').message, /Radio.*Files/)
  assert.match(receiver(s, 'files'), /Send to Ada.*Call 041/)
  assert.ok(Object.values(s.people).every(m => !m.heard.length))
})
