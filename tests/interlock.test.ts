import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {Model} from '../tools/level/geometry.ts'
import {tapeSocket} from '../tools/level/interlock/cartridge.ts'
import {voteCells} from '../tools/level/interlock/votes.ts'
import {Rig} from '../src/scene/set.ts'
import {agents,stations,type StationID} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {Walking} from '../shared/walk.ts'
import {LEVEL_VERSION,STRIDE,type LevelIndex} from '../shared/level.ts'
import {O} from '../tools/level/frame.ts'

function study(){
 const b=new Model()
 for(const id of ['tape','recorder','cradle'] as const){
  b.room=stations[id].room
  b.at(O,stations[id].yaw,()=>tapeSocket(b,O,id))
 }
 b.room='spine';voteCells(b)
 const level:LevelIndex={stride:STRIDE,lightWidth:1,lightHeight:1,version:LEVEL_VERSION,nVerts:0,nIndices:0,pitch:1,atlasDim:1,labelDim:1,pages:1,batches:[],actors:b.actors,solids:[],lamps:[],schema:'',prints:'',manifest:''}
 const story=newIncident(381)
 const walking=new Walking([])
 const rig=new Rig(level)
 let tick=0
 const frame=(lowMotion=false)=>{
  tick++
  rig.frame({story,walking,time:tick/120,dt:1/120,frame:walking.pose(),lowMotion})
 }
 const slot=(id:StationID)=>b.actors.findIndex(({spec})=>spec.type==='station'&&spec.id===id&&spec.part==='cassette')
 const state=()=>['tape','recorder','cradle'].filter(id=>!rig.hidden[slot(id as StationID)])
 const stock=(id:StationID)=>{
  const box=new Box3()
  for(const part of b.sections.values())if(part.actor===slot(id)){
   const xyz=new Float32Array(part.buffer)
   for(let i=0;i<part.vertices;i++)box.expandByPoint(new Vector3().fromArray(xyz,i*8))
  }
  return box
 }
 return {b,rig,frame,state,slot,stock,story}
}

test('both handed receivers clear the entire cartridge before it turns',()=>{
 for(const [id,seated] of [['tape','rack'],['recorder','case'],['cradle','copy']] as const){
  const {rig,story,frame,slot,stock}=study()
  story.tape=seated;frame()
  const box=stock(id),k=slot(id),sign=Math.sign(stations[id].yaw)
  assert.ok(!box.isEmpty())
  const contact=()=>{const p=box.clone().applyMatrix4(rig.transforms[k])
   const rear=sign>0?p.min.x:-p.max.x
   if(rear<.107){
    // Front guide jaws 221 mm apart. The module must slide out below
    // the release paddle and clear the 24-pole connector on the bottom.
    assert.ok(p.min.z>-.1105&&p.max.z<.1105)
    assert.ok(p.max.y<.09&&p.min.y>-.07301)
   }else assert.ok(rear>.103)
   return rear
  }
  const initial=contact()
  story.tape='held'
  let previous=initial
  for(let n=0;n<60;n++){
   frame()
   if(rig.hidden[k])continue
   const depth=contact()
   assert.ok(depth>=previous-.0001)
   previous=depth
  }
  assert.ok(previous>initial+.115)
  assert.ok(rig.hidden[k])
  story.tape=seated
  for(let n=0;n<60;n++){frame();if(!rig.hidden[k])contact()}
  assert.equal(contact(),initial)
 }
})
test('picking up one physical medium excludes the other outcome, including resumed and reduced-motion play',()=>{
 for(const [id,seated] of [['recorder','case'],['cradle','copy']] as const){
  const {state,frame,story}=study()
  frame();assert.deepEqual(state(),['tape'])
  story.tape='held';frame();assert.deepEqual(state(),['tape'])
  for(let j=0;j<44;j++)frame()
  assert.deepEqual(state(),[])
  story.tape=seated;frame();assert.deepEqual(state(),[id])
  for(let j=0;j<120;j++)frame()
  assert.deepEqual(state(),[id])
  const saved=study();saved.story.tape=seated;saved.frame()
  assert.deepEqual(saved.state(),[id])
  const low=study();low.frame(true);low.story.tape='held';low.frame(true)
  assert.deepEqual(low.state(),[])
 }
})
test('the 220 mm isolation stroke follows each agent independently and reverses on a renewed vote',()=>{
 const {b,rig,story,frame}=study()
 for(const id of agents){
  story.people[id].stance='withdraw'
  for(let i=0;i<125;i++)frame()
  for(const [k,{spec}] of b.actors.entries())if(spec.type==='uplink'){
   const up=rig.transforms[k].elements[13]
   assert.ok(Math.abs(up+(spec.id===id?.22:0))<.00011)
  }
  story.people[id].stance='connect'
  for(let i=0;i<125;i++)frame()
 }
})
