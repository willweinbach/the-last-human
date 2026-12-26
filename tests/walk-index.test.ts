import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {Walking,RADIUS} from '../shared/walk.ts'
import {gates,onFloor,seeded,type GateID} from '../shared/site.ts'
import type {Solid} from '../shared/level.ts'

test('Local static search agrees with an exhaustive oriented-box query at edges, turns and wider radii',()=>{
 const rnd=seeded(50147)
 const solids:Solid[]=Array.from({length:53},()=>({
  x:rnd()*33-16,z:rnd()*39-20,angle:rnd()*Math.PI,hw:.07+rnd()*1.2,hd:.11+rnd()*.63,low:0,high:1.84
 }))
 const w=new Walking(solids),open=new Set<GateID>()
 function check(x:number,z:number,r:number){
  const free=onFloor(x,z)&&!w.solid.some(b=>{
   const dx=x-b.x,dz=z-b.z
   const u=Math.max(0,Math.abs(b.c*dx-b.s*dz)-b.hw)
   const v=Math.max(0,Math.abs(b.s*dx+b.c*dz)-b.hd)
   return Math.hypot(u,v)<r
  })
  assert.equal(w.clear(x,z,r,open),free,'position '+x+', '+z+', radius '+r)
 }
 for(const r of [.1,RADIUS,RADIUS+.058,.35,.83]){
  for(let i=0;i<900;i++)check(42*rnd()-21,46*rnd()-24,r)
  for(const b of w.solid)for(const sign of [-1,1])for(const margin of [-1e-6,1e-6]){
   const x=(b.hw+r+margin)*sign
   check(b.x+b.c*x,b.z-b.s*x,r)
  }
 }
})

test('Closed, partially open and explicitly locked panels stay independent of the static index',()=>{
 const w=new Walking([]),{x,z}=gates.east
 assert(!w.clear(x,z))
 w.doors.east.open=.08;w.refresh()
 assert(!w.clear(x,z))
 w.doors.east.open=.94;w.refresh()
 assert(w.clear(x,z))
 assert(!w.clear(x,z,RADIUS,new Set(['east'])))
})
