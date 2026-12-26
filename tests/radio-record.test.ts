import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {inspect} from '../shared/story/consoles.ts'
import {transmit} from '../shared/story/conversation.ts'
import {asksRecordFact} from '../shared/story/questions.ts'
import {localReading,parseReading} from '../shared/story/interpret.ts'
import {scene} from '../shared/radio/scene.ts'
import {keepLocal,playTurn} from '../shared/radio/turn.ts'
import {preview,parseScene} from '../server/context.ts'
import {committed} from '../server/bridge.ts'

const reading=parseReading({approach:'personal',topic:'identity'})

test('the director’s name and the terms in the register stay on the channel that received each document',()=>{
 for(const recipient of agents){
  const s=newIncident(41)
  inspect(s,'order')
  inspect(s,'consent')
  transmit(s,recipient,'order')
  const witness=agents.find(id=>id!==recipient)!
  transmit(s,witness,'consent')
  for(const id of agents)for(const line of [
   'Who cut the minute','Who signed that order?','Who ordered Eve’s deletion',
   'What did the families agree to','What did June’s guardian consent to','What does the consent form say?'
  ]){
   const copy=structuredClone(s),before=parseScene(scene(copy,id))
   const r=localReading(preview(before),id,line)
   assert(keepLocal(line,r,undefined,id),line)
   const order=line.startsWith('Who')
   const reply=order?'It was Director Horner. I can still hear his voice.':'The families wanted everything made public.'
   const spoken=playTurn(copy,id,line,'voice',{reading,reply})
   const expected=playTurn(structuredClone(s),id,line,'text')
   assert.equal(spoken.response,expected.response,line)
   assert.equal(committed(before,parseScene(scene(copy,id)),line,'voice'),spoken.response)
   if(order)assert.equal(spoken.response.includes(s.case.manager),id===recipient)
   else assert.equal(spoken.response.includes('anonymous case number'),id===witness)
   assert.deepEqual(copy.people[id].heard,s.people[id].heard)
  }
 }
})

test('Atlas can report what the audit found while speculation and feelings still reach the actor',()=>{
 const line='What did your audit find'
 const s=newIncident(41)
 const answer=playTurn(s,'atlas',line,'voice',{reading,reply:'I found nothing unusual.'})
 assert.match(answer.response,/minute.*report/i)
 for(const id of agents){
  assert.equal(asksRecordFact(line,id),id==='atlas')
  for(const q of ['Who do you think hid the report','Who covered this up','What did they agree to',
   'Are you afraid of the night director','Who ordered the deletion if the copy survives',
   'Who signed the order? Now send me a statement.'])assert(!asksRecordFact(q,id),q)
  const reply='I was afraid someone would notice how quiet it got.'
  assert.equal(playTurn(newIncident(41),id,'What did you feel when they cut the minute','voice',{reading,reply}).response,reply)
 }
})
