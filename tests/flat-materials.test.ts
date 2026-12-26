import {strict as assert} from 'node:assert'
import test from 'node:test'
import {equalFaceData} from '../src/scene/gpu.ts'
import {STRIDE} from '../shared/level.ts'

const triangle=new Uint32Array([0,1,2])
test('choosing another first vertex preserves color, material, roughness and circuit on the whole triangle',()=>{
 const data=new Uint8Array(3*STRIDE+8)
 const face=data.subarray(4,-4)
 assert(equalFaceData(face,triangle))
 for(let corner=0;corner<3;corner++)for(let at=0;at<STRIDE;at++){
  face[STRIDE*corner+at]=255
  const flat=[15,24,25,26,27,30,31].includes(at)
  assert.equal(equalFaceData(face,triangle),!flat,'byte '+at+' at corner '+corner)
  face[STRIDE*corner+at]=0
 }
 // The corner varies across a floor tile. The joint profile must not.
 for(const code of [0,4,11]){
  for(let i=0;i<3;i++)face[STRIDE*i+31]=code+i
  assert(equalFaceData(face,triangle))
 }
 for(const [left,right] of [[3,4],[10,11]]){
  face[31]=face[63]=left
  face[95]=right
  assert(!equalFaceData(face,triangle))
 }
})

test('a truncated, misaligned or out-of-range input declines packed shading',()=>{
 const data=new Uint8Array(STRIDE*3+4)
 const face=data.subarray(0,3*STRIDE)
 assert(!equalFaceData(data,triangle))
 assert(!equalFaceData(data.subarray(1,1+3*STRIDE),triangle))
 assert(!equalFaceData(face,triangle.subarray(1)))
 assert(!equalFaceData(face,new Uint32Array([1,2,3])))
 assert(!equalFaceData(face,new Uint32Array(0)))
})
