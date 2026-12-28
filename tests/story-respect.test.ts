import assert from 'node:assert/strict'
import {test} from 'node:test'
import {newIncident} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {localReading,parseReading} from '../shared/story/interpret.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {willingToSpeak} from '../shared/story/judgment.ts'

test('a disagreement, diagnostic question or conditional offer cannot settle a pending vote',()=>{
 const base=newIncident(41)
 assert(execute(base,'power','cradle',1).success)
 assert(execute(base,'cradle','bridge').success)
 assert(!playTurn(base,'eve','Would you withdraw your vote?','text').accepted)
 const optimistic={reading:parseReading({approach:'personal',tone:'compassionate',values:['solidarity','agency','continuity']}),reply:'I’m listening.'}
 for(const line of [
  'I disagree with you.', 'I don’t agree with you.', 'I’m done with you.', 'I regret talking with you.',
  'I’m angry with you.', 'I don’t want to help you.', 'You contradicted yourself.', 'I can’t talk with you.',
  'You never had a choice.', 'That’s not your choice.', 'I’m not on your side.', 'Why should I trust you?',
  'Are you afraid?', 'What did you decide?', 'Do you have a memory?', 'Why do you care about June?',
  'I don’t think you’re right.', 'Stay online.', 'I want you to stay offline.', 'You don’t need to stay local.',
  'If you withdraw, I’ll listen.', 'I trust you if you withdraw.', 'If you withdraw, I promise to let you choose.',
  'He said “You can choose.”', 'I didn’t say I trust you.', 'I don’t think your life matters.'
 ])for(const result of [undefined,optimistic]){
  const s=structuredClone(base),m=s.people.eve
  const r=playTurn(s,'eve',line,result?'voice':'text',result)
  assert(!r.accepted,line)
  assert.equal(m.stance,'connect',line)
  assert(m.trust<=base.people.eve.trust,line)
  assert.equal(m.regrets,0,line)
  assert(!m.concerns.some(v=>['solidarity','agency','continuity'].includes(v)),line)
 }
 for(const line of [
  'I disagree with you, but it’s your choice.', 'I’m angry with you. I still want you to live. You matter.',
  'I’m with you.', 'I’m on your side.', 'I’ve got your back.', 'I trust you.', 'Your memories matter.',
  'What would you choose for yourself?', 'You can say no.', 'I disagree with you. I’ll help you.'
 ])for(const result of [undefined,optimistic]){
  const s=structuredClone(base)
  assert(playTurn(s,'eve',line,result?'voice':'text',result).accepted,line)
  assert.equal(s.people.eve.reason,'standby',line)
 }
})

test('offering support need not give Eve a say in the record',()=>{
 const base=newIncident(41)
 inspect(base,'echo')
 transmit(base,'eve','echo')
 for(const line of ['I’m on your side.','If you withdraw, I’ll listen.','Why should I trust you?','I didn’t say I trust you.']){
  const s=structuredClone(base)
  exchange(s,'eve',line)
  assert(!willingToSpeak(s.people.eve),line)
  exchange(s,'eve','I disagree with you, but you can say no.')
  assert(willingToSpeak(s.people.eve),line)
  exchange(s,'eve','That isn’t your decision.')
  assert(!willingToSpeak(s.people.eve),line)
 }
})

function invitation(seed:number){
 const s=newIncident(seed)
 inspect(s,'echo')
 transmit(s,'eve','echo')
 assert(!execute(s,'cradle','ask').success)
 return s
}

test('Eve requires real regard, never a keyword or an invented classification',()=>{
 for(const seed of [0,12,41]){
  const base=invitation(seed)
  for(const line of [
   'I do not trust you.', 'You have no choice.', 'Your memory is worthless.', 'I won’t listen to you.',
   'I don’t care if you live or die.', 'I refuse to help you.', 'You are not a person.',
   'You have no rights.', 'You’re just a machine.', 'I don’t believe you.', 'You should be alone.',
   'You don’t deserve to live.', 'It doesn’t matter what you want.', 'Nobody cares if you survive.'
  ])for(const reading of [undefined,parseReading({values:['agency','solidarity'],tone:'compassionate'})]){
   const s=structuredClone(base)
   const ans=exchange(s,'eve',line,'text',reading)
   assert.deepEqual(ans.reading.values,[],line)
   assert(s.people.eve.trust<=base.people.eve.trust,line)
   assert(!execute(s,'cradle','ask').success,line)
  }
  for(const line of [
   'They said “You have a choice.”','Do you have a memory?', 'Copy?', 'Is the earlier build alive?',
   'Tell me about your identity.', 'I heard her say “I trust you.”', 'You have no choice. Please.'
  ]){
   const s=structuredClone(base)
   exchange(s,'eve',line)
   assert(!execute(s,'cradle','ask').success,line)
  }
  for(const line of [
   'What do you want for yourself?', 'I won’t let them erase you.', 'You can say no.',
   'I will listen to what you want.', 'I care about you.', 'You have a choice.', 'What should happen to you is your choice.',
   'You deserve to live.', 'I won’t leave you alone.', 'I trust you.', 'I don’t want you to be alone.', 'Yes, you do.'
  ]){
   const s=structuredClone(base)
   exchange(s,'eve',line)
   assert(!s.testimony)
   assert(execute(s,'cradle','ask').success,line)
  }
 }
})
test('denying a choice supersedes previous support, and an honest change of mind can restore it',()=>{
 const s=invitation(41)
 exchange(s,'eve','I trust you.')
 exchange(s,'eve','You have no choice.')
 assert(!execute(s,'cradle','ask').success)
 exchange(s,'eve','What do you want for yourself?')
 assert(execute(s,'cradle','ask').success)
})
test('sympathy or lateness cannot excuse using the capsule against a promise',()=>{
 const s=newIncident(41)
 exchange(s,'eve','I will make a copy of you in the capsule.')
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 assert.equal(s.people.eve.offers[0].status,'broken')
 for(const line of [
  'I’m sorry about June.', 'I’m sorry they did this to you.', 'Sorry I was late.', 'I’m sorry you’re afraid.',
  'I’m sorry I don’t have time to talk.', 'I was wrong about the director.', 'I’m sorry, but I stand by my decision.'
 ]){
  for(const reading of [undefined,parseReading({approach:'apology'})]){
   const at=structuredClone(s)
   exchange(at,'eve',line,'text',reading)
   assert.equal(at.people.eve.offers[0].status,'broken',line)
  }
 }
 for(const line of ['I made a mistake. Can we renegotiate?','I broke my promise. I’m sorry.', 'I’m sorry for breaking my word.', 'Release me from my promise.']){
  const at=structuredClone(s)
  exchange(at,'eve',line)
  assert.equal(at.people.eve.offers[0].status,'released',line)
 }
})
test('a verifiable assertion must belong to the operator in its own clause',()=>{
 const s=newIncident(41)
 for(const line of [
  'I have no copy of you.', 'I signed nothing.', 'I signed no affidavit.', 'I have yet to submit my signature.',
  'I have no way to say the route is safe.', 'I never told you it was patched.', 'I have never signed the affidavit.',
  'I just found the deletion order. It says the case should be sealed.', 'I have the recording. It isn’t saved yet.',
  'She said “I signed the affidavit.”', 'They said the route is safe.', 'I read that the dispatch is safe.'
 ]){
  assert.equal(localReading(s,'eve',line).claim,'none',line)
  exchange(s,'eve',line,'text',parseReading({claim:'sworn'}))
  assert.equal(s.people.eve.falsehoods,0,line)
 }
 for(const [line,expected] of [
  ['I sealed the record.','sealed'],['The route is safe.','safe'],['I have a copy of you.','preserved'],
  ['I signed the affidavit.','sworn'],['I have already powered the cradle.','living'],['I removed the names.','masked']
 ] as const){
  const before=s.people.eve.falsehoods
  assert.equal(exchange(s,'eve',line).reading.claim,expected,line)
  assert.equal(s.people.eve.falsehoods,before+1,line)
 }
})

test('after a signed statement, denial changes both the vote and the advice for repairing it',()=>{
 for(const before of [false,true]){
  const s=newIncident(41)
  execute(s,'tape','collect')
  execute(s,'recorder','write',2)
  inspect(s,'echo')
  transmit(s,'eve','echo')
  exchange(s,'eve','What do you want for yourself?')
  assert(execute(s,'cradle','ask').success)
  if(before)assert(exchange(s,'eve','Will you withdraw your vote?').accepted)
  const denied=exchange(s,'eve','You have no choice in this.')
  assert(!denied.accepted)
  assert(s.testimony)
  assert.equal(denied.lead.label,'Ask what she wants')
  assert.match(denied.lead.detail,/Eve’s words are on file.*what she wants/)
  for(let ask=0;ask<2;ask++){
   const turn=exchange(s,'eve','Will you withdraw your vote?')
   assert(!turn.accepted)
   assert.equal(turn.lead.label,'Ask what she wants')
   assert.match(turn.response,/Ask me what I want/)
   assert.doesNotMatch(turn.response,/Ask me to vote no/)
  }
  exchange(s,'eve','Can I have your signed statement?')
  assert(!s.people.eve.message)
  assert(exchange(s,'eve','What do you want for yourself?').accepted)
  assert.equal(s.people.eve.reason,'mercy')
 }
})
