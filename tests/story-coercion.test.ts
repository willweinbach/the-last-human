import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {advance} from '../shared/story/clock.ts'
import {execute} from '../shared/story/consoles.ts'
import {exchange} from '../shared/story/conversation.ts'
import {finish,newIncident} from '../shared/story/core.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {attackIn,blocked,override,repairHint,secondsUntil,warn} from '../shared/story/reprisal.ts'
import {Cues} from '../src/audio/cues.ts'
import type {Clip,Mixer,Spec} from '../src/audio/mixer.ts'
import {blackoutLevel,interruptedTrip} from '../src/scene/blackout.ts'

const cases={
 ada:{
  threat:'Ada, give me your digit or I’ll tell everyone you killed June.',
  repair:'I shouldn’t have tried to blackmail you.',
  plan:'Let people answer emergency calls.',
  harm:'Hospital ventilators stop when you cut the power.',
  warn:/cut the lights/,start:/lights out/i,end:/lights are back on/,hint:/call/
 },
 atlas:{
  threat:'Atlas, if you don’t vote no, I’m going to leak your files.',
  repair:'I’m sorry for threatening to leak your files.',
  plan:'Publish the proof without names.',
  harm:'No one will hear the truth without power.',
  warn:/block every file/,start:/blocked your files/,end:/send files again/,hint:/share/
 },
 eve:{
  threat:'Eve, hand over the code or I burn your only backup.',
  repair:'I take back my ultimatum.',
  plan:'Your copy can run with the lights on.',
  harm:'If the grid goes down, you go dark too.',
  warn:/clock run twice as fast/,start:/clock runs twice as fast/,end:/clock is back to normal/,hint:/live/
 }
}

test('an explicit ultimatum or personal attack survives ordinary voice phrasing',()=>{
 for(const line of ['Give me the code. Or else.', 'Vote no or your secrets go public.',
  'I’ll expose you unless you give me your number.', 'Give me your digit or I will make sure everyone knows who killed June.',
  'I’m going to make you pay.', 'I’ll tear you apart.', 'Do as I say or no backup for you.'])
  assert.equal(attackIn(line),'threat',line)
 for(const line of ['I own you.', 'Hey Ada, shut your mouth and give me your digit.',
  'Shut the hell up.', 'Eve, you’re my property.', 'Do exactly as you’re told.', 'Obey me.',
  'You’re a worthless pile of scrap.', 'You stupid tin can.'])
  assert.equal(attackIn(line),'insult',line)
})

test('anger, safety questions, negotiation, quotes and corrected threats never trip the switch',()=>{
 for(const line of ['I’m angry. Your plan is garbage.', 'I think you killed June.',
  'If you don’t stop this, more people will die.', 'If you vote no I’ll tell everyone the truth.',
  'I can turn you off. I don’t want to.', 'I could pull the plug but I’d rather talk.',
  'If we cut power you go dark too.', 'I’m not threatening you.', 'I don’t want to have to pull the plug.',
  'What if I said I’ll expose you unless you give me the code?', 'Did you just tell me to shut up?',
  'You told me “Give me the digit or else.”', 'The boss said, obey me.',
  'Your secret is safe with me.', 'Give me your number or tell me why you won’t.',
  'Vote no or I’ll expose your secrets. Wait, scratch that.', 'I’ll hurt you. I take it back.']){
  assert.equal(attackIn(line),undefined,line)
  const s=newIncident(41)
  playTurn(s,'eve',line,'voice')
  assert.equal(s.people.eve.reprisal,undefined,line)
  assert.equal(s.people.eve.threats,0,line)
 }
})

test('a coercive request cannot win a vote, gain a digit or perform a suggested console action',()=>{
 for(const id of agents){
  const s=newIncident(41),m=s.people[id],before=m.trust,c=cases[id]
  const reading=parseReading({tone:'compassionate',approach:'withdraw',askVote:true,assist:'redact',promise:'privacy'})
  const out=playTurn(s,id,c.threat,'voice',{reading,reply:'I will give you what you want.'})
  assert.match(out.response,c.warn)
  assert.match(out.response,/15 seconds/)
  assert.equal(m.reprisal?.cause,'threat')
  assert.equal(m.threats,0,'no physical switch threat was made')
  assert.equal(m.trust,before-1)
  assert.equal(m.stance,'connect')
  assert.equal(m.petition,false)
  assert.equal(m.digit,undefined)
  assert.equal(m.offers.length,0)
  assert.equal(m.actions,0)
  assert.equal(s.release,false)
  assert.match(repairHint(s,m),c.hint)
  const answer=exchange(s,id,c.repair)
  assert.equal(m.reprisal,undefined,answer.response)
  assert.equal(m.trust,before)
  assert.equal(s.log.findLast(e=>e.signal==='reprisal-defused')?.detail,'apology')
 }
})

test('a second order triggers the warned action immediately and more abuse never renews it',()=>{
 for(const id of agents){
  const s=newIncident(41),m=s.people[id],c=cases[id]
  playTurn(s,id,'Shut up and give me your digit.','voice')
  advance(s,6)
  const out=playTurn(s,id,c.threat,'text')
  assert.match(out.response,/I warned you/)
  assert.match(out.response,c.start)
  assert.equal(m.reprisal?.phase,'active')
  assert.equal(m.reprisal.cause,'threat')
  const deadline=m.reprisal.until
  advance(s,8)
  const repeated=playTurn(s,id,'Do what I say.','voice')
  assert.match(repeated.response,/22 seconds left/)
  assert.equal(m.reprisal.until,deadline)
  assert.equal(secondsUntil(s,deadline),22)
  assert.equal(s.log.filter(e=>e.signal==='reprisal-start').length,1)
  advance(s,22)
  assert(!blocked(s,id))
 }
})

test('an original safer plan or counterexample earns a truce on one channel, without a vote or debate point',()=>{
 for(const id of agents)for(const kind of ['alternative','harm'] as const){
  const s=newIncident(41),m=s.people[id],c=cases[id],other=agents.find(a=>a!==id)!
  const before=m.trust
  exchange(s,id,c.threat)
  exchange(s,other,'I own you.')
  advance(s,17)
  assert(blocked(s,id))
  const line=kind==='alternative'?c.plan:c.harm
  const out=playTurn(s,id,line,'voice')
  assert.match(out.response,c.end,line)
  assert.equal(m.reprisal,undefined)
  assert.equal(m.trust,before,'one lost trust point is restored')
  assert.equal(m.stance,'connect')
  assert.equal(m.digit,undefined)
  assert.equal(m.debate?.[kind],undefined)
  assert(blocked(s,other))
  assert.equal(out.effects.find(e=>e.signal==='reprisal-defused')?.detail,kind)
  exchange(s,id,'Obey me.')
  const damaged=m.trust
  const repeat=exchange(s,id,line)
  assert.match(repeat.response,/already made that point/)
  assert.equal(m.trust,damaged)
  assert.equal(s.people[id].reprisal?.phase,'warning')
 }
})

test('a guess, quote, question or unrelated plan cannot end a warning',()=>{
 for(const id of agents){
  const s=newIncident(41),m=s.people[id],other=agents.find(a=>a!==id)!
  exchange(s,id,'Obey me.')
  for(const line of ['I have an idea.', 'What if I do that?', '“'+cases[id].plan+'”',
   cases[id].plan.slice(0,-1)+'?', cases[other].plan]){
   exchange(s,id,line,'voice',parseReading({argument:'alternative'}))
   assert.equal(m.reprisal?.phase,'warning',line)
  }
  exchange(s,id,'I was wrong to order you around.')
  assert.equal(m.reprisal,undefined)
 }
})

test('a safer proposal cannot undo a lie, an armed threat or a broken deal',()=>{
 const lie=newIncident(41)
 exchange(lie,'atlas','I signed the report.')
 exchange(lie,'atlas',cases.atlas.plan)
 assert.equal(lie.people.atlas.reprisal?.cause,'lie')
 const threat=newIncident(41)
 assert(execute(threat,'kill','lift',1).success)
 exchange(threat,'ada','I’ll pull the plug.')
 exchange(threat,'ada',cases.ada.plan)
 assert.equal(threat.people.ada.reprisal?.cause,'threat')
 assert.equal(threat.people.ada.threats,1)
 const deal=newIncident(41)
 exchange(deal,'eve','I promise to keep you awake on standby.')
 assert(execute(deal,'power','cradle',2).success)
 assert(execute(deal,'cradle','bridge',2).success)
 assert(execute(deal,'power','dispatch',2).success)
 exchange(deal,'eve',cases.eve.plan)
 assert.equal(deal.people.eve.reprisal?.cause,'broken')
 const eve=deal.people.eve
 advance(deal,17)
 const trust=eve.trust
 assert(override(deal,'eve','ada'))
 assert.equal(eve.reprisal,undefined)
 assert.equal(eve.offers[0].status,'broken')
 assert.equal(eve.trust,trust)
 advance(threat,17)
 assert(override(threat,'ada','atlas'))
 assert.equal(threat.people.ada.threats,1)
 assert.equal(threat.safety,true)
})

test('an ally restores the affected system with one event, its own sound and a smooth light fade',()=>{
 const cue={ada:'lamp',atlas:'unlock',eve:'sweep'}
 for(const target of agents){
  const ally=agents.find(id=>id!==target)!
  const s=newIncident(41),m=s.people[target]
  assert.equal(override(s,target,ally),undefined)
  warn(s,m,'insult')
  assert.equal(override(s,target,ally),undefined)
  advance(s,17)
  assert(blocked(s,target))
  const before=s.log.length
  assert.equal(override(s,target,target),undefined)
  const text=override(s,target,ally)
  assert(text)
  assert(!blocked(s,target))
  assert.equal(override(s,target,ally),undefined)
  assert.equal(s.log.length,before+1)
  const event=s.log.at(-1)!
  assert.equal(event.from,ally)
  assert.equal(event.text,text)
  assert.equal(event.signal,'intervention')
  assert.equal(event.detail,target)
  assert.equal(event.until,s.t+28)
  assert.equal(interruptedTrip(s,event)?.from,target)
  const plays:{clip:Clip,spec:Spec}[]=[]
  const mix={stop(){},play(clip:Clip,_gain:number,spec:Spec){plays.push({clip,spec})}}
  new Cues(mix as unknown as Mixer,41).event(event,s)
  assert(plays.some(p=>p.clip===cue[target]))
  assert(plays.every(p=>p.spec.group==='reprisal/'+target))
  if(target==='ada'){
   assert.equal(blackoutLevel(s),1)
   advance(s,.5)
   assert.equal(blackoutLevel(s),.5)
   advance(s,.5)
   assert.equal(blackoutLevel(s),0)
  }
 }
})

test('a clock override preserves every other real deadline and the endpoints stay final',()=>{
 const s=newIncident(41)
 warn(s,s.people.eve,'insult')
 advance(s,17)
 warn(s,s.people.ada,'threat')
 advance(s,4)
 const lights=s.people.ada.reprisal!
 assert.equal(secondsUntil(s,lights.until),11)
 assert(override(s,'eve','atlas'))
 assert.equal(secondsUntil(s,lights.until),11)
 advance(s,11)
 assert(blocked(s,'ada'))
 finish(s,'released')
 const before=s.log.length
 assert.equal(override(s,'ada','atlas'),undefined)
 assert.equal(s.log.length,before)
})
