import assert from 'node:assert/strict'
import {test} from 'node:test'
import {LEVEL_VERSION,STRIDE,DISPLAY,type LevelIndex} from '../shared/level.ts'
import {sheets} from '../shared/library.ts'
import {plates} from '../shared/plates.ts'
import {markEntry,pendingEntry} from '../src/play/checkpoint.ts'
import {openScene} from '../src/scene/open-scene.ts'
import {phoneAsset,readPhonePack} from '../src/scene/phone-pack.ts'
import {planVisibility} from '../src/scene/visibility.ts'
import {fullLimit,smallScene} from '../src/scene/webgpu/device.ts'
import {Raster} from '../src/scene/software-raster.ts'
import {packScene} from '../tools/level/pack-scene.ts'
import {phoneArchive,phoneMesh} from '../tools/level/phone.ts'

test('choose the bounded edition before loading on touch, low memory or a limited adapter',()=>{
  assert(smallScene('compact',false))
  assert(smallScene('high',true,8))
  assert(smallScene('standard',false,4))
  assert(smallScene('high',false,undefined,fullLimit-1))
  assert(!smallScene('high',false,8,fullLimit))
  assert(!smallScene('high',false))
})

test('the interrupted intro marker is local, time-limited and never restores a different incident',t=>{
  const saved=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage')
  t.after(()=>{
    if(saved)Object.defineProperty(globalThis,'sessionStorage',saved)
    else Reflect.deleteProperty(globalThis,'sessionStorage')
  })
  const values=new Map<string,string>()
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    getItem:(k:string)=>values.get(k),setItem:(k:string,v:string)=>values.set(k,v),removeItem:(k:string)=>values.delete(k)
  }})
  let time=1000
  t.mock.method(Date,'now',()=>time)
  for(const intro of ['briefing','skipped','watched'] as const) {
    markEntry(0,intro)
    assert.deepEqual(pendingEntry(),{seed:0,intro})
    assert.deepEqual(pendingEntry(0),{seed:0,intro})
    assert.equal(pendingEntry(1),undefined)
    assert.deepEqual(JSON.parse([...values.values()][0]),{seed:0,intro,at:1000})
  }
  time=301000
  assert.equal(pendingEntry(),undefined)
  time=999
  assert.equal(pendingEntry(),undefined)
  markEntry()
  assert.equal(values.size,0)
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,get(){throw Error('denied')}})
  assert.doesNotThrow(()=>markEntry(1,'watched'))
  assert.equal(pendingEntry(),undefined)
})

function stage(n:number) {
  return {version:LEVEL_VERSION,stride:STRIDE,nVerts:n,nIndices:n,manifest:'0123456789abcdef',
    schema:sheets.join(','),prints:plates.join(','),actors:[],lamps:[],solids:[],batches:[]} as unknown as LevelIndex
}

test('a phone decoder fallback reads a single bounded archive and never asks for desktop assets',async t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'Worker')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'Worker',original)
    else Reflect.deleteProperty(globalThis,'Worker')
  })
  Object.defineProperty(globalThis,'Worker',{configurable:true,value:undefined})
  const level=stage(3)
  const data=new Uint8Array(STRIDE*3)
  for(let n=0;n<3;n++)data[STRIDE*n+15]=1
  const file=await packScene(level,data,new Uint8Array(Uint32Array.of(0,1,2).buffer),true)
  const light=Buffer.concat([Buffer.from(level.manifest,'hex'),Buffer.alloc(12)])
  const archive=new Uint8Array(phoneArchive(new Map<string,Uint8Array>([
    ['/site/kestrel.lh',file],['/site/corners.lh',light],['/site/lettering.webp',Uint8Array.of(1,2,3)]
  ])))
  const calls:string[]=[]
  t.mock.method(globalThis,'fetch',async (path:string)=>{
    calls.push(path)
    if(path==='/assets/phone.bin')return new Response(archive)
    if(path==='/surfaces/manifest.json')return Response.json({})
    throw Error('Unexpected asset')
  })
  const scene=await openScene(()=>{},undefined,'/assets/phone.bin',true)
  assert.deepEqual(calls,['/assets/phone.bin','/surfaces/manifest.json'])
  assert.equal(scene.level.manifest,level.manifest)
  const lettering=phoneAsset(scene.phone!,'/site/lettering.webp')
  assert.equal(lettering.type,'image/webp')
  assert.equal(lettering.size,3)
  assert.throws(()=>phoneAsset(scene.phone!,'/missing'))
  for(const payload of [archive.slice(0,3),archive.slice(0,-1),Uint8Array.from([...archive,0])])
    await assert.rejects(readPhonePack(new Blob([payload])))
  archive[0]^=1
  await assert.rejects(openScene(()=>{},undefined,'/assets/phone.bin',true),/Unrecognized/)
  assert.equal(calls.length,3)
})

test('the compact mesh preserves lit faces, moving parts, their corner samples and original collision data',async()=>{
  const level=stage(90)
  const vertices=new Uint8Array(level.nVerts*STRIDE)
  const positions=new Float32Array(vertices.buffer)
  const indices=Uint32Array.from({length:level.nVerts},(_,i)=>i)
  const corners=Uint8Array.from({length:level.nVerts*4},(_,i)=>i)
  level.batches=[
    {room:'ops',bounds:[[0,0,0],[2,2,2]],first:0,count:87,start:0,vertices:87,mode:'surface'},
    {room:'ops',bounds:[[0,0,0],[2,2,2]],first:87,count:3,start:87,vertices:3,mode:'surface',actor:0}
  ] as LevelIndex['batches']
  for(let i=0;i<level.nVerts;i++){
    positions[i*8]=(i/3|0)*.04+(i%3===1?.002:0)
    positions[i*8+1]=i%3===2?.002:0
    vertices[i*STRIDE+15]=i<3?DISPLAY:1
    if(i>=3&&i<6)vertices[i*STRIDE+30]=5
  }
  const out=await phoneMesh({level,vertices,indices,corners})
  assert.equal(out.level.solids,level.solids)
  assert.equal(out.level.actors,level.actors)
  assert.equal(out.level.batches[1].actor,0)
  assert.equal(out.level.batches[1].count,3)
  const seen=new Set<number>()
  for(let i=0;i<out.level.nVerts;i++)seen.add(out.corners[i*4])
  for(const i of [0,1,2,3,4,5,87,88,89])assert(seen.has((i*4)&255))
  assert.equal(planVisibility(out,false).pages,undefined)
})

test('the software path clips the near plane and occludes a farther surface',()=>{
  const image={width:16,height:16,data:new Uint8ClampedArray(16*16*4)} as ImageData
  const r=new Raster(image)
  const a={x:-1,y:-1,w:1,u:0,v:0},b={...a,x:1},c={...a,x:0,y:1}
  r.clear()
  r.red=199
  r.triangle(a,b,c)
  r.red=12
  r.triangle({...a,w:2},{...b,w:2},{...c,w:2})
  assert.equal(image.data[(8*16+8)*4],199)
  r.triangle({...a,w:-1},b,c)
  assert(image.data.some((v,i)=>i%4===0&&v===12))
})
