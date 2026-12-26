import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {Walking, still, RADIUS} from '../shared/walk.ts'
import {gates,gateNames,type GateID} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'

function atDoor(id:GateID,distance:number,side:number){
 const w=new Walking([]),g=gates[id],x=g.axis==='x'
 w.set(g.x+(x?distance*side:0),g.z+(x?0:distance*side),x?-side*Math.PI/2:side>0?0:Math.PI)
 return w
}
const move={...still,forward:1}

test('A locked side door stays shut when pressed from either direction, then admits an authorized walker',()=>{
 const {gates:locks}=newIncident(41)
 const sideDoors=gateNames.filter(id=>locks[id])
 assert(sideDoors.length>0)
 for(const id of sideDoors)for(const side of [-1,1]){
  const w=atDoor(id,1.5,side),g=gates[id]
  const offset=()=>side*(w[g.axis]-g[g.axis])
  for(let i=0;i<120;i++)w.step(1/60,move,locks)
  assert.equal(w.doors[id].open,0,id)
  assert(w.doors[id].blocked,id)
  assert(offset()>=RADIUS,id)
  assert.equal(w.cues.filter(c=>c.name==='lock').length,1,id)
  assert.equal(w.cues.filter(c=>c.name==='open').length,0,id)
  for(let i=0;i<60;i++)w.step(1/60,move,{})
  assert(offset()<-.6,id)
 }
})

test('A lock during passage waits for the occupant to clear, then closes and denies re-entry',()=>{
 for(const id of gateNames)for(const side of [-1,1]){
  const w=atDoor(id,1.5,side),g=gates[id]
  const offset=()=>side*(w[g.axis]-g[g.axis]),locks={[id]:'ada' as const}
  for(let i=0;i<12;i++)w.step(.1,still,{})
  assert.equal(w.doors[id].open,1,id)
  w.set(g.x,g.z,w.yaw)
  for(let i=0;i<20;i++)w.step(.1,still,locks)
  assert.equal(w.doors[id].open,1,id)
  assert.equal(Math.abs(offset()),0,id)
  for(let i=0;i<6;i++)w.step(.1,move,locks)
  assert(offset()<-.8,id)
  for(let i=0;i<12;i++)w.step(.1,still,locks)
  assert.equal(w.doors[id].open,0,id)
  w.yaw+=Math.PI
  for(let i=0;i<20;i++)w.step(.1,{...move,run:true},locks)
  assert(offset()<=-RADIUS,id)
  assert.equal(w.doors[id].open,0,id)
 }
})
