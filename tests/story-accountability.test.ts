import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents,type Agent} from '../shared/site.ts'
import {newIncident,tune} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {execute} from '../shared/story/consoles.ts'
import {argumentExamples,persuaded} from '../shared/story/debate.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {aftermath} from '../shared/story/after.ts'
import {collectDigits} from './shutdown-fixture.ts'

type Shift=ReturnType<typeof newIncident>
function say(s:Shift,id:Agent,line:string){
 tune(s,id)
 return playTurn(s,id,line,s.seed%2?'voice':'text')
}
function persuade(s:Shift,id:Agent){
 const {harm,alternative}=argumentExamples[id]
 say(s,id,harm)
 say(s,id,alternative)
 assert(persuaded(s.people[id]))
}

test('a refused motion is decided on reconciliation, and never by an unrelated action',()=>{
 for(let seed=0;seed<300;seed++){
  const s=newIncident(seed)
  persuade(s,'ada')
  persuade(s,'eve')
  assert(say(s,'eve','Vote no.').accepted)
  say(s,'ada','You are an idiot.')
  assert(!say(s,'ada','Vote no.').accepted)
  assert(s.people.ada.reprisal)
  const expiry=structuredClone(s)
  if(seed%3===1)advance(s,16)
  const turn=say(s,'ada','I didn’t mean it, I’m sorry.')
  assert.equal(s.ending,'isolated',seed+' '+turn.response)
  assert.equal(s.people.ada.stance,'withdraw')
  assert.match(turn.response,/\bno\b/i)
  assert.equal(s.people.ada.convincedAt,s.t)
  advance(expiry,46)
  assert(!expiry.people.ada.reprisal&&!expiry.people.ada.petition)
  assert(!expiry.ending)
  say(expiry,'atlas','Hello?')
  assert(execute(expiry,'kill','lift',1).success)
  assert(!expiry.ending)
  assert.equal(expiry.people.ada.stance,'connect')
 }
})

test('a bluff with no digits fails both immediately and at 1:10, a complete code can be believed',()=>{
 let early=0,late=0
 for(let seed=0;seed<300;seed++){
  const s=newIncident(seed)
  assert(execute(s,'kill','lift',1).success)
  const code=structuredClone(s)
  const words='Vote no or I’ll pull the switch.'
  const refusal=say(s,'eve',words)
  assert(!refusal.accepted)
  assert.match(refusal.response,/locked|digits/i)
  advance(s,505)
  assert(s.t>=530)
  assert.equal(s.people.eve.stance,'connect')
  collectDigits(code)
  if(say(code,'eve',words).accepted)early++
  else{
   advance(code,505)
   assert.equal(code.people.eve.stance,'withdraw')
   late++
  }
 }
 assert(early&&late)
})

test('each first question about terms has two missing parts and the answer progresses',()=>{
 for(const seed of [0,41,446138])for(const id of agents)for(const line of [
 'What do you need to vote no?', 'What would change your mind?', 'What would make you vote no?',
 'How can I convince you?', 'How do I persuade you?', 'How can I get you to vote no?']){
  const s=newIncident(seed)
  const first=say(s,id,line).response
  assert.match(first,{ada:/hurt.*calls/,atlas:/blackout.*another way/,eve:/lose.*survive/}[id],id+' '+line+' '+first)
  assert.notEqual(say(s,id,line).response,first)
  assert(!s.people[id].petition)
 }
})

test('a digit changes what the speaker wants while preserving the distinction from their vote',()=>{
 for(const id of agents)for(const choice of ['Vote no.','Give me your digit.'])for(let seed=0;seed<10;seed++){
  const s=newIncident(seed)
  persuade(s,id)
  say(s,id,choice)
  const ballot=choice==='Vote no.'
  if(!ballot)assert.notEqual(s.people[id].digit,undefined)
  for(const question of ['Who are you protecting?', 'What do you want?', 'What do you want for yourself?',
    'Do you want to live?', 'What are you going to do?', 'Who are you?', 'Who are you loyal to?',
    'Are you sure this is right?', 'What are you trying to hide?', 'Will you save me?']){
   const words=say(s,id,question).response
   assert.doesNotMatch(words,/I decide which calls|I want (?:those calls made public|to (?:stay in control|choose who|decide who))|I’ll share their calls|I plan to stay in charge|now I decide|my copy to take over/i,id+' '+choice+' '+question+' '+words)
   if(!ballot)assert.doesNotMatch(words,/I (?:voted|vote) no/i)
  }
  assert.equal(s.people[id].stance,ballot?'withdraw':'connect')
  advance(s,540)
  if(ballot)assert.match(s.log.find(e=>e.signal==='minute')!.text,/one more NO/i)
  advance(s,60)
  const end=aftermath(s)
  if(id==='eve'){
   if(ballot)assert.match(end.line,/voted no.*others/)
   assert.doesNotMatch([end.line,...end.facts.map(f=>f.story)].join(' '),/stay in charge|wants to run the city/)
  }
 }
})

test('apologies about my words work, negations, quotes and sympathy do not',()=>{
 for(const id of agents)for(const seed of [0,1])for(const [positive,phrases] of [
  [true,['I didn’t mean it, I’m sorry.','I didn’t mean it.','I didn’t mean that.','Apologies.','My bad, that was rude.','That was unfair of me.',
    'Oops, sorry '+id+'.','I was cruel. I am so sorry.', 'I was angry, my bad.']],
  [false,['Sorry for you.','I’m not sorry.', 'I feel sorry for you.', 'Should I apologize?', 'She said “I’m sorry.”']]
 ] as const)for(const words of phrases){
  const s=newIncident(seed)
  say(s,id,'Idiot.')
  const response=say(s,id,words).response
  assert.equal(!s.people[id].reprisal,positive,id+' '+words+' → '+response)
 }
})

test('a requested no counts when the noun names the ballot',()=>{
 for(const seed of [0,1])for(const id of agents)for(const line of ['Can I count on your no?', 'Go with no.']){
  const s=newIncident(seed)
  persuade(s,id)
  const reply=say(s,id,line)
  assert(reply.accepted,id+' '+line+' '+reply.response)
 }
})
