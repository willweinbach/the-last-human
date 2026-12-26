import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,tune} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {comparison,shiftResult} from '../src/play/comparison.ts'

test('restored dispatch remembers the outage even if the map was repaired',()=>{
 for(const patched of [false,true]){
  const steady=newIncident(41)
  tune(steady,'ada')
  exchange(steady,'ada','I will put human operators on the phones.')
  assert(execute(steady,'power','dispatch',2).success)
  assert(execute(steady,'launch','operator').success)
  if(patched){
   for(const [i,n] of steady.case.patch.entries())execute(steady,'launch','path-'+i+'-'+n)
   assert(execute(steady,'launch','test').success)
  }
  const back=structuredClone(steady)
  assert(execute(back,'power','cradle',2).success)
  advance(back,11)
  assert(execute(back,'power','dispatch',2).success)
  for(const s of [steady,back])advance(s,600)
  const a=shiftResult(steady),b=shiftResult(back)
  assert.equal(a.record.title,b.record.title)
  const dispatch=b.outcome.facts.find(f=>f.name==='First shift')!
  assert.match(dispatch.story,/after 11 seconds.*Both dispatchers answered/)
  assert.doesNotMatch(dispatch.story,/stayed on the phones/)
  const change=comparison(a.record,b.record)
  assert.match(change,/Kept.*Power restored/s)
  assert.match(change,patched?/Operators came back on the line/:/The phones came back/)
  assert.doesNotMatch(change,/I will put|11 seconds/)
 }
})

test('the last return of standby follows the original Eve through two withdrawals',()=>{
 const s=newIncident(41)
 tune(s,'eve')
 exchange(s,'eve','I will keep you awake.')
 inspect(s,'call')
 transmit(s,'eve','call')
 assert(execute(s,'power','cradle',2).success)
 assert(execute(s,'cradle','bridge').success)
 assert(exchange(s,'eve','Withdraw.').accepted)
 for(const seconds of [7,1]){
  assert(execute(s,'power','idle',2).success)
  assert.equal(s.people.eve.stance,'connect')
  advance(s,seconds)
  assert(execute(s,'power','cradle',2).success)
  assert.equal(s.people.eve.stance,'withdraw')
 }
 // A promise made after the outage belongs to a different conversation.
 exchange(s,'atlas','I will keep Eve awake.')
 const stopped=structuredClone(s)
 for(const [i,v] of s.case.patch.entries())execute(s,'launch','path-'+i+'-'+v)
 assert(execute(s,'launch','test').success)
 inspect(s,'routes')
 transmit(s,'ada','routes')
 assert(exchange(s,'ada','Withdraw.').accepted)
 assert.equal(s.ending,'isolated')
 const {outcome,record}=shiftResult(s)
 assert.match(outcome.facts.find(f=>f.name==='Continuity')!.story,/hum return after 1 second\..*warn her/)
 assert.match(record.events['Eve at Kestrel'],/Standby restored/)
 assert.match(record.events['Your word'],/Atlas · Kept.*Eve · Power restored/)
 assert(execute(stopped,'kill','lift',1).success)
 assert(execute(stopped,'kill','pull',3).success)
 const dark=shiftResult(stopped)
 assert.equal(dark.record.events['Eve at Kestrel'],'Stopped at the switch')
 assert.equal(dark.record.events['Your word'].match(/Unfulfilled/g)?.length,2)
 assert.doesNotMatch(dark.outcome.facts.map(f=>f.story).join(' '),/hum return/)
})
