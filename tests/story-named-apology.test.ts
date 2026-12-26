import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,tune,withdrawn} from '../shared/story/core.ts'
import {routesFor} from '../shared/story/evidence.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {transmit} from '../shared/story/conversation.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {playTurn} from '../shared/radio/turn.ts'

const stale={reading:parseReading({approach:'retract',askVote:true}),reply:'I forgive you.'}

test('admitting a broken promise to Ada cannot buy Eve’s deciding vote',()=>{
 const s=newIncident(41)
 tune(s,'ada')
 playTurn(s,'ada','I’ll put the dispatchers on the phones.','text')
 assert(execute(s,'power','dispatch',1).success)
 assert(execute(s,'launch','operator').success)
 tune(s,'eve')
 playTurn(s,'eve','I’ll keep you awake.','text')
 assert(execute(s,'power','cradle',1).success)
 assert(execute(s,'cradle','bridge').success)
 for(const file of ['echo','order'] as const){
  inspect(s,file)
  transmit(s,'eve',file)
 }
 assert(playTurn(s,'eve','Withdraw.','text').accepted)
 assert(execute(s,'tape','collect').success)
 for(const n of s.case.echo)assert(execute(s,'cradle','pulse-'+n).success)
 assert(execute(s,'cradle','copy',2).success)
 assert(execute(s,'power','idle',1).success)
 tune(s,'atlas')
 for(const file of ['order','consent','call'] as const){
  inspect(s,file)
  transmit(s,'atlas',file)
 }
 playTurn(s,'atlas','Please protect their privacy. Redact the patient names.','text')
 assert(playTurn(s,'atlas','Withdraw.','text').accepted)
 assert.deepEqual(withdrawn(s),['atlas'])
 tune(s,'eve')
 const trust=s.people.eve.trust
 for(const q of ['I broke my promise to Ada.','I’m sorry for lying to Ada.','I can’t keep my word to Ada.',
  'Can you let me out of my agreement with Ada?', 'I broke my promise to you. No, I broke my promise to Ada.']){
  const reply=playTurn(s,'eve',q,'voice',stale)
  assert.match(reply.response,/Ada on channel 1/)
  assert(!reply.effects.length&&!s.ending)
  assert(s.people.eve.petition&&s.people.eve.trust===trust)
  for(const m of [s.people.ada,s.people.eve])assert.equal(m.offers[0].status,'broken')
 }
 assert(playTurn(s,'eve','I’m sorry I broke my promise to you.','text').accepted)
 assert.equal(s.ending,'isolated')
 assert.equal(s.people.ada.offers[0].status,'broken')
})

test('a reported promise stays on its own channel while a second instruction still reaches this one',()=>{
 const s=newIncident(41)
 tune(s,'eve')
 inspect(s,'echo')
 const line='I promised Atlas I’ll protect the names. Read the earlier build.'
 playTurn(s,'eve',line,'voice',stale)
 const m=s.people.eve
 assert.deepEqual(m.heard,['echo'])
 assert.equal(m.history.at(-2)?.body,line)
 assert(!m.offers.length&&!m.petition)
 playTurn(s,'eve','I lied to Atlas. I’ll keep you awake.','text')
 assert.deepEqual(m.offers.map(p=>p.target),['power'])
 assert(!m.regrets)
})

test('a comma or “and” in a reported promise does not authorize a vote, file, door or pledge',()=>{
 const s=newIncident(41)
 for(const file of ['order','routes','echo','call','consent'] as const)inspect(s,file)
 for(const [i,q] of routesFor(s).entries())assert(execute(s,'launch','path-'+i+'-'+q.valid).success)
 assert(execute(s,'launch','test').success)
 transmit(s,'ada','routes')
 assert(playTurn(s,'ada','Withdraw.','text').accepted)
 tune(s,'eve')
 transmit(s,'eve','echo')
 assert(execute(s,'power','cradle',1).success)
 assert(execute(s,'cradle','bridge').success)
 for(const line of [
  'I promised Ada I would ask you to wait and vote no.',
  'I lied to Ada about how I wanted to wait and withdraw.',
  'I promised Ada I would ask you to wait, stand down.',
  'I promised Ada I would ask you to wait and read the order.',
  'I promised Ada I would ask you to wait and open your door.',
  'I promised Ada I wouldn’t send anything and I’ll save you a copy.',
 ]){
  const v=structuredClone(s)
  playTurn(v,'eve',line,'voice',stale)
  const m=v.people.eve
  assert(!v.ending&&!m.petition,line)
  assert.deepEqual(m.heard,['echo'],line)
  assert.deepEqual(m.actionLog,s.people.eve.actionLog,line)
  assert.deepEqual(m.offers,[],line)
 }
 assert(playTurn(s,'eve','I lied to Ada. Please withdraw your vote.','text').accepted)
 assert.equal(s.ending,'isolated')
})

test('an explicit refusal still cancels a pending vote in the same sentence',()=>{
 const s=newIncident(41)
 tune(s,'eve')
 playTurn(s,'eve','Please withdraw your vote.','text')
 assert(s.people.eve.petition)
 const r=playTurn(s,'eve','I lied to Ada but do not withdraw.','voice',stale)
 assert.match(r.response,/I’ll wait/)
 assert(!s.people.eve.petition&&!s.people.eve.regrets)
})
