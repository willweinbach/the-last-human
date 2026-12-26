import {test} from 'node:test'
import assert from 'node:assert/strict'
import {panelState} from '../shared/readout.ts'
import {changeVote,moveRoom,newIncident,tune} from '../shared/story/core.ts'

test('entry and radio chatter leave a steady bank intact, and changed controls invalidate it',()=>{
 const s=newIncident(41)
 let prior=panelState(s)
 moveRoom(s,'staff')
 tune(s,'ada')
 assert.equal(panelState(s),prior)
 for(const edit of [
  ()=>s.trial[0]=0,()=>s.manual=true,()=>s.feed='dispatch',()=>s.patched=true,()=>s.stay=true,
  ()=>s.tape='held',()=>s.audit=10,()=>s.release=true,()=>s.access=true,()=>s.sequence.push(0),
  ()=>s.bridged=true,()=>s.inventory.push('signature'),()=>s.safety=true,()=>s.t=540.1,
  ()=>changeVote(s,s.people.ada,'init',true),()=>changeVote(s,s.people.atlas,'init',true),
  ()=>changeVote(s,s.people.eve,'init',true),()=>s.ending='isolated'
 ]){
  edit()
  const next=panelState(s)
  assert.notEqual(next,prior)
  prior=next
 }
 assert.notEqual(panelState(newIncident(41)),panelState(newIncident(42)))
})

test('deck updates retain their sample cadence and event-driven positions',()=>{
 const s=newIncident(41)
 assert.notEqual(panelState(s),panelState(s,0))
 assert.equal(panelState(s,0),panelState(s,.19))
 assert.notEqual(panelState(s,.19),panelState(s,.2))
 const early=panelState(s,.21)
 moveRoom(s,'staff')
 assert.notEqual(panelState(s,.22),early)
})
