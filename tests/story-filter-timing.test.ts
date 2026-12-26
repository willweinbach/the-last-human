import assert from 'node:assert/strict'
import {test} from 'node:test'
import {count,newIncident,tune} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {inspect,execute} from '../shared/story/consoles.ts'
import {transmit} from '../shared/story/conversation.ts'
import {anonymousMask,routesFor} from '../shared/story/evidence.ts'
import {localReading,parseReading} from '../shared/story/interpret.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {scene} from '../shared/radio/scene.ts'
import type {Story} from '../shared/story/protocol.ts'
import {parseResult} from '../server/reading.ts'
import {parseScene} from '../server/context.ts'

// Atlas has an unanswered plea. Filtering a signed record is enough to
// secure his vote, which would end the incident before a call to Eve.
function waiting(){
 const s=newIncident(41)
 assert(execute(s,'signature','sign',2).success)
 inspect(s,'routes')
 transmit(s,'ada','routes')
 for(const [i,q] of routesFor(s).entries())assert(execute(s,'launch','path-'+i+'-'+q.valid).success)
 assert(execute(s,'launch','test').success)
 assert(playTurn(s,'ada','Will you withdraw your vote?','voice').accepted)
 inspect(s,'consent')
 transmit(s,'atlas','consent')
 assert(!playTurn(s,'atlas','Will you withdraw your vote?','voice').accepted)
 assert(s.people.atlas.petition&&count(s)===1&&!s.release&&!s.ending)
 return s
}
const modes=['text','voice','apply','personal'] as const
function hear(s:Story,line:string,mode:typeof modes[number]){
 const guess=mode==='text'||mode==='voice'?undefined:parseResult({
  ...parseReading(mode==='apply'?{approach:'assist',topic:'records',assist:'redact'}:{approach:'personal',topic:'records'}),
  basis:line,reply:mode==='personal'?'I wish I knew what to do.':''
 },parseScene(scene(s,'atlas')),line)
 return playTurn(s,'atlas',line,mode==='text'?'text':'voice',guess)
}
const later='Please redact the names only after I talk to Eve.'
const now='Go ahead and redact the names now.'

test('a delayed filter never supplies the deciding vote, even during a later autonomous turn',()=>{
 const base=waiting()
 for(const line of [later,'Please redact the names when I say so.', 'Only remove their names once I give the word.',
   'Redact the file, but wait for my signal.', 'Mask the names. Not right now.',
   'Atlas, please redact the public file only if I confirm.', 'Wait until I say so before you redact the names.',
   'Could you strip their names out after I check with Ada?', 'Remove names, voices and addresses. Give me a minute first.',
   'Please redact the names. But only after I talk to Eve.', 'Wait for my signal before redacting the file.',
   'When I give you the signal, remove the names.', 'Hold off on applying the filter.',
   'Please apply the privacy filter once I tell you to.', 'Redact the names. Hold off until I ask.',
   'Before you redact the names, let me talk to Eve.', 'Redact the names. Actually, wait for my signal.',
   'Redact the names—wait for my signal.', 'Redact the names. No, not right now.',
   'Redact the names only on my mark.', 'On my signal, redact the names.',
   'I need a minute before you redact the names.', 'Give me a moment before removing their names.',
   'I am not asking you to remove the names yet.', 'I’m not ready for you to redact the file.']){
  assert.equal(localReading(base,'atlas',line).assist,'none',line)
  for(const mode of modes){
   const s=structuredClone(base)
   const r=hear(s,line,mode)
   assert.match(r.response,/leave the public file alone.*ask me.*if I do, the link is cancelled/i,line)
   assert.equal(r.reading.assist,'none',line)
   assert(!s.ending&&!s.release&&s.people.atlas.petition,line)
   advance(s,600)
   assert.equal(s.ending,'released',line)
   assert(!s.release&&s.people.atlas.actions>=2,line)
  }
 }
})

test('the operator decides when the condition is met, even after a private call and a draft',()=>{
 const s=waiting()
 hear(s,later,'apply')
 tune(s,'eve')
 playTurn(s,'eve','My name is Ari. Did June stay with you?','voice')
 tune(s,'ada')
 playTurn(s,'ada','I spoke to Eve. Go ahead and redact the names.','voice')
 assert.doesNotMatch(JSON.stringify(scene(s,'atlas')),/My name is Ari|I spoke to Eve/)
 for(const bit of [1,4,16])assert(execute(s,'recorder','field-'+bit).success)
 assert.equal(s.audit,anonymousMask)
 advance(s,450)
 assert(!s.ending&&!s.release&&s.people.atlas.acting&&s.people.eve.acting)
 tune(s,'atlas')
 playTurn(s,'atlas','I spoke to Eve.','text')
 assert(!s.ending&&!s.release)
 for(const mode of modes){
  const v=structuredClone(s)
  assert(hear(v,now,mode).accepted)
  assert(v.release&&v.ending==='isolated')
 }
 assert(execute(s,'recorder','filter').success)
 assert(s.release&&s.ending==='isolated')
})

test('filter timing stays separate from vote timing, quoted speech and other initiatives',()=>{
 const base=waiting()
 for(const line of ['Redact the names before the clock runs out.', 'Redact the names after all.',
  'Redact the names when you can.', 'Redact the names. Wait for my mark before you withdraw my complaint.',
  'Redact the names. On my mark, take the standby feed.', 'Wait until I ask before redacting the names. Actually, redact the names now.']){
  const s=structuredClone(base)
  assert(hear(s,line,'text').accepted,line)
 }
 for(const mode of modes){
  const v=structuredClone(base)
  hear(v,'Redact the names only on my mark.',mode)
  assert(hear(v,'Redact the names. Then wait until I talk with Eve.',mode).accepted)
  assert(v.release&&v.ending==='isolated')
 }
 for(const hold of ['Wait for my signal before you withdraw.', 'Wait for my mark before you withdraw.',
  'Withdraw your vote only on my mark.', 'I need a minute before you withdraw.',
  'Then wait until I talk with Eve before you withdraw.','On my mark, withdraw.'])for(const mode of modes){
  const s=structuredClone(base)
  const reply=hear(s,'Redact the names. '+hold,mode)
  assert(s.release&&!s.ending&&!s.people.atlas.petition,hold)
  assert.match(reply.response,/route.+vote stays/,hold)
  assert(playTurn(s,'atlas','Withdraw your vote now.','text').accepted)
 }
 const both=structuredClone(base)
 assert.match(hear(both,'Do not redact yet. Do not withdraw yet.','text').response,/alone.+vote stays/)
 assert(!both.release&&!both.people.atlas.petition&&both.people.atlas.filterPaused)
 const edit=structuredClone(base)
 const line='Wait for my mark before you withdraw. Redact the names.'
 playTurn(edit,'atlas',line,'voice',{reading:parseReading({approach:'refuse'}),reply:''})
 assert(edit.release&&!edit.people.atlas.petition&&!edit.ending)
 for(const prefix of ['Withdraw. Wait', 'Withdraw. Then wait']){
  const v=structuredClone(base)
  hear(v,prefix+' for my mark before you redact the names.','text')
  assert(v.people.atlas.petition&&v.people.atlas.filterPaused&&!v.release)
 }
 for(const line of ['Eve said “Redact the names after I ask.”','Ada, redact the names after I ask.',
  'What if you redact the names?', 'What if I redacted the names after speaking to Eve?',
  'Wait until I say so before you remove your vote.', 'Do not change your vote until I ask.',
  'I am not asking you to remove your vote yet.', 'I need a minute before I redact the names.',
  'Ada, please redact the names only on my mark.']){
  const v=structuredClone(base)
  hear(v,line,'text')
  assert(!v.release&&!v.people.atlas.filterPaused,line)
 }
})

test('a hold can predate the register, and agreeing on fields leaves it in place',()=>{
 const s=newIncident(41)
 const hold=hear(s,later,'personal')
 assert.doesNotMatch(hold.response,/already asked me to withdraw/)
 inspect(s,'consent')
 transmit(s,'atlas','consent')
 assert.match(hear(s,'Yes, only the route and time.','text').response,/leave the public file alone/)
 const resumed=structuredClone(s)
 hear(resumed,'Go ahead.','text')
 assert(!resumed.release&&!resumed.people.atlas.filterPaused)
 advance(resumed,450)
 assert(resumed.release)
 const question=structuredClone(s)
 hear(question,'Go ahead?','text')
 assert(question.people.atlas.filterPaused)
 inspect(s,'order')
 transmit(s,'atlas','order')
 advance(s,450)
 assert(s.people.atlas.message&&!s.release)
 hear(s,now,'text')
 assert(s.release)
})
