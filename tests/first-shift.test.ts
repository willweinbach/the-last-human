import assert from 'node:assert/strict'
import {test} from 'node:test'
import {newIncident, tune} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {execute, inspect} from '../shared/story/consoles.ts'
import {exchange} from '../shared/story/conversation.ts'
import {nextTask} from '../shared/story/judgment.ts'
import {Walking} from '../shared/walk.ts'
import {Instruments} from '../src/play/hud.ts'
import {Navigation} from '../src/play/navigation.ts'
import {feedPanel, receiver} from '../src/play/screens.ts'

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
  assert.ok(exchange(s, 'ada', 'Will you withdraw your vote?').accepted)
  const before = structuredClone(s)
  hud.events(s)
  assert.match(notice, /Ada.*Withdrew.*Operations shortcut/)
  assert.equal(hud.pointer, s.log.length)
  assert.match(nextTask(s).detail, /Atlas/)
  assert.deepEqual(s, before)
})

test('an unsolicited route identifies the channel that can light it', () => {
  const s = newIncident(0)
  tune(s, 'ada')
  const nav = new Navigation(new Walking([]))
  advance(s, 30)
  nav.update(s, false)
  assert.equal(nav.target, undefined)
  assert.match(s.log.find(b => b.signal === 'guide')!.text, /Witness capsule.*channel 2/)
  tune(s, 'atlas')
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
  assert.match(receiver(s, 'files', false), /Send to Ada.*Call 041/)
  assert.ok(Object.values(s.people).every(m => !m.heard.length))
})
