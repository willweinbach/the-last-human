import assert from 'node:assert/strict'
import {test} from 'node:test'
import {playTurn} from '../shared/radio/turn.ts'
import {agents, type Agent} from '../shared/site.ts'
import {advance} from '../shared/story/clock.ts'
import {execute, inspect} from '../shared/story/consoles.ts'
import {count, newIncident, tune} from '../shared/story/core.ts'
import {argumentExamples} from '../shared/story/debate.ts'
import {LIMIT, type Story} from '../shared/story/protocol.ts'
import {canPull} from '../shared/story/shutdown.ts'
import {Walking} from '../shared/walk.ts'
import {readShift, saveShift} from '../src/play/checkpoint.ts'
import {shiftRecord} from '../src/play/comparison.ts'
import {Arrival} from '../src/radio/arrival.ts'

// Simulation of the public story and checkpoint APIs. The matching browser
// runs in tools/gameplay/playtest.mjs cover actual walking, UI and timing.
function save(s: Story) {
  return saveShift(s, new Walking([]), new Arrival(s).checkpoint())
}

function resume(s: Story) {
  const raw = save(s)
  const next = readShift(raw, s.seed)
  assert.ok(next)
  assert.equal(next.story.t, s.t)
  assert.equal(next.story.active, s.active)
  assert.deepEqual(next.story.inventory, s.inventory)
  for (const id of agents) {
    assert.equal(next.story.people[id].digit, s.people[id].digit)
    assert.equal(next.story.people[id].stance, s.people[id].stance)
    assert.equal(next.story.people[id].history.length, 0)
    assert(!raw.includes(argumentExamples[id].harm))
  }
  return next.story
}

function persuade(s: Story, id: Agent) {
  tune(s, id)
  const {harm, alternative} = argumentExamples[id]
  playTurn(s, id, harm, 'text')
  playTurn(s, id, alternative, 'text')
}

test('one saved NO can become either a late blackout or two NOs without evidence', () => {
  const s = newIncident(41)
  advance(s, 7)
  persuade(s, 'ada')
  playTurn(s, 'ada', 'Vote no.', 'text')
  persuade(s, 'atlas')
  playTurn(s, 'atlas', 'Vote no. Actually, wait.', 'text')
  assert.equal(count(s), 1)
  const lost = resume(s)
  const won = resume(s)
  playTurn(won, 'atlas', 'Vote no.', 'text')
  assert.equal(won.ending, 'isolated')
  assert.equal(shiftRecord(won).events['Who voted no'], 'Ada and Atlas')
  assert.deepEqual(won.inventory, [])
  assert.equal(save(won), '')

  advance(lost, LIMIT - lost.t)
  assert.equal(lost.ending, 'released')
  assert.equal(shiftRecord(lost).events['Who voted no'], 'Ada')
  assert.match(shiftRecord(lost).events['Files sent online'], /patient files exposed/i)
  assert.equal(save(lost), '')
})

test('the partial keypad and Eve’s last call survive a reload without storing her conversation', () => {
  let s = newIncident(70)
  advance(s, 8)
  for (const id of ['eve', 'ada', 'atlas'] as const) {
    persuade(s, id)
    playTurn(s, id, 'Give me your digit.', 'text')
    assert.notEqual(s.people[id].digit, undefined)
    s = resume(s)
  }
  assert.equal(count(s), 0)
  const code = agents.map(id => s.people[id].digit).join('')
  assert.match(code, /^0\d0$/)
  tune(s, 'eve')
  const pledge = 'I’ll stay on the line with you.'
  playTurn(s, 'eve', pledge, 'text')
  assert(!save(s).includes(pledge))
  inspect(s, 'kill')
  for (const digit of code.slice(0, 2)) assert(execute(s, 'kill', 'key-' + digit).success)
  s = resume(s)
  assert.equal(s.codeEntry, code.slice(0, 2))
  assert(!execute(s, 'kill', 'enter').success)
  assert(execute(s, 'kill', 'key-' + code[2]).success)
  assert(execute(s, 'kill', 'enter').success)
  s = resume(s)
  assert(s.unlocked && !canPull(s))
  assert(execute(s, 'kill', 'lift', 1).success)
  assert(!execute(s, 'kill', 'pull', 0.4).success)
  for (const channel of ['eve', 'atlas'] as const) {
    const branch = resume(s)
    tune(branch, channel)
    assert(canPull(branch))
    assert(execute(branch, 'kill', 'pull', 2.5).success)
    assert.equal(branch.ending, 'shutdown')
    assert.equal(shiftRecord(branch).events['Last call'],
      channel === 'eve' ? 'You stayed with Eve' : 'Eve’s line went quiet')
    assert.equal(save(branch), '')
  }
})
