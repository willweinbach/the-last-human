import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident,tune,radioBeat,count} from '../shared/story/core.ts'
import {execute} from '../shared/story/consoles.ts'
import {hospitalGreeting,initialLine} from '../shared/story/conversation.ts'
import {argumentExamples,checkVote,persuaded} from '../shared/story/debate.ts'
import {playTurn} from '../shared/radio/turn.ts'

function begin(seed=41){
 const s=newIncident(seed)
 tune(s,'ada')
 radioBeat(s,'ada',hospitalGreeting,undefined,'contact')
 return s
}

test('Ada earns one objection from a real answer, including speech fillers and a connection check',()=>{
 for(const line of ['Yes.', 'You are.', 'Uh, yeah.', 'Yeah, you are.', 'You’re wrong.', 'Yes, you’re wrong.', 'Of course you are.', 'I think so.', 'Um, yes.', 'Yes. People will die.', 'You’re not right.']){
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
 for(const line of ['No.',"No, you're not.", 'No, you are not.', 'You are not.', 'You aren’t.', 'You’re not wrong.', 'You’re right.']){
  const s=begin()
  assert.match(playTurn(s,'ada',line,'voice').response,/Who am I leaving out/,line)
  assert(!s.people.ada.debate?.harm)
  assert.equal(count(s),0)
  playTurn(s,'ada','The patients.','text')
  assert(s.people.ada.debate?.harm)
 }
 for(const line of ['Maybe.', 'Sure, but why?', 'I don’t know.', 'Yes?', '“Yes.”']){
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

test('a clipped vote is clarified only after persuasion, and a refusal never casts it',()=>{
 const before=begin()
 assert.notEqual(playTurn(before,'ada','But no.','voice').response,checkVote)
 for(const heard of ['But no.', 'Please, but no.', 'Though no,', 'Vogue, no.', 'Boat no.']){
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
