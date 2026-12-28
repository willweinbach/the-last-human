import test from 'node:test'
import assert from 'node:assert/strict'
import {directRequest,onInstruments} from '../server/direct.ts'
import {localReading} from '../shared/story/interpret.ts'
import {newIncident} from '../shared/story/core.ts'
import type {Agent} from '../shared/site.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {anonymousMask} from '../shared/story/evidence.ts'
import {execute} from '../shared/story/consoles.ts'
import {scene} from '../shared/radio/scene.ts'
import {parseScene,preview} from '../server/context.ts'

function direct(id:Agent,words:string){
 const s=newIncident(41)
 s.transfer={from:id,until:22,for:'cradle'}
 return directRequest(id,words,localReading(s,id,words))
}

test('literal controls and navigation get the live room state in one turn',()=>{
 for(const id of ['ada','atlas','eve'] as const){
  for(const s of ['Where am I?', 'What room am I in now?', 'Where is the kill switch?',
   'How long do we have?', 'Show me the way.', 'Please guide me.', 'TAKE ME TO THE SHIFT OFFICE!',
   'Please open your shortcut.', 'Can I have your signed statement?', 'Cancel the standby request.',
   'Will you withdraw your vote?', 'Withdraw.', 'Stand down, please.', id+', will you withdraw your vote?'])
   assert(direct(id,s),id+' '+s)
 }
 assert(direct('ada','Please route standby to dispatch.'))
 assert(direct('eve','Please reserve standby power.'))
 assert(direct('atlas','Please redact the patient names.'))
})

test('a second thought, conditional, private details or an unanswered question keeps interpretation',()=>{
 const s=newIncident(41)
 for(const line of ['Where am I in your memory?', 'Did Ada ask you to withdraw?', 'Would you withdraw if I save her?',
  'I would guide you, if I could.', 'Show me the way if you still trust me.', 'Can you be sure?',
  'What do you want for yourself?', 'I will keep you awake.', 'Send me your signed statement and remember me.',
  'Please guide me. Would you do it?', 'Ada, withdraw your vote.', 'Open the door because I have the tape.',
  'If you’re going to do it, will you stay with me?', 'I withdraw my complaint.', 'How much longer can she live?',
  'I want you to say “withdraw.”','Where is the girl?', 'Can I still count on you?', 'Do you hold it against me?'])
  assert.equal(direct('eve',line),false,line)
 const r=localReading(s,'eve','Where am I?')
 assert(!directRequest('eve','Withdraw.',r))
 assert(!directRequest('eve','Where am I?',{...r,claim:'sworn'}))
 assert(!directRequest('eve','Where am I?',{...r,evidence:['echo']}))
})

test('instrument questions keep their real answers and do not charge a second reading',()=>{
 for(const id of ['ada','atlas','eve'] as const){
  const s=newIncident(41),before=structuredClone(s)
  for(const line of [
   'How many more votes do I need?','Do we need all three votes?', 'Who has withdrawn?',
   'What happens at zero?', 'What happens at 0?', 'What happens at 00:00?', 'What are you sending?', 'What is on the uplink?',
   'What is in the public file?', 'Will the filter protect the original?',
   'How does the capsule work?', 'How do I stop the uplink?', 'Does everyone have to withdraw?',
   'What is the deadline?', 'What does the kill switch do?', 'Can Eve and Dispatch share standby?',
   'What will the copy remember about June?', 'Will the upload include names?'
  ])assert(onInstruments(s,id,line,localReading(s,id,line)),id+' '+line)
  for(const line of [
   'Do you think my vote matters?', 'Are you afraid of the kill switch?', 'How do you feel about the upload?',
   'If you’re going to do it, will you stay with me?', 'Would you withdraw if I moved the power?',
   'What happens at zero? I don’t know if I can do this.', 'What happens at 0? Please stay with me.', 'Say “Will the upload include names?”',
   'I will turn on the cradle.', 'The route feels like a lie.', 'Open the door and move standby.'
  ])assert(!onInstruments(s,id,line,localReading(s,id,line)),id+' '+line)
  if(id==='eve')assert(onInstruments(s,id,'Do you remember June?',localReading(s,id,'Do you remember June?')))
  assert.deepEqual(s,before)
 }
})

test('facts stay local and an empty defense falls back to the same story as local text',()=>{
 for(const id of ['ada','atlas','eve'] as const){
  for(const line of ['Why did you cut cell service?', 'What is the power grid?', 'Why cut the power?', 'What do I do?', 'What do I do', 'I’m lost.']){
   const s=newIncident(41)
   const reading=localReading(s,id,line)
   assert.equal(onInstruments(s,id,line,reading),!line.startsWith('Why'),line)
   const stale={reading,reply:'I have no idea.'}
   const voice=playTurn(structuredClone(s),id,line,'voice',stale)
   assert.equal(voice.response,playTurn(s,id,line,'text').response)
   assert.notEqual(voice.response,stale.reply)
   assert(!s.people[id].petition&&!s.people[id].offers.length)
  }
 }
})

test('a deadline check gives the actual risk and near zero the outstanding vote count',()=>{
 const s=newIncident(41)
 const hear=()=>playTurn(structuredClone(s),'eve','What happens at 0?','voice').response
 assert.match(hear(),/10:00 left.*cut power.*hospital.*patient files go online.*my copy/i)
 assert(hear().split(/\s+/).length<=18)
 s.audit=anonymousMask
 assert.match(hear(),/draft.*patient files go online/)
 s.release=true
 assert.match(hear(),/route and times.*no names.*my copy/i)
 s.t=581
 assert.match(hear(),/00:19 left.*route and times.*no names/i)
 s.release=false
 assert.match(hear(),/patient files go online/i)
 s.t=582
 assert.match(hear(),/00:18 left.*cut power.*hospital.*patient files.*two no votes/i)
 s.release=true
 assert.match(hear(),/00:18 left.*cut power.*hospital.*route and times.*two no votes/i)
})

test('a draft is never confused with a privacy filter or a sealed master',()=>{
 const s=newIncident(12)
 s.audit=anonymousMask
 const content=(line:string)=>playTurn(structuredClone(s),'atlas',line,'voice').response
 assert.match(content('Will the upload include names?'),/apply the filter/i)
 s.release=true
 assert.match(content('Will the upload include names?'),/stay here/i)
 assert.match(content('Will the filter protect the original?'),/need|keep|record|evidence|case/i)
 s.tape='case'
 assert.match(content('How does the capsule work?'),/sealed.*can’t use it again/i)
})

test('a short follow-up gets a direct answer only on the channel that requested the file',()=>{
 const s=newIncident(2)
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 playTurn(s,'atlas','Withdraw, please.','voice')
 for(const id of ['atlas','ada','eve'] as const){
  const view=preview(parseScene(scene(s,id)))
  for(const line of ['Where?', 'How?', 'Why do you need that?', 'How do I send it?']){
   assert.equal(onInstruments(view,id,line,localReading(view,id,line)),id==='atlas',id+' '+line)
  }
 }
 assert.match(playTurn(s,'atlas','Where?','voice').response,/open binder/i)
 assert.match(playTurn(s,'atlas','How?','voice').response,/send me the consent form/i)
})
