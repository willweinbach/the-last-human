import assert from 'node:assert/strict'
import test from 'node:test'
import {building} from '../src/scene/assets.ts'
import {packScene} from '../tools/level/pack-scene.ts'
import {sheets} from '../shared/library.ts'
import {plates} from '../shared/plates.ts'
import {STRIDE,LEVEL_VERSION,WINDOW,SKY,type LevelIndex} from '../shared/level.ts'
import {encodedBus,sheetID} from '../shared/surface-id.ts'

test('the weather face wraps continuously across cuts and leaves all other bytes intact',async()=>{
 const dry=sheetID(sheets.indexOf('glass'))
 const sites=[[-21.0254,1.24,4.65],[21.0254,3.1,5.77],[-1.48,1.83,-24.0254],[7.48,2.43,22.2254]]
 const layers=[WINDOW,dry,SKY,sheetID(0)]
 const nVerts=sites.length*layers.length*4
 const raw=Buffer.alloc(nVerts*STRIDE)
 for(let i=0;i<nVerts;i++){
  const k=i*STRIDE,id=layers[(i>>2)%layers.length]
  sites[i>>4].forEach((n,j)=>raw.writeFloatLE(n,k+4*j))
  raw[k+15]=id
  raw[k+30]=encodedBus(id,i&31)
  raw.writeUInt16LE(i&1?65535:0,k+16)
  raw.writeUInt16LE(i&2?65535:0,k+18)
 }
 const manifest='15263456abcc7212'
 const level={nVerts,nIndices:3,manifest,stride:STRIDE,version:LEVEL_VERSION,
  schema:sheets.join(','),prints:plates.join(',')} as LevelIndex
 const file=await packScene(level,raw,new Uint8Array(Uint32Array.of(0,1,2).buffer))
 const corners=Buffer.concat([Buffer.from(manifest,'hex'),Buffer.alloc(nVerts*4)])
 const previous=globalThis.fetch
 try{
  globalThis.fetch=async url=>url==='/surfaces/manifest.json'?Response.json(null):
   new Response(url==='/site/corners.lh'?corners:file)
  const {vertices}=await building()
  const live=Buffer.from(vertices)
  for(let i=0;i<nVerts;i+=16){
   const k=i*STRIDE,x=raw.readFloatLE(k)+raw.readFloatLE(k+8),y=-raw.readFloatLE(k+4)
   const a=Math.sin(2.8*(x+.25*y)),b=Math.sin(5.5*(y-.25*x))
   const phase=[-.0045*a+.009*b,.032*a+.004*b]
   for(const axis of [0,1]){
    const p=k+16+axis*2,start=live.readUInt16LE(p)
    for(let corner=0;corner<4;corner++){
     const j=p+corner*STRIDE,stored=live.readUInt16LE(j)
     assert.equal(stored-start,corner&(1<<axis)?60000:0)
     const uv=stored/65535*1.09225+.955
     const expected=1+raw.readUInt16LE(j)/65535+phase[axis]
     assert.ok(Math.abs(uv-expected)*[3840,2160][axis]<.033)
     live.writeUInt16LE(raw.readUInt16LE(j),j)
    }
   }
  }
  assert.deepEqual(live,raw)
 }finally{globalThis.fetch=previous}
})
