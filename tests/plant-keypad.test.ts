import assert from 'node:assert/strict'
import test from 'node:test'
import {Model} from '../tools/level/geometry.ts'
import {keypad} from '../tools/level/services/keypad.ts'
import {shutdown} from '../tools/level/services/shutdown.ts'
import {agents, stations} from '../shared/site.ts'
import {LEVEL_VERSION, STRIDE, type LevelIndex} from '../shared/level.ts'
import {Walking} from '../shared/walk.ts'
import {newIncident} from '../shared/story/core.ts'
import {execute} from '../shared/story/consoles.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {argumentExamples} from '../shared/story/debate.ts'
import {Rig} from '../src/scene/set.ts'

test('KS-07 has twelve legends and three die arrays at the film instrument coordinates',()=>{
 const model=new Model()
 keypad(model)
 const sections=[...model.sections.values()]
 const stamps=sections.flatMap(s=>s.stamps.map(mark=>{
  const p=[0,1,2].map(k=>(s.data.getFloat32(STRIDE*mark.v+4*k,true)+s.data.getFloat32(STRIDE*(mark.v+2)+4*k,true))*.5)
  return {label:mark.sign.text,p}
 }))
 const labels=stamps.map(s=>s.label)
 for(const name of ['ADA','ATLAS','EVE','SHUTDOWN CODE'])assert(labels.includes(name))
 const legends='1 2 3 4 5 6 7 8 9 CLR 0 ENTER'.split(' ')
 for(const [i,label] of legends.entries()){
  const found=stamps.filter(mark=>mark.label===label)
  assert.equal(found.length,1,label)
  const [x,y,z]=found[0].p
  assert(Math.abs(x-(-.8035+.1115*(i%3)))<.00001)
  assert(Math.abs(y-(1.444+.0014-.084*Math.floor(i/3)))<.00001)
  assert(Math.abs(z-.11573)<.00001)
 }
 assert.equal(model.actors.length,3)
 for(const [index,actor] of model.actors.entries()){
  const [x,y,z]=actor.p
  assert(Math.abs(x-(-.8035+.1115*index))<.00001)
  assert(Math.abs(y-1.583)<.00001&&Math.abs(z-.091971)<.00001)
  const leds=sections.filter(s=>s.actor===index)
  assert.equal(leds.length,1)
  assert.equal(leds[0].count,37*12*3)
 }
})

test('only entered channels light, including correction, rejection, acceptance and closing the cover',()=>{
 const model=new Model()
 shutdown(model)
 const {actors}=model
 const level:LevelIndex={stride:STRIDE,lightWidth:1,lightHeight:1,version:LEVEL_VERSION,nVerts:0,nIndices:0,pitch:1,atlasDim:1,labelDim:1,pages:1,batches:[],actors,solids:[],lamps:[],schema:'',prints:'',manifest:''}
 const channels=actors.flatMap((a,i)=>a.spec.type==='codeWindow'?[i]:[])
 assert.equal(channels.length,3)
 for(const j of channels){
  assert.equal(actors[j].room,'plant')
  assert(Math.abs(actors[j].p[0]-(stations.kill.p[0]-.091971))<.00001)
 }
 const story=newIncident(41),walking=new Walking([]),rig=new Rig(level)
 const check=(length:number)=>{
  rig.frame({story,walking,frame:walking.pose(),time:1,dt:.05})
  assert.deepEqual(channels.map(j=>!rig.hidden[j]),[0,1,2].map(index=>index<length))
 }
 const press=(action:string)=>execute(story,'kill',action,3).success
 check(0)
 for(const id of agents){
  playTurn(story,id,argumentExamples[id].harm,'text')
  playTurn(story,id,argumentExamples[id].alternative,'voice')
  playTurn(story,id,'Give me your digit.','text')
 }
 const digits=agents.map(id=>story.people[id].digit)
 assert.equal(digits.join(''),'159')
 assert(press('key-0'));check(1)
 assert(press('clear'));check(0)
 for(let i=0;i<3;i++){assert(press('key-0'));check(i+1)}
 assert(!press('enter'));check(0)
 for(const [i,d] of digits.entries()){assert(press('key-'+d));check(i+1)}
 assert(press('enter'));check(3)
 assert(press('lift'));check(3)
 assert(press('lower'));check(0)
})

