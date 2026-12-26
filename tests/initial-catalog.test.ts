import assert from 'node:assert/strict'
import {test} from 'node:test'
import {building,entryImages} from '../src/scene/assets.ts'
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {entryHint,stampImages} from '../tools/stamp-images.ts'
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

test('the production hint lists the exact layers even across the low-byte boundary',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'scene-boot-'))
 const original=globalThis.fetch
 t.after(()=>{globalThis.fetch=original;rmSync(dir,{recursive:true,force:true})})
 const {file,corners,expected}=await scene()
 const catalog=join(dir,'surfaces','manifest.json')
 assert.equal(await entryHint(dir),undefined)
 mkdirSync(join(dir,'site'))
 mkdirSync(join(dir,'surfaces'))
 writeFileSync(join(dir,'site','kestrel.lh'),file)
 const entries=Object.fromEntries([plates[0],plates.at(-1)!].map(name=>[name,{portrait:false,hash:'0'.repeat(64)}]))
 writeFileSync(catalog,JSON.stringify({version:1,columns:6,rows:4,width:640,height:540,gutter:16,entries}))
 const hint=await entryHint(dir)
 assert(hint)
 assert.deepEqual(hint.ids,[...expected])
 stampImages(dir,hint)
 const metadata=JSON.parse(readFileSync(catalog,'utf8'))
 assert.deepEqual(entryImages(metadata)?.used,expected)
 assert.equal(entryImages({...metadata,entries:{}}),undefined)
 let release!:()=>void
 const gate=new Promise<void>(resolve=>{release=resolve})
 const done:string[]=[]
 globalThis.fetch=async url=>{
  if(url==='/surfaces/manifest.json')return Response.json(metadata)
  await gate
  done.push(String(url))
  return new Response(url==='/site/corners.lh'?corners:file)
 }
 const b=await building(undefined,images=>{
  assert.equal(done.length,0)
  done.push('hint')
  assert.deepEqual(images.used,expected)
  assert.equal(images.stage,hint.stage)
  assert.deepEqual(images.inventory,metadata)
  release()
 })
 assert.equal(done[0],'hint')
 assert.deepEqual(b.used,expected)
 assert.equal(b.level.manifest,hint.stage)
 // A repeated stamp without a verified hint must clear the old marker.
 stampImages(dir)
 assert(!('entry' in JSON.parse(readFileSync(catalog,'utf8'))))
})

test('old, malformed or duplicated image hints never start the optional queue',()=>{
 const stage='15263456abcc7212'
 const index={version:1,columns:6,rows:4,width:640,height:540,gutter:16,entries:{}}
 assert.equal(entryImages({...index,entry:{stage,ids:[1]}})?.stage,stage)
 for(const ids of [undefined,[],{},[1,1],[-1],[0],[112],[PRINT],[3.5],[2047],[2048],['1'],Array(2049).fill(1)])
  assert.equal(entryImages({...index,entry:{stage,ids}}),undefined)
 for(const value of [null,{},'missing',{entry:{stage:'old',ids:[1]}}])
  assert.equal(entryImages(value),undefined)
})
