import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,dispatch} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {lead} from '../shared/story/judgment.ts'
import {advance} from '../shared/story/clock.ts'
import {agents} from '../shared/site.ts'

test('a lead for testimony gets Eve’s consent before directing the operator to record',()=>{
 const s=newIncident(5)
 assert.equal(s.people.eve.priority,2)
 inspect(s,'consent')
 transmit(s,'atlas','consent')
 for(const field of [1,4,16])execute(s,'recorder','field-'+field)
 execute(s,'recorder','filter')
 execute(s,'signature','sign',1.25)
 assert(exchange(s,'atlas','Will you withdraw your vote?').accepted)
 advance(s,98)
 assert.equal(lead(s,'eve').target,'echo')
 inspect(s,'echo')
 transmit(s,'eve','echo')
 const ask=lead(s,'eve')
 assert.equal(ask.target,'vote')
 assert.match(ask.detail,/herself/)
 assert(!s.testimony)
 exchange(s,'eve','What do you want for yourself?')
 assert.equal(lead(s,'eve').target,'cradle')
 assert(execute(s,'cradle','ask').success)
 assert(s.testimony)
 const final=lead(s,'eve')
 assert.equal(final.target,'vote')
 assert.match(final.detail,/ends|second/i)
 assert.match(final.detail,/route/i)
 assert.equal(s.ending,undefined)
 assert(exchange(s,'eve','Will you withdraw your vote?').accepted)
 assert.equal(s.ending,'isolated')
 assert.equal(dispatch(s),'unsafe')
})

test('the radio’s quick statement request works on every channel with the right evidence',()=>{
 for(const a of agents){
  const s=newIncident(41)
  const item=a==='ada'?'routes':a==='eve'?'echo':'order'
  const request='Can I have your signed statement?'
  assert.equal(exchange(s,a,request).reading.assist,'witness')
  assert(!s.people[a].message)
  inspect(s,item)
  transmit(s,a,item)
  const res=exchange(s,a,request)
  assert(s.people[a].message,res.response)
  assert(res.effects.some(b=>b.signal==='statement'))
  assert(agents.every(id=>!s.people[id].testimonyFrom.length))
 }
})

test('the last seconds in the Plant still allow a ready vote instead of pointing only at shutdown',()=>{
 const s=newIncident(41)
 advance(s,579)
 s.room='plant'
 assert.equal(lead(s,'atlas').target,'kill')
 inspect(s,'consent')
 transmit(s,'atlas','consent')
 execute(s,'tape','collect')
 execute(s,'recorder','write',1.5)
 const ready=lead(s,'atlas')
 assert.equal(ready.target,'vote')
 assert(exchange(s,'atlas','Withdraw.').accepted)
 assert(!s.ending)
})

test('guidance spoken by Eve stays in her voice even when the operator can leave her account',()=>{
 const s=newIncident(5)
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 inspect(s,'echo')
 transmit(s,'eve','echo')
 exchange(s,'eve','What would you choose for yourself?')
 const promise=exchange(s,'eve','I will preserve your account.')
 assert.match(promise.response,/cradle/i)
 assert.doesNotMatch(promise.response,/offer her|ask eve|let eve|invite eve/i)
})
