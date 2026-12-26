import {test} from 'node:test'
import assert from 'node:assert/strict'
import {interiors,lensMark} from '../tools/film-lenses.ts'
const scene={name:'calibrate',room:'spine',start:100,end:106,from:[0,1,2,0,0,0],to:[10,2,0,2,3,4],lens:36}
test('a film mark retains its one-based local frame and horizontal sensor angle',()=>{
 const a=lensMark(scene,1),b=lensMark(scene,6),m=lensMark(scene)
 assert.deepEqual(a.camera.slice(0,6),scene.from)
 assert.deepEqual(b.camera.slice(0,6),scene.to)
 assert.equal(m.frame,3)
 assert.equal(m.cutFrame,102)
 assert(Math.abs(m.camera[0]-3.8272)<1e-10)
 assert(Math.abs(Math.tan(a.camera[6]*Math.PI/360)*(4096/2160)-.5)<1e-10)
 assert(Math.abs(Math.tan(lensMark(scene,1,1920,1080).camera[6]*Math.PI/360)*1920/1080-.5)<1e-10)
 assert.throws(()=>lensMark(scene,0))
 assert.throws(()=>lensMark(scene,7))
})
test('all production interiors have an unambiguous camera mark within the film cut',()=>{
 const cuts=interiors()
 assert.equal(cuts.length,17)
 assert.equal(new Set(cuts.map(x=>x.name)).size,cuts.length)
 assert(cuts.every((x,i)=>x.camera.length===7&&x.cutFrame>(cuts[i-1]?.cutFrame??-1)))
 assert.equal(cuts.find(x=>x.name==='film-unanswered')?.frame,28)
 assert.equal(cuts.find(x=>x.name==='film-failed')?.frame,25)
})
