import test from 'node:test'
import assert from 'node:assert/strict'
import {decodePage,pageH,pageW} from '../src/scene/paging.ts'

async function withBitmaps(factory:(blob:Blob)=>Promise<ImageBitmap>,check:(data:ArrayBuffer)=>Promise<void>){
 const previous=Object.getOwnPropertyDescriptor(globalThis,'createImageBitmap')
 Object.defineProperty(globalThis,'createImageBitmap',{value:factory,configurable:true})
 const packed=new ArrayBuffer(128)
 new DataView(packed).setUint32(0,52,true)
 try{await check(packed)}
 finally{
  if(previous)Object.defineProperty(globalThis,'createImageBitmap',previous)
  else Reflect.deleteProperty(globalThis,'createImageBitmap')
 }
}
function bitmap(id:number,closed:number[],width=pageW){
 return {width,height:pageH,close:()=>closed.push(id)} as ImageBitmap
}
test('native color and detail begin together and keep their order when relief finishes first',async()=>{
 const closed:number[]=[],started:number[]=[]
 let release=()=>{}
 const gate=new Promise<void>(r=>release=r)
 const rgb=bitmap(52,closed),detail=bitmap(72,closed)
 await withBitmaps(async blob=>{
  started.push(blob.size)
  if(blob.size===52){await gate;return rgb}
  return detail
 },async data=>{
  const work=decodePage(data)
  try{assert.deepEqual(started,[52,72])}finally{release()}
  const pair=await work
  assert.equal(pair.color,rgb);assert.equal(pair.finish,detail)
  assert.deepEqual(closed,[])
  pair.color.close();pair.finish.close()
  assert.deepEqual(closed,[52,72])
 })
})
test('canceling one queued plane closes its decoded sibling',async()=>{
 const closed:number[]=[]
 let permits=0
 await withBitmaps(async b=>bitmap(b.size,closed),async data=>{
  await assert.rejects(decodePage(data,async run=>{
   if(++permits===2)throw Error('Canceled')
   return run()
  }),/Canceled/)
 })
 assert.deepEqual(closed,[52])
})
test('a failed or incorrectly sized native plane releases every decoded bitmap',async()=>{
 for(const bad of [52,72]){
  const closed:number[]=[]
  await withBitmaps(async blob=>{
   if(blob.size===bad)throw Error('No image')
   await Promise.resolve()
   return bitmap(blob.size,closed)
  },async data=>{
   await assert.rejects(decodePage(data),/No image/)
   assert.deepEqual(closed,[124-bad])
  })
 }
 const closed:number[]=[]
 await withBitmaps(async b=>bitmap(b.size,closed,b.size===72?pageW+1:pageW),async data=>{
  await assert.rejects(decodePage(data),/Wrong page size/)
  assert.deepEqual(closed,[52,72])
 })
})
