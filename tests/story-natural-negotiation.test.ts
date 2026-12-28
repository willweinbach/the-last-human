import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents,type Agent} from '../shared/site.ts'
import {newIncident,count,tune} from '../shared/story/core.ts'
import {inspect,execute} from '../shared/story/consoles.ts'
import {transmit} from '../shared/story/conversation.ts'
import {persuaded} from '../shared/story/debate.ts'
import {hasAllDigits} from '../shared/story/shutdown.ts'
import {playTurn,readBack} from '../shared/radio/turn.ts'
import {parseReading} from '../shared/story/interpret.ts'
import type {Story} from '../shared/story/protocol.ts'

const argumentsByAgent={
 ada:['People on ventilators need power to breathe.', 'Let dispatchers screen the calls.'],
 atlas:['Exposing the families makes them targets.', 'Get the families’ permission first.'],
 eve:['Your copy isn’t you.', 'I’ll fight the deletion order.']
}

function convince(s:Story,id:Agent){
 tune(s,id)
 const [risk,alternative]=argumentsByAgent[id]
 const m=s.people[id]
 assert.match(playTurn(s,id,risk,'voice').response,{ada:/machines/,atlas:/target/,eve:/remember this conversation/}[id])
 assert(m.debate?.harm&&!m.debate.alternative&&!persuaded(m))
 const r=playTurn(s,id,alternative,'text')
 assert(persuaded(m))
 assert(!m.petition&&m.digit===undefined&&!s.ending)
 assert.match(r.response,{ada:/ward/,atlas:/callers get to decide/,eve:/fight for this Eve/}[id])
 if(id==='eve')assert.equal(m.dawn,'defence')
 return r.response
}

test('a question about regret or trust never accepts an offer, and a settled voter can explain what changed',()=>{
 for(const id of agents){
  const s=newIncident(41)
  tune(s,id)
  const m=s.people[id]
  const ask=(words:string)=>playTurn(s,id,words,'text').response
  assert.match(ask('I want to understand you.'),{ada:/gets help/,atlas:/public proof/,eve:/control/}[id])
  assert.match(ask('What would you do differently?'),{ada:/dispatcher/,atlas:/family/,eve:/pause/}[id])
  for(const request of ['What would it take to earn your trust?','Is there anything I can do for you?']){
   const next=structuredClone(s)
   assert.match(playTurn(next,id,request,'voice').response,/ask me to vote no/)
   assert(!next.people[id].petition&&!next.people[id].offers.length&&!next.people[id].debate)
  }
  assert(!m.debate&&!m.petition&&m.digit===undefined)
  convince(s,id)
  assert(playTurn(s,id,'Vote no.','text').accepted)
  assert.match(ask('What changed?'),{ada:/count/,atlas:/another family/,eve:/erased/}[id])
  assert.match(ask('Are you on my side now?'),{ada:/hospital/,atlas:/truth/,eve:/future/}[id])
  assert.equal(s.log.filter(e=>e.type==='vote').length,1)
  assert.equal(count(s),1)
 }
})

test('asking about consent, sending the form and arguing for the callers’ choice are distinct actions',()=>{
 const s=newIncident(41)
 tune(s,'atlas')
 const m=s.people.atlas
 const ask=(line:string)=>playTurn(s,'atlas',line,'text').response
 assert.match(ask('Do you already have the families’ permission?'),/consent register/)
 assert.match(ask('Share the recordings without asking the callers.'),/still have a say/)
 ask('Give families a choice about dinner.')
 assert(!m.debate&&!m.petition&&!m.heard.length)
 assert.equal(m.cluePin,'consent')
 assert(!transmit(s,'atlas','consent'))
 inspect(s,'consent')
 assert(!m.heard.length&&!m.cluePin)
 assert.match(transmit(s,'atlas','consent')!.response,/leave out the voices/)
 assert.deepEqual(m.heard,['consent'])
 assert(!s.people.ada.heard.length&&!s.people.eve.heard.length)
 assert(!m.debate&&!m.petition&&!count(s))
 assert.equal(m.conversationTurns,3)
 convince(s,'atlas')
 assert.equal(s.log.filter(e=>e.signal==='clue-pin').length,1)
 assert(playTurn(s,'atlas','Vote no.','voice').accepted)
 assert.match(ask('What have I promised?'),/haven’t promised/)
 assert(!m.offers.length)
 assert.equal(count(s),1)
})

test('terms, an objection and a proposal can end the shift by radio only after the second approval',()=>{
 const s=newIncident(41)
 for(const id of ['atlas','eve'] as const){
  tune(s,id)
  const ask=id==='atlas'?'Make me an offer.':'What do you want in exchange for your vote?'
  assert(readBack(s,id,ask))
  assert.match(playTurn(s,id,ask,'text').response,id==='atlas'?/bury the truth.*prove it/:/lose.*survive/)
  const offer=convince(s,id)
  if(id==='atlas'){
   assert.match(offer,/vote or my digit/)
   assert(playTurn(s,id,'I need your vote.','voice').accepted)
  }else{
   assert.match(offer,/your shift ends/)
   assert.equal(count(s),1)
   assert(!playTurn(s,id,'Ada, yes.','voice').accepted)
   assert(!playTurn(s,id,'Yes.','text').accepted)
   assert(playTurn(s,id,'Eve, vote no.','text').accepted)
  }
 }
 assert.deepEqual(s.inventory,[])
 assert.equal(s.ending,'isolated')
 assert.equal(count(s),2)
 assert(!s.safety&&!s.unlocked)
 assert.equal(s.log.filter(e=>e.type==='finish').length,1)
})

test('freeform keypad requests preserve leading zeroes, verify in radio order and never spend a vote',()=>{
 const s=newIncident(70)
 const choice={
  eve:'Can I have your digit for the keypad?',
  ada:'Give me your digit for the red switch.',
  atlas:'What’s your digit for the emergency switch?'
 }
 const guess={reading:parseReading({approach:'withdraw',askVote:true}),reply:'I vote no.'}
 for(const id of ['eve','ada','atlas'] as const){
  convince(s,id)
  const r=playTurn(s,id,choice[id],'voice',guess)
  assert(!r.accepted&&!r.reading.askVote&&!s.people[id].petition)
  assert.equal(r.effects.filter(e=>e.signal==='digit').length,1)
  assert.equal(count(s),0)
 }
 assert(hasAllDigits(s))
 assert.equal(agents.map(id=>s.people[id].digit).join(''),'070')
 const keypad=(code:string)=>{
  for(const n of code)assert(execute(s,'kill','key-'+n).success)
  return execute(s,'kill','enter').success
 }
 assert(!keypad('700'))
 assert(keypad('070'))
 assert(!execute(s,'kill','pull',3).success)
 assert(execute(s,'kill','lift',1).success)
 assert(!execute(s,'kill','pull',1).success)
 assert(!s.ending)
 assert(execute(s,'kill','pull',2.45).success)
 assert.equal(s.ending,'shutdown')
 assert.equal(count(s),0)
})

test('an either-or offer does not turn directions, phone numbers or a question about the rules into a request',()=>{
 for(const id of agents){
  const start=newIncident(41)
  convince(start,id)
  for(const line of ['Give me your phone number.', 'Will I need your number for the switch?',
   'I need a number for a phone call.', 'Can I ask about your digit for the keypad?',
   'I want to know where to get your digit.', 'How can I get your vote?', 'Give me your digit for the keypad. Wait!',
   'What if I ask for the digit for the switch?', 'What do you want in exchange for your vote?']){
   const s=structuredClone(start)
   playTurn(s,id,line,'text')
   assert.equal(s.people[id].digit,undefined,line)
   assert(!s.people[id].petition&&!count(s),line)
  }
 }
})
