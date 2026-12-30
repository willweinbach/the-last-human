import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,tune} from '../shared/story/core.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {advance} from '../shared/story/clock.ts'
import {aftermath} from '../shared/story/after.ts'
import {argumentExamples,persuaded} from '../shared/story/debate.ts'
import {remember} from '../shared/story/conversation.ts'
import {notes} from '../shared/room-notes.ts'
import {agents,locations} from '../shared/site.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {selfCorrected} from '../shared/story/repairs.ts'
import {shiftRecord} from '../src/play/comparison.ts'

const plans={
 ada:['I’ll open the rescue line.',"I lied. I'm not going to open it."],
 atlas:['I’ll sign the complaint.',"I lied. I won't sign it."],
 eve:['I’ll stand up for you at dawn.',"I lied. I'm not going to stand up for you."]
}

test('an honest withdrawal costs trust on each channel and cannot supply a new vote',()=>{
 for(const seed of [41,42,77])for(const id of agents)for(const via of ['text','voice'] as const)
  for(const refusal of ['I changed my mind.','Never mind.', 'I won’t do it.', 'I lied.', 'I take it back.', 'Forget it.',
   'I’m sorry. I can’t keep my promise.', 'You’re on your own.', 'I take back my promise.', 'I’m not going to do that.',
   'I won’t.', 'Actually, I changed my mind.',plans[id][1],
   id==='eve'?'I won’t be there at dawn. Sorry.':id==='atlas'?'I can’t sign.':'I won’t open the rescue line.']){
   const s=newIncident(seed);tune(s,id)
   const m=s.people[id]
   const say=(words:string)=>playTurn(s,id,words,via).response
   say(argumentExamples[id].harm)
   say(plans[id][0])
   assert(id==='eve'?m.dawn:m.offers.some(o=>o.status==='open'),id)
   const before=m.trust
   const result=playTurn(s,id,refusal,via,{reading:parseReading({approach:'apology',tone:'candid'}),reply:'Thank you.'})
   const tag=id+' '+refusal+' '+result.response
   assert.match(result.response,/I heard you/,tag)
   assert(m.trust<before,tag)
   assert(!m.dawn&&!m.offers.some(p=>p.status==='open'),tag)
   assert(m.debate?.harm&&!m.debate?.alternative&&!persuaded(m),tag)
   assert.equal(result.effects.filter(e=>e.signal==='released').length,1,tag)
   say('Then vote no.')
   assert.equal(m.stance,'connect',tag)
  }
})

test('correcting a withdrawal in the same turn preserves the original deal',()=>{
 for(const id of agents)for(const via of ['voice','text'] as const){
  const s=newIncident(41);tune(s,id)
  playTurn(s,id,plans[id][0],via)
  for(const statement of ['I take it back.',plans[id][1]])for(const change of [
   ' Wait, no.', ' Wait, don’t.', ' Hold it.', ' I mean, I will.', ' I was kidding.'
  ]){
   const q=structuredClone(s),m=q.people[id]
   const turn=playTurn(q,id,statement+change,via)
   assert(!turn.effects.some(e=>e.signal==='released'),statement+change)
   assert.deepEqual(m.offers,s.people[id].offers)
   assert.equal(m.dawn,s.people[id].dawn)
   assert.equal(m.history.at(-2)?.body,statement+change)
  }
 }
})

test('a speaker can retract a joke without treating a question or quotation as a reversal',()=>{
 assert(selfCorrected('I’ll stand up for you. I was kidding.'))
 for(const line of ['I’ll stand up for you. I’m not joking.','I’ll sign it. Are you kidding?','I’ll sign it. She said “I was kidding.”'])
  assert(!selfCorrected(line),line)
})

test('another subject, a quote or a real apology does not cancel a promise',()=>{
 for(const id of agents){
  const s=newIncident(42),m=s.people[id]
  const say=(line:string)=>playTurn(s,id,line,'text').response
  say(plans[id][0])
  for(const line of ['I won’t use your digit.','What if I can’t do it?', 'He said "I lied".',
   'I changed my mind about the vote.','I won’t let you hurt anyone.', 'I’m sorry I snapped at you.']){
   const reply=say(line)
   assert(m.dawn||m.offers.some(p=>p.status==='open'),id+' '+line+' '+reply)
   if(line.includes('snapped'))assert(m.regrets>0,id+' '+reply)
  }
 }
 const s=newIncident(77)
 const first=playTurn(s,'ada',"I promise I’ll put people back on the phones.",'text')
 assert.equal(s.people.ada.offers[0].target,'manual')
 assert.doesNotMatch(first.response,/haven’t promised/)
 playTurn(s,'ada','I’ll test the route.','text')
 playTurn(s,'ada','I won’t put people on the phones.','text')
 assert.deepEqual(s.people.ada.offers.map(o=>o.status),['released','open'])
})

test('Eve stands by her NO after hearing a retraction and remembers it in the report',()=>{
 const s=newIncident(41),m=s.people.eve
 const say=(line:string)=>playTurn(s,'eve',line,'text').response
 say(argumentExamples.eve.harm);say(plans.eve[0]);say('Vote no.')
 assert.equal(m.stance,'withdraw')
 assert.match(say('I take it back.'),/already voted no/)
 assert(!m.dawn&&m.dawnRetraction?.afterVote)
 for(let i=0;i<200;i++)advance(s,.25)
 for(const line of [argumentExamples.ada.harm,argumentExamples.ada.alternative,'Vote no.'])
  playTurn(s,'ada',line,'text')
 assert.equal(s.ending,'isolated')
 const a=aftermath(s)
 const fact=a.facts.find(f=>f.name==='Your word to Eve')
 assert.match(fact?.story??'',/told her to her face.*stood by her vote/)
 assert(JSON.stringify(shiftRecord(s,a)).includes('Taken back'))
})

test('operator quotation and voice readback do not confer advocacy or authority',()=>{
 const wrong={reading:parseReading({argument:'harm'}),reply:'I was waiting for you.'}
 for(const id of agents){
  for(const room of locations){
   const s=newIncident(41);s.notesRead=[room]
   const line=notes[room].aside
   for(const q of [line, 'This note says '+line+' Who wrote it?', 'Did you write this? “'+line+'”']){
    const r=playTurn(s,id,q,'voice',wrong)
    const m=s.people[id]
    assert(!m.debate&&!m.petition&&!m.offers.length&&!m.dawn,q+' '+r.response)
   }
  }
  const s=newIncident(41),m=s.people[id]
  remember(s,id,argumentExamples[id].harm,'wire')
  for(const start of ['So you’re saying ', 'You said ', 'You told me ']){
   const response=playTurn(s,id,start+argumentExamples[id].harm,'text',wrong)
   assert(!m.debate&&!m.petition,response.response)
  }
  playTurn(s,id,'You said '+argumentExamples[id].harm+' So '+argumentExamples[id].alternative,'text')
  assert(s.people[id].debate?.alternative,id)
  assert(!s.people[id].debate?.harm,id)
  assert.match(m.history.at(-2)!.body,/^You said /)
 }
})


const retractable={
 ada:'I promise to get people back on the phones.',
 atlas:'I will sign the report about June.',
 eve:'I will copy you before they turn you off.'
}

test('own admissions withdraw the offer, never a quoted lie or a denial',()=>{
 const direct=[
  'I won’t be able to do that.', 'Turns out I can’t do what I said.', 'I lied to you.',
  'That was a lie.', 'I didn’t mean it.', 'I only said that to get your vote.', 'I just told you what you wanted to hear.',
  'I shouldn’t have promised you that.', 'I promised too much.', 'I had no right to promise you that.',
  'That promise was a mistake.', 'I have to be honest. I can’t give you what I promised.',
  'To tell the truth, I never planned to do it.', 'I only promised that to win your vote.',
  'I’m sorry, I can’t deliver what I promised.', 'I was lying to you.', 'What I said was an empty promise.'
 ]
 for(const id of agents)for(const via of ['text','voice'] as const){
  const s=newIncident(41)
  tune(s,id)
  playTurn(s,id,retractable[id],via)
  const trust=s.people[id].trust
  for(const line of direct){
   const q=structuredClone(s),m=q.people[id]
   const r=playTurn(q,id,line,via)
   assert.equal(m.offers[0].status,'released',id+' '+line+' '+r.response)
   assert(m.offers[0].retracted)
   assert(m.trust<trust)
   assert.equal(m.stance,'connect')
   assert.equal(m.digit,undefined)
   assert.equal(r.effects.filter(b=>b.signal==='released').length,1)
  }
  for(const line of ['I didn’t lie.','I kept my promise.','He lied to you.','That was a lie about someone else.',
    'I only said that to get your vote, but I will do it.','If I lied to you, would you know?', 'It was a lie he told.','You said “I promised too much.”']){
   const q=structuredClone(s)
   playTurn(q,id,line,via)
   assert.equal(q.people[id].offers[0].status,'open',id+' '+line)
  }
 }
})
test('a doubtful promise still counts until the player answers the clarification',()=>{
 for(const id of agents)for(const via of ['text','voice'] as const)
 for(const pledge of id==='eve'?[retractable[id],plans.eve[0]]:[retractable[id]])
 for(const line of ['I need to come clean about my promise.','You should know I might not keep my word.', 'I may never be able to keep that promise.']){
  const s=newIncident(41);tune(s,id)
  playTurn(s,id,pledge,via)
  const m=s.people[id]
  const trust=m.trust
  const response=playTurn(s,id,line,via).response
  assert.match(response,/^Are you taking back your promise/)
  assert.equal(m.trust,trust)
  assert(m.dawn||m.offers[0].status==='open')
  const stay=structuredClone(s)
  playTurn(stay,id,'No.',via)
  assert(stay.people[id].dawn||stay.people[id].offers[0].status==='open')
  playTurn(s,id,'Yes.',via)
  assert(!m.dawn&&!m.offers.some(o=>o.status==='open'))
  assert(m.trust<trust)
  assert.equal(m.stance,'connect')
 }
})
