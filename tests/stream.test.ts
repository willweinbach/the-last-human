import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gzipSync,gunzipSync} from 'node:zlib'
import {MeshoptEncoder} from 'meshoptimizer'
import {readScene,unpackBody} from '../src/scene/stream.ts'
import {packScene} from '../tools/level/pack-scene.ts'
import {LEVEL_VERSION,LEVEL_BLOCKS,STRIDE,VERTICES_PER_BLOCK,INDICES_PER_BLOCK,type LevelIndex} from '../shared/level.ts'

function fragmented(bytes:Uint8Array,step=8191){
 let cursor=0
 return new Response(new ReadableStream<Uint8Array>({
  pull(sink){
   if(cursor===bytes.length){sink.close();return}
   const next=Math.min(bytes.length,cursor+(cursor<21?1:step))
   sink.enqueue(bytes.subarray(cursor,next));cursor=next
  }
 }))
}
function fixture(nVerts=81,nIndices=312){
 const level={version:LEVEL_VERSION,stride:STRIDE,nVerts,nIndices,manifest:'602615e34cb4dabc'} as LevelIndex
 const vertices=Uint8Array.from({length:nVerts*STRIDE},(_,i)=>i*(i>>12)+i%17)
 const indices=new Uint32Array(nIndices)
 for(let j=0;j<nIndices;j++)indices[j]=(Math.floor(j/6)*4+[0,1,2,2,3,0][j%6])%nVerts
 return {level,vertices,indices:new Uint8Array(indices.buffer)}
}
function legacy({level,vertices,indices}:ReturnType<typeof fixture>){
 const head=Buffer.alloc(16),json=Buffer.from(JSON.stringify(level))
 const p=MeshoptEncoder.encodeVertexBuffer(vertices,level.nVerts,STRIDE)
 const t=MeshoptEncoder.encodeIndexBuffer(indices,level.nIndices,4)
 head.writeUInt32LE(0x3037484c);head.writeUInt32LE(json.length,4)
 head.writeUInt32LE(p.length,8);head.writeUInt32LE(t.length,12)
 return gzipSync(Buffer.concat([head,json,p,t]))
}
test('blocked scene matches the legacy GPU order across complete and partial blocks',async()=>{
 const f=fixture(VERTICES_PER_BLOCK+23,INDICES_PER_BLOCK+99)
 const compressed=await packScene(f.level,f.vertices,f.indices)
 const raw=gunzipSync(compressed)
 assert.equal(raw.readUInt32LE(),LEVEL_BLOCKS)
 const prior=await readScene(fragmented(legacy(f)))
 const next=await readScene(fragmented(compressed))
 assert.deepEqual(next,prior)
 assert.deepEqual(next.vertices,f.vertices)
 assert.deepEqual(await readScene(fragmented(raw)),prior)
})
test('an already-decoded response, one-byte packets and arbitrary byte offsets are accepted',async()=>{
 const f=fixture()
 const compressed=await packScene(f.level,f.vertices,f.indices)
 const payload=Buffer.concat([Buffer.alloc(7),compressed]).subarray(7)
 const expected=await readScene(fragmented(legacy(f)))
 assert.deepEqual(await readScene(fragmented(payload,1)),expected)
 assert.deepEqual(await readScene(fragmented(gunzipSync(legacy(f)),1)),expected)
 const arr=await new Response(await unpackBody(fragmented(payload,1))).arrayBuffer()
 assert.equal(gunzipSync(compressed).compare(new Uint8Array(arr)),0)
})
test('truncated and overlong packets, invalid lengths, bad checksums and bad versions are rejected',async()=>{
 const f=fixture()
 const data=await packScene(f.level,f.vertices,f.indices)
 const raw=gunzipSync(data),head=raw.readUInt32LE(4)+16
 for(const pos of [0,1,2,15,head-1,head+2,raw.length-1])await assert.rejects(readScene(fragmented(raw.subarray(0,pos))))
 await assert.rejects(readScene(fragmented(Buffer.concat([raw,Buffer.alloc(1)]))),/Trailing/)
 for(const [at,word] of [[0,0],[4,0xffffffff],[8,1],[8,raw.readUInt32LE(8)+1],[head,0],[head,0xffffffff]]){
  const bad=Buffer.from(raw);bad.writeUInt32LE(word,at)
  await assert.rejects(readScene(fragmented(bad)))
 }
 await assert.rejects(readScene(fragmented(data.subarray(0,data.length-2))))
 const checksum=Buffer.from(data);checksum[checksum.length-7]^=4
 await assert.rejects(readScene(fragmented(checksum)))
 await assert.rejects(packScene(f.level,f.vertices.subarray(1),f.indices))
})
test('a late transport error cannot release a partially loaded scene',async()=>{
 const f=fixture(),raw=gunzipSync(await packScene(f.level,f.vertices,f.indices))
 let sent=false
 const broken=new Response(new ReadableStream({
  pull(c){if(!sent){sent=true;c.enqueue(raw)}else c.error(Error('Connection lost'))}
 }))
 await assert.rejects(readScene(broken),/Connection lost/)
})
