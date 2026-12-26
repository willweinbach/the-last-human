import test from 'node:test'
import assert from 'node:assert/strict'
import { Mixer } from '../src/audio/mixer.ts'

test('Frozen devices accumulate no effects, while suspended offline frames can schedule',()=>{
  // Observe the first allocation without opening a browser audio device.
  const scheduled=new Error('scheduled')
  const ctx={state:'suspended',currentTime:5,createBufferSource(){throw scheduled}}
  const m=Object.assign(Object.create(Mixer.prototype),{
    ctx,voices:new Set(),buffers:new Map([['touch',{}],['score',{}],['plant',{}]])
  }) as Mixer
  for(const state of ['suspended','interrupted','closed']){
    ctx.state=state
    assert.equal(m.play('tone1',.13,{delay:.08,group:'countdown'}),undefined)
    assert.equal(m.play('beat',.2,{bus:'score'}),undefined)
    assert.equal(m.play('rack',.17,{bus:'room',loop:true}),undefined)
  }
  ctx.state='running'
  assert.throws(()=>m.play('rail',.2),error=>error===scheduled)
  ctx.state='suspended'
  Object.assign(ctx,{startRendering(){}})
  assert.throws(()=>m.play('rail',.2),error=>error===scheduled)
})
