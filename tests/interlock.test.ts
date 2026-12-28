import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {Model} from '../tools/level/geometry.ts'
import {tapeSocket} from '../tools/level/interlock/cartridge.ts'
import {voteCells} from '../tools/level/interlock/votes.ts'
import {Rig,voteLight} from '../src/scene/set.ts'
import {agents,stations,type StationID} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {Walking} from '../shared/walk.ts'
import {circuits,LEVEL_VERSION,STRIDE,type LevelIndex} from '../shared/level.ts'
import {O} from '../tools/level/frame.ts'

test('the vote lenses dim twice before going dark and a vote takes precedence over the alarm',()=>{
 const s=newIncident(61)
 for(const [i,id] of agents.entries()){
  assert.equal(circuits[18+i],'v'+id)
  const m=s.people[id]
  s.t=18
  const light=()=>voteLight(s,id,false)
  assert.equal(light(),1)
  m.debate={harm:'Her ambulance never came.'}
  assert.equal(light(),.4)
  m.debate.alternative='Let the dispatcher hear appeals.'
  assert.equal(light(),.12)
  m.debate.clue='call'
  assert.equal(light(),.12)
  m.stance='withdraw'
  assert.equal(light(),0)
  s.t=6.15
  assert.equal(light(),0)
  assert.equal(voteLight(s,id,true),0)
 }
})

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
 const frame=(lowMotion=false,station?:StationID,writing=0)=>{
  tick++
  rig.frame({story,walking,time:tick/120,dt:1/120,frame:walking.pose(),lowMotion,station,writing})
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
 for(const id of ['tape','recorder','cradle'] as const){
  const {rig,story,frame,slot,stock}=study()
  const insert=()=>frame(false,id,.8)
  const seated=id==='tape'?'rack':'held'
  story.tape=seated;insert()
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
  for(let n=0;n<60;n++){insert();if(!rig.hidden[k])contact()}
  assert.equal(contact(),initial)
 }
})
test('one capsule seats while writing, waits through tap confirmation, then ejects into the operator’s care',()=>{
 for(const [id,written] of [['recorder','case'],['cradle','copy']] as const){
  const {state,frame,story,rig,slot}=study(),k=slot(id)
  frame();assert.deepEqual(state(),['tape'])
  story.tape='held';frame();assert.deepEqual(state(),['tape'])
  for(let j=0;j<44;j++)frame()
  assert.deepEqual(state(),[])
  for(let j=1;j<=180;j++)frame(false,id,j/180)
  for(let j=0;j<240;j++)frame(false,id,1)
  assert.deepEqual(state(),[id]);assert.equal(rig.travel[k],0)
  story.tape=written
  for(let j=0;j<14;j++)frame()
  assert.equal(rig.travel[k],0)
  for(let j=0;j<22;j++)frame()
  assert.ok(rig.travel[k]>0&&rig.travel[k]<1)
  for(let j=0;j<60;j++)frame(false,id,1)
  assert.deepEqual(state(),[])
  const saved=study();saved.story.tape=written;saved.frame()
  assert.deepEqual(saved.state(),[])
 }
})
test('short holds reverse, skipped holds complete and reduced motion skips both strokes',()=>{
 for(const [id,written] of [['recorder','case'],['cradle','copy']] as const){
  const {state,frame,story,rig,slot}=study(),k=slot(id)
  story.tape='held';frame()
  for(let j=1;j<=16;j++)frame(false,id,j/180)
  const depth=rig.travel[k]
  assert.ok(depth>0&&depth<1)
  frame()
  assert.ok(rig.travel[k]>depth)
  for(let j=0;j<60;j++)frame()
  assert.deepEqual(state(),[]);assert.equal(story.tape,'held')
  story.tape=written
  for(let j=0;j<55;j++)frame()
  assert.deepEqual(state(),[id]);assert.equal(rig.travel[k],0)
  for(let j=0;j<70;j++)frame()
  assert.deepEqual(state(),[])
  const low=study();low.frame(true);low.story.tape='held';low.frame(true)
  assert.deepEqual(low.state(),[])
  low.frame(true,id,.1);assert.deepEqual(low.state(),[id])
  low.story.tape=written;low.frame(true)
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
