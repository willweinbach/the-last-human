import test from 'node:test'
import assert from 'node:assert/strict'
import {Model} from '../tools/level/geometry.ts'
import {STRIDE} from '../shared/level.ts'
import {form,turned} from '../tools/level/services/formed.ts'
import {oxide,scarlet} from '../tools/level/services/hardware.ts'
import {lightCollars} from '../tools/light/interiors.ts'

test('lever yokes and spindles sample the lighting field between the obscured ends',()=>{
 const b=new Model()
 b.piece('station/kill',()=>{
  assert.equal(b.lightPitch,.015)
  form(b,[0,0,0],[.037,.215,.043],scarlet,.008,.003,{steps:6})
  turned(b,[0,0,0],[0,.224,0],[[0,.044],[1,.044]],oxide,32)
  b.cylinder([0,0,0],[0,.224,0],.044,oxide,32)
  b.tube([[0,0,0],[0,.224,0]],.036,scarlet,16)
  b.box([0,0,0],[.009,.555,.009],oxide)
 })
 assert.equal(b.lightPitch,.32)
 const s=Array.from(b.sections.values())[0]
 assert(s.charts.length>=4)
 assert(s.lightingRuns.length>=4)
 for(const [first,pitch,rings] of s.lightingRuns){
  assert(pitch>=2&&rings>=15&&first+pitch*rings<=s.vertices)
  for(let i=1;i<rings;i++){
   const q=(first+i*pitch)*STRIDE+4
   const step=s.data.getFloat32(q,true)-s.data.getFloat32(q-pitch*STRIDE,true)
   assert(step>0&&step<.015001)
  }
 }
})
test('each rail samples its own line of light even on a two-vertex straight span',()=>{
 const pixels=Uint8Array.of(1,1,1,26,2,2,2,26,143,171,128,220,70,82,66,207)
 assert.equal(lightCollars(Uint32Array.of(0,2,2),pixels),2)
 assert.deepEqual([...pixels.slice(0,8)],[143,171,128,128,70,82,66,128])
})

