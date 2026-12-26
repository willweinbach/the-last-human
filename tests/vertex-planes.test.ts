import assert from 'node:assert/strict'
import {test} from 'node:test'
import {gzipSync} from 'node:zlib'
import {MeshoptEncoder} from 'meshoptimizer'
import {LEVEL_BLOCKS,LEVEL_VERSION,STRIDE,VERTICES_PER_BLOCK} from '../shared/level.ts'
import {packPlanes,unpackPlanes} from '../shared/vertex-planes.ts'
import {readScene} from '../src/scene/stream.ts'

function source(n:number){
 const bytes=new Uint8Array(n*STRIDE)
 const words=new Uint32Array(bytes.buffer)
 let k=479259
 for(let i=0;i<n;i++){
  k=(Math.imul(k,1664525)+1013904223)>>>0
  words.set([
   (i%15)*0x7f800000,(i%255)*0x80000001,i%256,
   k,((i%129)<<16)|(i%11),i%2?0x7fffffff:0x80000000,k>>>17,0xffffffff
  ],i*8)
 }
 return bytes
}
test('vertex planes retain all bit patterns, unaligned input and partial blocks',()=>{
 for(const n of [1,2,14,15,16,255,256,257,4097,VERTICES_PER_BLOCK-1,VERTICES_PER_BLOCK]){
  const original=source(n),padded=new Uint8Array(3+original.length)
  padded.set(original,3)
  const data=packPlanes(padded.subarray(3),n,STRIDE)
  assert(data.length<=original.length+9*(Math.ceil(n/2)+8))
  const wire=new Uint8Array(5+data.length).fill(92)
  wire.set(data,5)
  const dest=new Uint8Array(original.length+8).fill(132),span=dest.subarray(4,-4)
  unpackPlanes(span,n,STRIDE,wire.subarray(5))
  assert.deepEqual(span,original)
  assert.equal(dest[3],132);assert.equal(dest.at(-4),132)
 }
})

test('reject malformed tags, invalid back-references and unused literal or distance data',()=>{
 const n=17,raw=source(n)
 const p=packPlanes(raw,n,STRIDE)
 const reject=(bad:Uint8Array)=>assert.throws(()=>unpackPlanes(new Uint8Array(raw.length),n,STRIDE,bad),/Invalid/)
 const badByte=(at:number,x:number)=>{const b=p.slice();b[at]=x;reject(b)}
 for(const end of [0,1,7,8,20,p.length-1])reject(p.subarray(0,end))
 reject(new Uint8Array([...p,0]))
 badByte(0,0);badByte(1,255);badByte(4,255);badByte(8,1);badByte(8,15)
 badByte(8+Math.floor(n/2),16)
 const start=8+Math.ceil(n/2)
 // The first repeated X is at row 15. A long tag must point to a real
 // earlier row at least 15 rows away.
 assert.equal(p[start],15)
 badByte(start,0);badByte(start,14);badByte(start,16)
 assert.throws(()=>packPlanes(raw,n,STRIDE-1),/Invalid/)
 assert.throws(()=>packPlanes(raw,n-1,STRIDE),/Invalid/)
 assert.throws(()=>unpackPlanes(new Uint8Array(raw.length+1).subarray(1),n,STRIDE,p),/Invalid/)
})

test('the block loader accepts an earlier LH71 mesh with unchanged triangle order',async()=>{
 await MeshoptEncoder.ready
 const vertices=source(17),indices=Uint32Array.of(0,1,2,3,5,4,13,14,15,12,16,15)
 const level={version:LEVEL_VERSION,stride:STRIDE,nVerts:17,nIndices:indices.length,manifest:'aec4'}
 const header=Buffer.alloc(16),json=Buffer.from(JSON.stringify(level))
 function block(data:Uint8Array){
  const prefix=Buffer.alloc(4);prefix.writeUInt32LE(data.length)
  return Buffer.concat([prefix,data])
 }
 const v=block(MeshoptEncoder.encodeVertexBuffer(vertices,17,STRIDE))
 const i=block(MeshoptEncoder.encodeIndexSequence(new Uint8Array(indices.buffer),indices.length,4))
 header.writeUInt32LE(LEVEL_BLOCKS);header.writeUInt32LE(json.length,4)
 header.writeUInt32LE(v.length,8);header.writeUInt32LE(i.length,12)
 const payload=gzipSync(Buffer.concat([header,json,v,i]))
 const scene=await readScene(new Response(payload))
 assert.deepEqual(scene,{level,vertices,indices})
})
