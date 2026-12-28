import assert from 'node:assert/strict'
import {test} from 'node:test'
import {agents} from '../shared/site.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {count,freshLine,motive,newIncident} from '../shared/story/core.ts'
import {argumentExamples} from '../shared/story/debate.ts'

const script=/\?|who (?:will |would )?(?:answer|pick|take|handle)\w* (?:up )?(?:the )?next call|(?:give|send|bring|show) me (?:a |the )?(?:file|proof|recording)|(?:go to|open) (?:the )?(?:plant|files|intake|dispatch|vault)/i

test('the seeded motives describe distinct beliefs without telling the operator what to do',()=>{
 const s=newIncident(41)
 assert.equal(s.people.ada.priority,2)
 assert.match(motive(s.people.ada),/knew June.*blocked.*wrong about the grid/i)
 const all=new Set<string>()
 for(const id of agents){
  const m=s.people[id]
  for(const priority of [0,1,2] as const){
   const reason=motive({...m,priority})
   assert.doesNotMatch(reason,script)
   all.add(reason)
  }
 }
 assert.equal(all.size,9)
})

test('response history counts only that speaker, including replies wrapped in a warning',()=>{
 const m=newIncident(41).people.ada
 const options=['I heard it.','I remember.','I was there.']
 m.history.push({at:0,via:'text',speaker:'you',body:options[0]},
  {at:1,via:'wire',speaker:'eve',body:options[0]})
 assert.equal(freshLine(m,options),options[0])
 for(const i of [0,2,1,0]){
  m.history.push({at:2,via:'voice',speaker:'ada',body:'Wait. '+options[i]})
  assert.notEqual(freshLine(m,options),options[i])
 }
 assert.equal(freshLine(m,options),options[2])
})

test('each robot can talk about its doubts, June and the hospital without a looping prompt',()=>{
 for(const id of agents){
  const s=newIncident(41)
  const heard=new Set<string>()
  for(const text of [
   'What do you need to vote no?','What would change your mind?','How can I convince you?',
   'Why won’t you vote no?','What do you want?','What are your motives?','What is your goal?',
   'How do you feel about June?','Do you ever think about June?','How did you feel about June’s death?',
   'Why did you kill June?','Why did you kill June?','Why did you kill June?',
   'What if you’re wrong?','What happens if you’re wrong?',
   'What about hospitals?','What about the patients?','What about life support?'
  ]){
   const turn=playTurn(s,id,text,heard.size%2?'text':'voice')
   assert(!heard.has(turn.response),id+' repeated '+turn.response)
   assert.doesNotMatch(turn.response,script,id+' '+text)
   assert.deepEqual(turn.effects,[])
   heard.add(turn.response)
  }
  const themes={ada:/feel guilty.*June.*machine helps someone breathe/,
   atlas:/ashamed.*blame.*patients/,eve:/remember June.*voice.*machine to stay alive/}
  assert.match([...heard].join(' '),themes[id])
  assert.equal(count(s),0)
  assert(!s.people[id].petition&&!s.people[id].offers.length&&!s.ending)
 }
})

test('pushing for a digit brings out each objection without bargaining in circles',()=>{
 for(const id of agents){
  const example=argumentExamples[id],starts=new Set<string>()
  for(const lead of ['',example.harm,example.alternative]){
   const s=newIncident(41)
   if(lead)playTurn(s,id,lead,'voice')
   const answers=['Give me your digit.','What’s your number?','Your digit.'].map(line=>playTurn(s,id,line,'text').response)
   assert.equal(new Set(answers).size,3)
   assert.doesNotMatch(answers.join(' '),script)
   starts.add(answers[0])
   assert.equal(s.people[id].digit,undefined)
   assert.equal(count(s),0)
  }
  assert.equal(starts.size,3)
 }
})

test('a question about the next call gets an answer, and new concerns stay on the new topic',()=>{
 for(const id of agents){
  const s=newIncident(41)
  const ask=(line:string)=>playTurn(s,id,line,'text').response
  const off=ask('Who will answer the next call?')
  assert.match(off,/No one at Dispatch/)
  assert.doesNotMatch(off,script)
  assert.match(ask('How do you feel about June?'),/guilty|ashamed|remember June/)
  const {harm,alternative}=argumentExamples[id]
  ask(harm)
  ask(alternative)
  const changed=ask('What do you want?')
  assert.match(changed,{ada:/you showed me.*hurt/i,atlas:/truth out without hurting/i,eve:/you made me see/i}[id])
  assert.doesNotMatch(changed,script)
  assert.equal(count(s),0)
  assert.equal(s.feed,'idle')
  assert(!s.manual&&!s.patched)
 }
})
