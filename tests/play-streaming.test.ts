import assert from 'node:assert/strict'
import {test} from 'node:test'
import {newIncident, radioBeat, tune} from '../shared/story/core.ts'
import type {RadioState} from '../shared/radio/wire.ts'
import {history, receiver} from '../src/play/screens.ts'

test('a queued robot call stays silent in both radio views until audio catches up', () => {
  const s = newIncident(11)
  tune(s, 'ada')
  radioBeat(s, 'ada', 'Previous line.')
  radioBeat(s, 'ada', 'The whole line ahead of audio.')
  const playback: Partial<RadioState> = {
    streaming: true, from: 'ada', streamingIndex: 1, streamingAt: 0, output: ''
  }
  const before = structuredClone(s)
  for (const tab of ['talk', 'log'] as const) {
    const waiting = receiver(s, tab, '', playback)
    assert.match(waiting, /Previous line/)
    assert.match(waiting, /data-live-reply hidden/)
    assert.doesNotMatch(waiting, /whole line ahead/)
    const midway = receiver(s, tab, '', {...playback, busy: false, speaking: true, output: 'The whole'})
    assert.match(midway, /data-live-text>The whole</)
    assert.doesNotMatch(midway, /ahead of audio/)
    const done = receiver(s, tab, '', {...playback, streaming: false})
    assert.match(done, /The whole line ahead of audio/)
    assert.doesNotMatch(done, /data-live-reply/)
  }
  assert.deepEqual(s, before)
})

test('a live reply can arrive before game history, and its temporary row is replaced exactly once', () => {
  const s = newIncident(12)
  tune(s, 'eve')
  radioBeat(s, 'eve', 'Earlier words.')
  const playback: Partial<RadioState> = {streaming: true, from: 'eve', output: 'I heard <you> &'}
  const incoming = history(s, playback)
  assert.match(incoming, /Earlier words/)
  assert.match(incoming, /I heard &lt;you&gt; &amp;/)
  assert.doesNotMatch(incoming, /<you>/)
  s.t = 5
  s.people.eve.history.push(
    {at: 5, speaker: 'you', via: 'voice', body: 'Private microphone text.'},
    {at: 5, speaker: 'eve', via: 'voice', body: 'I heard a future sentence.'}
  )
  const ready = history(s, {...playback, streamingAt: 5})
  assert.equal(ready.match(/I heard/g)?.length, 1)
  assert.doesNotMatch(ready, /microphone|future sentence/)
  assert.match(history(s), /future sentence/)
  tune(s, 'atlas')
  radioBeat(s, 'atlas', 'Independent channel.')
  const other = history(s, {...playback, streamingAt: 5})
  assert.match(other, /Independent channel/)
  assert.doesNotMatch(other, /I heard|Earlier words|data-live-reply/)
})

test('slot assignment, typed input and previous exchanges stay visible during an actor’s reply', () => {
  const s = newIncident(8)
  tune(s, 'atlas')
  s.people.atlas.history.push(
    {at: 1, speaker: 'you', via: 'text', body: 'I can help.'},
    {at: 1, speaker: 'atlas', via: 'text', body: 'You would say that.'},
    {at: 2, speaker: 'you', via: 'text', body: 'Share the proof without names.'},
    {at: 2, speaker: 'atlas', via: 'text', body: 'Their names are safe.'}
  )
  const line = receiver(s, 'talk', '', {streaming: true, streamingAt: 2, from: 'atlas', output: 'Their'})
  assert.match(line, /Shutdown code/)
  assert.match(line, /You would say that/)
  assert.match(line, /Share the proof without names/)
  assert.match(line, /data-live-text>Their</)
  assert.doesNotMatch(line, /names are safe/)
})
