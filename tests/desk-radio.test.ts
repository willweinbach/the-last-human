import test from 'node:test'
import assert from 'node:assert/strict'
import {Walking,HEIGHT,heading} from '../shared/walk.ts'
import {Frame,unit,sub} from '../tools/level/frame.ts'
import {agents,stations,type Vec} from '../shared/site.ts'
import {deskRadio as d,radioPoint} from '../shared/desk-radio.ts'
import {pickRadio} from '../src/play/aim.ts'
import {selector} from '../tools/level/humans/selector.ts'
import {top} from '../tools/level/humans/furniture.ts'
import {Model} from '../tools/level/geometry.ts'
import {dispatch} from '../tools/level/humans/dispatch.ts'
import {circuits,STRIDE} from '../shared/level.ts'

test('the physical selector and the radio share three real channel keys and live meters',()=>{
 const b=new Model()
 selector(b,top)
 const stamps=Array.from(b.sections.values()).flatMap(s=>s.stamps.map(s=>s.sign.text))
 for(const label of ['CHANNEL','LEVEL','1','2','3','ADA','ATLAS','EVE','TALK','MIC','GAIN','TX'])assert(stamps.includes(label))
 const lamps=circuits.map(()=>0)
 for(const s of b.sections.values())for(let i=0;i<s.vertices;i++){
  if(s.data.getUint8(i*STRIDE+29))lamps[s.data.getUint8(i*STRIDE+30)&31]++
 }
 for(const id of ['rada','ratlas','reve'] as const)assert(lamps[circuits.indexOf(id)]>14*24)
 assert(lamps[circuits.indexOf('pilot')]>0)
})

test('E, touch, and pointer rays tune the actual key and never pass through objects',()=>{
 const b=new Model()
 dispatch(b)
 const free=new Walking(b.solids)
 const [x,,z]=radioPoint
 const wall=new Walking([...b.solids,{x,z:z+.33,hw:.4,hd:.02,angle:0,low:0,high:2}])
 const face=new Frame([0,0,stations.launch.p[2]]).next(d.center,0,d.pitch)
 const eye:Vec=[x-.18,HEIGHT,z+.989]
 assert(free.clear(eye[0],eye[2]))
 for(const touch of [false,true])for(const [i,id] of agents.entries()){
  const p=face.world([d.keyX,d.keyY-i*d.pitchY,.0165])
  const dir=unit(sub(p,eye))
  for(const w of [free,wall]){
   w.set(eye[0],eye[2],heading(dir[0],dir[2]),Math.asin(dir[1]))
   assert.equal(pickRadio(w,touch)?.channel,w===free?id:undefined)
   assert.equal(pickRadio(w,touch,dir,w.pose(0))?.channel,w===free?id:undefined)
  }
 }
 assert.deepEqual(pickRadio(free,false,unit(sub(face.world([.102,-.03,.024]),eye))),{channel:undefined})
 assert.equal(pickRadio(free,true,unit(sub(stations.launch.p,eye))),undefined)
 free.set(x,z+2.8,0,0)
 assert.equal(pickRadio(free,true,unit(sub(radioPoint,[x,HEIGHT,z+2.8]))),undefined)
})

