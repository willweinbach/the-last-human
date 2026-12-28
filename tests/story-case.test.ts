import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents,type Agent} from '../shared/site.ts'
import {newIncident,tune} from '../shared/story/core.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {argumentExamples} from '../shared/story/debate.ts'
import {initialLine,remember} from '../shared/story/conversation.ts'
import {currentObjective} from '../src/play/objective.ts'
import {replyFor} from '../src/play/screens.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {readFileSync} from 'node:fs'

function start(id:Agent,seed=42){
 const s=newIncident(seed)
 tune(s,id)
 remember(s,id,initialLine(s,id),'wire')
 return s
}
test('questions about the attack and the power answer the operator without conceding a point',()=>{
 for(const id of agents){
  const s=start(id)
  const q=replyFor(s,id+'-grid')!
  assert(q)
  playTurn(s,id,q,'text')
  assert(!s.people[id].debate)
  const r=playTurn(s,id,'What happens to you when the power goes?','text')
  assert.match(r.response,{ada:/hospital bed/,atlas:/screens go dark/,eve:/need power/}[id])
  assert(!s.people[id].debate)
 }
})
test('each robot listens to an answer to its own visible question across shifts',()=>{
 for(const id of agents)for(let seed=1;seed<=60;seed++){
  const s=start(id,seed), via=seed%2?'text':'voice'
  const talk=(words:string)=>playTurn(s,id,words,via)
  const risk={
   ada:['Hospital patients','People on life support','Babies in the hospital','Patients','The people on machines'],
   atlas:['Nobody','No one','Not a soul','No one could','Nobody could see it'],
   eve:['You die','She dies','Eve goes dark','You shut down','You would lose power']
  }[id][seed%5]
  talk(argumentExamples[id].alternative)
  const obj=currentObjective(s)
  assert.match(obj.detail,{ada:/Who gets hurt/,atlas:/see the truth/,eve:/happens to Eve/}[id])
  if(seed%3===0)talk('What do I do next?')
  const result=talk(risk)
  assert(s.people[id].debate?.harm,id+' '+risk+' → '+result.response)
  assert.equal(s.people[id].stance,'connect')
  assert.equal(s.people[id].digit,undefined)
  assert(talk('Will you vote no?').accepted,id+' '+seed)
 }
})
test('short answers cannot make an argument on an unrelated channel',()=>{
 for(const id of agents){
  const s=start(id)
  for(const line of ['Nobody','Patients','She dies','Sure.','Ten.','I think so.']){
   playTurn(s,id,line,'text')
   assert(!s.people[id].debate,id+' '+line)
  }
 }
})
test('the opening film gives the operator something to bring back to each witness',t=>{
 const cases={
  ada:['More than ten people are on machines tonight','There are eleven patients on life support','The hospital has hundreds of patients on ventilators'],
  atlas:['Your traffic lights will go dark and the ambulance will crash','The ambulance would be stuck on dark streets','Every street you know goes black'],
  eve:['I’ll remember June','I will remember you','I won’t forget her']
 }
 const lead=['','Look, ','Well, ','Hey, ','Um, ']
 for(const id of agents){
  const missed=[]
  for(const [n,prefix] of lead.entries())for(const phrase of cases[id]){
   const s=start(id)
   const answer=playTurn(s,id,prefix+phrase+(n===1?'!':'.'),n%2?'voice':'text')
   const d=s.people[id].debate
   if(id==='eve'){
    if(phrase==='I will remember you')assert.equal(d?.alternative,prefix+phrase+(n===1?'!':'.'))
    else assert(!d,id+' '+phrase)
   }
   if(id==='eve'?!/remember|forget|recording|memory|capsule|carry/.test(answer.response):!d?.harm)missed.push([prefix+phrase,answer.response])
  }
  t.diagnostic(id+' '+(15-missed.length)+' of 15')
  assert(missed.length<=3,JSON.stringify(missed))
 }
})
test('how to get a vote is never a route, and a partial case has a specific answer',()=>{
 for(const id of agents)for(const point of ['harm','alternative'] as const){
  const s=start(id)
  for(const question of ['How do I get your vote?','How do I get a no vote?']){
   const response=playTurn(structuredClone(s),id,question,'text').response
   assert.match(response,/vote no/,id+' '+response)
  }
  for(const question of ['How do I get people on the phones?','Where is the phone team?','How do I give power to the phone team?']){
   assert.match(playTurn(structuredClone(s),id,question,'text').response,/Human dispatch.*Operations/)
  }
  playTurn(s,id,argumentExamples[id][point],'text')
  for(const question of ['Will you vote no?','What do you need to vote no?','What do I do next?']){
   const c=structuredClone(s)
   const response=playTurn(c,id,question,'text').response
   const answer=point==='harm'?{ada:/answers the phones/,atlas:/take the proof/,eve:/keep me alive/}:{ada:/in danger/,atlas:/hear it/,eve:/happens to me/}
   assert.match(response,answer[id],id+' '+question+' → '+response)
  }
 }
})
test('an ungrounded label cannot turn a note, a direction or an agreement into a point',()=>{
 for(const id of agents)for(const words of ['Vote no.','I agree with you.','That sounds about right.','You are an idiot.',
  'Where is the red switch?','Show me the way to the phones.','How do I get to Dispatch?',
  'The note says “Tell the truth without revealing names.”','She said “You’ll go dark too.”',
  'I’ll stay here with you.','I’m not voting for this.','I read the note on the door.','What does the message say?']){
  for(const kind of ['harm','alternative'] as const){
   const s=start(id)
   const r=playTurn(s,id,words,'voice',{reply:'',reading:parseReading({argument:kind})})
   assert(!s.people[id].debate,id+' '+words+' → '+r.response)
  }
 }
})
test('incorrect model hints on counterexamples stay below the review threshold',t=>{
 const cases:{id:Agent,kind:string,lines:string[]}[]=JSON.parse(readFileSync(new URL('./story-paraphrases.json',import.meta.url),'utf8'))
 const errors=[]
 let total=0
 for(const {id,kind,lines} of cases)if(kind==='none')for(const line of lines){
  for(const k of ['harm','alternative'] as const){
   total++
   const s=start(id)
   playTurn(s,id,line,'voice',{reply:'',reading:parseReading({argument:k})})
   if(s.people[id].debate)errors.push([id,k,line])
  }
 }
 t.diagnostic(errors.length+' incorrect decisions in '+total+' deliberately incorrect labels '+JSON.stringify(errors))
 assert.deepEqual(errors,[])
})

