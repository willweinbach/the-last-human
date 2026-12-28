import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Vector4} from 'three'
import {depthMode,mirrorSide,reverseProjection} from '../src/scene/depth.ts'
import {readFileSync} from 'node:fs'

test('near and far map to one and zero without moving a pixel or altering the culling frustum',()=>{
 const camera=new PerspectiveCamera(65,16/9,.041,94)
 const matrix=camera.projectionMatrix
 const snapshot=matrix.clone()
 const reversed=reverseProjection(matrix,new Matrix4())
 for(const distance of [.041,.2,1,6,13,26,41,63,94]){
  const world=new Vector4(.5,.3,-distance,1)
  const p=world.clone().applyMatrix4(matrix),q=world.clone().applyMatrix4(reversed)
  assert.deepEqual([p.x,p.y,p.w],[q.x,q.y,q.w])
  const d=q.z/q.w,z=.041/(.041/94+d*(1-.041/94))
  assert(Math.abs(z-distance)<1e-9)
  if(distance===.041||distance===94)assert(Math.abs(d-+(distance===.041))<1e-12)
 }
 assert(matrix.equals(snapshot))
})

test('a quarter millimetre remains visible to float depth across the hall',()=>{
 const clip=reverseProjection(new PerspectiveCamera(65,16/9,.041,94).projectionMatrix,new Matrix4())
 const z=(distance:number)=>{
  const pt=new Vector4(0,0,-distance,1).applyMatrix4(clip)
  return Math.fround(pt.z/pt.w)
 }
 for(const distance of [7,13,17,26,31,43,62,80])assert(z(distance)>z(distance+.00025))
})

test('a missing extension keeps forward depth and the mirror observes the hardware limit',()=>{
 for(const ext of [null,{}, {clipControlEXT:()=>{}}])
  assert.equal(depthMode({getExtension:()=>ext} as unknown as WebGL2RenderingContext),undefined)
 for(const n of [1080,1440,1582,1920,2160,2560,2812,3840,4096]){
  const size=mirrorSide(n,4096)
  assert(size>=n/2&&size<n/2+64)
  assert.equal(size%64,0)
 }
 assert.equal(mirrorSide(4096,1536),1536)
})

test('the film cube is complete and neutral greys remain ordered',()=>{
 const data=Buffer.from(readFileSync(new URL('../src/scene/agx.rgb',import.meta.url),'utf8'),'base64')
 assert.equal(data.length,33**3*3)
 let last=-1
 for(let i=0;i<=32;i++){
  const at=3*i*(1+33+33*33),grey=data.subarray(at,at+3)
  assert(Math.max(...grey)-Math.min(...grey)<=2)
  assert(grey[0]>=last)
  last=grey[0]
 }
 assert(last>250)
})
