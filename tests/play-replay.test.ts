import assert from 'node:assert/strict'
import {test} from 'node:test'
import {finish, changeVote, tune, newIncident} from '../shared/story/core.ts'
import {exchange} from '../shared/story/conversation.ts'
import {comparison, shiftRecord, shiftResult} from '../src/play/comparison.ts'
import {report} from '../src/play/screens.ts'

function twoWithdrawals(patched: boolean, pressure = false) {
  const s = newIncident(41)
  s.t = 313
  s.patched = patched
  s.tape = 'case'
  changeVote(s, s.people.atlas, 'record', true)
  changeVote(s, s.people.ada, pressure ? 'fear' : 'safe', true)
  finish(s, 'isolated')
  return s
}

test('same title, same case and same votes can lead to a different morning', () => {
  const first = twoWithdrawals(false)
  const second = twoWithdrawals(true)
  const before = shiftRecord(first)
  const now = shiftRecord(second)
  assert.equal(before.title, now.title)
  assert.equal(before.title, 'OFFLINE')
  const change = comparison(before, now)
  assert.match(change, /They shipped it anyway[\s\S]*A crew arrived/)
  assert.doesNotMatch(change, /Withdrawals|The original survived/)
  assert.match(report(second, before), /What changed this shift/)
  assert.doesNotMatch(report(second), /What changed this shift/)
  assert.equal(comparison(before, {...now, seed: 42}), '')
  assert.equal(comparison(now, {...now, time: '05:50'}), '')
})

test('two votes under threat and two willing votes do not look the same', () => {
  const forced = shiftRecord(twoWithdrawals(true, true))
  const willing = shiftRecord(twoWithdrawals(true))
  const change = comparison(forced, willing)
  assert.match(change, /UNDER DURESS/)
  assert.match(change, /Under pressure[\s\S]*Ada/)
  assert.doesNotMatch(change, /A crew arrived/)
})

test('a second broadcast distinguishes a filter draft from one actually applied', () => {
  function broadcast(apply: boolean) {
    const s = newIncident(0)
    s.t = 600
    s.audit = 10
    s.release = apply
    finish(s, 'released')
    return shiftRecord(s)
  }
  const change = comparison(broadcast(false), broadcast(true))
  assert.match(change, /patient files exposed[\s\S]*Identities withheld/)
  assert.match(change, /raw file went public[\s\S]*Route and time went public/)
  assert.doesNotMatch(change, /No original remains/)
})

test('a promise to stay is remembered without retaining the actual conversation', () => {
  function lastCall(stay: boolean) {
    const s = newIncident(41)
    tune(s, 'eve')
    exchange(s, 'eve', 'I’m called Indigo. This is about my father.')
    exchange(s, 'eve', 'I’ll stay on the line with you.')
    if (!stay) tune(s, 'atlas')
    finish(s, 'shutdown')
    return shiftResult(s)
  }
  const alone = lastCall(false)
  const together = lastCall(true)
  assert.ok(together.outcome.bonds.some(b => b.includes('stay on the line')))
  assert.doesNotMatch(JSON.stringify(together.record), /Indigo|stay on the line|father|history|log|bonds|trace/)
  assert.match(comparison(alone.record, together.record), /line went quiet[\s\S]*stayed with Eve/)
  assert.equal(together.record.events.Dispatch, 'Deployment engine erased')
})

test('retained text is escaped again and displayed only on a matching case', () => {
  const r = shiftRecord(twoWithdrawals(true))
  const then = structuredClone(r)
  then.events.Dispatch = '<div id="bad">'
  then.title = '<script>alert()</script>'
  const markup = comparison(then, r)
  assert.doesNotMatch(markup, /<div id=|<script>/)
  assert.match(markup, /&lt;div/)
})
