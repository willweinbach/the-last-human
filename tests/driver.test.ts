import {test} from 'node:test'
import assert from 'node:assert/strict'
import {facets,star} from '../tools/level/repair/drive.ts'
import {TAU} from '../tools/level/frame.ts'

test('a T10 fits all four removed fasteners after turning to engage the lobes',()=>{
 for(const x of [.278,.287,.297,.316]){
  const twist=Math.round(x*11*facets/TAU)*TAU/facets
  let min=Infinity,max=-Infinity
  for(let i=0;i<facets;i++){
   const a=i*TAU/facets,hole=star(a+twist),key=star(a+twist,true)
   min=Math.min(min,hole)
   max=Math.max(max,hole)
   assert(Math.abs(hole-key-.00005)<1e-9)
   assert(Math.abs(hole-star(a+twist+TAU/6))<1e-9)
  }
  assert(Math.abs(max-.0014)<1e-9)
  assert(Math.abs(min-.001008)<1e-9)
 }
})
