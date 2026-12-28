import {collectDigits,unlockSwitch} from './shutdown-fixture.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,moveRoom,tune} from '../shared/story/core.ts'
import {advance,transferRequest} from '../shared/story/clock.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import type {Story} from '../shared/story/protocol.ts'

const frames=(s:Story,seconds:number,hz:number)=>{
 for(let i=0;i<seconds*hz;i++)advance(s,1/hz)
}

test('an exact ten minutes beats the handle at every refresh rate',()=>{
 const base=newIncident(41)
 moveRoom(base,'plant')
 assert(execute(base,'kill','lift',1).success)
 unlockSwitch(base)
 const expected=structuredClone(base)
 advance(expected,600)
 for(const hz of [30,48,50,60,75,90,120,144,165,240]){
  const s=structuredClone(base)
  frames(s,600,hz)
  assert.equal(s.ending,'released',hz+' Hz')
  assert(!execute(s,'kill','pull',2.45).success)
  assert.deepEqual(s,expected)
 }
 const early=structuredClone(base)
 advance(early,599.999999)
 assert(execute(early,'kill','pull',2.45).success)
 assert.equal(early.ending,'shutdown')
})

test('Eve’s final decision and the second withdrawal win the 70-second tie',()=>{
 const base=newIncident(5)
 collectDigits(base)
 assert.equal(base.people.eve.priority,2)
 execute(base,'tape','collect')
 moveRoom(base,'archive')
 inspect(base,'consent')
 transmit(base,'atlas','consent')
 execute(base,'recorder','write',2)
 assert(exchange(base,'atlas','Withdraw.').accepted)
 moveRoom(base,'plant')
 assert(execute(base,'kill','lift',1).success)
 tune(base,'eve')
 assert(!exchange(base,'eve','Withdraw or I will pull the switch.').accepted)
 const expected=structuredClone(base)
 advance(expected,530)
 assert.equal(expected.ending,'isolated')
 for(const hz of [30,60,120,165]){
  const s=structuredClone(base)
  frames(s,530,hz)
  assert(!execute(s,'kill','pull',2.45).success,hz+' Hz')
  assert.deepEqual(s,expected)
 }
})

test('a transfer due exactly at zero is cancelled even after fractional frames',()=>{
 const s=newIncident(41)
 advance(s,577)
 execute(s,'power','idle',1)
 frames(s,1,60)
 assert(transferRequest(s,'ada','dispatch'))
 frames(s,22,60)
 assert.equal(s.ending,'released')
 assert.equal(s.feed,'idle')
 assert(!s.transfer)
})
