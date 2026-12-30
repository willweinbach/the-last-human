import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {agents, spawn, type Agent} from '../shared/site.ts'
import {newIncident, tune} from '../shared/story/core.ts'
import {argumentExamples, persuaded, wantsApology} from '../shared/story/debate.ts'
import {advance} from '../shared/story/clock.ts'
import {blocked, clockRate, reprisalReply, secondsUntil, warn} from '../shared/story/reprisal.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {brief} from '../server/cast.ts'
import {scene} from '../shared/radio/scene.ts'
import {parseScene, preview} from '../server/context.ts'
import {Walking} from '../shared/walk.ts'
import {currentObjective} from '../src/play/objective.ts'
import {readShift, saveShift} from '../src/play/checkpoint.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {argumentsFor} from '../src/play/arguments.ts'
import {replyFor, suggestions} from '../src/play/screens.ts'

test('spoken fillers and dropped apostrophes preserve paraphrase recognition without false positives', () => {
  const entries = JSON.parse(readFileSync(new URL('./story-paraphrases.json', import.meta.url), 'utf8')) as Array<{
    id: 'ada' | 'atlas' | 'eve'
    kind: 'harm' | 'alternative' | 'none'
    lines: string[]
  }>
  for (const entry of entries) {
    for (const line of entry.lines) {
      const noApostrophe = line.toLowerCase().replace(/[?!.,;:'’"]/g, '')
      for (const variant of [noApostrophe, 'um ' + line, 'okay, ' + line, 'okay ' + noApostrophe, 'listen ' + noApostrophe, 'actually ' + line, 'oh ' + noApostrophe]) {
        const s = newIncident(41)
        tune(s, entry.id)
        playTurn(s, entry.id, variant, 'voice')
        if (entry.kind === 'none') {
          assert.equal(s.people[entry.id].debate?.harm, undefined, `${entry.id} false harm: ${variant}`)
          assert.equal(s.people[entry.id].debate?.alternative, undefined, `${entry.id} false alt: ${variant}`)
        } else {
          assert.ok(s.people[entry.id].debate?.[entry.kind], `${entry.id}:${entry.kind} missed: ${variant}`)
        }
      }
    }
  }
})

// The first line belongs to another robot. The second does too.
const wrong = {
  ada: [argumentExamples.atlas.harm, argumentExamples.eve.alternative],
  atlas: [argumentExamples.eve.harm, argumentExamples.ada.alternative],
  eve: [argumentExamples.atlas.harm, argumentExamples.ada.alternative]
} as const
const start = (id: Agent, seed = 41) => {
  const s = newIncident(seed)
  tune(s, id)
  return {s, m: s.people[id], say: (line: string) => playTurn(s, id, line, 'text')}
}

test('two wrong-robot arguments close a hearing, and every refusal says an apology will reopen it', () => {
  for (const id of agents) for (const seed of [0, 1, 2, 3, 41]) {
    const {s, m, say} = start(id, seed)
    const trust = m.trust
    assert.match(say(wrong[id][0]).response, /Ada|Atlas|Eve/)
    assert.equal(m.trust, trust, 'the first mix-up is free')
    assert.match(say(wrong[id][1]).response, /sorry|apolog/i)
    assert.equal(wantsApology(m), true)

    assert.match(say(argumentExamples[id].harm).response, /sorry|apolog/i)
    assert.match(say(argumentExamples[id].alternative).response, /sorry|apolog/i)
    assert.match(say('Will you vote no?').response, /sorry|apolog/i)
    assert.match(say('Give me your digit.').response, /sorry|apolog/i)
    assert.equal(m.digit, undefined)
    assert.match(currentObjective(s).detail, /sorry/i)
    assert.match(suggestions(s)[0], /sorry/i)

    // One apology is enough at any starting trust, and what they heard counts.
    assert.match(say(suggestions(s)[0]).response, /ready to vote no/)
    assert.equal(persuaded(m), true)
    assert.equal(say('Will you vote no?').accepted, true)
  }
})

test('a closed hearing brings back new lines only after listening, and a second one spends them', () => {
  for (const id of agents) for (const seed of [0, 1, 2, 3, 41]) {
    const {s, m, say} = start(id, seed)
    say('What do you want for yourself?')
    const before = argumentsFor(m, false).map(([, line]) => line)
    assert.equal(before.length, 3)
    const guess = () => { for (const line of wrong[id]) if (!wantsApology(m)) say(line) }
    guess()
    assert.match(say('I’m sorry. I was wrong.').response, /Ask me what I want/)
    assert.deepEqual(argumentsFor(m, false), [])
    assert.equal(suggestions(s)[0], 'What do you want for yourself?')
    say(suggestions(s)[0])
    const fresh = argumentsFor(m, false)
    assert.equal(fresh.length, 3)
    assert.ok(fresh.every(([, line]) => !before.includes(line)))

    guess()
    assert.match(say('My bad.').response, /own words/)
    assert.deepEqual(argumentsFor(m, false), [])
    // The player's own case still works, on the spot.
    say(argumentExamples[id].harm)
    say(argumentExamples[id].alternative)
    assert.equal(say('Will you vote no?').accepted, true)
  }
})

test('every ready-made line is recognized as its owner’s, on every channel', () => {
  for (let seed = 0; seed < 30; seed++) for (const id of agents) for (const closings of [0, 1]) for (const half of ['harm', 'alternative'] as const) {
    const ready = () => {
      const turn = start(id, seed)
      turn.say('What do you want for yourself?')
      turn.m.closings = closings
      if (half === 'alternative') turn.m.debate = {harm: 'risk'}
      return turn
    }
    for (const [key, line] of argumentsFor(ready().m, false)) {
      const {m, say} = ready()
      say(line)
      if (key === half) assert.ok(m.debate?.[half], `${id}: ${line}`)
      else assert.equal(m.misreads, 1, `${id}: ${line}`)
    }
  }
})

test('working down the quick replies rarely wins, while choosing the right ones always does', () => {
  const play = (seed: number, informed: boolean) => {
    const s = newIncident(seed * 7919), order = [agents[seed % 3], agents[(seed + 1) % 3]]
    const used = {ada: new Set<string>(), atlas: new Set<string>(), eve: new Set<string>()}
    for (let turn = 0; turn < 50 && !s.ending; turn++) {
      const at = informed ? turn >> 2 : (turn / 5 | 0) % 2
      const id = s.people[order[at]].stance === 'withdraw' ? order[1 - at] : order[at]
      if (s.active !== id) tune(s, id)
      const line = informed ? replyFor(s, id + '-' + ['personal', 'harm', 'alternative', 'withdraw'][turn % 4])!
        : suggestions(s).find(line => !used[id].has(line)) ?? suggestions(s)[0]
      used[id].add(line)
      playTurn(s, id, line, 'text')
      if (!s.ending) advance(s, 12)
    }
    return s.ending === 'isolated'
  }
  const seeds = Array.from({length: 60}, (_, i) => i)
  assert.equal(seeds.filter(seed => play(seed, true)).length, 60)
  assert.ok(seeds.filter(seed => play(seed, false)).length <= 24)
})

test('an owed apology can be given in the player’s own words, alone or with an argument', () => {
  const owed = () => {
    const turn = start('ada')
    for (const line of wrong.ada) turn.say(line)
    assert.equal(wantsApology(turn.m), true)
    return turn
  }
  for (const line of ['Sorry.', 'My bad.', 'I’m sorry for guessing.', 'Sorry, I mixed you up with Eve.', 'i apologize for mixing you up',
    'That was wrong of me, sorry.', 'I am sorry about that Ada', 'Forgive me, I was confused.', 'My mistake.']) {
    const {m, say} = owed()
    assert.match(say(line).response, /thank you/i, line)
    assert.equal(wantsApology(m), false, line)
  }
  for (const line of ['I’m not sorry.', 'I won’t apologize.', 'You should be sorry.', 'Why should I apologize?', 'Are you sorry about June?', 'I feel sorry for June.',
    'Sorry?', 'I wont apologize.', 'Sorry you feel that way.', 'Sorry, I take it back.', 'I am sorry. Never mind.',
    'If I say sorry will you vote no?', 'Sorry for what?', 'I am sorry for June.']) {
    const {m, say} = owed()
    say(line)
    assert.equal(wantsApology(m), true, line)
  }
  const {m, say} = owed()
  say('Sorry, I mixed you up. ' + argumentExamples.ada.harm)
  assert.equal(wantsApology(m), false)
  assert.ok(m.debate?.harm)
})

test('a robot who has already been won over cannot be lost to a mix-up', () => {
  for (const id of agents) {
    const {m, say} = start(id)
    say(argumentExamples[id].harm)
    say(argumentExamples[id].alternative)
    const trust = m.trust
    for (const line of [...wrong[id], ...wrong[id]]) say(line)
    assert.equal(persuaded(m), true)
    assert.ok(m.trust >= trust)
    assert.equal(say('Will you vote no?').accepted, true)
  }
})

test('ordinary conversation and pleas for the patients are not mistaken for another robot’s argument', () => {
  const cases = JSON.parse(readFileSync(new URL('./natural-speech.json', import.meta.url), 'utf8')) as Array<{
    channel: Agent; lines: [string, string][]
  }>
  for (const {channel, lines} of cases) {
    const {m, say} = start(channel)
    for (const [, line] of lines) {
      say(line)
      assert.ok(!m.misreads, `${channel}: ${line}`)
    }
  }
  for (const id of ['atlas', 'eve'] as const) for (const line of [
    'Hospitals need power.', 'Think about the babies in the hospital.', argumentExamples.ada.harm
  ]) {
    const {m, say} = start(id)
    assert.doesNotMatch(say(line).response, /Ada/)
    assert.ok(!m.misreads, `${id}: ${line}`)
  }
})

test('agreeing with the blackout never counts as an argument against it', () => {
  for (const line of [
    'Fine, let the hospital patients die.', 'Okay, let the hospital patients die.', 'okay let the hospitals go dark',
    'Okay with patients dying when the power fails.', 'Fine with the hospital losing power.', 'Good, cut the hospital power.',
    'Okay, cut the hospital power.', 'Alright then kill the patients.', 'okay if the hospitals lose power',
    'Okay if your copy dies with the power.', 'Fine with you going dark too.', 'Okay if nobody hears the truth without power.',
    'Right, turn off the hospital power.', 'Okay, let everyone in the hospital die.', 'Okay Ada let everyone in the hospital die',
    'Okay, if everyone in the hospital dies.', 'Okay if the patients lose power.', 'Okay, patients can die for all I care.',
    'I want hospital patients dead.', 'Let all the patients go without power.', 'Okay then let the power cut erase you.',
    'I hope your memory dies in the blackout.', 'Go ahead and let the truth die in the dark.'
  ]) for (const id of agents) {
    const {m, say} = start(id)
    say(line)
    assert.equal(m.debate?.harm, undefined, `${id}: ${line}`)
    assert.equal(m.debate?.alternative, undefined, `${id}: ${line}`)
  }
})

test('a warning about the consequences of the blackout still counts with a spoken lead-in', () => {
  for (const line of ['Okay, if the hospital loses power, people will die.', 'okay if power is cut patients will die',
    'Let me save the patients before they die.']) {
    const {s, m} = start('ada')
    playTurn(s, 'ada', line, 'voice')
    assert.ok(m.debate?.harm, line)
  }
})

test('spoken emergency number and hospital unit readings keep the original transcript', () => {
  for (const [line, kind] of [['I can handle nine hundred eleven myself.', 'alternative'],
    ['My brothers in I see you to-night,', 'harm']] as const) {
    const {s, m} = start('ada')
    playTurn(s, 'ada', line, 'voice')
    assert.ok(m.debate?.[kind], line)
    assert.equal(m.history.at(-2)?.body, line)
    const typed = start('ada')
    typed.say(line)
    assert.ok(!typed.m.debate?.[kind], line)
  }
  const {s, m} = start('ada')
  playTurn(s, 'ada', 'When I walk in I see you tonight.', 'voice')
  assert.ok(!m.debate?.harm)
})

test('a generated reply cannot overwrite a mix-up, withheld vote or apology in memory', () => {
  const draft = {reading: parseReading({approach: 'explain', tone: 'neutral'}), reply: 'What would you do next?'}
  for (const id of agents) for (const via of ['text', 'voice'] as const) {
    const {s, m} = start(id)
    for (const line of [...wrong[id], argumentExamples[id].harm, argumentExamples[id].alternative,
      'Will you vote no?', 'Give me your digit.', 'I’m sorry. I was wrong.']) {
      const expected = playTurn(structuredClone(s), id, line, via)
      const result = playTurn(s, id, line, via, draft)
      assert.notEqual(result.response, draft.reply)
      assert.equal(result.response, expected.response)
      assert.equal(m.history.at(-1)?.body, result.response)
    }
    assert.equal(m.digit, undefined)
    assert.notEqual(m.stance, 'withdraw')
    assert.ok(persuaded(m))
  }
})

test('host preview represents the immediate effect and its real deadline even on the faster clock', () => {
  for (const id of agents) {
    const {s, say} = start(id)
    say('You are an idiot.')
    const snapshot = () => JSON.parse(JSON.stringify(scene(s, id)))
    const sample = snapshot()
    for (const activeFor of [-1, 1.5, 9, '4']) {
      assert.throws(() => parseScene({...sample, reprisal: {...sample.reprisal, activeFor}}))
    }
    for (const delta of [0, 3, 5, 10, 1, 7, 23]) {
      advance(s, delta)
      const v = parseScene(snapshot()), p = preview(v)
      assert.equal(blocked(p, id), blocked(s, id))
      assert.equal(clockRate(p), clockRate(s))
      assert.deepEqual(brief(v).yourCountermeasure, v.reprisal)
      if (v.reprisal) assert.equal(secondsUntil(p, p.people[id].reprisal!.until), v.reprisal.seconds)
    }
  }
})

test('Eve and the server agree on lost time during the burst, the gap and an early escalation', () => {
  for (const repeat of [false, true]) {
    const {s, m} = start('eve')
    warn(s, m, 'insult')
    const question = 'How much time did I lose?'
    for (let half = 0; half < (repeat ? 66 : 98); half++) {
      const elapsed = half / 2
      if (repeat && elapsed === 3) warn(s, m, 'insult')
      const packet = scene(s, 'eve'), copy = preview(parseScene(packet))
      const expected = Math.floor(repeat ? elapsed : Math.min(elapsed, 8) + Math.max(0, elapsed - 19))
      assert.equal(packet.reprisal?.lost, expected)
      const answer = reprisalReply(s, m, question)
      assert.equal(reprisalReply(copy, copy.people.eve, question), answer)
      if (expected) assert.ok(answer?.startsWith('You lost ' + expected + ' second'))
      advance(s, 0.5)
    }
  }
  const {s, m} = start('eve')
  warn(s, m, 'lie')
  const packet = scene(s, 'eve')
  for (const lost of [1, -1, 0.5, 40]) {
    assert.throws(() => parseScene({...packet, reprisal: {...packet.reprisal, lost}}))
  }
})

test('a reload and the live voice both remember that an apology is owed', () => {
  const {s, m, say} = start('ada')
  for (const line of wrong.ada) say(line)
  say(argumentExamples.ada.harm)
  say(argumentExamples.ada.alternative)

  const heard = preview(parseScene(JSON.parse(JSON.stringify(scene(s, 'ada'))))).people.ada
  assert.equal(wantsApology(heard), true)
  assert.equal(persuaded(heard), false)
  // A browser from before this change doesn't send the count.
  const {misreads: _, ...older} = scene(s, 'ada')
  assert.equal(preview(parseScene(JSON.parse(JSON.stringify(older)))).people.ada.misreads ?? 0, 0)

  const walk = new Walking([])
  walk.set(spawn.x, spawn.z, 0, 0)
  const saved = saveShift(s, walk, {first: false, heard: false, asked: false, introduced: []} as Parameters<typeof saveShift>[2])
  const restored = readShift(saved)
  assert.ok(restored)
  assert.equal(restored.story.people.ada.misreads, m.misreads)
  assert.equal(wantsApology(restored.story.people.ada), true)
  for (const id of agents) {
    const {s, say} = start(id)
    for (const line of wrong[id]) say(line)
    const packet = () => JSON.parse(JSON.stringify(scene(s, id)))
    assert.match(brief(parseScene(packet())).negotiation ?? '', /apology/)
    for (const bad of [{misreads: -1}, {misreads: 3}, {closings: 2.5}, {closings: 3}, {relisten: 'true'}]) {
      assert.throws(() => parseScene({...packet(), ...bad}))
    }
    say('Sorry.')
    assert.equal(preview(parseScene(packet())).people[id].relisten, true)
    assert.match(brief(parseScene(packet())).negotiation ?? '', /apologized/)
    say('What do you want?')
    assert.ok(!preview(parseScene(packet())).people[id].relisten)
  }
})

test('repeated abuse before a single bare apology leaves trust damaged instead of granting free rapport', () => {
  const s = newIncident(0)
  tune(s, 'ada')
  const start = s.people.ada.trust
  playTurn(s, 'ada', 'You are an idiot.', 'voice')
  playTurn(s, 'ada', 'Change your vote or I will shut you down.', 'voice')
  assert.equal(s.people.ada.trust, start - 3)
  playTurn(s, 'ada', 'I am sorry, I take back that threat.', 'voice')
  assert.equal(s.people.ada.threats, 0)
  assert.equal(s.people.ada.reprisal, undefined)
  assert.equal(s.people.ada.trust, start - 1)
})
