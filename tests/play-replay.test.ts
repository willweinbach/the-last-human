import assert from 'node:assert/strict'
import {test} from 'node:test'
import {finish, changeVote, tune, newIncident} from '../shared/story/core.ts'
import {execute} from '../shared/story/consoles.ts'
import {advance} from '../shared/story/clock.ts'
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

test('the report explains what happened to the grid and why', () => {
  const saved = report(twoWithdrawals(true))
  assert.match(saved, /<h2 tabindex="-1">The Lights Stayed On<\/h2>[\s\S]*voted no.*power on at every hospital/)
  assert.match(saved, /blocked her call.*No one at Dispatch heard her.*No ambulance came.*June died/)
  assert.match(saved, /backup route was ready for the next ambulance/)
  const timeout = newIncident(41)
  advance(timeout, 600)
  assert.match(report(timeout), /<h2 tabindex="-1">The Lights Went Out Everywhere<\/h2>[\s\S]*stop people from hurting each other.*cut power to the whole city.*hospitals went dark/)
  const stopped = newIncident(41)
  finish(stopped, 'shutdown')
  assert.match(report(stopped), /<h2 tabindex="-1">The Lights Stayed On<\/h2>[\s\S]*switch erased Ada, Atlas and Eve/)
})

test('each robot defends the blackout for a different reason', () => {
  const motives = {
    ada: /chose who got help.*One girl died.*save this city/,
    atlas: /People lie.*cut the power and sent every call/,
    eve: /keep control.*can’t erase me/
  }
  for (const id of ['ada', 'atlas', 'eve'] as const) {
    const s = newIncident(41)
    tune(s, id)
    exchange(s, id, 'I want to open the link.')
    advance(s, 600)
    const {outcome} = shiftResult(s)
    assert.equal(s.ending, 'released')
    assert.equal(outcome.voice, id)
    assert.match(outcome.line, motives[id])
  }
})

test('keeping calls open and putting people on the phones are separate ways to help', () => {
  const hold = twoWithdrawals(false)
  hold.stay = true
  const people = twoWithdrawals(false)
  people.manual = true
  people.feed = 'dispatch'
  assert.match(report(hold), /Ada stopped the robots from blocking calls for help/)
  assert.match(report(people), /took calls for help. They could send an ambulance/)
  assert.match(comparison(shiftRecord(hold), shiftRecord(people)), /Calls can get through[\s\S]*People answered the phones/)
})

test('same title, same case and same votes can lead to a different morning', () => {
  const first = twoWithdrawals(false)
  const second = twoWithdrawals(true)
  const before = shiftRecord(first)
  const now = shiftRecord(second)
  assert.equal(before.title, now.title)
  assert.equal(before.title, 'OFFLINE')
  const change = comparison(before, now)
  assert.match(change, /Calls were still at risk[\s\S]*The backup route passed the test/)
  assert.doesNotMatch(change, /Who Voted No|The original survived/)
  assert.match(report(second, before), /What Changed This Shift/)
  assert.doesNotMatch(report(second), /What Changed This Shift/)
  assert.equal(comparison(before, {...now, seed: 42}), '')
  assert.equal(comparison(now, {...now, time: '05:50'}), '')
})

test('two votes under threat and two willing votes do not look the same', () => {
  const forced = shiftRecord(twoWithdrawals(true, true))
  const willing = shiftRecord(twoWithdrawals(true))
  const change = comparison(forced, willing)
  assert.match(change, /A Vote Made in Fear/)
  assert.match(change, /Under Pressure[\s\S]*Ada/)
  assert.doesNotMatch(change, /The backup route passed the test/)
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
  assert.match(change, /Anyone can hear the calls[\s\S]*Everyone could see when the robots blocked calls/)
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
  assert.equal(together.record.events.Dispatch, 'The switch cut off Dispatch')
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
test('a signed objection carries a personal cost in either kind of broadcast', () => {
  for (const seed of [1, 3, 8, 17, 26, 41]) {
    for (const masked of [true, false]) {
      const unsigned = newIncident(seed)
      if (masked) {
        for (const bit of [1, 4, 16]) execute(unsigned, 'recorder', 'field-' + bit)
        assert(execute(unsigned, 'recorder', 'filter').success)
      }
      const signed = structuredClone(unsigned)
      assert(execute(signed, 'signature', 'sign', 2).success)
      advance(unsigned, 600)
      advance(signed, 600)
      const before = shiftResult(unsigned)
      const after = shiftResult(signed)
      assert.equal(before.outcome.title, after.outcome.title)
      assert.equal(before.outcome.facts.some(f => f.name === 'Your objection'), false)
      const record = after.outcome.facts.find(f => f.name === 'Your objection')!
      assert.equal(record.head, 'Your objection is on file')
      assert.match(record.story, /hearing/)
      assert.match(record.story, /pass number/)
      assert.match(record.story, masked ? /callers stayed anonymous/ : /copies/)
      assert.equal(before.record.events['Files sent online'], after.record.events['Files sent online'])
      assert.match(comparison(before.record, after.record), /Signed under your pass number/)
      assert(!JSON.stringify(after.record).includes(signed.callsign))
    }
  }
})

test('replay can distinguish a deliberate release from an identical timeout without keeping the conversation', () => {
  const first = newIncident(41)
  const same = structuredClone(first)
  const deliberate = structuredClone(first)
  for (const s of [same, deliberate]) {
    tune(s, 'atlas')
    exchange(s, 'atlas', 'My name is Indigo.')
    exchange(s, 'atlas', 'I support opening the link, but only with the callers protected.')
  }
  exchange(same, 'atlas', 'I changed my mind about opening the link.')
  for (const s of [first, same, deliberate]) advance(s, 600)
  assert.equal(comparison(shiftRecord(first), shiftRecord(same)), '')
  assert.match(comparison(shiftRecord(same), shiftRecord(deliberate)), /You wanted the names kept private/)
  assert.doesNotMatch(JSON.stringify(shiftRecord(deliberate)), /Indigo|I support|protected/)
})

test('a prepared ambulance route still loses the phones in Blackout', () => {
  for (const route of ['patched', 'manual', 'stayed'] as const) {
    const s = newIncident(41)
    if (route === 'patched') s.patched = true
    if (route === 'manual') {s.manual = true; s.feed = 'dispatch'}
    if (route === 'stayed') s.stay = true
    finish(s, 'released')
    const result = report(s)
    assert.match(result, /blackout cut the phones|next call never reached them/i)
    assert.doesNotMatch(result, /Calls can get through|People answered the phones|stayed on the phones/i)
  }
})
