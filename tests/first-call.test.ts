import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident,tune,radioBeat,count} from '../shared/story/core.ts'
import {execute} from '../shared/story/consoles.ts'
import {hospitalGreeting,initialLine} from '../shared/story/conversation.ts'
import {argumentExamples,checkVote,persuaded} from '../shared/story/debate.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {afterFirstCall,recordedCall} from '../src/radio/calls.ts'

function begin(seed=41,line=hospitalGreeting){
 const s=newIncident(seed)
 tune(s,'ada')
 radioBeat(s,'ada',line,undefined,'contact')
 return s
}

test('after the complete film Ada asks the same playable question without repeating June’s story',()=>{
 assert.equal(recordedCall('ada',afterFirstCall)?.pathname.split('/').at(-1),'ada-after-1.mp3')
 assert.notEqual(recordedCall('ada',hospitalGreeting)?.href,recordedCall('ada',afterFirstCall)?.href)
 assert.equal(recordedCall('atlas',afterFirstCall),undefined)
 assert(!afterFirstCall.includes('June'))
 for(const line of ['Yes.','No.','I don’t know.','Can you hear me?','Why?']){
  const full=begin(),short=begin(41,afterFirstCall)
  const a=playTurn(full,'ada',line,'voice'),b=playTurn(short,'ada',line,'voice')
  assert.equal(b.response,a.response,line)
  assert.deepEqual(b.effects.map(e=>e.signal),a.effects.map(e=>e.signal),line)
  assert.deepEqual(short.people.ada.debate,full.people.ada.debate)
  assert.equal(count(short),0)
 }
})

test('Ada earns one objection from a real answer, including speech fillers and a connection check',()=>{
 for(const line of ['Yes.', 'You are.', 'Uh, yeah.', 'Yeah, you are.', 'You’re wrong.', 'Yes, you’re wrong.', 'Of course you are.', 'I think so.', 'Um, yes.', 'Yes. People will die.', 'You’re not right.',
  'Sure.', 'Yes, very.', 'Hell yes.', 'I think you are.', 'I believe so.', 'Yes, again.', 'You’re absolutely wrong.', 'Yes. Don’t cut the power.', 'You’re going to kill people.']){
  const s=begin()
  assert.match(playTurn(s,'ada','Can you hear me?','voice').response,/I hear you.*Am I wrong again\?/)
  const result=playTurn(s,'ada',line,'voice')
  assert.equal(result.effects.filter(e=>e.signal==='argument-harm').length,1,line)
  assert.match(result.response,/Who should answer/)
  assert(!persuaded(s.people.ada))
  assert.equal(count(s),0)
  const again=playTurn(s,'ada','Yes.','voice')
  assert.equal(again.effects.filter(e=>e.signal==='argument-harm').length,0)
 }
})

test('Ada distinguishes a denial, hesitation and unrelated assent. The same answer after retuning cannot bind',()=>{
 for(const line of ['No.',"No, you're not.", 'No, you are not.', 'You are not.', 'You aren’t.', 'You’re not wrong.', 'You are not wrong.', 'You were not wrong.', 'No, you are not wrong.', 'You are not wrong, Ada.', 'You are not wrong at all.', 'I think you are right.', 'I think you are not wrong.', 'You’re right.', 'Not at all.']){
  const s=begin()
  assert.match(playTurn(s,'ada',line,'voice').response,/Who am I leaving out/,line)
  assert(!s.people.ada.debate?.harm)
  assert.equal(count(s),0)
  playTurn(s,'ada','The patients.','text')
  assert(s.people.ada.debate?.harm)
 }
 const separate=begin()
 playTurn(separate,'ada','You are not wrong. Patients will die if you cut the power.','voice')
 assert(separate.people.ada.debate?.harm)
 for(const line of ['Maybe.', 'Sure, but why?', 'I don’t know.', 'I am not sure.', 'Yes?', '“Yes.”']){
  const s=begin()
  playTurn(s,'ada',line,'voice')
  assert(!s.people.ada.debate?.harm,line)
 }
 const s=begin()
 tune(s,'atlas')
 tune(s,'ada')
 playTurn(s,'ada','Yes.','text')
 assert(!s.people.ada.debate?.harm)
})

test('a spoken hospital homophone only answers Ada’s immediate question about who gets hurt',()=>{
 for(const via of ['voice','text'] as const){
  const s=begin()
  playTurn(s,'ada','You are not wrong.',via)
  const reply=playTurn(s,'ada','The patience.',via)
  assert.equal(!!s.people.ada.debate?.harm,via==='voice')
  assert.equal(s.people.ada.history.at(-2)?.body,'The patience.')
  if(via==='voice')assert.match(reply.response,/Who should answer/)
  assert.equal(count(s),0)
 }
 const s=begin()
 playTurn(s,'ada','The patience.','voice')
 assert(!s.people.ada.debate?.harm)
})

test('a clipped vote is clarified only after persuasion, and a refusal never casts it',()=>{
 const before=begin()
 assert.notEqual(playTurn(before,'ada','But no.','voice').response,checkVote)
 for(const heard of ['But no.', 'Please, but no.', 'Though no,', 'Vogue, no.', 'Boat no.', 'Vold no.', 'Vod no.', 'Though now.', 'I want your boat.', 'Your votes.']){
  const s=begin()
  playTurn(s,'ada','Yes.','voice')
  const plan=playTurn(s,'ada','Me.','voice')
  assert(persuaded(s.people.ada))
  assert.match(plan.response,/vote or my digit/i)
  assert.equal(playTurn(s,'ada',heard,'voice').response,checkVote)
  assert.equal(count(s),0)
  assert.equal(s.people.ada.digit,undefined)
  assert(playTurn(s,'ada','Yes.','voice').accepted)
  assert.equal(count(s),1)
 }
 const s=begin()
 for(const words of ['Yes.','I will.','But no.','No.'])playTurn(s,'ada',words,'voice')
 assert.equal(count(s),0)
})

test('a questioning answer keeps the offered choice distinct from consent and a polite refusal',()=>{
 for(const actor of agents)for(const reply of ['Vote?', 'Your digit?', 'Yes?', 'No, thanks.', 'No, thank you.']){
  const s=begin()
  if(actor!=='ada'){
   tune(s,actor)
   radioBeat(s,actor,initialLine(s,actor),undefined,'contact')
  }
  for(const line of Object.values(argumentExamples[actor]))playTurn(s,actor,line,'voice')
  const result=playTurn(s,actor,reply,'voice')
  assert.doesNotMatch(result.response,/undefined/)
  if(reply.startsWith('No'))assert.match(result.response,/wait until you ask/,actor+' '+reply)
  else assert.match(result.response,/my vote.*my digit/i,actor+' '+reply)
  assert.equal(count(s),0)
  assert.equal(s.people[actor].digit,undefined)
 }
})

test('a concrete answer to the last question is a plan, not permission to cast a ballot or commit a device',()=>{
 const alternatives={
  ada:['I can take over.', 'Let me.', 'A 911 dispatcher.', 'Human beings.', 'Hospital staff.', 'First responders.'],
  atlas:['No names.', 'Without their names.', 'Anonymously.'],
  eve:['Make a backup.', 'Copy yourself.', 'Save a copy.']
 }
 for(const actor of agents)for(const line of alternatives[actor]){
  const s=begin()
  if(actor!=='ada'){
   tune(s,actor)
   radioBeat(s,actor,initialLine(s,actor),undefined,'contact')
  }
  playTurn(s,actor,actor==='ada'?'Yes.':argumentExamples[actor].harm,'voice')
  const result=playTurn(s,actor,line,'voice')
  assert(persuaded(s.people[actor]),line)
  assert.match(result.response,/vote.*digit/i)
  assert.equal(count(s),0)
  assert.equal(s.people[actor].digit,undefined)
  assert.equal(s.tape,'rack')
  assert(!s.release&&!s.ending)
 }
 for(const line of ['Not me.', 'I won’t.', 'Nobody.', 'No one.', 'Maybe me?', 'I can’t take over.']){
  const s=begin()
  playTurn(s,'ada','Yes.','voice')
  playTurn(s,'ada',line,'voice')
  assert(!persuaded(s.people.ada),line)
 }
 const s=begin()
 tune(s,'eve')
 radioBeat(s,'eve',initialLine(s,'eve'),undefined,'contact')
 assert.match(playTurn(s,'eve','No, I won’t.','voice').response,/I understand/)
 assert(!s.people.eve.debate?.alternative)
})

test('voice and typing share one history. A second explicit vote saves the hospitals and ends once',()=>{
 const s=begin()
 for(const words of ['Yes.','Let people answer emergency calls.'])playTurn(s,'ada',words,'voice')
 assert(playTurn(s,'ada','Your vote.','text').accepted)
 assert.equal(count(s),1)
 assert(!s.ending)
 tune(s,'atlas')
 radioBeat(s,'atlas',initialLine(s,'atlas'),undefined,'contact')
 for(const words of ['Nobody will hear the truth without power.','Publish the proof without names.'])playTurn(s,'atlas',words,'voice')
 assert(persuaded(s.people.atlas))
 assert(!s.ending)
 assert(playTurn(s,'atlas','Please vote no.','voice').accepted)
 assert.equal(s.ending,'isolated')
 assert.equal(s.log.filter(e=>e.type==='finish').length,1)
 assert.equal(s.people.ada.history.filter(h=>h.speaker==='you').length,3)
 assert.equal(s.people.atlas.history.filter(h=>h.speaker==='you').length,3)
})

test('asking for three digits preserves the physical shutdown alternative, including a leading zero',()=>{
 const s=begin(70)
 for(const id of agents){
  tune(s,id)
  if(id!=='ada')radioBeat(s,id,initialLine(s,id),undefined,'contact')
  for(const words of id==='ada'?['Yes.','Me.']:Object.values(argumentExamples[id]))playTurn(s,id,words,'voice')
  const request=playTurn(s,id,'Give me your digit.','voice')
  assert.equal(request.effects.filter(e=>e.signal==='digit').length,1,id)
  assert.equal(count(s),0)
 }
 const code=agents.map(id=>s.people[id].digit).join('')
 assert.equal(code,'070')
 for(const n of code)assert(execute(s,'kill','key-'+n).success)
 assert(execute(s,'kill','enter').success)
 assert(!execute(s,'kill','pull',3).success)
 assert(execute(s,'kill','lift',1).success)
 assert(execute(s,'kill','pull',2.5).success)
 assert.equal(s.ending,'shutdown')
})
