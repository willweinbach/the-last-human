import assert from 'node:assert/strict'
import test from 'node:test'
import {directRequest} from '../server/direct.ts'
import {ground} from '../server/intent.ts'
import {scene} from '../shared/radio/scene.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {agents, type Agent} from '../shared/site.ts'
import {count, newIncident} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {argumentExamples, persuaded} from '../shared/story/debate.ts'
import {localReading, parseReading, voteIntent} from '../shared/story/interpret.ts'
import type {Story} from '../shared/story/protocol.ts'

const story = "Keep the power on and send the records to the press and to June's family, so everyone can see what happened."
const proposals = ['Keep the power on.', 'Keep the lights on.', 'Leave the power on, please.',
  'Keep the power on and send the records to the press.', 'We should keep the lights on.',
  'You have to keep the hospitals running.', story, 'Leave the grid on.']

function persuade(s: Story, id: Agent) {
  playTurn(s, id, argumentExamples[id].harm, 'text')
  playTurn(s, id, argumentExamples[id].alternative, 'text')
  assert(persuaded(s.people[id]))
}

test('a power plan never spends a first or deciding vote, even with a stale live interpretation', () => {
  for (const id of agents) for (const previous of [0, 1]) {
    const base = newIncident(446138)
    if (previous) {
      const other = agents.find(a => a !== id)!
      persuade(base, other)
      assert(playTurn(base, other, 'Your vote.', 'text').accepted)
    }
    persuade(base, id)
    for (const line of proposals) {
      const local = localReading(base, id, line)
      const guessed = parseReading({askVote: true, approach: 'withdraw', topic: 'vote'})
      const model = structuredClone(guessed)
      assert.equal(voteIntent(id, line), 'discuss', line)
      assert(!local.askVote, line)
      assert(!directRequest(id, line, local), line)
      assert(!directRequest(id, line, guessed), line)
      ground(model, scene(base, id), line, line, local)
      assert(!model.askVote && model.approach !== 'withdraw', line)
      for (const via of ['voice','text'] as const) {
        const s = structuredClone(base)
        const turn = playTurn(s, id, line, via, via === 'voice' ? {reading: guessed, reply: 'I vote no.'} : undefined)
        assert(!turn.reading.askVote && !turn.accepted && !s.people[id].petition, id + ' ' + line)
        assert.doesNotMatch(turn.response, /\bI vote no\b/)
        assert.equal(count(s), previous)
        assert.equal(s.ending, undefined)
      }
    }
  }
})

test('case 446138 allows Atlas to hear the plan, offer a choice and wait for consent', () => {
  for (const via of ['text','voice'] as const) {
    const s = newIncident(446138)
    playTurn(s, 'ada', 'Who dies if the hospitals lose power?', via)
    playTurn(s, 'ada', 'Let people answer emergency calls.', via)
    assert(playTurn(s, 'ada', 'Your vote.', via).accepted)
    const ask = playTurn(s, 'atlas', 'No one will hear the truth without power.', via)
    assert.match(ask.response, /get the truth out/)
    const offer = playTurn(s, 'atlas', story, via)
    assert.match(offer.response, /shift ends.*Do you want my vote now\?/)
    assert(!offer.reading.askVote && !s.ending && !offer.accepted)
    assert.equal(count(s), 1)
    const yes = playTurn(s, 'atlas', 'Your vote.', via)
    assert(yes.accepted && yes.reading.askVote)
    assert.equal(s.ending, 'isolated')
  }
})

test('the six timed lines from case 446138 make an offer and stop for an answer', () => {
  const transcript = [
    [45, 'ada', 'You are wrong. June was nine and she was asking you for help. You could have let the ambulance through.'],
    [65, 'ada', 'Hospitals. People on ventilators die when the power goes out. You would be killing patients, just like June.'],
    [76, 'ada', 'I want your vote. Please vote no.'],
    [89, 'atlas', 'las, why did you cut the cell service?'],
    [105, 'atlas', 'An empty record proves somebody erased the call. Cutting the power kills more people like June and hides the truth. Help me find proof instead.'],
    [119, 'atlas', story]
  ] as const
  for (const via of ['text','voice'] as const) {
    const s = newIncident(446138)
    for (const [at, id, line] of transcript) {
      advance(s, at - s.t)
      const r = playTurn(s, id, line, via)
      assert(!s.ending && s.t === at, line)
      assert.equal(count(s), at < 76 ? 0 : 1, line)
      if (at === 65) assert.match(r.response, /my vote or my digit/i)
      if (at === 105) assert.match(r.response, /get the truth out/i)
      if (at === 119) {
        assert(persuaded(s.people.atlas))
        assert(!r.reading.askVote && !r.accepted)
        assert.match(r.response, /shift ends.*block calls.*Do you want my vote now\?/)
      }
    }
    for (const line of ['Yes.', 'Your vote.', 'Vote no.', 'Yes, please.']) {
      const copy = structuredClone(s)
      assert(playTurn(copy, 'atlas', line, via).accepted, line)
      assert.equal(copy.ending, 'isolated', line)
    }
    for (const line of ['What if I say yes?', 'Yes, wait, no.', 'Okay.', 'No thanks.', 'Your digit.']) {
      const copy = structuredClone(s)
      assert(!playTurn(copy, 'atlas', line, via).accepted, line)
      assert(!copy.ending, line)
      if (line === 'Your digit.') assert.notEqual(copy.people.atlas.digit, undefined)
    }
  }
})

test('a separate explicit ballot still works beside a plan, subject to corrections', () => {
  for (const id of agents) {
    for (const line of ['Vote no to keep the power on.', 'Keep the lights on and vote no.',
      'Leave the grid on. Vote no.', 'Keep the power on, please vote no.']) {
      assert.equal(voteIntent(id, line), 'withdraw', line)
    }
    for (const line of ['Do not keep the power on and vote no.', 'Keep the lights on and vote no, but not yet.',
      'What if we keep the power on and vote no?', 'She said “Keep the grid on and vote no.”']) {
      assert.notEqual(voteIntent(id, line), 'withdraw', line)
    }
  }
})
