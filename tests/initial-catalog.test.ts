import assert from 'node:assert/strict'
import {test} from 'node:test'
import {building} from '../src/scene/assets.ts'
import {packScene} from '../tools/level/pack-scene.ts'
import {sheets,type Sheet} from '../shared/library.ts'
import {plates,PRINT} from '../shared/plates.ts'
import {finishIndex} from '../shared/finish.ts'
import {STRIDE,LEVEL_VERSION,type LevelIndex} from '../shared/level.ts'
import {encodedBus,sheetID} from '../shared/surface-id.ts'

async function scene(){
 const sample=[sheetID(0),sheetID(sheets.length-1),PRINT,PRINT+plates.length-1]
 const files=Array.from({length:128},(_,i)=>sample[(i>>2)%4])
 const v=new Uint8Array(files.length*STRIDE)
 for(const [i,id] of files.entries()){
  v[i*STRIDE+15]=id
  v[i*STRIDE+30]=encodedBus(id,i&31)
 }
 const manifest='15263456abcc7212'
 const level={nVerts:files.length,nIndices:3,manifest,stride:STRIDE,version:LEVEL_VERSION,
  schema:sheets.join(','),prints:plates.join(',')} as LevelIndex
 const file=await packScene(level,v,new Uint8Array(Uint32Array.of(0,1,2).buffer))
 const corners=Buffer.concat([Buffer.from(manifest,'hex'),Buffer.alloc(files.length*4)])
 const expected=new Set(sample)
 for(const id of sample)expected.add(finishIndex(id))
 for(const name of ['vinyl','screen','glass','rain','grime','pigment','frost','optical','charcoal','swirls','fingerprint','scuff','ventDust','floorWear'] as Sheet[])
  expected.add(sheetID(sheets.indexOf(name)))
 return {file,corners,expected}
}

test('the catalog travels with both binary assets and an unavailable catalog stays optional',async()=>{
 const previous=globalThis.fetch
 try{
  const {file,corners,expected}=await scene()
  for(const available of [true,false]){
   const requests:string[]=[]
   let release!:()=>void
   const gate=new Promise<void>(resolve=>{release=resolve})
   globalThis.fetch=async url=>{
    requests.push(String(url))
    if(url==='/surfaces/manifest.json'){
     if(available)return Response.json({version:1})
     throw Error('Unavailable catalog')
    }
    await gate
    return new Response(url==='/site/corners.lh'?corners:file)
   }
   const pending=building()
   assert.deepEqual(requests,['/site/kestrel.lh','/site/corners.lh','/surfaces/manifest.json'])
   release()
   const bundle=await pending
   assert.deepEqual(bundle.inventory,available?{version:1}:null)
   assert.deepEqual([...bundle.used],[...expected])
  }
 }finally{globalThis.fetch=previous}
})
