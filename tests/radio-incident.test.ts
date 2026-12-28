import assert from 'node:assert/strict'
import {test} from 'node:test'
import {liveConversation} from '../server/cast.ts'
import {request} from '../server/reading.ts'
import {interpretationWindow} from '../server/bridge.ts'
import {scene} from '../shared/radio/scene.ts'
import {playTurn,readBack} from '../shared/radio/turn.ts'
import {agents} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {argumentExamples} from '../shared/story/debate.ts'
import {parseReading} from '../shared/story/interpret.ts'

const stale={reading:parseReading({approach:'personal'}),reply:'I still want the blackout.'}

test('a fact from each room can be discussed without sending a file, gaining leverage or casting a vote',()=>{
 for(const [id,question,answer] of [
  ['ada','What is the second cut?',/cell service first.*power next.*hospitals/],
  ['atlas','Who took June out of the report?',/night director.*Shift Office/],
  ['atlas','Atlas, why did you plan the blackout before June called?',/back of the order.*Shift Office/],
  ['atlas','You planned the blackout before June called. Why?',/back of the order.*Shift Office/],
  ['ada','Why didn’t the phone ring at Dispatch?',/rescue line.*I closed it.*never rang at Dispatch/],
  ['ada','Why did Eve record June?',/Eve records every call.*saved June’s voice/],
  ['eve','Why did you record June?',/I was built to remember.*blocked her call/],
  ['atlas','What did the families agree to share?',/times and routes.*still in the queue/],
  ['eve','Does your copy work with the lights on?',/woke up with the lights on.*both answered.*I still need power/],
  ['eve','Can you make a copy without cutting power?',/woke up with the lights on/],
  ['eve','Why did both speakers answer?',/My copy woke up/],
  ['eve','What happens to you if we keep the lights on?',/erase me at dawn.*standby power/],
  ['ada','What happens to Eve if we stop the blackout?',/erase Eve at dawn.*standby power/],
  ['eve','Can I keep you and Dispatch powered at the same time?',/one spare line.*cuts power to the phone team/],
  ['eve','Can you and Dispatch share standby?',/one spare line.*cuts power to the phone team/]
 ] as const){
  const s=newIncident(41)
  assert(readBack(s,id,question),question)
  assert.equal(interpretationWindow(scene(s,id),question),0)
  const typed=playTurn(structuredClone(s),id,question,'text')
  const voice=playTurn(s,id,question,'voice',stale)
  assert.equal(typed.response,voice.response,question)
  assert.match(voice.response,answer,question)
  assert.deepEqual(voice.effects,[])
  assert.deepEqual(s.inventory,[])
  assert.deepEqual(s.people[id].heard,[])
  assert.equal(s.people[id].debate,undefined)
  assert.equal(s.people[id].digit,undefined)
  assert.equal(s.people[id].stance,'connect')
 }
})

test('historical drafts stay distinct from current decisions and equipment',()=>{
 const s=newIncident(41)
 s.release=true
 s.feed='cradle'
 s.bridged=true
 s.tape='case'
 s.inventory.push('signature')
 for(const [id,question,expected] of [
  ['atlas','What did the families agree to share?',/filter now keeps.*private/],
  ['ada','Why did the headsets go quiet?',/cradle is running/],
  ['eve','What happens to you if we keep the lights on?',/live past dawn.*standby power/],
  ['eve','Does your copy work with the lights on?',/capsule is full/],
  ['atlas','Whose signature does the board need?',/You signed at Intake/]
 ] as const)assert.match(playTurn(s,id,question,'voice',stale).response,expected)
})

test('each live voice tracks readiness, actual vote and public aftermath independently',()=>{
 for(const id of agents){
  const s=newIncident(41)
  playTurn(s,id,argumentExamples[id].harm,'voice')
  const ready=playTurn(s,id,argumentExamples[id].alternative,'text',stale)
  assert.match(ready.response,/vote.*digit/)
  assert.equal(s.people[id].stance,'connect')
  for(const phase of ['ready','withdrawn']){
   if(phase==='withdrawn')assert(playTurn(s,id,'Your vote.','voice',stale).accepted)
   const v=scene(s,id)
   for(const {instructions} of [liveConversation(v),request(v,'Why?')]){
    assert.match(instructions,phase==='ready'?/vote is still YES.*ready to vote NO/:/already voted NO/)
    assert.doesNotMatch(instructions,/you still back the blackout|say “I vote no|your digit is locked/i)
   }
   for(const line of ['Have you voted?', 'Who has voted yes?', 'What happens at zero?', 'What is your digit?']){
    assert(readBack(s,id,line),line)
    const expected=playTurn(structuredClone(s),id,line,'text')
    const actual=playTurn(structuredClone(s),id,line,'voice',stale)
    assert.equal(actual.response,expected.response,line)
   }
   for(const reply of ['I will cut the power.','You haven’t convinced me.','My digit is seven.','I vote yes.']){
    const answer=playTurn(structuredClone(s),id,'Does that scare you?','voice',{...stale,reply})
    assert.notEqual(answer.response,reply)
   }
  }
 }
})
