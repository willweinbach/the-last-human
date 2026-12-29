import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packVoice,unpackVoice} from '../shared/radio/pcm.ts'
import {holdSeconds,hz} from '../shared/radio/wire.ts'

test('lossless voice blocks preserve every difference width, wraparound and final sample',()=>{
 for(let tail=0;tail<32;tail++){
  const samples=new Int16Array(32*80+tail)
  for(let i=0;i<16;i++)samples[32*i]=1<<i
  samples.set([-32768,32767,-1,0,32767,-32768],600)
  samples[samples.length-1]=-31999
  const packed=packVoice(samples.buffer)
  assert(packed&&packed.byteLength<samples.byteLength)
  assert.deepEqual(unpackVoice(new Uint8Array(packed),samples.byteLength),samples.buffer)
 }
})

test('the longest released hold survives packing byte for byte through a quiet pause and reversal',()=>{
 const samples=Int16Array.from({length:hz*holdSeconds},(_,i)=>Math.round(12000*Math.sin(i*.072)*Math.cos(i*.018)))
 samples.fill(0,-hz*2,-hz/2)
 const packed=packVoice(samples.buffer)
 assert(packed&&packed.byteLength<samples.byteLength*.8)
 assert.deepEqual(unpackVoice(new Uint8Array(packed),samples.byteLength),samples.buffer)
})

test('invalid, incomplete or surplus blocks cannot produce a recording',()=>{
 const input=new Int16Array(2401)
 const frame=new Uint8Array(packVoice(input.buffer)!)
 for(const bytes of [0,4799,4800,4803,4804,holdSeconds*hz*2+2,Infinity])
  assert.equal(unpackVoice(frame,bytes),undefined)
 for(const size of [0,1,frame.length-3,frame.length-1])
  assert.equal(unpackVoice(frame.subarray(0,size),input.byteLength),undefined)
 assert.equal(unpackVoice(Uint8Array.from([...frame,0]),input.byteLength),undefined)
 for(const width of [0,17,255]){
  frame[0]=width
  assert.equal(unpackVoice(frame,input.byteLength),undefined)
 }
})

test('no packing for noisy full-width input, malformed PCM or overlong holds',()=>{
 const noise=Int16Array.from({length:4800},(_,i)=>i%2===0?-30000:0)
 for(const pcm of [noise.buffer,new ArrayBuffer(4798),new ArrayBuffer(4801),new ArrayBuffer(holdSeconds*hz*2+2)])
  assert.equal(packVoice(pcm),undefined)
})
