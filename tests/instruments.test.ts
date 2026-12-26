import {detailLayout,drawDetail} from '../src/scene/instrument-detail.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas} from '@napi-rs/canvas'
import {newIncident} from '../shared/story/core.ts'
import {SCREEN_W,SCREEN_H,drawScreenBank} from '../shared/readout.ts'
import {stationNames,stations,approach} from '../shared/site.ts'
import {nearestInstrument} from '../src/scene/focus.ts'

test('the closest live panel follows the player across all thirteen walk-up positions',()=>{
 for(const [i,id] of stationNames.entries()){
  const p=stations[id].p
  for(const d of [.48,1.36,2.25]){
   const [x,z]=approach(id,d)
   const yaw=Math.atan2(p[0]-x,z-p[2]),pitch=Math.atan2(p[1]-1.61,d)
   assert.equal(nearestInstrument({x,y:1.61,z,yaw,pitch}),i,id+' at '+d+'m')
  }
 }
})
test('the facing panel wins over the previous one at the capsule and vote consoles',()=>{
 const view={x:0,y:1.62,z:2.1,yaw:-Math.PI/2,pitch:0}
 const tape=stationNames.indexOf('tape'),vote=stationNames.indexOf('vote')
 assert.equal(nearestInstrument(view,vote),tape)
 assert.equal(nearestInstrument({...view,yaw:Math.PI/2},tape),vote)
 assert.equal(nearestInstrument({...view,z:11.62,yaw:0}),-1)
})
test('individual panel renders agree with the live bank to one level of 8-bit coverage',()=>{
 const w=SCREEN_W,h=SCREEN_H,s=newIncident(401)
 s.trial=[2,1,0];s.audit=5;s.safety=true
 const atlas=createCanvas(w*4,h*4).getContext('2d')
 drawScreenBank(atlas as unknown as CanvasRenderingContext2D,s,1,0,1,1.35)
 const c=createCanvas(w,h).getContext('2d')
 for(let i=0;i<16;i++){
  const x=(i%4)*w,y=(i>>2)*h
  c.setTransform(1,0,0,1,-x,-y)
  drawScreenBank(c as unknown as CanvasRenderingContext2D,s,1,0,1,1.35,i)
  const rgba=c.getImageData(0,0,w,h).data
  const real=atlas.getImageData(x,y,w,h).data
  // Translating an antialiased line by a whole screen can change the last
  // bit of its coverage on Skia. Compare every channel, including alpha.
  let peak=0
  for(let k=0;k<real.length;k++)peak=Math.max(peak,Math.abs(real[k]-rgba[k]))
  assert.ok(peak<=1,'instrument '+i+' peak '+peak)
 }
})

test('the clock shares the uplink detail strip and never becomes a second interaction target',()=>{
 const vote=stationNames.indexOf('vote')
 assert.equal(stationNames.length,13)
 assert.deepEqual(detailLayout(-1),{companion:-1,split:1})
 for(let i=0;i<stationNames.length;i++){
  if(i===vote)assert.deepEqual(detailLayout(i),{companion:13,split:5/8})
  else assert.deepEqual(detailLayout(i),{companion:-1,split:1})
 }
 // Film close-up centres on the clock above the reachable vote screen.
 assert.equal(nearestInstrument({x:.5285,y:1.761,z:1.9835,yaw:Math.atan2(.98,-.117),pitch:.029}),vote)
})

test('both uplink readouts fill exact rows at each detail scale and update as the shift progresses',()=>{
 const vote=stationNames.indexOf('vote')
 const s=newIncident(41)
 for(const scale of [3,4,6]){
  const w=SCREEN_W*scale,h=SCREEN_H*scale
  const c=createCanvas(w,h).getContext('2d')
  const ctx=c as unknown as CanvasRenderingContext2D
  const boundary=h*detailLayout(vote).split
  assert.ok(Number.isInteger(boundary))
  // Endpoints on either side of the join are opaque. Sample specific lit
  // segments, not font glyphs, so the test works with any installed fonts.
  const rgba=(x:number,y:number)=>[...c.getImageData(Math.floor(x),Math.floor(y),1,1).data]
  const segment=(x:number,y:number)=>rgba(x*scale,boundary+(h-boundary)*y/234.43)
  s.t=0
  drawDetail(ctx,s,0,scale,undefined,vote)
  assert.deepEqual(rgba(3*scale,6*scale),[255,51,67,255])
  assert.deepEqual(rgba(w/2,boundary-1),[9,17,22,255])
  assert.deepEqual(rgba(w/2,boundary),[14,11,11,255])
  assert.deepEqual(segment(34,69),[49,21,21,255]) // leading 1
  assert.ok(segment(144,69)[0]>220)
  s.t=1
  drawDetail(ctx,s,1,scale,undefined,vote)
  assert.ok(segment(34,69)[0]>220) // leading 0
  assert.deepEqual(rgba(3*scale,6*scale),[255,51,67,255])
  drawDetail(ctx,s,1,scale,undefined,stationNames.indexOf('tape'))
  assert.deepEqual(rgba(w/2,h-1),[9,17,22,255])
 }
})
