import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {leafPhases,probeDue,UploadWindow} from '../src/scene/page-view.ts'
import {Walking,still} from '../shared/walk.ts'
import {gates,gateNames,type GateID} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {exchange} from '../shared/story/conversation.ts'

const fixed=new Float32Array(16)

test('a radio exchange can reveal a new room and reseal the hatch without moving the camera',()=>{
 const s=newIncident(41),w=new Walking([]),g=gates.west
 const watched=new Set<GateID>(['west']),elsewhere=new Set<GateID>(['dispatch'])
 w.set(g.x,g.z+.79)
 const pose=w.pose(0)
 let stage=leafPhases(w.doors,watched),now=0,last=0
 function settle(){
  const requests:number[]=[]
  for(let j=0;j<60;j++){
   w.step(1/60,still,s.gates);now+=1000/60
   assert.deepEqual(w.pose(0),pose)
   assert.equal(leafPhases(w.doors,elsewhere),0)
   const next=leafPhases(w.doors,watched)
   if(!probeDue(now-last,next!==stage,fixed,fixed))continue
   assert(now-last>=146)
   requests.push(w.doors.west.open);last=now;stage=next
  }
  return requests
 }
 exchange(s,'atlas','I will protect the families’ privacy.')
 exchange(s,'atlas','Open your shortcut.')
 assert(!s.gates.west)
 const opening=settle()
 assert.equal(opening.length,2)
 assert(opening[0]>=2/3&&opening[0]<.72)
 assert.equal(opening[1],1)
 exchange(s,'atlas','I will shut you down.')
 assert.equal(s.gates.west,'atlas')
 const closing=settle()
 assert.equal(closing.length,2)
 assert(closing[0]<=1/3&&closing[0]>.28)
 assert.equal(closing[1],0)
 assert.equal(stage,0)
})

test('visible doors retain distinct addresses regardless of traversal order',()=>{
 const w=new Walking([]),visible=new Set(gateNames),other=new Set([...gateNames].reverse())
 const seen=new Set<number>()
 for(const id of gateNames){
  const d=w.doors[id]
  for(const open of [.68,1]){
   d.target=1;d.open=open
   const phase=leafPhases(w.doors,visible)
   assert(!seen.has(phase)&&phase>0&&Number.isSafeInteger(phase))
   assert.equal(phase,leafPhases(w.doors,other))
   seen.add(phase)
  }
  d.open=0
 }
})

test('surface or raster changes share the camera throttle and stationary maintenance interval',()=>{
 const moved=fixed.slice();moved[12]=.2
 assert(!probeDue(145,false,fixed,moved))
 assert(!probeDue(145,true,fixed,fixed))
 assert(probeDue(146,true,fixed,fixed))
 assert(probeDue(146,false,fixed,moved))
 assert(!probeDue(1339,false,fixed,fixed))
 assert(probeDue(1340,false,fixed,fixed))
})

test('a sustained native queue starts with a pair and stays within three pages every two frames',()=>{
 const window=new UploadWindow()
 let uploaded=0
 const counts=[]
 for(let i=0;i<48;i++){
  const count=window.limit(uploaded,2)
  counts.push(count)
  uploaded+=count
  assert(count>=1&&count<=2)
  if(i>0)assert(counts[i-1]+count<=3)
 }
 assert.deepEqual(counts.slice(0,6),[2,1,2,1,2,1])
 assert.equal(uploaded,72)
})

test('unused transfer slots do not slow the next turn or change film and still budgets',()=>{
 const window=new UploadWindow()
 let uploaded=0
 const frame=(ready:number,max=2)=>{
  const count=Math.min(ready,window.limit(uploaded,max))
  uploaded+=count
  return count
 }
 const arrivals=[2,1,2,0,2,2,2,1,2]
 assert.deepEqual(arrivals.map(n=>frame(n)),[2,1,2,0,2,1,2,1,2])
 assert.equal(frame(2),1)
 assert.equal(frame(5,5),5)
 assert.equal(frame(5,1),1)
 assert.equal(frame(5,0),0)
 assert.equal(frame(2),2)
})
