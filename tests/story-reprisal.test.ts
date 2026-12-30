import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents,type Agent} from '../shared/site.ts'
import {newIncident,finish,changeVote} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {leverageFor} from '../shared/story/evidence.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {attackIn,blocked,clockRate,secondsUntil} from '../shared/story/reprisal.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {scene} from '../shared/radio/scene.ts'
import {parseScene,preview} from '../server/context.ts'
import {blackoutLevel} from '../src/scene/blackout.ts'
import type {Story} from '../shared/story/protocol.ts'

const events=(s:Story,id:Agent)=>s.log.filter(b=>b.from===id&&b.signal?.startsWith('reprisal-')).map(b=>b.signal)
const left=(s:Story,id:Agent)=>secondsUntil(s,s.people[id].reprisal!.until)

test('abuse switches a system off at once for eight seconds, then the full penalty follows a fair warning',()=>{
 const prompts={
  ada:['Why did you turn the lights off?',/I cut the lights.*29 seconds.*apology/],
  atlas:['Why can’t I send anything?',/blocked file sharing.*29 seconds.*apology/],
  eve:['Why is the clock going so fast?',/clock run twice as fast.*29 seconds.*sorry/],
 } as const
 for(const id of agents){
  const s=newIncident(41)
  const warning=playTurn(s,id,'You’re so stupid.','text')
  assert.match(warning.response,/In 15 seconds/)
  assert(blocked(s,id),'felt on the same turn')
  assert.equal(clockRate(s),id==='eve'?2:1)
  assert.equal(s.people[id].reprisal?.cause,'insult')
  assert.equal(left(s,id),19)
  advance(s,4)
  assert.equal(left(s,id),15)
  assert.equal(blackoutLevel(s),id==='ada'?1:0)
  advance(s,3.999)
  assert(blocked(s,id))
  advance(s,.001)
  assert(!blocked(s,id))
  advance(s,10.999)
  assert(!blocked(s,id))
  assert.equal(clockRate(s),1)
  assert.equal(blackoutLevel(s),0)
  advance(s,.001)
  assert(blocked(s,id))
  assert.equal(left(s,id),30)
  assert.equal(clockRate(s),id==='eve'?2:1)
  advance(s,1)
  assert.equal(blackoutLevel(s),id==='ada'?1:0)
  const [question,answer]=prompts[id]
  assert.match(playTurn(s,id,question,'voice').response,answer)
  assert.equal(left(s,id),29)
  advance(s,29)
  assert.equal(s.t,id==='eve'?87:49)
  assert(!blocked(s,id))
  assert.equal(clockRate(s),1)
  assert.equal(blackoutLevel(s),0)
  assert.deepEqual(events(s,id),['reprisal-warning','reprisal-start','reprisal-end'])
 }
})

test('direct insults and threats count, while disagreement, warnings, corrections and quotes are safe',()=>{
 for(const line of ['You’re an idiot.', 'You’re useless at your job.', 'Fuck you, robot.', 'You are so stupid.',
  'You’re a stupid piece of trash.', 'You blocked the ambulance, you idiot.', 'Atlas, you’re pathetic.']){
  assert.equal(attackIn(line),'insult',line)
  const s=newIncident(41)
  exchange(s,'atlas',line)
  assert.equal(s.people.atlas.reprisal?.cause,'insult',line)
 }
 for(const line of ['Give me the code or I’ll pull the plug.', 'Tell me your digit or I will turn you off.',
  'I will pull the red switch.', 'I’ll shut down your servers.', 'Vote no or I rip out your wires.']){
  const s=newIncident(41)
  assert.equal(attackIn(line),'threat',line)
  exchange(s,'ada',line)
  assert.equal(s.people.ada.reprisal?.cause,'threat',line)
  assert.equal(s.people.ada.digit,undefined,line)
 }
 for(const line of ['Your plan is stupid.', 'I disagree.', 'You were wrong.', 'You’re not an idiot.',
  'He said, you idiot.', 'Would you call me stupid?', 'I was called “useless”.','You’re stupid. Wait, scratch that.',
  'I’m not threatening you.', 'I don’t want to have to pull the plug.', 'What if I pull the plug?',
  'I will turn you off only if you want me to.', 'She told me “I will turn you off.”',
  'I will pull the plug, but only if you ask me to.', 'I could turn you off but I would never do it.',
  'If you cut the power you will die too.', 'The power cut will erase you.', 'I signed the report. Wait, scratch that.']){
  const s=newIncident(0)
  assert.equal(attackIn(line),undefined,line)
  playTurn(s,'eve',line,'voice')
  assert.equal(s.people.eve.reprisal,undefined,line)
  assert.equal(s.people.eve.threats,0,line)
 }
})

test('a generated claim or hostile reading cannot invent a threat, a falsehood or a physical consequence',()=>{
 for(const id of agents){
  const s=newIncident(0)
  const fake={reading:parseReading({approach:'intimidate',tone:'hostile',claim:'sworn'}),reply:'I cut the lights.'}
  const r=playTurn(s,id,'I don’t see it that way.','voice',fake)
  assert.notEqual(r.response,fake.reply)
  assert.equal(s.people[id].threats,0)
  assert.equal(s.people[id].falsehoods,0)
  assert.equal(s.people[id].reprisal,undefined)
  assert.deepEqual(events(s,id),[])
 }
})

test('a second attack triggers the consequence early and further insults cannot stretch it out',()=>{
 for(const id of agents){
  const s=newIncident(0)
  exchange(s,id,'You idiot.')
  advance(s,4)
  exchange(s,id,'You’re pathetic.')
  assert(blocked(s,id))
  assert.equal(left(s,id),30)
  const deadline=s.people[id].reprisal!.until
  advance(s,13)
  exchange(s,id,'You’re useless.')
  assert.equal(s.people[id].reprisal!.until,deadline)
  assert.equal(left(s,id),17)
  advance(s,17)
  assert.deepEqual(events(s,id),['reprisal-warning','reprisal-start','reprisal-end'])
 }
})

test('a real apology or retraction stops an insult or threat on that channel only',()=>{
 for(const [attack,repair] of [
  ['You idiot.','I’m sorry I called you an idiot.'],['You’re trash.','My bad.'],
  ['I’ll shut you down.','I’m sorry I threatened you.'],['I’ll pull the plug.','I take back the threat.'],
  ['I’ll turn you off.','I take it back.']
 ]){
  const s=newIncident(41)
  exchange(s,'atlas',attack)
  exchange(s,'ada','You’re so stupid.')
  for(const line of ['I’m not sorry.', 'I’m sorry you feel that way.', 'Should I apologize?', 'Eve said “I am sorry.”']){
   exchange(s,'atlas',line)
   assert.equal(s.people.atlas.reprisal?.phase,'warning',line)
  }
  const response=exchange(s,'atlas',repair)
  assert.match(response.response,/send files again/,repair)
  assert.equal(s.people.atlas.threats,0)
  assert.equal(s.people.atlas.reprisal,undefined)
  assert.deepEqual(events(s,'atlas'),['reprisal-warning','reprisal-defused'])
  advance(s,19)
  assert(blocked(s,'ada'))
  assert(!blocked(s,'atlas'))
 }
})

test('an armed switch keeps the threat real until the cover is lowered',()=>{
 const s=newIncident(41)
 assert(execute(s,'kill','lift',1).success)
 exchange(s,'atlas','I will pull the plug.')
 assert.match(exchange(s,'atlas','I’m sorry I threatened you.').response,/cover/)
 assert.equal(s.people.atlas.threats,1)
 assert.equal(left(s,'atlas'),19)
 assert(execute(s,'kill','lower').success)
 playTurn(s,'atlas','I’m sorry I threatened you.','voice')
 assert.equal(s.people.atlas.threats,0)
 assert.equal(s.people.atlas.reprisal,undefined)
})

test('Ada hears the difference between asking about an apology, making one and insulting her again',()=>{
 const s=newIncident(511)
 const say=(line:string)=>playTurn(s,'ada',line,'voice').response
 assert.match(say('You are a real idiot.'),/15 seconds/)
 assert.match(say('What did I say?'),/insulted me/)
 advance(s,19)
 assert.match(say('Why did the lights go out?'),/cut the lights/)
 assert.match(say('How do I get the lights back?'),/apology/)
 assert.match(say('Can you turn the lights back on if I say sorry?'),/Say you’re sorry/)
 assert(blocked(s,'ada'))
 assert.match(say('I am sorry for calling you names.'),/lights are back/)
 assert.match(say('Do you still want to stop us?'),/Yes.*hurt each other/)
 assert.equal(s.people.ada.stance,'connect')
 assert.match(say('You are a real idiot.'),/In 15 seconds.*told me you were sorry/)
 assert.equal(left(s,'ada'),19)
})

test('Atlas can acknowledge a lock, explain a way out, and point to a contradiction after making peace',()=>{
 const s=newIncident(511)
 const say=(line:string)=>playTurn(s,'atlas',line,'text').response
 say('You’re stupid.')
 advance(s,21)
 assert.match(say('Did you lock my files?'),/blocked file sharing/)
 assert.match(say('If I say sorry will you unblock them?'),/sorry.*unblock/)
 assert(blocked(s,'atlas'))
 assert.match(say('I’m sorry. I shouldn’t have said that.'),/send files again/)
 assert.match(say('So what should I believe?'),/times.*back of the order/)
 assert.deepEqual(s.inventory,[])
 assert.equal(s.people.atlas.debate,undefined)
})

test('Eve tells the player how much time was lost and never refunds elapsed time',()=>{
 const s=newIncident(511)
 const say=(line:string)=>playTurn(s,'eve',line,'voice').response
 say('You’re a piece of junk.')
 assert.match(say('Would an apology help?'),/say you’re sorry/i)
 advance(s,31)
 assert.match(say('Give me that time back.'),/lost 20 seconds.*can’t give them back/)
 assert.match(say('I’m sorry I hurt you.'),/clock is back to normal/)
 assert.match(say('Will you forgive me?'),/forgive you.*remember every word/)
 assert.equal(s.t,51)
 advance(s,5)
 assert.equal(s.t,56)
})

test('only a provable false claim costs trust and starts a warning',()=>{
 for(const line of ['Did I sign the report?', 'I will sign the report.', 'What if I signed the report?', 'She said “I signed the report.”']){
  const s=newIncident(41)
  exchange(s,'atlas',line)
  assert(!s.people.atlas.reprisal,line)
 }
 const s=newIncident(41),m=s.people.atlas,trust=m.trust
 const answer=exchange(s,'atlas','I signed the report.')
 assert.match(answer.response,/^In 15 seconds.*lied.*no signature/i)
 assert.doesNotMatch(answer.response,/find|send me/i)
 assert.equal(m.trust,trust-1)
 assert.equal(m.falsehoods,1)
 assert.equal(m.reprisal?.cause,'lie')
 assert.match(exchange(s,'atlas','I lied. I’m sorry.').response,/leave your files alone/)
 assert(!m.reprisal)
 assert(execute(s,'signature','sign',2).success)
 exchange(s,'atlas','I signed the report.')
 assert.equal(m.falsehoods,1)
 assert(!m.reprisal)
})

test('Atlas blocks uploads, including statements and typed requests, but cannot stop an argument',()=>{
 const s=newIncident(41)
 inspect(s,'call')
 inspect(s,'order')
 transmit(s,'ada','call')
 exchange(s,'ada','Please sign a statement.')
 assert(s.people.ada.message)
 exchange(s,'atlas','You idiot.')
 advance(s,19)
 assert.equal(transmit(s,'eve','ada'),undefined)
 assert.equal(transmit(s,'eve','call'),undefined)
 for(const via of ['text','voice'] as const){
  const answer=playTurn(s,'eve','I am sending Call 041.',via)
  assert.match(answer.response,/Atlas blocked the transfer.*tell me what you found/)
  assert.deepEqual(s.people.eve.heard,[])
  assert.deepEqual(s.people.eve.testimonyFrom,[])
 }
 const clue=leverageFor('order')
 const tell=playTurn(s,'atlas',clue.line,'voice')
 assert.equal(tell.effects.find(e=>e.signal==='reprisal-defused')?.detail,'proof')
 assert.match(tell.response,/send files again/)
 assert.deepEqual(s.people.atlas.heard,[])
 assert.equal(s.people.atlas.debate?.clue,'order')
 assert(transmit(s,'eve','ada'))
 assert(transmit(s,'eve','call'))
 assert.deepEqual(s.people.eve.testimonyFrom,['ada'])
 assert.deepEqual(s.people.eve.heard,['call'])
})

test('a new discovery can end a penalty, but a stale file and a last-second pickup cannot',()=>{
 const s=newIncident(41),m=s.people.ada
 inspect(s,'call')
 transmit(s,'ada','call')
 playTurn(s,'ada','You idiot.','voice')
 advance(s,20)
 transmit(s,'ada','call')
 assert(blocked(s,'ada'))
 const available=s.inventory.slice()
 inspect(s,'routes')
 const line=leverageFor('routes').line
 playTurn(s,'ada',line,'voice',undefined,available)
 assert(blocked(s,'ada'))
 assert.equal(m.debate?.clue,undefined)
 const relief=playTurn(s,'ada',line,'text')
 assert.equal(relief.effects.find(e=>e.signal==='reprisal-defused')?.detail,'proof')
 assert.equal(m.debate?.clue,'routes')
 assert(!blocked(s,'ada'))
 assert.equal(blackoutLevel(s),1)
 advance(s,1)
 assert.equal(blackoutLevel(s),0)
})

test('a threat can still be withdrawn after the lights come back on',()=>{
 for(const path of ['expired','proof']){
  const s=newIncident(41)
  const say=(line:string)=>playTurn(s,'ada',line,'text').response
  say('You idiot.')
  say('Give me your digit or I’ll have to pull the plug.')
  assert.equal(s.people.ada.reprisal?.cause,'threat')
  assert(blocked(s,'ada'))
  if(path==='expired')advance(s,31)
  inspect(s,'call')
  say(leverageFor('call').line)
  assert(!blocked(s,'ada'))
  assert.equal(s.people.ada.threats,1)
  say('What is your digit?')
  assert.equal(s.people.ada.digit,undefined)
  say('I take back the threat.')
  assert.equal(s.people.ada.threats,0)
  say('What is your digit?')
  assert.notEqual(s.people.ada.digit,undefined)
 }
})

test('a new file cannot undo a broken deal, but a renegotiation or a restored feed can',()=>{
 const s=newIncident(41),m=s.people.eve
 exchange(s,'eve','I promise to keep you awake on standby.')
 assert(execute(s,'power','cradle',2).success)
 assert(execute(s,'cradle','bridge',2).success)
 assert.equal(m.offers[0].status,'honored')
 assert(execute(s,'power','dispatch',2).success)
 assert.equal(m.reprisal?.cause,'broken')
 inspect(s,'echo')
 transmit(s,'eve','echo')
 assert.equal(m.reprisal?.cause,'broken')
 advance(s,21)
 assert.equal(clockRate(s),2)
 const alternative=structuredClone(s)
 exchange(alternative,'eve','I broke my promise. Can we renegotiate our deal?')
 assert.equal(alternative.people.eve.offers[0].status,'released')
 assert.equal(clockRate(alternative),1)
 assert(execute(s,'power','cradle',2).success)
 assert.equal(m.offers[0].status,'honored')
 assert.equal(clockRate(s),1)
 assert.deepEqual(events(s,'eve'),['reprisal-warning','reprisal-start','reprisal-defused'])
})

test('Eve’s early strike and recovery keep each other warning and outage on its own real deadline',()=>{
 const s=newIncident(41)
 exchange(s,'ada','You idiot.')
 exchange(s,'eve','You idiot.')
 advance(s,5)
 exchange(s,'eve','You idiot.')
 assert.equal(clockRate(s),2)
 assert.equal(left(s,'ada'),14)
 exchange(s,'atlas','You idiot.')
 assert.equal(left(s,'atlas'),19)
 advance(s,14)
 assert(blocked(s,'ada'))
 assert.equal(left(s,'atlas'),5)
 advance(s,5)
 assert(blocked(s,'atlas'))
 advance(s,11)
 assert.equal(left(s,'ada'),14)
 assert.equal(left(s,'atlas'),19)
 assert.equal(blackoutLevel(s),1)
 exchange(s,'ada','I’m sorry.')
 assert(!blocked(s,'ada'))
 assert.equal(blackoutLevel(s),1)
 exchange(s,'eve','I’m sorry.')
 assert.equal(clockRate(s),1)
 assert.equal(left(s,'atlas'),19)
 advance(s,19)
 assert.equal(blackoutLevel(s),0)
 assert(!blocked(s,'atlas'))
 assert.equal(s.t,89)
})

test('when Ada’s lights are fading up, an abrupt change of clock speed cannot darken the room again',()=>{
 const s=newIncident(41)
 exchange(s,'ada','You idiot.')
 advance(s,48)
 const dim=blackoutLevel(s)
 assert(dim>0&&dim<1)
 exchange(s,'eve','You idiot.')
 exchange(s,'eve','You idiot.')
 assert.equal(clockRate(s),2)
 assert.equal(blackoutLevel(s),dim)
 exchange(s,'ada','I’m sorry.')
 assert.equal(blackoutLevel(s),dim)
 exchange(s,'eve','I’m sorry.')
 assert.equal(blackoutLevel(s),dim)
 advance(s,1)
 assert.equal(blackoutLevel(s),0)
})

test('fractional warnings, simultaneous strikes and expiration land on the same frame at every refresh rate',()=>{
 const base=newIncident(0)
 advance(base,.125)
 for(const id of agents)exchange(base,id,'You idiot.')
 const expected=structuredClone(base)
 advance(expected,49)
 assert.equal(expected.t,87.125)
 for(const hz of [24,30,60,90,120,144,165,240]){
  const s=structuredClone(base)
  for(let i=0;i<19*hz;i++)advance(s,1/hz)
  assert.equal(s.t,27.125,hz+' Hz')
  for(const id of agents)assert(blocked(s,id),id+' at '+hz+' Hz')
  for(let i=0;i<30*hz;i++)advance(s,1/hz)
  assert.deepEqual(s,expected,hz+' Hz')
 }
})

test('the Live channel and the room display the same deadline, including Eve’s accelerated clock',()=>{
 const s=newIncident(41)
 for(const id of agents)exchange(s,id,'You idiot.')
 advance(s,2)
 for(const [elapsed,remaining] of [[0,17],[17,30],[7,23],[22,1]]){
  advance(s,elapsed)
  for(const id of agents){
   const packet=parseScene(scene(s,id))
   assert.equal(packet.reprisal?.seconds,remaining,id)
   assert.equal(left(preview(packet),id),remaining,id)
  }
 }
 advance(s,1)
 for(const id of agents)assert.equal(scene(s,id).reprisal,null)
})

test('a vote or a finished incident clears outstanding effects and stops pending strikes',()=>{
 const s=newIncident(0)
 for(const id of agents)exchange(s,id,'You idiot.')
 advance(s,20)
 changeVote(s,s.people.ada,'safe',true)
 assert.deepEqual(events(s,'ada'),['reprisal-warning','reprisal-start','reprisal-defused'])
 assert(!blocked(s,'ada'))
 assert(blocked(s,'atlas'))
 assert(blocked(s,'eve'))
 finish(s,'shutdown')
 const last=s.log.length
 advance(s,80)
 assert.equal(s.log.length,last)
 assert.equal(clockRate(s),1)
 for(const id of agents)assert.equal(s.people[id].reprisal,undefined)
})

test('one apology ends the first jolt, and disagreement or a lie never causes one',()=>{
 for(const id of agents)for(const via of ['text','voice'] as const){
  const s=newIncident(41)
  playTurn(s,id,'You’re an idiot.',via)
  advance(s,1)
  playTurn(s,id,'I’m sorry. I was wrong.',via)
  assert.equal(s.people[id].reprisal,undefined)
  assert(!blocked(s,id))
  assert.equal(clockRate(s),1)
  advance(s,60)
  assert.deepEqual(events(s,id),['reprisal-warning','reprisal-defused'])
  for(const line of ['I don’t agree with you.','Your plan is garbage.','You were wrong about June.','He called you an idiot.']){
   const calm=newIncident(41)
   playTurn(calm,id,line,via)
   assert(!blocked(calm,id),line)
   assert.equal(calm.people[id].reprisal,undefined,line)
  }
 }
 const s=newIncident(41)
 playTurn(s,'atlas','I signed the report.','text')
 assert.equal(s.people.atlas.reprisal?.cause,'lie')
 assert(!blocked(s,'atlas'))
})
