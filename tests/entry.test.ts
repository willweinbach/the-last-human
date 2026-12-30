import {test} from 'node:test'
import assert from 'node:assert/strict'
import {firstPicture, openingAudio} from '../src/play/entry.ts'

test('the room stays covered through presentation and a late orientation change', async () => {
  let screen = [390, 844]
  const draws: number[][] = []
  let shown = 0
  const camera = {
    w: 0, h: 0, lost: false,
    resize() { [this.w, this.h] = screen },
    async presented() { shown++ }
  }
  const ready = await firstPicture(camera, () => true, () => draws.push([camera.w, camera.h]),
    {nextFrame: async () => { screen = [844, 390] }})
  assert(ready)
  assert.deepEqual(draws, [[390, 844], [844, 390]])
  assert.equal(shown, 2)
})

for (const at of ['resize', 'draw', 'submit', 'replace']) {
  test('no early shift or stale frame when a device is lost at ' + at, async () => {
    let current = true, draws = 0
    const camera = {
      w: 800, h: 600, lost: false,
      resize() { if (at === 'resize') this.lost = true },
      async presented() { if (at === 'submit') this.lost = true }
    }
    const ready = await firstPicture(camera, () => current, () => {
      draws++
      if (at === 'draw') camera.lost = true
    }, {nextFrame: async () => { current = false }})
    assert(!ready)
    assert.equal(draws, at === 'resize' ? 0 : 1)
  })
}

test('wait for the selected recording, with a bounded fallback for failed or stalled audio', async () => {
  let finish!: () => void
  const clip = new Promise<void>(resolve => { finish = resolve })
  let ready = false
  const opening = openingAudio([Promise.reject(Error('unavailable')), clip]).then(() => { ready = true })
  await new Promise(resolve => setImmediate(resolve))
  assert(!ready)
  finish()
  await opening
  assert(ready)
  await openingAudio([undefined, new Promise(() => {})], 1)
})

test('the final handoff reuses a warm frame at its original size but waits for the GPU', async () => {
  let side = 820, draws = 0, shown = 0
  const camera = {
    w: 820, h: 390, lost: false,
    resize() { this.w = side },
    async presented() { shown++ }
  }
  const options = {warm: true, nextFrame: async () => {}}
  assert(await firstPicture(camera, () => true, () => {draws++}, options))
  assert.equal(shown, 1)
  assert.equal(draws, 0)
  side = 390
  assert(await firstPicture(camera, () => true, () => {draws++}, options))
  assert.equal(shown, 2)
  assert.equal(draws, 1)
})
