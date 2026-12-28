import assert from 'node:assert/strict'
import test from 'node:test'
import {agents,type Agent} from '../shared/site.ts'
import {newIncident,radioBeat,tune} from '../shared/story/core.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {argumentExamples,voteQuestion} from '../shared/story/debate.ts'
import {parseReading} from '../shared/story/interpret.ts'

function deciding(id:Agent,via:'text'|'voice'){
 const s=newIncident(446138)
 const other=agents.find(a=>a!==id)!
 for(const who of [other,id]){
  tune(s,who)
  playTurn(s,who,argumentExamples[who].harm,via)
  const reply=playTurn(s,who,argumentExamples[who].alternative,via)
  if(who===other)assert(playTurn(s,who,'Your vote.',via).accepted)
  else assert.match(reply.response,/Do you want my vote now\?$/)
 }
 return s
}

test('orders at the final vote accept urgency and gratitude, never a different request or condition',()=>{
 for(const id of agents)for(const via of ['text','voice'] as const){
  const base=deciding(id,via)
  for(const line of [
   'Lock it in and let’s go home.', 'Yeah, do it, and we’re done.',
   'Do it now before they change their minds', 'Please do. Cast it right now and we can all go home.',
   'Yes. Say your no now, would you?', 'I hate this, but yes, do it.',
   'Do it now. Thank you for being honest about June.', 'Yes, now. The clock is running.',
  ]){
   const s=structuredClone(base)
   playTurn(s,id,line,via)
   assert.equal(s.ending,'isolated',line)
  }
  for(const line of [
   'Yes. Tell me about June.', 'Go ahead, I’m listening.', 'We’re out of time.',
   'Lock it in if you are sure.', 'Do it before I tell you to do it?',
   'Wait another minute but yes do it.', 'Please do it now, if you’d be so kind as to wait.',
   'Do it before we lose an argument about June.', 'Let’s finish this conversation.',
   'Do it, but save your copy first.', 'Yes. Vote no if you’d be so kind as to save June first.',
   'I hate this, but no.', 'Could you?', 'Yes, but I need the digit too.',
  ]){
   const s=structuredClone(base)
   playTurn(s,id,line,via)
   assert.notEqual(s.people[id].stance,'withdraw',line)
   assert(!s.ending,line)
  }
 }
})

for(const via of ['text','voice'] as const)for(const id of agents){
 test(id+' accepts a clear '+via+' reply to the deciding offer and keeps a pause open',()=>{
  const base=deciding(id,via)
  const stale={reading:parseReading({askVote:false,approach:'ask'}),reply:'It is all a mystery to me.'}
  for(const words of ['Yes','Yes please','Yes!','Go ahead','Vote no','Yeah','Yep','Sure','I do','Do it','Please do','Yes, now','Yes I want it','Okay, do it']){
   const s=structuredClone(base)
   const result=playTurn(s,id,words,via,stale)
   assert(result.accepted,words+' → '+result.response)
   assert.equal(s.ending,'isolated')
  }
  for(const words of ['OK','Okay','Wait','What about June?','Yes but give me your digit first']){
   const s=structuredClone(base)
   const result=playTurn(s,id,words,via,stale)
   assert(!result.accepted&&!s.ending,words)
   if(words.includes('digit')){
    assert.notEqual(s.people[id].digit,undefined)
    assert.match(result.response,/digit is \d.*You have my digit\. Do you want my vote too\?$/i)
   }else assert.match(result.response,/Do you want my vote now\?$/,words+' → '+result.response)
   assert(voteQuestion(s.people[id]))
   assert(playTurn(s,id,'Yes',via,stale).accepted,words)
   assert.equal(s.ending,'isolated')
  }
 })
 test(id+' cannot spend a stale '+via+' confirmation after a no, another question or a channel change',()=>{
  const base=deciding(id,via)
  for(const word of ['No','No thanks','Not now','I do not','Not yet']){
   const s=structuredClone(base)
   playTurn(s,id,word,via)
   assert(!playTurn(s,id,'Yes',via).accepted,word)
   assert(!s.ending)
  }
  const s=structuredClone(base)
  tune(s,agents.find(a=>a!==id))
  tune(s,id)
  assert(!playTurn(s,id,'Yes',via).accepted)
  radioBeat(base,id,'Did you hear the call?')
  assert(!playTurn(base,id,'Yes',via).accepted)
 })
}
