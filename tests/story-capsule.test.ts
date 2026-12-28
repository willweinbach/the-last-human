import assert from 'node:assert/strict'
import test from 'node:test'
import {hasBroken,newIncident,quotePromise,tune} from '../shared/story/core.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {buttons,execute,inspect} from '../shared/story/consoles.ts'

const promises={
 copy:[
  'I will save your recording in the capsule in North Hall so nobody can erase you at dawn.',
  'I promise I will save your recording in the capsule.',
  'I will put your copy in the capsule.',
  "I'll keep your voice in the capsule.",
  'I will store your memory in the capsule.',
  'Eve, I promise to preserve your memories.',
  'I will save your voice.',
  'I swear to put your own recording in the capsule.',
  'I promise I will keep your backup outside the building.',
  'I will write your snapshot into the capsule.'
 ],
 proof:[
  "I will save June's recording in the capsule.",
  'I promise I will save the original in the capsule.',
  'I will put the evidence in the capsule.',
  "I'll keep June's call safe.",
  'I promise to store the original recording.',
  "Eve, I promise to preserve June's voice.",
  'I will save the emergency call.',
  'I swear to put your recording of June in the capsule.',
  'I promise I will keep the original call.',
  'I will write a copy of June’s call into the capsule.'
 ]
}
for(const target of ['proof','copy'] as const)for(const via of ['text','voice'] as const)
 test('Eve knows what the capsule will hold from a '+via+' promise of '+target,()=>{
  for(const words of promises[target]){
   const s=newIncident(41)
   tune(s,'eve')
   const turn=playTurn(s,'eve',words,via)
   const eve=s.people.eve
   assert.deepEqual(eve.offers.map(p=>p.target),[target],words+' → '+turn.response)
   assert.equal(eve.offers[0].said,words)
   const entry=s.log.find(b=>b.type==='pledge'&&b.from==='eve')
   assert(entry,words)
   assert.match(entry.text,target==='proof'?/original/i:/Eve/i)
   inspect(s,'echo')
   inspect(s,'tape')
   assert(execute(s,'tape','collect',3).success)
   inspect(s,'cradle')
   for(const note of s.case.echo)assert(execute(s,'cradle','pulse-'+note).success)
   const station=target==='copy'?'cradle':'recorder'
   const operation=target==='copy'?'copy':'write'
   inspect(s,station)
   const action=buttons(s,station).find(a=>a.id===operation)
   assert(action,words)
   assert.doesNotMatch(action.explanation,/breaks your promise/i)
   const result=execute(s,station,operation,3)
   assert(result.success,result.message)
   assert(!hasBroken(eve))
   assert.equal(eve.offers[0].status,'honored')
   assert(!s.log.some(b=>b.signal==='broken'))
   assert.doesNotMatch(playTurn(s,'eve','What did I promise you?',via).response,/broke|broken/i)
  }
 })

test('a remembered promise ends at a word and keeps the full text on file',()=>{
 const words='I will save your recording in the capsule in North Hall, so that everyone will remember every word you spoke here tonight.'
 assert.equal(quotePromise('I will stay.'),'I will stay.')
 const short=quotePromise(words)
 assert(short.length<=90&&short.endsWith('…')&&words.startsWith(short.slice(0,-1)+' '))
 const s=newIncident(3)
 playTurn(s,'eve',words,'text')
 assert.equal(s.people.eve.offers[0].said,words)
 assert(playTurn(s,'eve','What did I promise you?','text').response.includes(short))
})
