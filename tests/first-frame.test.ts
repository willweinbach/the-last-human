import {test} from 'node:test'
import assert from 'node:assert/strict'
import {firstFrame,readyForRehearsal} from '../src/scene/first-frame.ts'

test('the facility draws at most three times per second under the final three seconds of film',()=>{
 const draws:number[]=[]
 for(let at=0;at<75000;at+=10){
  if(readyForRehearsal(75-at/1000,at,draws.at(-1)??-Infinity))draws.push(at)
 }
 assert.deepEqual(draws,[72000,72350,72700,73050,73400,73750,74100,74450,74800])
 assert.equal(readyForRehearsal(NaN,0,-Infinity),false)
 assert.equal(readyForRehearsal(-1,0,-Infinity),false)
})

function fake(status:number[],stopAfter=Infinity,missing=false){
 let polls=0,yields=0,flushed=0,released=0
 const sync={}
 const gl={
  SYNC_GPU_COMMANDS_COMPLETE:7,ALREADY_SIGNALED:1,CONDITION_SATISFIED:2,WAIT_FAILED:3,TIMEOUT_EXPIRED:4,
  fenceSync:(a:number,b:number)=>{assert.equal(a,7);assert.equal(b,0);return missing?null:sync},
  flush(){flushed++},
  isContextLost:()=>false,
  clientWaitSync(obj:object,a:number,b:number){
   assert.equal(obj,sync);assert.equal(a,0);assert.equal(b,0)
   return status[polls++]??4
  },
  deleteSync(obj:object){assert.equal(obj,sync);released++}
 } as unknown as WebGL2RenderingContext
 return firstFrame(gl,()=>polls<stopAfter,async()=>{yields++}).then(()=>[polls,yields,flushed,released])
}
test('a queued first frame yields while the driver finishes, with a zero blocking timeout',async()=>{
 assert.deepEqual(await fake([4,4,4,2]),[4,3,1,1])
 assert.deepEqual(await fake([1]),[1,0,1,1])
})
test('an abandoned scene or unavailable fence cannot strand a player in loading',async()=>{
 assert.deepEqual(await fake([],2),[2,2,1,1])
 assert.deepEqual(await fake([3]),[1,0,1,1])
 assert.deepEqual(await fake([],1,true),[0,0,0,0])
 assert.deepEqual(await fake([]),[300,300,1,1])
})
