import assert from 'node:assert/strict'
import {test} from 'node:test'
import {newIncident, tune} from '../shared/story/core.ts'
import {inspect} from '../shared/story/consoles.ts'
import {exchange, transmit} from '../shared/story/conversation.ts'
import {Walking, still} from '../shared/walk.ts'
import {Navigation} from '../src/play/navigation.ts'

function walkLead() {
  const s = newIncident(1)
  tune(s, 'ada')
  inspect(s, 'call')
  transmit(s, 'ada', 'call')
  exchange(s, 'ada', 'What do you need to vote no?')
  const w = new Walking([])
  const nav = new Navigation(w)
  assert.equal(nav.hint(s).target, 'vote')
  assert.equal(nav.hint(s).target, 'routes')
  nav.update(s, false)
  function step(seconds: number, direction: 'follow' | 'wait' | 'leave' | 'cross') {
    for (let i = 0; i < Math.round(seconds * 20); i++) {
      w.look(nav.bearing, 0)
      const forward = direction === 'follow' ? 1 : direction === 'leave' ? -1 : 0
      w.step(0.05, {...still, quiet: true, forward, right: Number(direction === 'cross')}, s.gates)
      s.t += 0.05
      nav.update(s, false)
    }
  }
  return {nav, step}
}

test('the lead lasts through a slow approach, then fades when the operator stops', () => {
  const {nav, step} = walkLead()
  step(23, 'follow')
  assert.equal(nav.target, 'routes')
  step(2, 'wait')
  assert.equal(nav.target, undefined)
})

test('ignoring a lead or turning aside leaves its original expiry alone', () => {
  for (const mode of ['wait', 'leave', 'cross'] as const) {
    const {nav, step} = walkLead()
    step(16, 'follow')
    step(2.4, mode)
    assert.equal(nav.target, undefined, mode)
  }
})
