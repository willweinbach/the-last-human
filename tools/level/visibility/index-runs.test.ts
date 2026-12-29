// node --test tools/level/visibility/index-runs.test.ts
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Frustum,Matrix4,PerspectiveCamera,Vector3} from 'three'
import {STRIDE,type Batch,type LevelIndex} from '../../../shared/level.ts'
import {gates,type Room,type Vec} from '../../../shared/site.ts'
import {Rig} from '../../../src/scene/set.ts'
import {Visibility,planVisibility,visibilityTransfers} from '../../../src/scene/visibility.ts'
import {packRuns} from '../../../src/scene/index-runs.ts'

function batch(room:Room,first:number,count:number):Batch{
 return {room,first,count,mode:'surface',start:0,vertices:count,fade:0,
  bounds:[[-10,.64,-7],[10,2.1,7]]}
}
function transfer(level:LevelIndex,vertices:Uint8Array,indices:Uint32Array){
 const visibilityPlan=planVisibility({level,vertices,indices})
 const arrays=[vertices.buffer,indices.buffer,...visibilityTransfers(visibilityPlan)]
 const copy=structuredClone({level,vertices,indices,visibilityPlan},{transfer:arrays})
 assert(arrays.every(item=>(item as ArrayBuffer).byteLength===0))
 for(const [i,batch] of copy.visibilityPlan.batches.entries())assert.equal(batch.data,copy.level.batches[i])
 return copy
}

function draw(single:boolean,mirror:boolean,side=false,outside=false,worker=false){
 const room=side?'staff':'spine',z=side?gates.office.z:-6,x=side?-6:0
 const pos:Vec[]=[],moves=new Set<number>()
 function face(n:Vec,y=.8,t=.16,move=false){
  const a=n.findIndex(i=>i!==0),b=(a+1)%3,c=(a+2)%3
  const start=pos.length
  for(let i=0;i<3;i++){
   const p:Vec=[x,y,z]
   if(i===1)p[b]+=.16*n[a]
   if(i===2)p[c]+=t
   pos.push(p)
  }
  if(move)moves.add(start)
 }
 const axial=(q:number):Vec=>side?[q,0,0]:[0,0,q]
 face(axial(1))
 face(axial(-1))
 face([0,1,0])
 face([0,-1,0])
 face(axial(-1),.8,.16,true) // displaced floor
 face(axial(-1),.8,.00001) // thin
 face([0,-1,0],1.41) // within clearance of bottom of primary eye box
 const vertices=new Uint8Array(STRIDE*pos.length)
 const p=new Float32Array(vertices.buffer)
 pos.forEach((v,i)=>{
  p.set(v,i*STRIDE/4)
  vertices[i*STRIDE+31]=moves.has(i)?0:255
 })
 const repeats=128,indices=Uint32Array.from({length:pos.length*repeats},(_,i)=>i%pos.length)
 const b=batch(room,0,indices.length)
 b.vertices=pos.length
 const level={batches:[b],actors:[],stride:STRIDE,nVerts:pos.length,nIndices:indices.length} as unknown as LevelIndex
 const copy=worker?transfer(level,vertices,indices):undefined
 const bundle=copy??{level,vertices,indices}
 const seen:number[]=[]
 let bound=-1
 const command=(_mode:number,n:number,type:number,off:number)=>{
  assert.equal(type,5123)
  assert.ok(bound>=0)
  for(let i=off/2;i<off/2+n;i+=3){
   const a=pages.indices[i]+bound
   assert.equal(a%3,0)
   assert.equal(pages.indices[i+1]+bound,a+1)
   assert.equal(pages.indices[i+2]+bound,a+2)
   seen.push(a/3)
  }
 }
 const gl={UNSIGNED_SHORT:5123,UNSIGNED_INT:5125,drawElements:command,
  bindVertexArray:(q:number)=>{bound=q},
  getExtension:()=>single?null:{
   multiDrawElementsWEBGL(m:number,ns:Int32Array,k:number,f:number,os:Int32Array,j:number,n:number){
    for(let i=0;i<n;i++)command(m,ns[k+i],f,os[j+i])
   }
  }} as unknown as WebGL2RenderingContext
 const v=new Visibility(gl,bundle),pages=v.pack(bundle)!
 assert.ok(pages)
 if(copy)assert.equal(pages,copy.visibilityPlan.pages)
 v.views=pages.bases as unknown as WebGLVertexArrayObject[]
 const rig=new Rig(level)
 rig.rooms.add(room)
 const camera=new PerspectiveCamera(70,16/9,.041,94)
 const eye=new Vector3(outside?2:0,1.62,side?z:0)
 camera.position.copy(eye);camera.lookAt(x,1,z);camera.updateMatrixWorld(true)
 const clip=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 if(mirror)clip.multiply(new Matrix4().makeScale(1,-1,1))
 v.begin(rig,new Frustum().setFromProjectionMatrix(clip),clip,eye,mirror)
 const rooms:string[]=[]
 assert.equal(v.hasRecorded,false)
 v.draw(0,r=>rooms.push(r),true)
 const keep=outside?[0,1,2,3,4,5,6]:mirror?[0,3,4,5,6]:[0,2,4,5,6]
 const expected=Array.from({length:repeats},()=>keep).flat()
 assert.deepEqual(seen,expected)
 const stats=()=>[v.draws,v.triangles,v.submissions]
 const original=stats()
 // Both the colour and the virtual-texture pass need exactly the visible
 // triplets in their original order, including the first bound index page.
 for(let pass=0;pass<2;pass++){
  assert(v.hasRecorded)
  bound=-1
  seen.length=0
  v.draws=v.triangles=v.submissions=0
  const replayed:string[]=[]
  v.replay(r=>replayed.push(r))
  assert.deepEqual(seen,expected)
  assert.deepEqual(replayed,rooms)
  assert.deepEqual(stats(),original)
 }
 v.begin(rig,new Frustum().setFromProjectionMatrix(clip),clip,eye,mirror)
 assert.equal(v.hasRecorded,false)
}
test('both axes retain winding, displacement, slivers and the correct side of the floor reflection',()=>{
 for(const single of [true,false])for(const side of [true,false])for(const mirror of [true,false]){
  draw(single,mirror,side)
 }
})
test('a side-step outside the directional eye box recovers every original triplet',()=>{
 draw(false,false,false,true)
 draw(true,true,false,true)
})
test('worker transfer preserves both index paths and the complete fallback',()=>{
 for(const single of [true,false])for(const side of [true,false])for(const mirror of [true,false]){
  draw(single,mirror,side,false,true)
  if(!side)draw(single,mirror,false,true,true)
 }
 const vertices=new Uint8Array(65538*STRIDE)
 const indices=new Uint32Array([0,1,65535,65535,65536,65537])
 const level={stride:STRIDE,batches:[batch('spine',0,3),batch('spine',3,3)]} as LevelIndex
 const copy=transfer(level,vertices,indices)
 const v=new Visibility({getExtension:()=>null} as unknown as WebGL2RenderingContext,copy)
 assert.equal(v.pack(copy),undefined)
 assert.equal(copy.indices[2],65535)
})

test('U16 pages never alias primitive restart and a wide run falls back to the complete U32 buffer',()=>{
 const vertices=new Uint8Array(65538*STRIDE)
 const parts=new Float64Array()
 const g=(first:number)=>({data:batch('spine',first,3),parts})
 const indices=new Uint32Array([0,1,65534,65535,65536,65537])
 const pages=packRuns({vertices,indices},[[g(0),g(3)]])
 assert.deepEqual(pages?.bases,[0,65535])
 assert.deepEqual(pages?.indices,new Uint16Array([0,1,65534,0,1,2]))
 indices[2]=65535
 assert.equal(packRuns({vertices,indices},[[g(0),g(3)]]),undefined)
 assert.equal(indices[2],65535)
})
