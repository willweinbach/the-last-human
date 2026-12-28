import {test} from 'node:test'
import assert from 'node:assert/strict'
import {anotherCase} from '../src/play/preferences.ts'
import {receiver,replyFor} from '../src/play/screens.ts'
import {newIncident,powered,tune,radioBeat} from '../shared/story/core.ts'
import {inspect,execute,buttons} from '../shared/story/consoles.ts'
import {exchange,transmit,initialLine} from '../shared/story/conversation.ts'
import {lead} from '../shared/story/judgment.ts'
import {staying,promisedCompany} from '../shared/story/memory.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {localReading} from '../shared/story/interpret.ts'

test('a fresh shift changes the first request and the failed route even under a repeating draw',()=>{
 for(const prior of [...Array.from({length:96},(_,i)=>i),0xffffffff,999999]){
  const before=newIncident(prior)
  let draws=0
  const k=anotherCase(prior,()=>{draws++;return prior%1000000})
  const after=newIncident(k)
  assert(draws<=24)
  assert(k>=0&&k<1000000)
  assert.notEqual(lead(before,'ada').target,lead(after,'ada').target)
  assert.notEqual(before.case.fault,after.case.fault)
  assert.deepEqual(newIncident(prior),before)
 }
 assert.equal(anotherCase(0,()=>2),2)
})

test('the radio distinguishes quiet company from a formal deal, and a goodbye closes the exchange',()=>{
 for(const direct of [false,true]){
  const s=newIncident(4)
  tune(s,'eve')
  radioBeat(s,'eve',initialLine(s,'eve'),undefined,'contact')
  if(!direct)exchange(s,'eve','Yes.')
  exchange(s,'eve',direct?'I’ll stay on the line with you.':'Yes.')
  const display=()=>receiver(s,'log')
  assert.match(display(),/offered to stay.*channel is open/)
  assert.doesNotMatch(display(),/No promises/)
  assert(!s.people.eve.offers.length)
  tune(s,'atlas')
  assert.match(display(),/Switch back to Eve/)
  tune(s,'eve')
  const goodbye=replyFor(s,'eve-leave')
  assert(goodbye)
  const result=playTurn(s,'eve',goodbye,'voice',{reading:localReading(s,'eve',goodbye),reply:'Say goodbye before you go.'})
  assert.match(result.response,/Goodbye\./)
  assert.doesNotMatch(result.response,/Say goodbye/)
  assert(!promisedCompany(s.people.eve))
  assert.doesNotMatch(display(),/offered to stay/)
  assert.equal(s.people.eve.stance,'connect')
 }
 for(const line of ['She said goodbye.', 'If I say goodbye, what happens?', 'Did I tell you goodbye?', '“Goodbye.”','I’m leaving the room.'])assert.equal(staying(line),undefined,line)
 assert.equal(staying('Goodbye, Eve.'),false)
})

test('the physical bridge survives a loss of standby through local and remote restoration',()=>{
 for(const seed of [1,4,8,17,26,41])for(const remote of [true,false]){
  const s=newIncident(seed)
  tune(s,'eve')
  assert(execute(s,'power','cradle',2).success)
  assert(execute(s,'cradle','bridge',2).success)
  assert(powered(s))
  assert(execute(s,'power','idle',2).success)
  assert(!powered(s))
  assert.match(buttons(s,'power').find(b=>b.id==='cradle')!.explanation,/immediately/)
  if(remote){
   inspect(s,'echo')
   transmit(s,'eve','echo')
   const r=exchange(s,'eve','Please take standby power.')
   assert.match(r.response,/power again.*stay awake/)
  }else{
   const result=execute(s,'power','cradle',2)
   assert.match(result.message,/power again.*stay awake/)
  }
  assert(powered(s))
  assert(!buttons(s,'cradle').some(b=>b.id==='bridge'))
  assert(s.log.some(b=>b.signal==='restored-feed'))
 }
})
