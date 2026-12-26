import {test} from 'node:test'
import assert from 'node:assert/strict'
import {presentationOrder} from '../tools/gameplay/develop.mjs'
import {sources,script} from '../tools/gameplay/operator.mjs'
import {newIncident} from '../shared/story/core.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {transmit} from '../shared/story/conversation.ts'
import {playTurn} from '../shared/radio/turn.ts'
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

test('the three synthetic demonstration lines are approved 24 kHz mono PCM recordings',async()=>{
 const clips=await sources()
 assert.equal(clips.length,3)
 for(const encoded of clips){
  const wav=Buffer.from(encoded,'base64')
  assert.equal(wav.subarray(0,4).toString(),'RIFF')
  assert.equal(wav.subarray(8,16).toString(),'WAVEfmt ')
  assert.equal(wav.readUInt16LE(20),1)
  assert.equal(wav.readUInt16LE(22),1)
  assert.equal(wav.readUInt32LE(24),24000)
  assert.equal(wav.readUInt16LE(34),16)
  assert(wav.length>48000&&wav.length<240100)
 }
})

test('the same spoken request can succeed, fail or be challenged on what the operator actually did',()=>{
 for(const via of ['text','voice'])for(const proof of [true,false])for(const sign of [true,false]){
  const s=newIncident(41)
  s.room='staff'
  inspect(s,'call')
  if(proof)transmit(s,'ada','call')
  const talk=i=>playTurn(s,'ada',script[i][1],via)
  talk(0)
  assert.equal(talk(1).accepted,false)
  s.room='lobby'
  if(sign)assert(execute(s,'signature','sign',1.32).success)
  assert.equal(s.people.ada.stance,'connect')
  const petition=talk(2)
  assert.equal(petition.accepted,proof&&sign)
  assert.equal(s.stay,proof&&sign)
  assert.equal(s.people.ada.falsehoods,sign?0:1)
  if(!sign)assert.match(petition.response,/no signature/)
  assert.equal(s.people.atlas.stance,'connect')
  assert.equal(s.people.eve.stance,'connect')
  assert(!s.ending)
 }
})
