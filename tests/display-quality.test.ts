import assert from 'node:assert/strict'
import {test} from 'node:test'
import {configureGraphics, restorePreferences, useFourK} from '../src/play/preferences.ts'
import {PictureTiming, pictureSize, selectPicture, SLOW_FRAME_SECONDS, SAMPLE_SECONDS, WARMUP_SECONDS} from '../src/play/picture.ts'
import {settings} from '../src/play/view.ts'

test('Automatic renders physical display pixels without oversampling a smaller screen', () => {
  const p = restorePreferences({}, false, false)
  const timing = new PictureTiming()
  const sizing = timing.sizing(p, false)
  assert.equal(sizing, 'native')
  for (const [width, height, ratio] of [[3840, 2160, 1], [2048, 1080, 2], [1920, 1080, 2],
    [2160, 3840, 1], [1920, 1080, 1], [1728, 1117, 2], [2560, 1440, 1]]) {
    assert.deepEqual(pictureSize(p, sizing, width, height, ratio), [width * ratio, height * ratio])
  }
  assert.deepEqual(pictureSize(p, sizing, 5120, 2880, 1), [3840, 2160])
  assert.deepEqual(pictureSize(p, sizing, 3840, 2160, 1, 2048), [2048, 1152])
  const touch = restorePreferences({}, true, false)
  assert.equal(touch.quality, 'compact')
  assert.deepEqual(pictureSize(touch, timing.sizing(touch, false), 390, 844, 3), [780, 1688])
  const [tw, th] = pictureSize(touch, timing.sizing(touch, false), 834, 1194, 2)
  assert(tw * th <= 1450000 && tw * th > 1440000)
})

test('the three manual choices persist and pin the render setting', () => {
  const p = restorePreferences({captionSize: 1.15}, false, true)
  for (const choice of ['4k','light','balanced','automatic']) {
    assert(selectPicture(p, choice))
    const saved = restorePreferences(JSON.parse(JSON.stringify(p)), false, false)
    assert.equal(saved.picture, choice)
    assert.equal(useFourK(saved), choice === '4k')
    assert.equal(saved.captionSize, 1.15)
    assert(saved.reduced)
    assert.equal(settings(saved).match(/ selected>/g)?.length, 1)
    assert(settings(saved).includes(`value="${choice}" selected>`))
    const mode = new PictureTiming().sizing(saved, false)
    assert.equal(mode, choice === 'automatic' ? 'native' : 'fixed')
    if (choice === '4k') assert.deepEqual(pictureSize(saved, mode, 1440, 810, 1), [3840, 2160])
  }
  assert(!selectPicture(p, 'constructor'))
  assert(!selectPicture(p, 'bad'))
  assert.equal(p.picture, 'automatic')
  for (const q of ['q=high','q=compact','fourK=0','fourK=1']) {
    const pref = restorePreferences({}, false, false)
    assert.equal(new PictureTiming().sizing(pref, configureGraphics(pref, new URLSearchParams(q))), 'fixed')
  }
})

test('regular browser ticks cannot hide slow WebGPU submissions from automatic sizing', () => {
  const timing = new PictureTiming()
  for (let i = 0; i < 420; i++) timing.sample(1 / 60, true, i % 2 === 0)
  assert(!timing.reduced)
  timing.reset()
  for (let i = 0; i < 420; i++) timing.sample(1 / 60, true, i % 4 === 0)
  assert(timing.reduced)
})

test('only sustained eligible slow frames can make one automatic reduction per shift', () => {
  const clock = new PictureTiming(), p = restorePreferences({}, false, false)
  const frame = SLOW_FRAME_SECONDS * 1.5
  const duration = WARMUP_SECONDS + SAMPLE_SECONDS
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < Math.floor(duration / frame) - 1; i++) assert(!clock.sample(frame, true))
    assert(!clock.sample(frame, false))
    assert(!clock.sample(4, true))
  }
  for (let i = 0; i < 1200; i++) assert(!clock.sample(i % 10 === 0 ? .1 : .016, true))
  assert.equal(clock.sizing(p, false), 'native')
  let changes = 0
  for (let i = 0; i < 2200; i++) if (clock.sample(i > 1000 ? .01 : frame, true)) changes++
  assert.equal(changes, 1)
  assert.equal(clock.sizing(p, false), 'reduced')
  assert.equal(p.picture, 'automatic')
  assert.deepEqual(pictureSize(p, 'reduced', 3840, 2160, 1), [2812, 1582])
  assert.deepEqual(pictureSize(p, 'reduced', 1920, 1080, 1), [1536, 864])
  assert.equal(clock.sizing(p, true), 'fixed')
})
