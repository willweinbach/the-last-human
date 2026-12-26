import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {Walking,still,RADIUS} from '../shared/walk.ts'

function aisle(gap:number){
 const w=new Walking([-1,1].map(side=>({
  x:side*(gap*.5+.5),z:-1,hw:.5,hd:1,angle:0,low:0,high:2
 })))
 w.set(0,1)
 return w
}

test('An undersized gap stops the capsule at its mouth and allows retreat',()=>{
 for(const gap of [.46,.472])for(const dt of [1/120,1/60,1/30,.15]){
  const w=aisle(gap)
  for(let t=0;t<1.6;t+=dt){
   w.step(dt,{...still,run:true,forward:1},{})
   assert(w.clear(w.x,w.z,RADIUS-2e-6))
  }
  const contact=Math.sqrt(RADIUS**2-(gap*.5)**2)
  assert(w.z>=contact-.0001&&w.z<contact+.01)
  for(let t=0;t<.5;t+=dt)w.step(dt,{...still,forward:-1},{})
  assert(w.z>1)
 }
})

test('The walker can traverse an aisle just wider than the capsule',()=>{
 const w=aisle(RADIUS*2+.002)
 for(let i=0;i<60;i++)w.step(1/60,{...still,run:true,forward:1},{})
 assert(w.z< -2.5)
 assert(w.clear(w.x,w.z))
})
