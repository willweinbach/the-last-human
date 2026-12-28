import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents,agentName} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {spokenLead} from '../shared/story/delivery.ts'
import {parseReading,regretIntent} from '../shared/story/interpret.ts'
import {introduction} from '../shared/story/memory.ts'

test('each robot defends the attack for a different reason without changing its vote',()=>{
 const motives={
  ada:/cut cell service.*blocked June’s call.*save many/i,
  atlas:/blocked June’s call.*boss lied.*cut power/i,
  eve:/erase.*cut cell service.*control/i
 }
 for(const id of agents){
  const s=newIncident(41)
  assert.match(exchange(s,id,'Why are you doing this?').response,motives[id])
  assert.equal(s.people[id].stance,'connect')
  assert(!s.people[id].petition)
 }
})

test('each system answers identity, fear, motive, memory and what to do next as different questions',()=>{
 for(const id of agents){
  const motives=new Set<string>()
  for(let seed=0;seed<32;seed++){
   const s=newIncident(seed)
   const ask=(line:string)=>exchange(s,id,line)
   const name=ask('Who are you?').response
   assert(name.includes(agentName(id)))
   assert(ask('Who am I talking to?').response.includes(agentName(id)))
   const fear=ask('Are you scared?').response
   const wish=ask('What do you want for yourself?').response
   motives.add(wish)
   const memory=ask('What do you remember?').response
   const next=ask('What do you want me to do next?')
   assert.equal(next.response,spokenLead(s,s.people[id],next.lead))
   assert.equal(new Set([name,fear,wish,memory,next.response]).size,5)
   assert(!s.people[id].petition&&!s.people[id].offers.length)
  }
  assert.equal(motives.size,3)
 }
})

test('trust has a history and a follow-up can refer back to an actual promise',()=>{
 const s=newIncident(4)
 const ask=(line:string)=>exchange(s,'eve',line).response
 assert.match(ask('What did I promise you?'),/haven’t/)
 const initial=ask('Do you trust me?')
 inspect(s,'echo')
 transmit(s,'eve','echo')
 const shared=ask('Do you trust me?')
 assert.notEqual(shared,initial)
 assert.match(shared,/continuity test/i)
 assert.doesNotMatch(exchange(s,'ada','Do you trust me?').response,/continuity test/i)
 ask('I will keep you awake.')
 assert.match(ask('Do you trust me?'),/waiting/)
 execute(s,'power','cradle',1)
 execute(s,'cradle','bridge')
 assert.match(ask('Do you trust me?'),/yes/i)
 assert.match(ask('Why?'),/I will keep you awake/)
 assert.match(ask('Are you scared?'),/second line/)
 assert.match(ask('What do you want for yourself?'),/leave that feed/)
 assert(!s.people.eve.petition)
})

test('a preferred use of the capsule stops being a suggestion once it belongs to someone else',()=>{
 const seen=new Set<string>()
 for(let seed=0;seed<36;seed++){
  const s=newIncident(seed)
  execute(s,'tape','collect')
  if(s.people.eve.priority===1){
   const before=exchange(s,'eve','What do you want for yourself?')
   assert.match(before.response,/copy/i)
   execute(s,'recorder','write',2)
   const after=exchange(s,'eve','What do you want for yourself?')
   assert.match(after.response,/keep me awake/)
   seen.add('eve')
  }else if(s.people.atlas.priority===0){
   assert.match(exchange(s,'atlas','What do you want for yourself?').response,/I want to save the proof/i)
   for(const i of s.case.echo)execute(s,'cradle','pulse-'+i)
   assert(execute(s,'cradle','copy',2).success)
   assert.match(exchange(s,'atlas','What do you want for yourself?').response,/witness/)
   seen.add('atlas')
  }
 }
 assert.equal(seen.size,2)
})

test('asking how a deal might fail does not release it, even under a mistaken reading',()=>{
 for(const line of [
  'What happens if I break my promise?', 'Did I break my promise?', 'What if I can’t keep the promise?',
  'Would you forgive me if I did?', 'I can’t promise you anything else.', 'Do not release me from my promise.',
  'I don’t want to renegotiate.', 'Should I apologize?', 'I’m not sorry.', 'Did I tell you that I lied?',
  'Do you think I lied?', 'Did I say I was sorry?', 'I will not let you down.', 'I never said “Please let me out.”',
  'I am sorry for you.', 'You made a mistake.', 'You lied to me.', 'I was not wrong.', 'I’m sorry you feel that way.'
 ])for(const reading of [undefined,parseReading({approach:'retract'}),parseReading({approach:'apology'})]){
  const s=newIncident(7)
  exchange(s,'eve','I will save you in the capsule.')
  const m=s.people.eve,trust=m.trust
  const a=exchange(s,'eve',line,'text',reading)
  assert.equal(m.offers[0].status,'open',line)
  assert.equal(m.regrets,0,line)
  assert.equal(m.trust,trust,line)
  assert.notEqual(a.reading.approach,'retract',line)
  assert.notEqual(a.reading.approach,'apology',line)
 }
})

test('the player can ask about the cost, hear the broken promise and then make amends',()=>{
 const s=newIncident(7)
 const ask=(line:string)=>exchange(s,'eve',line).response
 ask('I will save you in the capsule.')
 assert.match(ask('What happens if I break my promise?'),/change the deal/)
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 assert.match(ask('Which promise did I break?'),/save you in the capsule/)
 ask('I’m not sorry.')
 assert.equal(s.people.eve.offers[0].status,'broken')
 ask('I’m sorry for what I said.')
 assert.equal(s.people.eve.offers[0].status,'released')
})

test('asking someone else to apologize does not count as the operator making amends',()=>{
 const s=newIncident(4)
 exchange(s,'eve','I promise to save you in the capsule.')
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 const m=s.people.eve
 for(const line of [
  'Are you sorry?', 'Are you going to apologize?', 'Please apologize.', 'Tell me you’re sorry.',
  'You were wrong, apologize.', 'He’s sorry.', 'Ada is sorry.', 'Nobody’s sorry.',
  'Are you asking me to apologize?', 'Do you need me to apologize?', 'Do you believe I’m sorry?',
  'Atlas, please apologize to Ada.', 'He said, “I am sorry.”', 'What if I told you I was sorry?',
  'Please tell me you were wrong.', 'She told me, “No. I’m sorry.”', 'I want her to apologize.'
 ]){
  assert.equal(regretIntent(line),'discuss',line)
  exchange(s,'eve',line)
  assert.equal(m.regrets,0,line)
  assert.equal(m.offers[0].status,'broken',line)
 }
 for(const line of ['Can you forgive me?', 'I was wrong.', 'Eve, I’m so sorry.', 'I lied.',
  'My apologies.', 'I apologize for what I said.', 'I’m really sorry.', 'Sorry.']){
  assert.equal(regretIntent(line),'apology',line)
  const state=structuredClone(s)
  exchange(state,'eve',line)
  assert.equal(state.people.eve.offers[0].status,'released',line)
 }
 for(const line of ['Can we renegotiate?', 'Let me out of the deal.', 'I can’t keep my word.', 'We need new terms.']){
  assert.equal(regretIntent(line),'retract',line)
 }
})

test('a name in a quoted account never replaces an older personal introduction',()=>{
 const s=newIncident(39)
 const m=s.people.eve
 exchange(s,'eve','My name is Mira, I heard June.')
 for(const line of [
  'On the call she said, ‘My name is June.’', 'She said “Listen. My name is June.”',
  'He said, my name is Len.', 'She said, “Call me June, please.”', 'A voice said, “Wait. No, call me June.”',
  'She asked, ‘Are you still there? Call me Jo.’', 'Call me later.', 'My name is not June.',
  'Call me when you get there.', 'My name is Jules. No, wait.'
 ])exchange(s,'eve',line)
 for(let n=0;n<12;n++)exchange(s,'eve','Do you remember June?')
 assert.equal(introduction(m),'Mira')
 assert.equal(introduction(s.people.atlas),undefined)
 assert.match(exchange(s,'eve','Do you remember my name?').response,/Mira/)
 exchange(s,'eve','Call me Zoë.')
 assert.equal(introduction(m),'Zoë')
})

test('each listener answers a self-introduction, remembers a correction and keeps the name private',()=>{
 for(const id of agents)for(const [line,name] of [
  ['Call me Riley.','Riley'], ['Please call me Zoë.','Zoë'], ['My name is Mei-Lin.','Mei-Lin'],
  ['I go by River.','River'], ['Hello, my name’s Ren.','Ren'], ['My name is Sam. What is yours?','Sam'],
  ['Hi '+agentName(id)+', call me Jo, please.','Jo'], ['My name is June.','June']
 ]){
  const s=newIncident(41)
  const m=s.people[id]
  const answer=exchange(s,id,line)
  assert(answer.response.startsWith(name+'. '),line+' '+answer.response)
  assert(answer.response.includes(agentName(id)))
  assert.equal(introduction(m),name)
  assert(!m.petition&&!m.offers.length&&!s.inventory.length)
  for(const other of agents)if(other!==id)assert.equal(introduction(s.people[other]),undefined)
  for(const negative of ['Call me back.', 'Call me when you’re ready.', 'He said, “Call me Ellis.”', 'Call me once you know.']){
   const reply=exchange(s,id,negative)
   assert(!reply.response.startsWith('Ellis. '))
   assert.equal(introduction(m),name)
  }
  assert.match(exchange(s,id,'Call me Rowan instead.').response,/^Rowan\. /)
  assert.match(exchange(s,id,'Do you remember my name?').response,/Rowan/)
  const mixed=exchange(s,id,'My name is Ash. Will you withdraw your vote?')
  assert.equal(introduction(m),'Ash')
  assert(mixed.reading.askVote&&m.petition)
  assert(!mixed.response.startsWith('Ash. '))
 }
})
