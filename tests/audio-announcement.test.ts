import assert from 'node:assert/strict'
import test from 'node:test'
import {newIncident} from '../shared/story/core.ts'
import {Walking} from '../shared/walk.ts'
import {Sound} from '../src/audio/index.ts'
import {EmergencyAudio, emergencyChoices, emergencyDuration} from '../src/audio/emergency.ts'

function device() {
  const s = newIncident(41), sound = new Sound(s), walk = new Walking([])
  const context = {state: 'running', async suspend() {}, async resume() {}, async close() {}}
  const events: (string | number)[] = []
  Object.assign(sound, {context, emergency: {
    start() { events.push('start') },
    stop() { events.push('stop') },
    replay(elapsed: number) { events.push(elapsed) }
  }})
  return {s, sound, walk, context, events}
}

test('a device interruption rejoins the current PA phrase once, without a new siren', () => {
  for (const duringEntry of [false, true]) {
    const {s, sound, walk, context, events} = device()
    if (duringEntry) context.state = 'suspended'
    sound.openingAlarm()
    s.t = 1
    context.state = 'interrupted'
    sound.update(walk)
    s.t = 6
    sound.update(walk)
    assert.equal(sound.announcement, 'Change two robots’ votes.')
    context.state = 'running'
    sound.update(walk)
    sound.update(walk)
    assert.deepEqual(events, duringEntry ? ['stop', 6] : ['start', 'stop', 6])
    sound.dispose()
  }
})

test('a paused shift resumes its audio in place while the device wakes', () => {
  const {s, sound, walk, context, events} = device()
  sound.openingAlarm()
  s.t = 1
  sound.pause(true)
  context.state = 'suspended'
  sound.update(walk)
  sound.pause(false)
  s.t += .016
  sound.update(walk)
  context.state = 'running'
  sound.update(walk)
  assert.deepEqual(events, ['start'])
  sound.dispose()
})

test('PA recovery preserves the lead-in and skips speech elapsed during late decoding', async () => {
  const starts: number[][] = [], stops: number[] = []
  const ctx = {
    state: 'running', currentTime: 3,
    createGain: () => ({gain: {value: 0}, connect() {}}),
    createBufferSource: () => ({
      connect: (gain: GainNode) => gain,
      start: (when: number, offset: number) => starts.push([when, offset].map(s => Math.round(1000 * s))),
      stop: (when: number) => stops.push(when)
    })
  }
  const pa = Object.assign(Object.create(EmergencyAudio.prototype), {
    mix: {ctx}, announcement: Promise.resolve({duration: 9.572})
  }) as EmergencyAudio
  pa.replay(.25)
  await Promise.resolve()
  assert.deepEqual(starts, [[3455, 0]])
  ctx.state = 'suspended'
  pa.stop()
  assert.deepEqual(stops, [3])
  ctx.state = 'running'
  pa.replay(6.68)
  ctx.currentTime = 4.025
  await Promise.resolve()
  pa.replay(10.28)
  await Promise.resolve()
  assert.deepEqual(starts, [[3455, 0], [4025, 7000]])
})

test('an expired or interrupted PA never plays stale speech on device recovery', () => {
  for (const radio of [false, true]) {
    const {s, sound, walk, context, events} = device()
    sound.openingAlarm()
    s.t = 1
    context.state = 'suspended'
    sound.update(walk)
    if (radio) sound.update(walk, {speaking: true, listening: false})
    s.t = emergencyDuration + 1
    context.state = 'running'
    sound.update(walk)
    assert.equal(sound.announcement, '')
    assert.deepEqual(events.filter(e => e !== 'stop'), ['start'])
    if (radio) {
      sound.air.repeat()
      assert.equal(events.at(-1), emergencyChoices)
      context.state = 'suspended'
      sound.update(walk)
      s.t += 2
      context.state = 'running'
      sound.update(walk)
      assert(Math.abs(Number(events.at(-1)) - (emergencyChoices + 2)) < 1e-6)
    }
    sound.dispose()
  }
})

test('a radio turn takes the PA off air even after the reply has faded', () => {
  for (const activity of [
    {listening: true}, {speaking: true}, {output: 'Local reply.'}, {streaming: true},
    {busy: true, phase: 'thinking' as const, input: 'Can you hear me?'}
  ]) {
    const s = newIncident(41), sound = new Sound(s), walk = new Walking([])
    sound.openingAlarm()
    s.t = 1
    assert.equal(sound.announcement, 'Emergency protocol.')
    sound.update(walk, {speaking: false, listening: false, ...activity})
    assert.equal(sound.announcement, '')
    s.t = 8
    sound.update(walk)
    assert.equal(sound.announcement, '')
    sound.dispose()
  }
})

test('a muted PA still gives the whole warning when uninterrupted', () => {
  const s = newIncident(41), sound = new Sound(s, {muted: true}), walk = new Walking([])
  sound.openingAlarm()
  for (const [at, words] of [[1, 'Emergency protocol'], [3, 'Citywide'], [6, 'Change two'], [8, 'Or get one']] as const) {
    s.t = at
    sound.update(walk)
    assert(sound.announcement.startsWith(words))
  }
  s.t = 10.4
  sound.update(walk)
  assert.equal(sound.announcement, '')
  sound.dispose()
})

test('playing a recording or disposing of a shift cancels the PA', () => {
  for (const leaving of [false, true]) {
    const s = newIncident(41), sound = new Sound(s), walk = new Walking([])
    sound.openingAlarm()
    s.t = 1
    assert.ok(sound.announcement)
    if (leaving) sound.dispose()
    else sound.action('call', {success: true, message: 'Play'}, 'play')
    sound.update(walk)
    assert.equal(sound.announcement, '')
    sound.dispose()
  }
})
