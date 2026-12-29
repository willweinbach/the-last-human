import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {agents} from '../shared/site.ts'
import {clipKey} from '../hosting/engine.mjs'
import {frame,packet,skip,rate,render,lengthOf,voiceLibrary} from '../hosting/library.mjs'
import {pack,verifyLibrary} from '../tools/hosted-library.mjs'

function recording(length,voice=1){
 const encoded=Buffer.alloc(4+Math.ceil((length+skip)/frame)*packet,voice)
 encoded.writeUInt32LE(length)
 return encoded
}

test('speech recordings reject short reads, extra frames, invalid lengths and oversized replies before decoding',async()=>{
 const exact=recording(frame-skip)
 assert.equal(lengthOf(exact),frame-skip)
 const next=recording(frame-skip+1)
 assert.equal(lengthOf(next),frame-skip+1)
 for(const invalid of [Buffer.alloc(4),recording(0),exact.subarray(0,-1),next.subarray(0,-packet),
  Buffer.concat([exact,Buffer.alloc(packet)]),recording(rate*20+1)]){
  assert.equal(lengthOf(invalid),0)
  assert.equal(await render([invalid]),undefined)
 }
 assert.equal(await render([recording(rate*20),exact]),undefined)
})

test('mixed replies reset each sentence, preserve exact timing, and release decoder state on errors',async()=>{
 const events=[]
 class TestDecoder {
  constructor(options){assert.deepEqual(options,{sampleRate:rate,channels:1,preSkip:skip})}
  reset(){events.push('reset')}
  free(){events.push('free')}
  decodeFrames(frames){
   const sample=frames[0][0]
   events.push(sample)
   const samplesDecoded=frames.length*frame-skip
   return {sampleRate:rate,samplesDecoded,channelData:[new Float32Array(samplesDecoded).fill(sample/4)],errors:sample?[]:['bad']}
  }
 }
 const pcm=await render([recording(1251,1),recording(251,2)],TestDecoder)
 assert.equal(pcm.length,3004)
 assert.equal(pcm.readInt16LE(2500),8192)
 assert.equal(pcm.readInt16LE(2502),16384)
 assert.deepEqual(events,[1,'reset',2,'free'])
 assert.equal(await render([recording(658,0)],TestDecoder),undefined)
 assert.deepEqual(events.slice(-2),[0,'free'])
})

test('the staged script and cast match all recordings, including repeated and reordered lines',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'kestrel-voice-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const table={left:'I stayed.',right:'I heard you.'}
 for(const [i,actor] of agents.entries())for(const [j,text] of Object.values(table).entries())
  writeFileSync(join(dir,clipKey(actor,text)+'.bin'),recording(100+i+j,i*2+j+1))
 pack(table,dir,dir)
 verifyLibrary(table,dir)
 assert.throws(()=>verifyLibrary({...table,left:'I left.'},dir),/Stale/)
 const seen=[]
 class Decoder {
  free(){}
  reset(){}
  decodeFrames(frames){
   seen.push(frames[0][0])
   return {errors:[],sampleRate:rate,samplesDecoded:500,channelData:[new Float32Array(500)]}
  }
 }
 const find=voiceLibrary(dir,Decoder)
 assert.equal(await find('ada',['missing']),undefined)
 assert.equal(await find('other',['right']),undefined)
 assert.equal(await find('eve',['left','toString']),undefined)
 assert.equal((await find('atlas',['right','left','right'])).length,610)
 assert.deepEqual(seen,[4,3,4])
 const file=join(dir,'atlas.bin')
 writeFileSync(file,readFileSync(file).subarray(0,-1))
 assert.throws(()=>verifyLibrary(table,dir),/Inconsistent/)
 assert.equal(await find('atlas',['right']),undefined)
})
