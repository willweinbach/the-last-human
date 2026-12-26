import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packCorners,unpackCorners} from '../shared/corner-light.ts'

test('the light prefilter preserves all four channels across partial blocks and wraparound',()=>{
 for(const n of [0,1,3,127,65535,65536,65537,131109]){
  const input=Uint8Array.from({length:n*4},(_,i)=>(i*463+(i>>2)*37+(i>>13))&255)
  const stored=packCorners(input)
  const buffer=new Uint8Array(stored.byteLength+19).fill(149)
  buffer.set(stored,11)
  const live=unpackCorners(buffer.subarray(11,11+stored.byteLength),n)
  assert.equal(live.buffer,buffer.buffer)
  assert.deepEqual(live,input)
  assert.equal(buffer[10],149)
  assert.equal(buffer.at(-8),149)
 }
})
test('unfiltered light packages remain readable, and invalid samples fail early',()=>{
 const raw=new Uint8Array(64)
 assert.equal(unpackCorners(raw,16),raw)
 assert.throws(()=>packCorners(raw.subarray(1)),/Incomplete/)
 const encoded=packCorners(raw)
 assert.throws(()=>unpackCorners(encoded.subarray(0,encoded.length-1),16),/Invalid/)
 encoded[3]^=1
 assert.throws(()=>unpackCorners(encoded,16),/Invalid/)
})
