import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident} from '../shared/story/core.ts'
import {buttons,execute,inspect} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {pulseSymbols} from '../shared/story/evidence.ts'
import type {Story} from '../shared/story/protocol.ts'

function press(s:Story,notes:number[]){
 for(const n of notes)assert(execute(s,'cradle','pulse-'+n).success)
 assert.equal(s.sequence.length,4)
}
const freeze=(s:Story)=>buttons(s,'cradle').find(b=>b.id==='copy')!

test('a wrong note preserves the blank and the promise, and clues follow the evidence available',()=>{
 for(const seed of [0,5,41])for(const step of [0,1,2,3])for(const source of ['missing','held','shared']){
  const s=newIncident(seed)
  execute(s,'tape','collect')
  exchange(s,'atlas','I will seal the original in the capsule.')
  if(source!=='missing')inspect(s,'echo')
  if(source==='shared')transmit(s,'eve','echo')
  assert(freeze(s).disabled)
  assert.match(freeze(s).explanation,source==='missing'?/Earlier build.*Compute Hall/:/Continuity test/)
  const truth=s.case.echo,wrong=[...truth]
  wrong[step]=(truth[step]+1)%4
  const note='Note '+(step+1)+' should be '+pulseSymbols[truth[step]]
  for(const attempt of [1,2]){
   press(s,wrong)
   assert(!freeze(s).disabled)
   assert.match(freeze(s).explanation,/promise to Atlas.*only capsule/)
   assert(!execute(s,'cradle','copy',.5).success)
   assert.equal(s.sequence.length,4)
   assert.equal(s.corruptions,attempt-1)
   const result=execute(s,'cradle','copy',2)
   assert(!result.success)
   assert.match(result.message,/still blank/)
   assert.equal(s.tape,'held')
   assert.equal(s.people.atlas.offers[0].status,'open')
   assert.deepEqual(s.sequence,[])
   if(source==='missing')assert.match(result.message,/Earlier build.*Compute Hall/)
   else if(source==='held'&&attempt===1)assert(result.message.includes('Check note '+(step+1)+' in the Continuity test'))
   assert.equal(result.message.includes(note),source==='shared'||source==='held'&&attempt===2)
  }
  press(s,truth)
  assert(execute(s,'cradle','copy',2).success)
  assert.equal(s.tape,'copy')
  assert.equal(s.people.atlas.offers[0].status,'broken')
  assert(!execute(s,'recorder','write',2).success)
 }
})
