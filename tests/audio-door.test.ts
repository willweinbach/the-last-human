import test from 'node:test'
import assert from 'node:assert/strict'
import { gates } from '../shared/site.ts'
import { newIncident } from '../shared/story/core.ts'
import { Walking } from '../shared/walk.ts'
import { Facility } from '../src/audio/facility.ts'
import type { Mixer } from '../src/audio/mixer.ts'
import { place } from '../src/audio/space.ts'

test('A rack still muffles its fan across the threshold of an open door',()=>{
  const {x,z,high}=gates.network
  const w=new Walking([{x:x+2,z,hw:.2,hd:.6,angle:0,low:0,high:2}])
  const mix={now:1,stop(){},fade(){},play(){return {}},volume(){},pitch(){},follow(){}}
  const f=new Facility(mix as unknown as Mixer,41)
  const pos={x:x+5,z,room:high}
  f.sources=[{pos,clip:'rack',gain:.1,pitch:1,phase:0,nextTest:0}]
  const story=newIncident(41)
  function probe(dx:number,open=1){
    w.set(x+dx,z,Math.PI/2)
    w.doors.network.open=open
    w.refresh()
    mix.now+=.5
    f.beds(w,story)
    return place(w,pos,f.sources[0].blocked)
  }
  const outside=probe(-.005),inside=probe(.005)
  assert.ok(Math.abs(outside.level-inside.level)<.002)
  assert.ok(Math.abs(outside.hz-inside.hz)<3&&outside.hz<1850)
  const closed=probe(-1,0)
  assert.ok(closed.hz<600&&closed.level<outside.level*.1)
})
