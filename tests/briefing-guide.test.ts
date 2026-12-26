import assert from 'node:assert/strict'
import {test} from 'node:test'
import {standard} from '../src/play/keyboard.ts'
import {controls} from '../src/play/view.ts'
import {count, newIncident} from '../shared/story/core.ts'
import type {Story} from '../shared/story/protocol.ts'
import {execute, inspect, description} from '../shared/story/consoles.ts'
import {exchange} from '../shared/story/conversation.ts'

function read(s: Story) {
  const before = structuredClone(s)
  const markup = controls(false, standard(), s)
  assert(markup.includes(description(s, 'vote')))
  assert(markup.includes(description(s, 'kill')))
  assert.deepEqual(s, before)
  return markup
}

test('the preflight guide names the incident and keeps the first conversation optional', () => {
  for (const touch of [false, true]) {
    const guide = controls(touch, standard())
    assert.match(guide, /drill.*ten minutes.*two.*patient files.*copy of Eve/)
    assert.match(guide, /Plant.*three agents.*local archive.*capsule survives/)
    assert.match(guide, /Each channel is private/)
  }
})

test('the paused guide follows the actual packet and a sealed original across a change in the vote', () => {
  const s = newIncident(0)
  assert.match(read(s), /patient files.*Two withdrawals/)
  inspect(s, 'consent')
  for (const bit of [1, 4, 16]) assert(execute(s, 'recorder', 'field-' + bit).success)
  assert.match(read(s), /draft.*patient files/)
  assert(execute(s, 'recorder', 'filter').success)
  assert.doesNotMatch(read(s), /draft|patient files/)
  assert(execute(s, 'tape', 'collect').success)
  assert(execute(s, 'recorder', 'write', 2).success)
  assert.match(read(s), /anonymous route log.*Eve’s live copy/)
  assert.match(read(s), /sealed case survives/)
  assert(execute(s, 'power', 'dispatch', 1).success)
  assert(execute(s, 'launch', 'operator').success)
  assert(exchange(s, 'ada', 'Will you withdraw your vote?').accepted)
  assert.equal(count(s), 1)
  assert.match(read(s), /One more withdrawal/)
  assert(execute(s, 'power', 'cradle', 1).success)
  assert.equal(count(s), 0)
  assert.match(read(s), /Two withdrawals/)
})

test('the switch erases the active systems even when the operator carries a copy of Eve', () => {
  const s = newIncident(41)
  inspect(s, 'echo')
  assert(execute(s, 'tape', 'collect').success)
  for (const note of s.case.echo) assert(execute(s, 'cradle', 'pulse-' + note).success)
  assert(execute(s, 'cradle', 'copy', 2).success)
  assert(execute(s, 'kill', 'lift', 1).success)
  assert.match(read(s), /Handle live.*erases all three agents.*copy of Eve survives/)
  assert.doesNotMatch(read(s), /sealed case survives/)
})
