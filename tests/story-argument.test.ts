import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident,count,tune} from '../shared/story/core.ts'
import {hintFor} from '../shared/story/markers.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {playTurn} from '../shared/radio/turn.ts'

test('the robots argue about the player’s point without sending them to the next console',()=>{
 for(const id of agents){
  const replies=new Set<string>()
  for(const line of ['I’ll get you a way out.','What if I save you?','What if we work together?',
   'You can trust me.','Who are you to judge?','Your plan will kill more people.',
   'Hospitals need power.','That little girl died because of you.','How can you live with that?',
   'I disagree.','You are the problem.','This makes no sense.']){
   const s=newIncident(41)
   const result=playTurn(s,id,line,'text')
   const tag=id+' '+line+' '+result.response
   assert.doesNotMatch(result.response,/shift office|operations|dispatch control|the plant|from files|tell me what you|speak plainly/i,tag)
   assert(result.response.length>=25,tag)
   if(line==='Your plan will kill more people.')assert.match(result.response,/people.*\.$/i,tag)
   replies.add(result.response)
   assert(!result.accepted&&!result.reading.askVote&&!s.people[id].petition,tag)
   assert.deepEqual(s.people[id].offers,[],tag)
   assert.deepEqual(s.inventory,[])
   assert.equal(count(s),0)
  }
  assert(replies.size>=8,id)
  assert([...replies].some(answer=>answer.endsWith('?')),id+' can push back')
  assert([...replies].some(answer=>!answer.includes('?')),id+' can answer without pressing for more')
 }
})

test('yes and no take opposite sides of a challenge on the right channel',()=>{
 for(const [id,line,yes,no] of [
  ['eve','What if I save you?',/She’ll think so/,/awake tomorrow/],
  ['ada','You killed June.',/all ten by name/,/draw the line/],
  ['atlas','Let’s work together.',/witness/,/hide the truth/]
 ] as const){
  const base=newIncident(41)
  const ask=playTurn(base,id,line,'voice')
  assert(ask.response.endsWith('?'),ask.response)
  for(const [answer,expected] of [['Yes.',yes],['No.',no]] as const){
   const state=structuredClone(base)
   const other=agents.find(a=>a!==id)!
   assert.doesNotMatch(exchange(state,other,answer).response,expected)
   const reply=playTurn(state,id,answer,'voice')
   assert.match(reply.response,expected)
   assert.doesNotMatch(exchange(state,id,answer).response,expected)
   assert(!state.people[id].petition&&!state.people[id].offers.length)
  }
 }
})

test('a player can answer a challenge in their own words',()=>{
 const s=newIncident(41)
 const ask=(line:string)=>exchange(s,'ada',line).response
 assert.match(ask('You killed June.'),/ten lives/)
 assert.match(ask('I would send an ambulance.'),/could have sent an ambulance/)
 assert(!s.people.ada.petition&&!s.people.ada.offers.length)
 assert.equal(count(s),0)
})

test('the third-turn map hint leaves the question answerable and the clue visible',()=>{
 for(const [id,challenge,positive,negative] of [
  ['ada','You killed June.',/all ten by name/,/draw the line/],
  ['atlas','Let’s work together.',/witness/,/hide the truth/],
  ['eve','What if I save you?',/She’ll think so/,/awake tomorrow/]
 ] as const)for(const via of ['text','voice'] as const){
  const s=newIncident(41),m=s.people[id]
  tune(s,id)
  for(const line of ['Hi.','Who are you?'])playTurn(s,id,line,via)
  const ask=playTurn(s,id,challenge,via)
  assert(m.hinted)
  const tip=hintFor(id,m.hinted)
  assert(ask.response.endsWith('? '+tip))
  assert.equal(m.history.at(-1)?.body,ask.response)
  assert.equal(m.lastSaid,ask.response)
  assert.equal(ask.effects.find(e=>e.signal==='clue-pin')?.text,tip)
  const question=ask.response.slice(0,-tip.length-1)
  for(const [answer,expected] of [['Yes.',positive],['No.',negative]] as const){
   const copy=structuredClone(s)
   const reply=playTurn(copy,id,answer,via)
   assert.match(reply.response,expected)
   assert.equal(copy.people[id].cluePin,m.hinted)
   assert(!copy.people[id].petition)
   assert(!playTurn(copy,id,challenge,via).response.includes(question))
  }
  assert(!playTurn(structuredClone(s),id,challenge,via).response.includes(question))
  const pin=playTurn(s,id,'Show me where?',via)
  assert.match(pin.response,/clue is on your map/)
  assert(pin.effects.some(e=>e.signal==='map-mark'))
  assert.equal(s.log.filter(e=>e.signal==='clue-pin').length,1)
 }
})

test('an incidental map tip about June’s call cannot turn an unrelated answer into a proposal',()=>{
 const s=newIncident(41)
 tune(s,'ada')
 for(const line of ['Hi.','Who are you?','What if we work together?'])playTurn(s,'ada',line,'text')
 assert.match(s.people.ada.lastSaid,/would you stop me\? June’s call/)
 const reply=playTurn(s,'ada','A doctor.','voice')
 assert.equal(s.people.ada.debate,undefined)
 assert(!reply.effects.some(e=>e.signal==='argument-alternative'))
})

test('a map hint does not restart initial directions or erase a completed task',()=>{
 const s=newIncident(41)
 tune(s,'ada')
 for(const line of ['Hi.','Who are you?','What do you need from me?'])playTurn(s,'ada',line,'text')
 assert.equal(s.people.ada.hinted,'call')
 const repeat=playTurn(structuredClone(s),'ada','What do you need from me?','text')
 assert(!s.people.ada.lastSaid.startsWith(repeat.response))
 assert.match(playTurn(s,'ada','Where is it?','voice').response,/pocket recorder.*headsets.*Shift Office/i)
 inspect(s,'call')
 assert.match(playTurn(s,'ada','I already did that.','text').response,/You have Call 041/)
 assert(!s.people.ada.heard.includes('call'))
})

test('a challenge can change direction and react to what the player proved',()=>{
 const s=newIncident(41)
 const ask=(line:string)=>exchange(s,'ada',line).response
 assert.match(ask('Your plan kills people.').toLowerCase(),/people/)
 assert.match(ask('You killed June.'),/ten lives/)
 assert.match(ask('I disagree.'),/can’t prove/)
 execute(s,'power','dispatch',2)
 assert(execute(s,'launch','operator').success)
 assert.match(ask('What if we work together?'),/people are on the phones/)
 assert(!s.people.ada.petition)
 inspect(s,'order')
 transmit(s,'atlas','order')
 assert(exchange(s,'atlas','You killed June.').response.includes(s.case.manager))
 execute(s,'power','cradle',2)
 assert(execute(s,'cradle','bridge').success)
 assert.match(exchange(s,'eve','I’ll get you out.').response,/gave me power/)
 assert(!s.people.eve.offers.length)
})

test('real commands, promises, and file requests keep priority over arguments',()=>{
 const s=newIncident(41)
 const ask=(line:string)=>exchange(s,'eve',line)
 ask('I disagree.')
 assert.equal(ask('I will keep you awake.').reading.promise,'power')
 assert.match(ask('You can trust me.').response,/keep it/)
 assert(ask('Will you vote no?').reading.askVote)
 assert(s.people.eve.petition)
 assert(!ask('Wait for my signal before you vote no.').reading.askVote)
 assert(!s.people.eve.petition)
 assert.equal(ask('Show me the way.').reading.assist,'guide')
})
