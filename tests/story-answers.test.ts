import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents,agentName,type Agent} from '../shared/site.ts'
import {newIncident,tune} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {argumentExamples,persuaded} from '../shared/story/debate.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {blocked} from '../shared/story/reprisal.ts'
import {voteIntent} from '../shared/story/interpret.ts'

type S=ReturnType<typeof newIncident>
type Mode='text'|'voice'
function convince(s:S,id:Agent,via:Mode='text',cast=false){
 tune(s,id)
 const {harm,alternative}=argumentExamples[id]
 for(const words of [harm,alternative])playTurn(s,id,words,via)
 assert.ok(persuaded(s.people[id]))
 if(cast)assert.ok(playTurn(s,id,'Vote no.',via).accepted)
}
const backup=(id:Agent)=>agents.find(a=>a!==id)!
const asks=['will you say no?', 'so will you say no?', 'then stop', 'are you with me?', 'is that a no?',
 'say no', 'will you say no now?', 'please say no', 'can you say no?', 'could you say no for me?',
 'can i count on you?', 'do i have your vote?']
for(const via of ['text','voice'] as const)for(const id of agents){
 test(id+' hears a direct ballot request and offers a vote for a question about taking sides by '+via,()=>{
  for(const second of [false,true])for(const words of asks){
   const s=newIncident(446138)
   if(second)convince(s,backup(id),via,true)
   convince(s,id,via)
   const turn=playTurn(s,id,words,via)
   const msg=words+' → '+turn.response
   if(/\bsay no\b/.test(words)){
    assert.ok(turn.accepted,msg)
    assert.equal(s.ending==='isolated',second)
   }else{
    assert.ok(!turn.accepted&&!s.ending,msg)
    assert.match(turn.response,/ready to vote no/i,msg)
    assert.ok(playTurn(s,id,second?'Yes.':'Your vote.',via).accepted)
   }
  }
 })
 test('discussion, choice, and cancelled instructions never become a vote for '+id+' by '+via,()=>{
  for(const line of ['You can say no.', 'If you say no, will you live?', 'She asked, “Will you say no?”',
    'Do you think I should say no?', 'I will say no.', 'Say no to the switch.', 'Will you say no if I give you power?',
    'Don’t say no.', 'Will you say no? Wait.', 'Will you say no to saving June?']){
   const s=newIncident(41)
   convince(s,backup(id),via,true)
   convince(s,id,via)
   assert.notEqual(voteIntent(id,line),'withdraw',line)
   const turn=playTurn(s,id,line,via)
   assert.ok(!turn.accepted&&!s.ending,line+' → '+turn.response)
  }
 })
 test('thanks and real leads after '+id+' votes by '+via,()=>{
  for(const line of ['thanks','thank you','thank you so much','thanks for listening','you did the right thing',
    'I appreciate it','good call','you made the right decision','I’m proud of you.', 'Bless you.', 'thank you, '+agentName(id)]){
   const s=newIncident(41)
   convince(s,id,via,true)
   const turn=playTurn(s,id,line,via)
   assert.match(turn.response,/one more|another no|others/i,line+' → '+turn.response)
   assert.ok(!turn.effects.some(e=>e.signal==='clue-pin'))
  }
  for(const other of agents.filter(a=>a!==id)){
   const s=newIncident(41)
   convince(s,id,via,true)
   const turn=playTurn(s,id,'How can I convince '+agentName(other)+'?',via)
   assert.match(turn.response,{ada:/hospital/,atlas:/boss/,eve:/erase/}[other],turn.response)
  }
 })
 test('public vote news for every other channel is checked against the lights on '+id+' by '+via,()=>{
  for(const other of agents.filter(a=>a!==id))for(const voted of [false,true]){
   const name=agentName(other)
   for(const line of [name+' voted no',name+' said no',name+' changed '+(other==='atlas'?'his':'her')+' vote',
     name+' just voted no!',name+' has voted no.',name+' is with us.', 'I got '+name+' to vote no.',
     'Did you see '+name+' voted no?',name+'’s vote is no']){
    const s=newIncident(41)
    if(voted)convince(s,other,via,true)
    tune(s,id)
    const turn=playTurn(s,id,line,via)
    const msg=id+' → '+line+' → '+turn.response
    assert.match(turn.response,voted?/light change|voted no/:/still yes/,msg)
    assert.ok(turn.response.includes(name),msg)
    assert.equal(s.people[id].stance,'connect')
    assert.equal(s.people[id].petition,false)
   }
  }
 })
 test('an apology repairs the incident and a request to repeat changes nothing on '+id+' by '+via,()=>{
  for(const line of ['sorry, I didn’t mean that', 'I’m sorry, I was scared', 'I’m sorry I said that','I’m sorry',
    'I shouldn’t have threatened you','I apologize, I panicked.','Forgive me. I went too far.']){
   const s=newIncident(41)
   tune(s,id)
   playTurn(s,id,'I’ll shut you down.',via)
   advance(s,16)
   assert.ok(blocked(s,id))
   const response=playTurn(s,id,line,via).response
   assert.equal(s.people[id].reprisal,undefined,id+' '+line+' → '+response)
   assert.equal(s.people[id].threats,0)
  }
  for(const line of ['Sorry you feel that way.','Sorry, I’ll shut you down.','I’m not sorry.','Sorry?','What?','Pardon?']){
   const s=newIncident(41)
   tune(s,id)
   const prev=playTurn(s,id,'I’ll shut you down.',via).response
   const trust=s.people[id].trust
   const turn=playTurn(s,id,line,via)
   assert.ok(s.people[id].reprisal,line+' → '+turn.response)
   if(line.endsWith('?')){
    assert.equal(turn.response,prev,line)
    assert.equal(s.people[id].trust,trust,line)
   }
  }
 })
}
