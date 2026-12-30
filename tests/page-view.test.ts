import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {leafPhases,probeDue,ProbeFence,UploadWindow} from '../src/scene/page-view.ts'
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

function feedback(){
 const probe=new ProbeFence(),read={},bytes=new Uint8Array(4)
 const events:string[]=[]
 const live=new Set<object>()
 let states:number[]=[]
 let flushes=0,status=0,bound:object|null=null,available=true,fail=false
 const gl={
  SYNC_GPU_COMMANDS_COMPLETE:9,PIXEL_PACK_BUFFER:7,
  TIMEOUT_EXPIRED:0,WAIT_FAILED:1,CONDITION_SATISFIED:2,ALREADY_SIGNALED:3,
  fenceSync(kind:number,flags:number){
   assert.equal(kind,9);assert.equal(flags,0)
   if(!available)return null
   const sync={}
   live.add(sync)
   return sync
  },
  clientWaitSync(s:object,flags:number,timeout:number){
   assert.equal(s,live.values().next().value);assert.equal(flags,0);assert.equal(timeout,0)
   status=states.shift()??status
   return status
  },
  flush(){flushes++},
  deleteSync(s:object){assert(live.delete(s));events.push('delete')},
  bindBuffer(type:number,b:object|null){
   assert.equal(type,7);bound=b;events.push(b?'bind':'unbind')
  },
  getBufferSubData(type:number,offset:number,to:Uint8Array){
   assert.equal(bound,read);assert.equal(type,7);assert.equal(offset,0)
   assert.equal(to,bytes);assert(status>=2)
   events.push('read')
   if(fail)throw Error('copy failed')
   to.set([12,34,56,78])
  }
 } as unknown as WebGL2RenderingContext
 return {
  probe,events,bytes,live,
  flushes:()=>flushes,
  submit:(ok=true,now=0,read=true)=>{available=ok;probe.submit(gl,read,now)},
  collect:(state:number|number[]=gl.TIMEOUT_EXPIRED,duration=0,throws=false)=>{
   states=Array.isArray(state)?state.slice():[state];fail=throws
   const samples=[0,duration]
   return probe.collect(gl,read,bytes,()=>samples.shift()!)
  },
  close:()=>probe.dispose(gl)
 }
}

test('a slow probe permits one rest on a later backlog without losing the read or blocking on a fence',()=>{
 const {submit,collect,probe,events,bytes}=feedback()
 submit();assert(collect(2,9))
 assert(!probe.pending)
 submit();submit()
 assert(!collect())
 assert(!probe.deferDraw(162,150,1/90))
 assert(!collect())
 assert(!probe.deferDraw(175,150,1/120))
 assert(probe.deferDraw(182,150,1/60))
 assert(!collect())
 assert(!probe.deferDraw(199,150,1/60))
 assert(probe.pending)
 assert(collect(3))
 assert(!probe.pending)
 assert(!collect())
 assert.deepEqual(events,Array(2).fill(['delete','bind','read','unbind']).flat())
 assert.deepEqual([...bytes],[12,34,56,78])
})

test('a healthy copy, stale pressure, slow display or still never delays the camera',()=>{
 const {submit,collect,probe}=feedback()
 submit();assert(collect(3,7.9))
 submit();collect();collect()
 assert(!probe.deferDraw(200,150,1/60))
 assert(collect(2,8))
 submit();collect();collect()
 for(const dt of [0,1/40,1/30,.15])assert(!probe.deferDraw(200,150,dt))
 assert(!probe.deferDraw(704,650,1/60))
 assert(collect(3))
})

test('a pending read defers only live draws and never blocks the thread or loses the sample',()=>{
 const {submit,collect,probe,events,bytes,flushes}=feedback()
 submit(true,150);submit(true,151)
 assert.equal(flushes(),1)
 assert(!collect())
 assert(!probe.deferNativeDraw(158,0))
 for(const dt of [1/120,1/60,1/40,1/30,.15])assert(probe.deferNativeDraw(166,dt))
 assert(!probe.pressured(166))
 assert(!collect())
 assert(probe.deferNativeDraw(191,.03))
 assert(probe.pressured(191))
 assert(probe.pending)
 assert(collect(3))
 assert(!probe.pending)
 assert(!probe.deferNativeDraw(200,.03))
 assert(!collect())
 assert.deepEqual(events,['delete','bind','read','unbind'])
 assert.deepEqual([...bytes],[12,34,56,78])
})

test('a slow copy spaces probes without gating ordinary frames and normal pace returns',()=>{
 const {submit,collect,probe,flushes}=feedback()
 submit();assert(collect(3,16))
 assert(!probe.pressured(20))
 submit();assert(collect(3,17))
 assert(probe.pressured(100))
 submit(true,105,false)
 assert.equal(flushes(),2)
 assert(!probe.deferNativeDraw(112,.017))
 assert(!probe.pressured(3017))
})

test('a delayed read permits a bounded queue until the oldest frame completes',()=>{
 const q=feedback()
 q.submit();assert(!q.collect())
 assert(q.probe.deferNativeDraw(112,.05))
 assert(q.collect(2))
 for(let i=0;i<2;i++){
  assert(!q.probe.deferNativeDraw(120+i*16,.016))
  q.submit(true,120+i*16,false)
  assert(!q.collect())
 }
 assert.equal(q.live.size,2)
 assert(!q.probe.pending)
 assert(q.probe.deferNativeDraw(168,.016))
 assert(!q.collect([2,0]))
 assert(!q.probe.deferNativeDraw(184,.016))
 assert.equal(q.live.size,1)
 // A new read subsumes every earlier draw and yields a single copy.
 q.submit(true,186)
 assert.equal(q.live.size,1)
 assert(q.collect(3))
 assert.equal(q.live.size,0)
 q.submit(true,1400,false)
 assert.equal(q.live.size,0)
 assert.equal(q.events.filter(e=>e==='read').length,2)
})

test('missing, expired and failed frame fences release the camera even on a stuck driver',()=>{
 const q=feedback()
 q.submit();assert(!q.collect())
 assert(q.probe.deferNativeDraw(145,.15))
 assert(!q.probe.deferNativeDraw(146,.15))
 assert(q.probe.pending)
 assert(q.collect(2))
 q.submit(false,251,false)
 assert(!q.probe.deferNativeDraw(260,.017))
 q.submit(true,304,false);q.submit(true,312,false)
 assert(!q.collect())
 assert(q.probe.deferNativeDraw(407,.07))
 assert(!q.probe.deferNativeDraw(408,.07))
 q.submit(true,409,false)
 assert.equal(q.live.size,2)
 assert(!q.collect(1))
 assert(!q.probe.deferNativeDraw(450,.07))
 assert.equal(q.live.size,0)
 assert.equal(q.events.filter(e=>e==='read').length,1)
 q.submit(true,459,false)
 q.close();q.close()
 assert.equal(q.live.size,0)
})

test('a safety draw renews the fence over the same unread sample without stacking syncs',()=>{
 const {submit,collect,probe,events,flushes}=feedback()
 submit()
 assert(!collect())
 assert(!probe.deferNativeDraw(320,.15))
 submit(true,322,false)
 assert(probe.pending)
 assert.equal(flushes(),2)
 assert.deepEqual(events,['delete'])
 assert(!collect())
 assert(probe.deferNativeDraw(352,.03))
 assert(collect(3))
 assert.deepEqual(events,['delete','delete','bind','read','unbind'])
 assert(!collect(3))
})

test('missing, failed and abandoned visibility fences release once without reading stale bytes',()=>{
 const {submit,collect,probe,close,events}=feedback()
 submit(false);assert(!probe.pending);assert(!collect())
 submit();assert(!collect(1));assert(!probe.pending)
 submit();assert(!collect());close();close()
 assert(!probe.pending);assert(!collect(3))
 assert.deepEqual(events,['delete','delete'])
 submit();assert(collect(2))
})

test('a failed copy leaves the pixel pack target unbound and the next probe can succeed',()=>{
 const {submit,collect,probe,events}=feedback()
 submit();assert.throws(()=>collect(2,8,true),/copy failed/)
 assert(!probe.pending)
 assert.deepEqual(events,['delete','bind','read','unbind'])
 submit();assert(collect(3))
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

test('GPU pressure spaces motion probes without postponing a moving door, resize or idle refresh',()=>{
 const moved=fixed.slice()
 moved[0]=.02
 assert(probeDue(146,false,fixed,moved))
 assert(!probeDue(399,false,fixed,moved,true))
 assert(probeDue(400,false,fixed,moved,true))
 assert(!probeDue(145,true,fixed,fixed,true))
 assert(probeDue(146,true,fixed,fixed,true))
 assert(!probeDue(1339,false,fixed,fixed,true))
 assert(probeDue(1340,false,fixed,fixed,true))
})
