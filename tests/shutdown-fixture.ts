import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {execute} from '../shared/story/consoles.ts'
import {exchange} from '../shared/story/conversation.ts'
import {argumentExamples} from '../shared/story/debate.ts'
import type {Story} from '../shared/story/protocol.ts'
import {canPull} from '../shared/story/shutdown.ts'

// Cases testing the ending or the hold start with the digits already in the
// operator's notes. Obtain them in a separate copy of that case so the test's
// promises, channel, log and votes remain exactly as its setup left them.
export function collectDigits(s: Story) {
  const earlier = newIncident(s.seed)
  for (const id of agents) {
    const {harm,alternative} = argumentExamples[id]
    for (const line of [harm,alternative,'Give me your digit.']) exchange(earlier,id,line)
    const digit = earlier.people[id].digit
    assert.notEqual(digit, undefined, id)
    s.people[id].digit = digit
  }
}

export function unlockSwitch(s: Story) {
  assert(s.safety)
  collectDigits(s)
  for (const id of agents) assert(execute(s, 'kill', 'key-' + s.people[id].digit).success)
  assert(execute(s, 'kill', 'enter').success)
  assert(canPull(s))
}
