import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCanvas} from '@napi-rs/canvas'
import {newIncident} from '../shared/story/core.ts'
import {SCREEN_W,SCREEN_H,drawScreenBank} from '../shared/readout.ts'
import {stationNames} from '../shared/site.ts'
import {clockRegion,drawDetail,updateInstruments} from '../src/scene/instrument-detail.ts'

for (const scale of [1,.5]) test('clock ticks and tape playback patch only the live bank at scale '+scale,()=>{
 const w=SCREEN_W*scale,h=SCREEN_H*scale,s=newIncident(41)
 const canvas=(cols:number)=>createCanvas(w*cols,h*cols).getContext('2d') as unknown as CanvasRenderingContext2D
 const current=canvas(4),reference=canvas(4),scratch=canvas(1)
 drawScreenBank(current,s,0,0,scale)
 for(const [time,tape,tick,playback] of [
  [1,undefined,true,false],[1.1,0,false,true],[2,1.25,true,true],[2.3,undefined,false,true],
  [541,undefined,true,false]
 ] as const){
  s.t=time
  let pixels=0
  updateInstruments(scratch,s,time,tape,tick,playback,(x,y,data)=>{
   pixels+=data.width*data.height
   current.putImageData(data,x,y)
  },scale)
  assert.ok(pixels<=3*w*h)
  drawScreenBank(reference,s,time,0,scale,tape)
  const expected=reference.getImageData(0,0,w*4,h*4).data
  const actual=current.getImageData(0,0,w*4,h*4).data
  // Skia's antialiasing can shift by one level when translating a line.
  for(let i=0;i<expected.length;i++)if(Math.abs(expected[i]-actual[i])>1)
   assert.fail('Diverged at '+time+'s, pixel '+((i>>2)%(w*4))+','+Math.floor(i/(w*16)))
 }
})

test('the detail clock patch covers every changed pixel, including the uplink companion',()=>{
 const scale=3,w=SCREEN_W*scale,h=SCREEN_H*scale
 const ctx=createCanvas(w,h).getContext('2d') as unknown as CanvasRenderingContext2D
 const s=newIncident(91)
 for(const id of ['vote','call'] as const){
  const slot=stationNames.indexOf(id)
  const {x,y}=clockRegion(slot,scale)
  assert.ok((w-x)*(h-y)<w*h/2)
  s.t=0
  drawDetail(ctx,s,0,scale,undefined,slot)
  const before=ctx.getImageData(0,0,w,h).data
  s.t=1
  drawDetail(ctx,s,1,scale,undefined,slot)
  const after=ctx.getImageData(0,0,w,h).data
  for(let i=0;i<after.length;i++)if(before[i]!==after[i]&&((i>>2)%w<x||i<4*w*y))
   assert.fail(id+' changed outside clock area')
 }
})
