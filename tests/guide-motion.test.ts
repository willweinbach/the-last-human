import assert from 'node:assert/strict'
import {test} from 'node:test'
import {stations} from '../shared/site.ts'
import {newIncident, tune} from '../shared/story/core.ts'
import {Walking, still} from '../shared/walk.ts'
import {Navigation} from '../src/play/navigation.ts'

test('the route light moves on every step between plans, then reaches the dispatch control', () => {
  for (const rate of [30, 60, 120]) {
    const w = new Walking([])
    // This path follows the centreline. The first shift begins by the memo.
    w.set(0, 11.62, 0, 0)
    const nav = new Navigation(w)
    const s = newIncident(41)
    tune(s, 'ada')
    s.people.ada.guide = 'launch'
    nav.update(s, false)
    const start = nav.path
    const dt = 1 / rate
    let prior = nav.lights!.p
    let ticks = 0
    for (; w.z > -17.2; ticks++) {
      assert.ok(ticks < rate * 14)
      w.step(dt, {...still, forward: 1}, s.gates)
      s.t += dt
      nav.update(s, false)
      const p = nav.lights!.p
      if (s.t < 0.18) assert.equal(nav.path, start)
      if (w.z > -14.8) {
        assert.ok(Math.abs(p[2] - (w.z - 3.1)) < 1e-7)
        assert.ok(p[2] < prior[2])
      }
      assert.ok(Math.hypot(p[0] - prior[0], p[1] - prior[1], p[2] - prior[2]) < 4 * dt)
      prior = p
    }
    assert.deepEqual(prior, stations.launch.p)
  }
})

test('new channel directions replace the old guide immediately and a manual pin clears it', () => {
  const w = new Walking([])
  const nav = new Navigation(w)
  const s = newIncident(41)
  tune(s, 'ada')
  s.people.ada.guide = 'launch'
  nav.update(s, false)
  w.step(1 / 60, {...still, forward: 1}, s.gates)
  s.t += 1 / 60
  s.people.ada.guide = 'tape'
  nav.update(s, false, true)
  const fresh = new Navigation(w)
  fresh.update(s, false)
  assert.deepEqual(nav.lights, fresh.lights)
  nav.mark(s, 'power')
  nav.update(s, false)
  assert.equal(nav.lights, undefined)
})
