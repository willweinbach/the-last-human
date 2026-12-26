import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PageThread,type PageJob,type PageResult} from '../src/scene/page-thread.ts'
import {pageReader} from '../src/scene/page-worker.ts'
import {pageW,pageH} from '../src/scene/paging.ts'

async function mock(name:string,value:unknown,run:()=>Promise<void>){
 const old=Object.getOwnPropertyDescriptor(globalThis,name)
 Object.defineProperty(globalThis,name,{configurable:true,value})
 try{await run()}
 finally{
  if(old)Object.defineProperty(globalThis,name,old)
  else Reflect.deleteProperty(globalThis,name)
 }
}
const body=()=>{
 const raw=new ArrayBuffer(128)
 new DataView(raw).setUint32(0,52,true)
 return raw
}
const pic=(closed:number[],id:number)=>({width:pageW,height:pageH,close:()=>closed.push(id)}) as ImageBitmap
class Port{
 static last:Port
 onmessage?: (event:{data:PageResult|{unsupported:true}})=>void
 onerror?:(event:{preventDefault:()=>void})=>void
 onmessageerror?:()=>void
 sent:PageJob[]=[]
 ended=0
 constructor(){Port.last=this}
 postMessage(job:PageJob){this.sent.push(job)}
 terminate(){this.ended++}
}
test('out-of-order image pairs, raw fallback and real errors stay associated with their tile',()=>mock('Worker',Port,async()=>{
 const t=new PageThread(),p=Port.last
 const [a,b,c]=[1,2,3].map(i=>t.read(i,'/test/'+i))
 assert.deepEqual(p.sent.map(q=>q.id),[1,2,3])
 const closed:number[]=[]
 const first={id:1,color:pic(closed,1),finish:pic(closed,2),bytes:128}
 const third={id:3,raw:body()}
 p.onmessage!({data:third})
 p.onmessage!({data:first})
 p.onmessage!({data:{id:2,unavailable:true}})
 assert.equal(await a,first)
 assert.deepEqual(await b,{id:2,unavailable:true})
 assert.equal(await c,third)
 assert.equal(t.decoded,1)
 assert.equal(t.buffers,1)
 assert.deepEqual(closed,[])
 t.dispose()
 assert.equal(p.ended,1)
}))
test('failed worker setup, worker errors and disposal return pending work and close late planes',async()=>{
 await mock('Worker',class{constructor(){throw Error('Unavailable')}},async()=>{
  assert.equal(new PageThread().read(1,'/test'),undefined)
 })
 for(const mode of ['error','message','dispose','send','transfer'])await mock('Worker',Port,async()=>{
  const t=new PageThread(),p=Port.last,late=p.onmessage!
  const a=t.read(1,'/one')
  if(mode==='send')p.postMessage=()=>{throw Error('No port')}
  const b=t.read(2,'/two')
  if(mode==='error')p.onerror!({preventDefault(){}})
  if(mode==='message')p.onmessageerror!()
  if(mode==='transfer')p.onmessage!({data:{unsupported:true}})
  if(mode==='dispose')t.dispose()
  assert.deepEqual(await Promise.all([a,b]),[undefined,undefined])
  assert.equal(t.read(3,'/next'),undefined)
  const closed:number[]=[]
  late({data:{id:1,color:pic(closed,1),finish:pic(closed,2),bytes:128}})
  assert.deepEqual(closed,[1,2])
  t.dispose()
  assert.equal(p.ended,1)
 })
})
test('worker transfers the paired native planes once and reports missing files without refetching',async()=>{
 const raw=body(),closed:number[]=[],requests:string[]=[],sent:PageResult[]=[]
 await mock('fetch',async(url:string)=>{requests.push(url);return {ok:url!=='/missing',arrayBuffer:async()=>raw}},()=>
  mock('createImageBitmap',async(blob:Blob)=>pic(closed,blob.size),async()=>{
   const read=pageReader((value,transfer)=>{
    if('color' in value)assert.deepEqual(transfer,[value.color,value.finish])
    sent.push(value)
   })
   await read({id:1,url:'/test'})
   await read({id:2,url:'/missing'})
  }))
 assert.deepEqual(requests,['/test','/missing'])
 const first=sent[0]
 assert('color' in first)
 assert.equal(first.bytes,128)
 assert.deepEqual(closed,[])
 first.color.close();first.finish.close()
 assert.deepEqual(closed,[52,72])
 assert.deepEqual(sent[1],{id:2,unavailable:true})
})
test('unsupported bitmap transfer closes both planes and retains the original response',async()=>{
 let attempts=0
 const closed:number[]=[],sent:PageResult[]=[]
 await mock('fetch',async()=>({ok:true,arrayBuffer:async()=>body()}),()=>
  mock('createImageBitmap',async(blob:Blob)=>pic(closed,blob.size),async()=>{
   const read=pageReader((value,transfer)=>{
    if('color' in value){attempts++;throw Error('No bitmap transfer')}
    assert('raw' in value)
    assert.deepEqual(transfer,[value.raw])
    sent.push(value)
   })
   for(const id of [17,18])await read({id,url:'/test'})
  }))
 assert.equal(attempts,1)
 assert.deepEqual(closed,[52,72])
 assert.deepEqual(sent,[{id:17,raw:body()},{id:18,raw:body()}])
})

test('an unavailable worker fetch API triggers fallback instead of marking a tile missing',()=>mock('fetch',undefined,async()=>{
 const read=pageReader(()=>assert.fail('worker cannot fetch'))
 await assert.rejects(read({id:1,url:'/test'}),/Worker fetch unavailable/)
}))

test('a worker transport failure falls back instead of losing detail for the whole shift',()=>mock('fetch',async()=>{
 throw TypeError('Network error in worker')
},async()=>{
 const read=pageReader(()=>assert.fail('a transport failure is not a missing tile'))
 await assert.rejects(read({id:2,url:'/test'}),/Network error/)
}))

test('silent jobs release the queue and completed jobs leave no watchdog',t=>mock('Worker',Port,async()=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const worker=new PageThread(),p=Port.last,late=p.onmessage!
 const first=worker.read(1,'/one')
 t.mock.timers.tick(5000)
 p.onmessage!({data:{id:1,raw:body()}})
 assert(await first)
 const jobs=[worker.read(2,'/two'),worker.read(3,'/three')]
 t.mock.timers.tick(9999)
 assert.equal(p.ended,0)
 t.mock.timers.tick(1)
 assert.deepEqual(await Promise.all(jobs),[undefined,undefined])
 const closed:number[]=[]
 late({data:{id:2,color:pic(closed,1),finish:pic(closed,2),bytes:128}})
 assert.deepEqual(closed,[1,2])
 assert.equal(p.ended,1)
}))

test('only transient HTTP failures without a server backoff qualify for recovery',async()=>{
 for(const status of [404,408,429,500,502,503,504])for(const backoff of [false,true]){
  const headers=backoff?{'Retry-After':'30'}:undefined
  await mock('fetch',async()=>new Response(null,{status,headers}),async()=>{
   const read=pageReader(value=>assert.deepEqual(value,
    status!==404&&status!==429&&!backoff?{id:1,unavailable:true,temporary:true}:{id:1,unavailable:true}))
   await read({id:1,url:'/test'})
  })
 }
})
