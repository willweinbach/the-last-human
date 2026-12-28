import {unlockSwitch} from './shutdown-fixture.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,signed,tune} from '../shared/story/core.ts'
import {inspect,execute} from '../shared/story/consoles.ts'
import {transmit} from '../shared/story/conversation.ts'
import {advance} from '../shared/story/clock.ts'
import {safetyHoldReply} from '../shared/story/judgment.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {scene} from '../shared/radio/scene.ts'
import {brief} from '../server/cast.ts'
import {parseScene} from '../server/context.ts'
import {receiver,station} from '../src/play/screens.ts'
import {shiftResult} from '../src/play/comparison.ts'

function hearing(){
 const s=newIncident(41)
 assert(execute(s,'signature','sign',2).success)
 tune(s,'atlas')
 for(const f of ['call','order'] as const){
  inspect(s,f)
  transmit(s,'atlas',f)
 }
 const say=(line:string)=>playTurn(s,'atlas',line,'text').response
 say('Withdraw.')
 assert.match(say('I will testify.'),/witness now/)
 return {s,say}
}

test('Atlas can verify a signature before he can verify what you will say',()=>{
 const {s,say}=hearing()
 const status=()=>brief(parseScene(scene(s,'atlas'))).promises[0].status
 assert.equal(status(),'Hearing pending')
 assert.match(say('Did I keep my promise?'),/ahead of us/)
 say('I won’t testify.')
 for(let i=0;i<10;i++)say('What is the deadline?')
 assert(signed(s)&&s.people.atlas.stance==='connect')
 assert.equal(status(),'Signed only')
 assert.match(receiver(s,'log'),/Signed Only/)
 assert.match(say('Did I keep my promise?'),/signed.*wouldn’t testify/)
 assert.match(say('Do I have to testify?'),/board must hear the case.*choose to speak or stay quiet/)
 assert.match(say('Do you trust me?'),/signed the objection/)
 say('I changed my mind. I will testify.')
 assert.equal(status(),'Hearing pending')
 assert.equal(s.people.atlas.reason,'witness')
 advance(s,600)
 const {outcome}=shiftResult(s)
 assert.match(outcome.bonds.join(' '),/Kept.*testify/)
 assert.match(outcome.facts.find(f=>f.name==='Your objection')!.head,/testify/)
})

test('all three endings distinguish a filed objection from testimony that was declined',()=>{
 for(const ending of ['released','shutdown','isolated']){
  const {s,say}=hearing()
  say('I won’t testify.')
  if(ending==='released')advance(s,600)
  if(ending==='shutdown'){
   execute(s,'kill','lift',1)
   unlockSwitch(s)
   execute(s,'kill','pull',3)
  }
  if(ending==='isolated'){
   inspect(s,'consent')
   transmit(s,'atlas','consent')
   execute(s,'tape','collect')
   execute(s,'recorder','write',2)
   tune(s,'ada')
   transmit(s,'ada','call')
   playTurn(s,'ada',safetyHoldReply(s)!,'text')
  }
  assert.equal(s.ending,ending)
  const {outcome,record}=shiftResult(s)
  assert.match(outcome.facts.map(f=>f.story).join(' '),/printed objection.*pass number.*didn’t take the stand/)
  assert.match(outcome.bonds.join(' '),/Signed only.*testify/)
  assert.match(record.events['Your word'],/Signed only/)
  assert.equal(record.events.Objection,'Signed under your pass number')
 }
})

test('a signature forces a hearing and leaves the choice to speak open',()=>{
 for(const route of ['shutdown','paper','original']){
  const s=newIncident(41)
  const text=station(s,'signature')
  assert.match(text,/board look into June’s call.*name stays on file.*choose if you speak/)
  assert.match(text,/I want them to answer for it\. Keep the callers’ names private/)
  assert(execute(s,'signature','sign',2).success)
  if(route==='shutdown'){
   execute(s,'kill','lift',1)
   unlockSwitch(s)
   execute(s,'kill','pull',3)
  }else{
   if(route==='original'){
    execute(s,'tape','collect')
    execute(s,'recorder','write',2)
   }
   for(const [i,v] of s.case.patch.entries())execute(s,'launch','path-'+i+'-'+v)
   execute(s,'launch','test')
   execute(s,'power','cradle',2)
   execute(s,'cradle','bridge')
   inspect(s,'call')
   transmit(s,'eve','call')
   assert(playTurn(s,'ada','Withdraw.','text').accepted)
   assert(playTurn(s,'eve','Withdraw.','text').accepted)
  }
  const fact=shiftResult(s).outcome.facts.find(f=>f.name==='The record')!
  assert.doesNotMatch(fact.head,/testify|named witness/)
  assert.match(fact.story,/pass number/)
  assert.match(fact.story,route==='shutdown'?/printed objection/:/hearing/)
  assert.doesNotMatch(fact.story,/testif|take the stand|will face|will hear you/i)
 }
})
