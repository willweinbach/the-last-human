import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openScene,type SceneMessage} from '../src/scene/open-scene.ts'
import {readScene} from '../src/scene/stream.ts'
import {packScene} from '../tools/level/pack-scene.ts'
import {LEVEL_VERSION,STRIDE,type LevelIndex} from '../shared/level.ts'
import {sheetID} from '../shared/surface-id.ts'
import {sheets} from '../shared/library.ts'
import {plates} from '../shared/plates.ts'
import type {Bundle} from '../src/scene/assets.ts'

const manifest='0123456789abcdef'
async function scene(){
 const stage={version:LEVEL_VERSION,stride:STRIDE,nVerts:3,nIndices:3,manifest,
  schema:sheets.join(','),prints:plates.join(',')} as LevelIndex
 const v=new Uint8Array(STRIDE*3)
 for(let row=0;row<3;row++)v[row*STRIDE+15]=sheetID(0)
 return packScene(stage,v,new Uint8Array(Uint32Array.of(0,1,2).buffer))
}

test('the facility decoder reports monotone progress through the complete index',async()=>{
 const progress:number[]=[]
 await readScene(new Response(new Uint8Array(await scene())),v=>progress.push(v))
 assert(progress.length>=2)
 assert(progress.every((v,i)=>v>0&&(!i||v>progress[i-1])))
 assert.equal(progress.at(-1),1)
})

type Outcome='ok'|'error'|'unsupported'|'noWorker'|'launchFailed'|'transferFailed'
async function read(mode:Outcome){
 const payload=await scene()
 const prior=Object.getOwnPropertyDescriptor(globalThis,'Worker')
 const initial=globalThis.fetch
 const progress:number[]=[],calls:string[]=[]
 let closed=0
 class Simulated {
  onmessage:((event:{data:SceneMessage})=>void)|null=null
  onmessageerror:(()=>void)|null=null
  onerror:((e:{preventDefault:()=>void})=>void)|null=null
  terminate(){closed++}
  constructor(){
   if(mode==='noWorker')throw Error('Unavailable')
   queueMicrotask(()=>{
    if(mode==='unsupported')this.onmessage?.({data:{unsupported:true}})
    else if(mode==='launchFailed')this.onerror?.({preventDefault(){}})
    else if(mode==='transferFailed')this.onmessageerror?.()
    else if(mode==='error')this.onmessage?.({data:{error:'Incomplete scene'}})
    else {
     for(const fraction of [.1,.11,.3,.3,.79,1])this.onmessage?.({data:{fraction}})
     this.onmessage?.({data:{bundle:{level:{manifest}} as Bundle}})
    }
   })
  }
 }
 try{
  Object.defineProperty(globalThis,'Worker',{configurable:true,value:Simulated})
  globalThis.fetch=async url=>{
   calls.push(String(url))
   if(url==='/site/kestrel.lh')return new Response(new Uint8Array(payload))
   if(url==='/site/corners.lh')return new Response(new Uint8Array(Buffer.concat([Buffer.from(manifest,'hex'),Buffer.alloc(12)])))
   if(url==='/surfaces/manifest.json')return Response.json({version:1})
   throw Error('Unexpected request')
  }
  const result=openScene(n=>progress.push(n))
  if(mode==='error')await assert.rejects(result,/Incomplete scene/)
  else assert.equal((await result).level.manifest,manifest)
  return {calls,closed,progress}
 }finally{
  globalThis.fetch=initial
  if(prior)Object.defineProperty(globalThis,'Worker',prior)
  else Reflect.deleteProperty(globalThis,'Worker')
 }
}

test('one decoder serves progress, transfers ownership and closes on either result',async()=>{
 assert.deepEqual(await read('ok'),{calls:[],closed:1,progress:[.05,.07,.11,.14]})
 assert.deepEqual(await read('error'),{calls:[],closed:1,progress:[]})
})
test('a browser without a working module worker still takes the complete local path',async()=>{
 for(const mode of ['unsupported','noWorker','launchFailed','transferFailed'] as const){
  const {calls,closed,progress}=await read(mode)
  assert.equal(closed,mode==='noWorker'?0:1)
  assert.deepEqual(calls,['/site/kestrel.lh','/site/corners.lh','/surfaces/manifest.json'])
  assert.equal(progress.at(-1),.14)
 }
})
