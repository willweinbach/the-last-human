import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { exposures } from '../tools/landing/plates.mjs'

const read = file => JSON.parse(readFileSync(new URL('../Cinema/Signal/' + file, import.meta.url)))
const { shots, frames } = read('edit.json')

test('each opening shot has a full render profile and maps to its own camera frames', () => {
  const cameras = read('src/native/cameras.json')
  assert.deepEqual(Object.keys(cameras), shots.map(s => s.name))
  for (const shot of shots) {
    const { stage, samples, stop, shutter } = cameras[shot.name]
    assert.match(stage, /^v\d+$/)
    assert.ok(Number.isInteger(samples) && samples > 0 && stop > 0 && shutter > 0, shot.name)
    assert.deepEqual(exposures(shot.start, shot.count), [{ shot, skip: 0, length: shot.count }])
  }
})

test('a continuous trailer range preserves all three cuts and the original camera offsets', () => {
  const positions = (first, count) => exposures(first, count).map(({ shot, skip, length }) =>
    [shot.name, shot.first + skip, length])
  assert.deepEqual(positions(531, 228), [
    ['ada-plan', 1, 72], ['atlas-plan', 1, 72], ['eve-plan', 1, 84]
  ])
  assert.deepEqual(positions(94, 5), [['run-wide', 99, 2], ['run-close', 1, 3]])
  assert.deepEqual(positions(41, 1), [['run-wide', 46, 1]])
  assert.throws(() => exposures(-1, 2))
  assert.throws(() => exposures(0, 1.5))
  assert.throws(() => exposures(frames - 1, 2))
})
