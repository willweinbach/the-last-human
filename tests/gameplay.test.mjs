import {test} from 'node:test'
import assert from 'node:assert/strict'
import {presentationOrder} from '../tools/gameplay/develop.mjs'
import {fieldViews} from '../tools/field.ts'
import {locations} from '../shared/site.ts'
import {HEIGHT} from '../shared/walk.ts'

test('a late JPEG stays at its original presentation time and the arrival record is retained',()=>{
 const log=[{time:3000,id:'00000.jpg'},{time:3050,id:'00001.jpg'},{time:3016.67,id:'00002.jpg'},{time:3066.7,id:'00003.jpg'}]
 const {frames,inversions}=presentationOrder(log)
 assert.equal(inversions,1)
 assert.deepEqual(frames,[log[0],log[2],log[1],log[3]])
 assert.equal(log[1].time,3050)
 assert.throws(()=>presentationOrder([log[0],{...log[1],time:2630}]),/clock/)
 assert.throws(()=>presentationOrder([log[0],{...log[1],id:'../00023.jpg'}]))
 assert.throws(()=>presentationOrder([log[0],log[0]]),/Repeated/)
})

test('the three walking distances in each room use the player optics and the insert has its own lens',()=>{
 const views=fieldViews()
 assert.equal(new Set(views.map(v=>v.name)).size,locations.length*4)
 for(const room of locations){
  const setup=views.filter(v=>v.room===room)
  assert.deepEqual(setup.map(v=>v.distance),['entrance','task','close','insert'])
  for(const {camera} of setup.slice(0,3)){
   assert.equal(camera[1],HEIGHT)
   assert.equal(camera[6],66)
  }
  const f=18*9/16/Math.tan(Math.PI*setup[3].camera[6]/360)
  assert(f>=49.99&&f<=85.01)
 }
})
