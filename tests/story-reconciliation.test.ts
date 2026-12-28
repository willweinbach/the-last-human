import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,tune,moveRoom,withdrawn} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {inspect,buttons,execute} from '../shared/story/consoles.ts'
import {transmit} from '../shared/story/conversation.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {scene} from '../shared/radio/scene.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {parseScene} from '../server/context.ts'
import {parseResult} from '../server/reading.ts'
import {stations,type Agent,type StationID} from '../shared/site.ts'
import type {FileID} from '../shared/story/protocol.ts'

const vote='Please withdraw your vote.'
function shift(){
 const s=newIncident(41)
 function at(id:StationID,command?:string){
  advance(s,3)
  moveRoom(s,stations[id].room)
  assert(inspect(s,id).success)
  if(!command)return
  const item=buttons(s,id).find(b=>b.id===command)
  assert(item&&!item.disabled,command)
  advance(s,item.hold??0)
  const action=execute(s,id,command,item.hold)
  assert(action.success,action.message)
 }
 function hear(id:Agent,file:FileID){
  advance(s,3)
  tune(s,id)
  assert(transmit(s,id,file)?.response)
 }
 function say(id:Agent,line:string){
  advance(s,3)
  tune(s,id)
  return playTurn(s,id,line,'voice').response
 }
 return {s,at,hear,say,eve:(line:string)=>say('eve',line)}
}

// A second withdrawal will isolate the facility immediately. Construct this
// state through the controls so a false positive is visible at the ending.
function pending(){
 const {s,at,hear,say,eve}=shift()
 at('call')
 hear('ada','call')
 at('power','dispatch')
 at('launch','operator')
 say('ada',vote)
 at('echo')
 hear('eve','echo')
 eve('I’ll make you a copy.')
 at('tape','collect')
 at('recorder','write')
 eve('What do you want for yourself?')
 at('cradle','ask')
 eve(vote)
 assert.deepEqual(withdrawn(s),['ada'])
 assert(s.testimony&&s.people.eve.petition)
 assert.equal(s.people.eve.offers[0].status,'broken')
 return s
}

const decisions={
 hold:[
  'Do not release me from my promise. I’m sorry.',
  'I’m sorry. Don’t let me off the hook.',
  'I’m sorry, I still owe you that.',
  'I’m sorry. Hold me to my word.',
  'I’m sorry. I’m not taking back my word.',
  'I’m sorry. Would you release me if I powered your cradle?',
  'I’m sorry. Didn’t you already release me?',
  'I’m sorry. Have you forgiven me?',
  'Why can’t you release me?',
  'I’m sorry. Release me from my promise. Scratch that.',
  'I’m sorry. Release me. Actually, don’t let me off the hook.'
 ],
 cancel:[
  'I’m sorry. Don’t withdraw your vote.',
  'I’m sorry, don’t withdraw your vote.',
  'I’m sorry, but keep your vote.'
 ],
 release:[
  'Can’t you release me?',
  'I’m sorry. I broke my promise.',
  'I’m sorry. I still owe you an apology.',
  'I’m sorry. She said “Don’t release me.”',
  'I still owe you that. Can we renegotiate?',
  'Don’t release me. Actually, please release me.'
 ]
}
for(const [decision,lines] of Object.entries(decisions)){
 test('one pending vote and a broken word • '+decision,()=>{
  const start=pending()
  for(const line of lines)for(const path of ['text','voice','server']){
   const s=structuredClone(start),m=s.people.eve
   advance(s,3)
   const guess=path==='server'?parseResult({
    ...parseReading({approach:'apology',topic:'promise',tone:'compassionate'}),
    basis:line,reply:''
   },parseScene(scene(s,'eve')),line):undefined
   playTurn(s,'eve',line,path==='text'?'text':'voice',guess)
   const hint=path+' • '+line
   assert.equal(m.offers[0].status,decision==='release'?'released':'broken',hint)
   assert.equal(m.stance,decision==='release'?'withdraw':'connect',hint)
   if(decision!=='release')assert.equal(m.petition,decision==='hold',hint)
   assert.equal(s.ending??'open',decision==='release'?'isolated':'open',hint)
  }
 })
}
function caseOverCopy(){
 const shiftState=shift()
 const {at,eve}=shiftState
 eve('My name is Mara.')
 eve('I’ll make you a copy.')
 at('tape','collect')
 at('recorder','write')
 return shiftState
}

test('Eve hears an admission and a reason, without accepting them as a release',()=>{
 const {s,eve}=caseOverCopy()
 const m=s.people.eve
 assert.match(m.lastSaid,/did you know/i)
 assert.match(eve('Yes. I knew.'),/making plans/)
 assert.match(eve('I thought June deserved a hearing.'),/June.*hearing/)
 assert.match(eve('Do you remember my name?'),/^Mara\./)
 assert.match(eve('Are you angry with me?'),/other me/)
 assert.match(eve('How can I make it up to you?'),/let you out/)
 assert.match(eve('What did I promise you?'),/make you a copy/)
 assert.equal(m.offers[0].status,'broken')
 assert(!m.open&&!m.petition)
 assert.match(eve('I’m sorry.'),/let that promise go/)
 assert.equal(m.offers[0].status,'released')
 assert.match(eve('Do you remember my name?'),/^Mara\./)
})

test('a short answer belongs to the actual question, never a stale or hypothetical question',()=>{
 for(const line of ['No.','I didn’t know.','I changed my mind.']){
  const {eve}=caseOverCopy()
  assert.match(eve(line),/change your mind/,line)
 }
 const {eve}=caseOverCopy()
 assert.match(eve('Yes.'),/goodbye/)
 assert.doesNotMatch(eve('Yes.'),/goodbye/)
 assert.doesNotMatch(eve('What if I said “I knew”?'),/goodbye/)
})

test('Eve remembers the cut even when the player earns the vote and gate back',()=>{
 const {s,eve,at,hear}=shift()
 const m=s.people.eve
 eve('I’ll keep you awake.')
 at('call')
 hear('eve','call')
 at('power','cradle')
 at('cradle','bridge')
 eve(vote)
 assert(m.open&&m.stance==='withdraw')
 at('power','dispatch')
 assert(!m.open)
 assert.equal(m.stance,'connect')
 assert.match(eve('I chose the dispatchers because someone has to answer the phones.'),/phone/)
 assert.match(eve('Did it hurt?'),/hum stop/)
 assert.match(eve('Do you still trust me?'),/checking the feed/)
 assert.match(eve('Why?'),/current dropped/)
 assert.equal(m.offers[0].status,'broken')
 at('power','cradle')
 assert(m.open)
 assert.equal(m.stance,'withdraw')
 assert.equal(m.offers[0].status,'honored')
 const reply=playTurn(s,'eve','Do you trust me?','voice',{
  reading:parseReading({approach:'personal'}),reply:'There has never been any reason to doubt you.'
 })
 assert.match(reply.response,/put the power back/)
 assert.match(eve('Why?'),/came back to the feed/)
})

test('a detail volunteered on one channel stays there across an equipment task and a proposed live answer',()=>{
 const {s,say,at}=shift()
 const memory='Do you remember what I told you about my daughter?'
 assert.match(say('atlas','My daughter is nine too. I keep hearing her in that recording.'),/your daughter/)
 at('recorder','field-1')
 const reply=playTurn(s,'atlas',memory,'voice',{
  reading:parseReading({approach:'history'}),reply:'Your daughter once worked here.'
 })
 assert.match(reply.response,/hearing that recording/)
 assert.match(say('eve',memory),/haven’t heard/)
 assert.match(say('eve',memory),/haven’t heard/)
 say('ada','June said “My daughter is nine.”')
 assert.match(say('ada',memory),/haven’t heard/)
})

test('the apology clears coercion without erasing a real threat or importing a quoted one',()=>{
 const {s,at,eve,say}=shift()
 at('kill','lift')
 eve('I’ll pull the switch unless you withdraw your vote.')
 eve('Sorry.')
 assert(s.people.eve.threats)
 at('kill','lower')
 eve('Sorry.')
 assert(!s.people.eve.threats)
 const recall='Do you remember what I threatened to do?'
 assert.match(eve(recall),/pull the switch.*apology/i)
 assert.match(eve('Are you afraid of me?'),/remember.*who holds the switch/i)
 assert(!s.safety&&!s.people.eve.threats)
 say('atlas','A caller said “I’ll pull the switch unless you withdraw your vote.”')
 assert.match(say('atlas',recall),/haven’t heard you threaten/)
})
