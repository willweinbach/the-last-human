import assert from 'node:assert/strict'
import {test} from 'node:test'
import {agents} from '../shared/site.ts'
import {newIncident, tune} from '../shared/story/core.ts'
import {execute, inspect} from '../shared/story/consoles.ts'
import {controlQuestion} from '../shared/story/control-question.ts'
import {exchange} from '../shared/story/conversation.ts'
import {localReading, parseReading} from '../shared/story/interpret.ts'
import {keepLocal, playTurn} from '../shared/radio/turn.ts'
import {parseResult} from '../server/reading.ts'
import {scene} from '../shared/radio/scene.ts'
import {receiver} from '../src/play/screens.ts'

test('operating questions stay local on every channel even with a conflicting model reading', () => {
  for (const [question, expected] of [
    ['How do I switch on the flashlight?', /Ada cuts the lights.*flashlight comes on by itself/i],
    ['How can I turn my torch off?', /turns off when the lights come back/i],
    ['How do I use the power switch?', /round dial/i],
    ['How do I switch channels?', /name on the radio.*channels/i],
    ['How do I switch to Eve?', /name on the radio/i],
    ['How do I switch from Ada to Atlas?', /name on the radio/i],
    ['Can I switch channels?', /name on the radio/i],
    ['How do I switch to channel 2?', /name on the radio/i],
    ['How do I switch channels on my radio?', /name on the radio/i],
    ['How do I switch between agents?', /name on the radio/i],
    ['How can I talk to another robot?', /name on the radio/i],
    ['How do I use the backup power dial?', /round dial in the Plant/],
    ['How can I give backup power to Eve’s cradle?', /cradle in Compute Hall/],
    ['How do I give power to Eve?', /cradle in Compute Hall/],
    ['How can I send backup power to the phone team?', /Dispatch control in Operations/],
    ['How do I switch to human dispatch?', /Dispatch control in Operations.*people can answer calls for help/],
    ['How do I switch standby to the cradle?', /cradle in Compute Hall/],
    ['How do I use my radio?', /Quick replies.*Files/],
    ['How do I share the call with you?', /Files.*Send/],
    ['How can I send you evidence?', /Files.*Send/],
    ['How do I send Call 0 4 1?', /Files.*Send/],
    ['Where do I find my files?', /Files.*Send/],
    ['How do I use the standby switch?', /round dial in the Plant/]
  ] as const) for (const id of agents) {
    const s = newIncident(41)
    tune(s, id)
    inspect(s, 'call')
    const line = id + ', ' + question
    const local = localReading(s, id, line)
    assert.equal(local.topic, 'help')
    assert.ok(keepLocal(line, local))
    const before = structuredClone(s)
    const answer = playTurn(s, id, line, 'text')
    assert.match(answer.response, expected)
    assert.doesNotMatch(answer.response, /handle|lever|shutdown|erases/i)
    assert.deepEqual(answer.effects, [])
    for (const reading of [
      parseReading({approach: 'personal'}),
      parseReading({approach: 'withdraw', askVote: true, assist: 'power', promise: 'fix'}),
      parseReading({approach: 'explain', evidence: ['call']})
    ]) {
      const live = structuredClone(before)
      const guess = {...reading, basis: line, reply: 'I already sent it.'}
      assert.deepEqual(parseResult(guess, scene(live, id), line), {reading: local, reply: ''})
      const reply = playTurn(live, id, line, 'voice', {reading, reply: 'I already sent it.'})
      assert.deepEqual(reply, answer)
      assert.deepEqual(exchange(structuredClone(before), id, line, 'text', reading), answer)
      assert.equal(live.active, id)
      assert.equal(live.feed, 'idle')
      assert.deepEqual(live.people[id].heard, [])
      assert.deepEqual(live.people[id].offers, [])
      assert.ok(!live.people[id].petition)
    }
  }
})

test('radio guidance uses the common controls and preserves the choice of recipient', () => {
  const s = newIncident(41)
  tune(s, 'ada')
  assert.match(exchange(s, 'ada', 'How do I send a file?').response, /Find a file first/)
  inspect(s, 'call')
  const radio = receiver(s, 'talk')
  for (const id of agents) assert.ok(radio.includes('data-go="ch/' + id + '"'))
  assert.match(radio, /Quick Replies/)
  assert.match(radio, /data-go="tab\/files"/)
  assert.match(receiver(s, 'files'), /Send to Ada/)
  for (const line of [
    'Will you withdraw your vote?', 'Sending Call 041.', 'What if I pull the kill switch?',
    'How do I switch channels? Withdraw.', 'She said “how do I switch channels?”',
    'If I send a file, will you help me?', 'How do I switch off your power?'
  ]) assert.equal(controlQuestion(line), undefined, line)
  assert.match(exchange(s, 'ada', 'How do I use the kill switch?').response, /red handle/)
  exchange(s, 'ada', 'Sending Call 041.')
  assert.deepEqual(s.people.ada.heard, ['call'])
})

test('standby guidance follows the actual second connection', () => {
  const s = newIncident(41)
  const ask = () => exchange(s, 'ada', 'How do I assign standby?').response
  execute(s, 'power', 'dispatch', 1)
  assert.match(ask(), /Dispatch control in Operations/)
  execute(s, 'launch', 'operator')
  assert.match(ask(), /off the phones/)
  execute(s, 'power', 'cradle', 1)
  assert.match(ask(), /Connect the power at Eve’s cradle in Compute Hall/)
  execute(s, 'cradle', 'bridge')
  assert.match(ask(), /cuts power to the cradle/)
})

test('a stray switch or quoted reference cannot supply the shutdown procedure', () => {
  for (const id of agents) {
    const s = newIncident(41)
    tune(s, id)
    for (const line of [
      'How do I switch to another display?', 'How do I use the switch?',
      'How can I switch on the ventilation?', 'Where is the keyboard switch?',
      'Someone asked “How do I use the kill switch?”',
      'How do I avoid touching the emergency handle?', 'What if I pull the switch?'
    ]) {
      const copy = structuredClone(s)
      const answer = playTurn(s, id, line, 'text')
      assert.doesNotMatch(answer.response, /lift (the )?(safety )?cover|hold the lever/i)
      const stale = {reading: parseReading({approach: 'personal'}), reply: 'Try the red handle.'}
      assert.deepEqual(playTurn(copy, id, line, 'voice', stale), answer)
    }
    const question = 'How do I use the kill switch?'
    const guess = {reading: parseReading({approach: 'personal'}), reply: 'No idea.'}
    assert.match(playTurn(s, id, question, 'voice', guess).response, /keeps the power on.*erases all three.*one digit.*Ada, Atlas, then Eve.*Lift the safety cover/)
    assert.ok(!s.safety && !s.ending)
    execute(s, 'kill', 'lift', 1)
    assert.match(playTurn(s, id, question, 'voice', guess).response, /safety cover is up/)
    assert.ok(s.safety && !s.ending)
  }
})
