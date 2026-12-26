import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident, dispatch, teamOnline, satisfied, finish, changeVote, tune} from '../shared/story/core.ts'
import {exchange} from '../shared/story/conversation.ts'
import {description, execute, buttons} from '../shared/story/consoles.ts'
import {routesFor} from '../shared/story/evidence.ts'
import {lead} from '../shared/story/judgment.ts'
import {aftermath} from '../shared/story/after.ts'
import {shiftRecord} from '../src/play/comparison.ts'
import type {Story} from '../shared/story/protocol.ts'

const promise = 'I will put human operators on the phones.'
const pledge = (s: Story) => s.people.ada.offers.find(o => o.target === 'manual')!
const operator = (s: Story) => buttons(s,'launch').find(b => b.id === 'operator')!
function repair(s: Story) {
  for (const [j,q] of routesFor(s).entries())
    assert(execute(s,'launch','path-'+j+'-'+q.valid).success)
  assert(execute(s,'launch','test').success)
  assert.equal(dispatch(s),'patched')
}
function connect(s: Story) {
  assert(execute(s,'power','dispatch',2).success)
  assert(!operator(s).disabled)
  assert(execute(s,'launch','operator').success)
  assert(teamOnline(s))
  assert(operator(s).disabled)
}

test('both the promise and the physical connection can come before or after the repair', () => {
  for (const path of ['promise-repair-connect','repair-promise-connect','promise-connect-repair','connect-repair-promise']) {
    const s = newIncident(41)
    tune(s,'ada')
    for (const action of path.split('-')) {
      if (action === 'repair') repair(s)
      if (action === 'promise') exchange(s,'ada',promise)
      if (action === 'connect') connect(s)
      if (s.patched && pledge(s)?.status === 'open') {
        assert.equal(lead(s,'ada').target, 'power')
        assert.match(description(s,'launch'), /promised human dispatch/)
      }
    }
    assert.equal(dispatch(s),'patched')
    assert(satisfied(s,'manual'))
    assert.equal(pledge(s).status,'honored')
    assert.match(description(s,'launch'),/breaks your promise/)
    assert.match(buttons(s,'power').find(b => b.id === 'cradle')!.explanation,/promise to Ada/)
    for (const id of agents)
      assert.match(exchange(s,id,'Who is answering the phones?').response,/Human dispatch is connected/i)
    changeVote(s,s.people.ada,'safe',true)
    changeVote(s,s.people.atlas,'record',true)
    finish(s,'isolated')
    assert.match(aftermath(s).facts.find(f => f.source === 'ada')!.story,/dispatchers also stayed/)
    assert.match(shiftRecord(s).events['Human backup'],/on the line/)
  }
})

test('a safe map cannot keep a dispatcher on the phone without electricity', () => {
  const s = newIncident(41)
  exchange(s,'ada',promise)
  repair(s)
  assert(operator(s).disabled)
  assert(!execute(s,'launch','operator').success)
  assert(execute(s,'power','dispatch',2).success)
  assert.equal(lead(s,'ada').target,'launch')
  assert.match(exchange(s,'ada','Who is answering the phones?').response,/Connect the team/i)
  assert(execute(s,'launch','operator').success)
  assert.equal(pledge(s).status,'honored')
  assert(execute(s,'power','cradle',2).success)
  assert.equal(pledge(s).status,'broken')
  assert.equal(dispatch(s),'patched')
  assert(!teamOnline(s))
  assert.match(exchange(s,'ada','Who is answering the phones?').response,/lost power/i)
  assert(execute(s,'power','dispatch',2).success)
  assert.equal(pledge(s).status,'honored')
  assert(teamOnline(s))
  assert(operator(s).disabled)
})
