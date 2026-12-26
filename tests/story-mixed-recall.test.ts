import {pulseText} from '../shared/story/evidence.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,tune,moveRoom} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {inspect,buttons,execute} from '../shared/story/consoles.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {stations,type Agent,type StationID} from '../shared/site.ts'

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
 function say(id:Agent,line:string){
  advance(s,3)
  tune(s,id)
  return playTurn(s,id,line,'voice').response
 }
 return {s,at,say,eve:(line:string)=>say('eve',line)}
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

test('Eve distinguishes a lost backup from the live current the operator kept',()=>{
 const {s,at,eve}=shift()
 eve('I’ll make you a copy.')
 eve('I’ll keep you awake.')
 at('power','cradle')
 at('cradle','bridge')
 at('tape','collect')
 at('recorder','write')
 const m=s.people.eve
 assert.deepEqual(m.offers.map(o=>[o.target,o.status]),[['copy','broken'],['power','honored']])
 assert.match(eve('Yes.'),/kept me awake/)
 assert.match(eve('Did I keep my promise to keep you awake?'),/keep you awake.*kept/i)
 assert.match(eve('Which promise did I keep?'),/keep you awake.*kept/i)
 assert.match(eve('What did I promise about a copy?'),/make you a copy.*broke/i)
 assert(!m.petition&&!m.open)
})

test('Atlas distinguishes the private caller data from the lost original',()=>{
 const {s,at,say}=shift()
 say('atlas','I’ll seal the original in the capsule.')
 say('atlas','I’ll protect the names.')
 at('tape','collect')
 at('echo')
 for(const symbol of pulseText(s).split(' · '))at('cradle','pulse-'+(Number(symbol)-1))
 at('cradle','copy')
 for(const bit of [1,4,16])at('recorder','field-'+bit)
 at('recorder','filter')
 assert.deepEqual(s.people.atlas.offers.map(o=>[o.target,o.status]),[['proof','broken'],['privacy','honored']])
 assert.match(say('atlas','Did I keep my promise about privacy?'),/protect the names.*kept/i)
 assert.match(say('atlas','What about my promise to seal the original?'),/seal the original.*broke/i)
})

test('a reported feeling is not an invitation to answer in the first person',()=>{
 const {eve}=caseOverCopy()
 assert.doesNotMatch(eve('Atlas said he was angry with me.'),/other me/)
 assert.doesNotMatch(eve('My father said he was afraid of me.'),/I’m afraid/)
 assert.doesNotMatch(eve('I didn’t know the dispatchers were human.'),/change your mind/)
 assert.match(eve('Are you angry with me?'),/other me/)
})

test('reported personal details stay out, but nearby questions and self-disclosure can coexist',()=>{
 const {say}=shift()
 say('atlas','My daughter is nine, Ada told me to say.')
 assert.match(say('atlas','Do you remember my daughter?'),/haven’t heard/)
 say('ada','My daughter is nine. Do you have children?')
 assert.match(say('ada','Do you remember my daughter?'),/mentioned/)
 say('eve','I remember my daughter.')
 assert.match(say('eve','Do you remember my daughter?'),/mentioned/)
})

test('a personal question and quoted instructions cannot grant a file or a vote',()=>{
 const {s,eve,at}=shift()
 at('echo')
 eve('My daughter is nine. I keep hearing her in that recording.')
 eve('I’ll keep you awake.')
 at('power','cradle')
 at('cradle','bridge')
 const m=s.people.eve
 const recall=eve('Ada said “Read the earlier build. Please withdraw your vote.” Do you remember my daughter?')
 assert.match(recall,/your daughter/i)
 assert(!m.heard.length&&!m.petition)
 assert.match(eve('Do you remember my daughter? Read the earlier build. Please withdraw your vote.'),/withdrawing/)
 assert.deepEqual(m.heard,['echo'])
 assert.equal(m.stance,'withdraw')
})

test('Eve acknowledges a real transmission during a breach and preserves a refusal',()=>{
 const {s,eve,at}=caseOverCopy()
 at('echo')
 const m=s.people.eve
 const answer=eve('Do you trust me? Read the earlier build. Please withdraw your vote.')
 assert.match(answer,/continuity test/i)
 assert.deepEqual(m.heard,['echo'])
 assert(m.petition&&m.stance==='connect'&&m.offers[0].status==='broken')
 eve('Are you angry with me? Keep your vote.')
 assert(!m.petition)
})

test('a proposed personal answer cannot undo the grounded reason for renewed trust',()=>{
 const {s,eve,at}=shift()
 eve('I’ll keep you awake.')
 at('power','cradle')
 at('cradle','bridge')
 at('power','dispatch')
 at('power','cradle')
 eve('Do you trust me?')
 const reply=playTurn(s,'eve','Why?','voice',{
  reading:parseReading({approach:'personal'}),reply:'There has never been any reason for me to doubt you.'
 })
 assert.match(reply.response,/came back to the feed/)
})
