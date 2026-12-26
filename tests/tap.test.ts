import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {runInNewContext} from 'node:vm'

const {describeTrack, trackParts} = createRequire(import.meta.url)('../tools/gameplay/capture.mjs')
type Block = {start:number, samples:number, quantum:number, offset:number, data:Int16Array}
type Tap = {
  port:{onmessage:()=>void}
  process:(inputs:Float32Array[][], outputs:Float32Array[][])=>boolean
}
function render(quanta:[number, number, number?][]) {
  let Processor!:new()=>Tap
  const blocks:Block[] = []
  let ended = false, ready = 0
  const scope = {
    currentFrame:0, Int16Array,
    registerProcessor(name:string, fn:new()=>Tap) {
      assert.equal(name,'kestrel-programme')
      Processor=fn
    },
    AudioWorkletProcessor:class {
      port={postMessage(block:Block|null|'ready') {
        if(block==='ready'){ ready++;return }
        if(block) blocks.push(block)
        else ended=true
      }}
    }
  }
  runInNewContext(readFileSync(new URL('../tools/gameplay/tap.js',import.meta.url),'utf8'),scope)
  const tap = new Processor()
  for (const [at,count,value] of quanta) {
    scope.currentFrame=at
    const output = new Float32Array(count)
    const input = value===undefined ? [] : [new Float32Array(count).fill(value)]
    assert(tap.process([input],[[output]]))
    assert(!output.some(Boolean))
  }
  tap.port.onmessage()
  assert(ended)
  assert.equal(tap.process([],[]),false)
  const pcm = Buffer.concat(blocks.map(b=>Buffer.from(b.data.buffer,0,b.samples*2)))
  const spans = blocks.map(b=>[b.start,b.samples/2,b.offset])
  return {spans,pcm,ready,quantum:blocks[0].quantum}
}

test('the first radio quantum keeps its own timestamp when Chromium jumps to the active clock',()=>{
  assert.equal(render([[5632,128],[94592,128]]).ready,0)
  const {spans,pcm,ready,quantum} = render([[5632,128],[94592,128,.5],[94720,128,-.25]])
  assert.equal(ready,1)
  assert.deepEqual(spans,[[5632,128,0],[94592,256,128]])
  assert.equal(pcm.readInt16LE(128*4),16384)
  assert.equal(pcm.readInt16LE(256*4+2),-8192)
  const t={spans,quantum,blocks:2,start:5632,loaded:94464,closed:94848,states:[],anchors:[]}
  describeTrack(t,pcm)
  assert.deepEqual(trackParts(t),[{start:94592,offset:128,samples:256,anchors:[]}])
  assert.equal(pcm.length,384*4)
})

test('the clock can stall across several quanta as a dormant line becomes audible',()=>{
  const {spans,pcm,quantum,ready}=render([
    [0,128],[128,128],[128,128],[128,128],[128,128],[128,128,.5],[768,128,.8],[896,128,.25]
  ])
  assert.equal(ready,1)
  const t={spans,quantum,blocks:spans.length,start:0,loaded:0,closed:1024,states:[],anchors:[],repeats:[]}
  describeTrack(t,pcm)
  assert.deepEqual(t.repeats,[[1,4]])
  assert.deepEqual(trackParts(t),[{start:0,offset:0,samples:1024,anchors:[]}])
  assert.equal(pcm.readInt16LE(640*4),16384)
  assert.equal(pcm.readInt16LE(768*4),26214)
})

test('an audible start or an interior gap cannot be classified as a silent startup',()=>{
  for (const [n,value] of [[128,.25],[4096,0]]) {
    const {spans,pcm}=render([[128,n,value],[72000,128,.5]])
    const track = {spans,quantum:128,start:128,loaded:71168,gaps:[]}
    describeTrack(track,pcm)
    assert.deepEqual(track.gaps,[[128+n,72000-128-n]])
    assert(!('startup' in track))
  }
})

test('a repeated stamp keeps every byte when both boundaries and sample counts agree',()=>{
  const {spans,pcm,quantum}=render([[1024,128],[1152,128,.25],[1152,128,-.25],[1408,128,.5]])
  assert.deepEqual(spans,[[1024,256,0],[1152,128,256],[1408,128,384]])
  const t={spans,quantum,blocks:3,start:1024,loaded:1024,closed:1536,states:[],anchors:[],repeats:[]}
  describeTrack(t,pcm)
  assert.deepEqual(t.repeats,[[1,1]])
  assert.deepEqual(trackParts(t),[{start:1024,offset:0,samples:512,anchors:[]}])
  assert.equal(pcm.readInt16LE(256*4),-8192)
  const bad={...t,spans:[[1024,256,0],[1152,128,256],[1409,128,384]],closed:1537}
  describeTrack(bad,pcm)
  assert.throws(()=>trackParts(bad),/Overlapping/)
  assert.throws(()=>trackParts({...t,spans:[[1024,256,0],[1152,128,128],[1408,128,384]]}),/duplicated/)
})

test('a suspension inside one block keeps the two sets of clock observations separate',()=>{
  const anchors=[[128,1000],[256,1003],[512,22004],[640,22007]]
  const t={blocks:1,start:128,spans:[[128,768,0]],closed:896,samples:768,anchors,
    states:[{state:'suspended',frame:384,anchor:2},{state:'running',frame:512,anchor:2}]}
  assert.deepEqual(trackParts(t),[
    {start:128,offset:0,samples:256,anchors:anchors.slice(0,2)},
    {start:384,offset:256,samples:512,anchors:anchors.slice(2)}
  ])
  assert.throws(()=>trackParts({...t,samples:767}),/length/)
  assert.throws(()=>trackParts({...t,closed:800}),/length/)
  assert.throws(()=>trackParts({...t,blocks:2,spans:[[128,384,0],[511,384,384]]}),/Overlapping/)
})

test('an advancing clock cannot pass with an empty or unflushed tap',()=>{
  const t={blocks:0,spans:[],loaded:384,closed:48384,samples:0,states:[],anchors:[]}
  assert.throws(()=>trackParts(t),/no blocks/)
  assert.throws(()=>trackParts({...t,error:'Audio tap did not flush'}),/did not flush/)
  assert.deepEqual(trackParts({...t,closed:384}),[])
})

test('variable render sizes preserve partial blocks and old continuous takes still have one clock',()=>{
  const {spans,pcm}=render([[0,4000,.5],[4000,256,-1],[4256,64]])
  assert.deepEqual(spans,[[0,4096,0],[4096,224,4096]])
  assert.equal(pcm.readInt16LE(4096*4),-32767)
  assert.equal(pcm.readInt16LE(4256*4),0)
  assert.deepEqual(trackParts({start:0,samples:4320,anchors:[]}),[{start:0,offset:0,samples:4320,anchors:[]}])
})
