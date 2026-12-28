import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident, kept, dispatch, teamOnline, satisfied, finish, changeVote, tune} from '../shared/story/core.ts'
import {exchange} from '../shared/story/conversation.ts'
import {description, execute, buttons} from '../shared/story/consoles.ts'
import {routesFor} from '../shared/story/evidence.ts'
import {lead} from '../shared/story/judgment.ts'
import {aftermath} from '../shared/story/after.ts'
import {scene} from '../shared/radio/scene.ts'
import {parseScene, preview} from '../server/context.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {replyFor} from '../src/play/screens.ts'
import {handoverQuestion} from '../shared/story/followup.ts'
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
      assert.match(exchange(s,id,'Who is answering the phones?').response,/operators are on the line/i)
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
function wired() {
  const s = newIncident(41)
  tune(s,'ada')
  exchange(s,'ada',promise)
  connect(s)
  return s
}

test('a working backup needs a tested substitute and fresh agreement before it can be retired', () => {
  const s = wired()
  const ask = 'Can we renegotiate our deal?'
  assert.match(exchange(s,'ada',ask).response,/Pass the route test/)
  assert.equal(pledge(s).status,'honored')
  repair(s)
  for (const line of ['What if I reroute standby to the cradle?', 'Can I give the feed to Eve?']) {
    assert.match(exchange(s,'ada',line).response,/promise.*Talk to me first/i)
    assert.equal(pledge(s).status,'honored')
    assert.equal(s.feed,'dispatch')
  }
  for (const answer of ['No.', 'Not yet.', 'No, keep them on.', 'What if I said yes?', 'Yes?', 'I promise.']) {
    const alternative = structuredClone(s)
    assert.equal(exchange(alternative,'ada',ask).response,handoverQuestion)
    exchange(alternative,'ada',answer)
    assert.equal(pledge(alternative).status,'honored')
    assert.equal(alternative.feed,'dispatch')
  }
  assert.equal(exchange(s,'ada',ask).response,handoverQuestion)
  assert.equal(pledge(s).status,'honored')
  assert(execute(s,'power','cradle',2).success)
  assert.equal(pledge(s).status,'broken')
  assert.equal(replyFor(s,'ada-release-team'),undefined)
  exchange(s,'ada','Yes.')
  assert.equal(pledge(s).status,'broken')
})

test('the agreement travels by live radio but only the operator moves the feed', () => {
  const s = wired()
  repair(s)
  const ada = s.people.ada
  assert(playTurn(s,'ada','Will you withdraw your vote?','voice').accepted)
  const before = ada.trust
  const ask = replyFor(s,'ada-ask-team')!
  assert.equal(playTurn(s,'ada',ask,'voice').response,handoverQuestion)
  assert.equal(pledge(s).status,'honored')
  const yes = replyFor(s,'ada-release-team')!
  assert.match(playTurn(s,'ada',yes,'voice').response,/kept your word/)
  assert.equal(ada.trust,before)
  assert.equal(kept(ada),1)
  assert.equal(pledge(s).status,'released')
  assert(pledge(s).handedOver)
  assert.equal(replyFor(s,'ada-release-team'),undefined)
  assert(teamOnline(s))
  const cost = buttons(s,'power').find(b=>b.id==='cradle')!
  assert(cost.danger)
  assert.match(cost.explanation,/Interrupts human dispatch/)
  assert.doesNotMatch(cost.explanation,/promise/)
  assert(execute(s,'power','cradle',2).success)
  assert.equal(ada.stance,'withdraw')
  assert.equal(ada.trust,before)
  const v = scene(s,'ada')
  const simulated = preview(parseScene(v))
  assert.equal(kept(simulated.people.ada),1)
  assert.equal(pledge(simulated).status,'released')
  assert.throws(()=>parseScene({...v,patched:false}))
  assert.match(playTurn(s,'ada','Did I break my promise?','voice').response,/kept your word/)
  assert(execute(s,'cradle','bridge').success)
  changeVote(s,s.people.eve,'standby',true)
  finish(s,'isolated')
  assert(aftermath(s).bonds.some(x=>x.includes('Ada agreed to release')))
})

test('changing the agreement on one channel never releases a second caller', () => {
  const s = wired()
  repair(s)
  exchange(s,'atlas',promise)
  const other = s.people.atlas.offers.find(o=>o.target==='manual')
  assert.equal(other?.status,'honored')
  assert.equal(exchange(s,'ada','Can we renegotiate our deal?').response,handoverQuestion)
  assert.match(exchange(s,'ada','Yes.').response,/someone else/)
  assert.equal(other?.status,'honored')
  assert.match(buttons(s,'power').find(b=>b.id==='cradle')!.explanation,/promise to Atlas/)
  assert(execute(s,'power','cradle',2).success)
  assert.equal(other?.status,'broken')
  assert.equal(pledge(s).status,'released')
})
