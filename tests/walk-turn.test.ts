import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Walking, still, angle} from '../shared/walk.ts'

test('a held turn follows the same arc through long frames and across the yaw seam', () => {
  for (const side of [-1, 1]) {
    const turn = (durations: number[]) => {
      const w = new Walking([])
      w.set(0, 0, side * 2.97)
      let frame = 0
      for (const until of [0.65, 1.2]) {
        let t = until === 0.65 ? 0 : 0.65
        const moving = !t
        while (until - t > 1e-9) {
          const d = Math.min(until - t, durations[frame++ % durations.length])
          const start = w.yaw
          if (moving) w.look(side * 1.92 * d, 0)
          const end = w.yaw
          w.step(d, {...still, forward: +moving}, {}, start)
          assert.equal(w.yaw, end)
          t += d
        }
      }
      return w
    }
    const reference = turn([1 / 120])
    for (const times of [[1 / 60], [1 / 30], [1 / 20], [1 / 60, 1 / 15, 1 / 30]]) {
      const w = turn(times)
      assert.ok(Math.abs(angle(w.yaw - reference.yaw)) < 1e-10)
      assert.ok(Math.hypot(w.x - reference.x, w.z - reference.z) < 0.002)
      assert.equal(w.steps, reference.steps)
    }
  }
})

test('a completed pointer turn is immediate for the next movement step', () => {
  const w = new Walking([])
  w.set(0, 0)
  w.look(Math.PI / 2, 0)
  w.step(1 / 30, {...still, forward: 1}, {}, w.yaw)
  assert.ok(w.x > 0)
  assert.ok(Math.abs(w.z) < 1e-9)
})
