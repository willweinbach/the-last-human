import {test} from 'node:test'
import assert from 'node:assert/strict'
import {firstFrame,prepareUnderFilm,readyForRehearsal,type SceneSetup} from '../src/scene/first-frame.ts'
import {faceCheck} from '../src/scene/gpu.ts'
import {STRIDE} from '../shared/level.ts'

for(const stop of [0,1,2,3])test('film controls can interrupt late scene setup after '+stop+' jobs',async()=>{
 const mesh={},records={}
 const events:string[]=[]
 let pauses=0
 const setup:SceneSetup<object,object>={check:()=>{events.push('check');return true}}
 await prepareUnderFilm(setup,()=>pauses<stop,
  ()=>{events.push('mesh');return mesh},()=>{events.push('records');return records},
  async()=>{events.push('yield');pauses++})
 assert.deepEqual(events,['mesh','yield','check','yield','records','yield'].slice(0,stop*2))
 assert.equal(setup.geo,stop?mesh:undefined)
 assert.equal(setup.records,stop===3?records:undefined)
})

for(const valid of [true,false])test('film setup reuses the uploaded mesh and retains a '+(valid?'valid':'rejected')+' material check',async()=>{
 const vertices=new Uint8Array(6*STRIDE)
 const check=faceCheck(vertices,new Uint32Array([0,1,2,3,4,5]))
 if(!valid)vertices[4*STRIDE+24]=1
 assert(!check(1))
 const mesh={},records={}
 const setup:SceneSetup<object,object>={geo:mesh,check}
 let pauses=0
 await prepareUnderFilm(setup,()=>true,()=>assert.fail('duplicate upload'),()=>records,async()=>{pauses++})
 assert.equal(pauses,2)
 assert.equal(setup.geo,mesh)
 assert.equal(setup.records,records)
 assert.equal(check(),valid)
 await prepareUnderFilm(setup,()=>true,()=>assert.fail(),()=>assert.fail(),async()=>assert.fail())
})

test('film setup keeps the staged mesh available to cleanup on failure without a packed shader',async()=>{
 const mesh={}
 const setup:SceneSetup<object,object>={}
 let pauses=0
 await assert.rejects(prepareUnderFilm(setup,()=>true,()=>mesh,()=>{throw Error('lost context')},
  async()=>{pauses++}),/lost context/)
 assert.equal(pauses,1)
 assert.equal(setup.geo,mesh)
 assert.equal(setup.records,undefined)
})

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
