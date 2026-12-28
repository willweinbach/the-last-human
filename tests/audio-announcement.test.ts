import assert from 'node:assert/strict'
import test from 'node:test'
import {newIncident} from '../shared/story/core.ts'
import {Walking} from '../shared/walk.ts'
import {Sound} from '../src/audio/index.ts'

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
