import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openScene,prepareScene,startEarly,type SceneMessage} from '../src/scene/open-scene.ts'
import {readScene} from '../src/scene/stream.ts'
import {packScene} from '../tools/level/pack-scene.ts'
import {LEVEL_VERSION,STRIDE,type LevelIndex} from '../shared/level.ts'
import {sheetID} from '../shared/surface-id.ts'
import {sheets} from '../shared/library.ts'
import {plates} from '../shared/plates.ts'
import {surfaceTransfers,type Bundle} from '../src/scene/assets.ts'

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
  postMessage(){}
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

test('the early image queue drains before a replacement read',async t=>{
 const payload=await scene()
 const prior=Object.getOwnPropertyDescriptor(globalThis,'Worker'),initial=globalThis.fetch
 t.after(()=>{
  globalThis.fetch=initial
  if(prior)Object.defineProperty(globalThis,'Worker',prior)
  else Reflect.deleteProperty(globalThis,'Worker')
 })
 let active:Controlled
 class Controlled {
  postMessage(){}
  constructor(){active=this}
  onmessage?:((event:{data:SceneMessage})=>void)
  onmessageerror?:()=>void
  send(data:SceneMessage){this.onmessage?.({data})}
  terminate(){}
 }
 Object.defineProperty(globalThis,'Worker',{configurable:true,value:Controlled})
 const images={stage:manifest,used:new Set([sheetID(0)]),inventory:{version:1}}
 const bundle={used:images.used,inventory:images.inventory,level:{manifest}} as Bundle
 const events:string[]=[]
 globalThis.fetch=async url=>{
  if(url==='/site/kestrel.lh'){events.push('read');return new Response(new Uint8Array(payload))}
  if(url==='/site/corners.lh')return new Response(new Uint8Array(Buffer.concat([Buffer.from(manifest,'hex'),Buffer.alloc(12)])))
  if(url==='/surfaces/manifest.json')return Response.json({version:2})
  throw Error('Unexpected request')
 }
 const progress:number[]=[]
 const verified:Bundle[]=[]
 async function begin(mode:'ok'|'wait'|'fail',cached?:Bundle,early=true){
  progress.length=0
  verified.length=0
  return prepareScene(v=>progress.push(v),cached,early,async(source,controller,report)=>{
   const proposed='stage' in source
   assert.equal(!!source.fullRate,proposed)
   events.push(proposed?'start':'fresh')
   report(.28,'Pictures')
   report(.57,'Pictures')
   if(proposed&&mode==='wait')await new Promise<never>((_,reject)=>{
    controller.signal.addEventListener('abort',()=>reject(Error('Aborted')))
   })
   if(proposed&&mode==='fail')throw Error('Missing image')
   if(proposed)await source.fullRate
   return proposed?'first':'current'
  },stale=>events.push(stale?'discard '+stale:'cancel'),b=>verified.push(b))
 }
 const ok=begin('ok')
 assert.deepEqual(events,[])
 active!.send({fraction:.1})
 active!.send({images});active!.send({images})
 active!.send({fraction:.7})
 assert.deepEqual(events,['start'])
 assert.deepEqual(verified,[])
 active!.send({bundle})
 assert.equal((await ok)[1],'first')
 assert.deepEqual(verified,[bundle])
 assert(progress.length>=4&&progress.every((v,i)=>!i||v>progress[i-1]))
 for(const [wrong,mode] of [
  [{...images,stage:'aaaaaaaaaaaaaaaa'},'wait'],
  [{...images,used:new Set([sheetID(0),sheetID(1)])},'ok'],
  [{...images,used:new Set([sheetID(1)])},'fail']
 ] as const){
  events.length=0
  const stale=begin(mode)
  active!.send({images:wrong})
  active!.send({bundle})
  assert.equal((await stale)[1],'current')
  assert.deepEqual(verified,[bundle])
  assert.deepEqual(events,['start',mode==='ok'?'discard first':'cancel','fresh'])
  assert(progress.every((v,i)=>!i||v>progress[i-1]))
 }
 events.length=0
 const film=begin('ok',undefined,false)
 active!.send({images})
 assert.deepEqual(events,[])
 active!.send({bundle})
 assert.equal((await film)[1],'current')
 assert.deepEqual(events,['fresh'])
 events.length=0
 const old=begin('ok')
 active!.send({bundle})
 assert.equal((await old)[1],'current')
 assert.deepEqual(events,['fresh'])
 for(const mode of ['ok','wait'] as const){
  events.length=0
  const replaced=begin(mode)
  active!.send({images});active!.onmessageerror?.()
  assert.equal((await replaced)[1],'current')
  assert.deepEqual(events,['start',mode==='ok'?'discard first':'cancel','read','fresh'])
 }
 events.length=0
 const failed=begin('fail')
 active!.send({images})
 await new Promise<void>(resolve=>setImmediate(resolve))
 active!.send({bundle})
 await assert.rejects(failed,/Missing image/)
 assert.deepEqual(events,['start','cancel'])
 events.length=0
 const broken=begin('wait')
 active!.send({images});active!.send({error:'Invalid index'})
 await assert.rejects(broken,/Invalid index/)
 assert.deepEqual(verified,[])
 assert.deepEqual(events,['start','cancel'])
 events.length=0
 await begin('ok',bundle)
 assert.deepEqual(verified,[bundle])
 assert.deepEqual(events,['fresh'])
})

test('overlap is reserved for visible direct entry with sufficient hardware and link budget',()=>{
 const device=(caps:object)=>caps as Navigator
 assert(startEarly(true,false,device({})))
 assert(startEarly(true,false,device({deviceMemory:8,connection:{effectiveType:'4g'}})))
 assert(!startEarly(false,false,device({})))
 assert(!startEarly(true,true,device({})))
 assert(!startEarly(true,false,device({deviceMemory:4})))
 assert(!startEarly(true,false,device({connection:{saveData:true}})))
 for(const effectiveType of ['slow-2g','2g','3g'])
  assert(!startEarly(true,false,device({connection:{effectiveType}})))
})

test('only capable early loads overlap a second batch of compressed images',()=>{
 const normal={used:new Set<number>()}
 const early={...normal,fullRate:Promise.resolve()}
 for(const tier of ['standard','high'] as const){
  assert.equal(surfaceTransfers(tier,early,6),24)
  assert.equal(surfaceTransfers(tier,early,4),12)
  assert.equal(surfaceTransfers(tier,early,NaN),12)
  assert.equal(surfaceTransfers(tier,normal,16),12)
 }
 assert.equal(surfaceTransfers('compact',early,10),12)
})
