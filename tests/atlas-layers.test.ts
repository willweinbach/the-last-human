import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {atlasLayout,atlasShader,uploadAtlas,type AtlasLayout} from '../src/scene/atlas-layers.ts'
import type {GL} from '../src/scene/assets.ts'

const light=atlasLayout(4096,8064,4096,false)!
const field=atlasLayout(3200,4160,4096,true)!
const raw=readFileSync(new URL('../src/scene/site.frag',import.meta.url),'utf8')

test('only the oversized lighting samplers use arrays on a 4096 device',()=>{
 assert.equal(atlasLayout(4096,8064,8192,false),undefined)
 assert.equal(atlasLayout(3200,4160,8192,true),undefined)
 assert.equal(atlasLayout(2048,4032,4096,false),undefined)
 assert.equal(atlasShader(raw,{}),raw)
 const compact=atlasShader(raw,{field})
 assert.match(compact,/uniform sampler2D uIrradiance;/)
 assert.match(compact,/uniform sampler2DArray uField;/)
 const high=atlasShader(raw,{light,field})
 assert.match(high,/uniform sampler2DArray uIrradiance;/)
 assert.match(high,/ivec2\(4096,8064\)/)
 assert.equal(high.match(/ivec2\(3200,4160\)/g)?.length,4)
 assert.match(high,/ir=sampleuIrradiance\(irradianceCoord\)/)
 assert.match(high,/sampleuFieldLod\(uv,level\)\.rgb/)
 // The interior floor, exterior contact and rain all depend on alpha.
 for(const name of ['uv','rain','receiver'])
  assert.ok(high.includes('sampleuFieldGrad('+name+',dFdx('+name+'),dFdy('+name+')).a'))
 assert.throws(()=>atlasLayout(4096,8064,2048,false))
 assert.throws(()=>atlasLayout(3200,4191,4096,true))
})

test('source-space bilinear footprints match on both sides of every atlas cut through the reflection mip',()=>{
 const clamp=(v:number,n:number)=>Math.max(0,Math.min(v,n-1))
 for(const {height,rows,mip} of [field,light]){
  assert.ok(rows<=4096&&2*rows>height)
  for(let lod=0;lod<=(mip?6:0);lod++){
   const scale=2**lod,offset=(height-rows)/scale
   assert(Number.isInteger(offset))
   for(let i=-64;i<=height*8+64;i++){
    const y=i/8,uv=y/height
    const wanted=clamp(y/scale-.5,height/scale)
    for(const layer of [0,1]){
     if((y<height*.5?0:1)!==layer&&(!mip||Math.abs(y-height*.5)>=64))continue
     const v=(uv*height-layer*(height-rows))/rows
     const actual=clamp(v*rows/scale-.5,rows/scale)+layer*offset
     assert.ok(Math.abs(actual-wanted)<1e-8)
    }
   }
  }
 }
})

async function send(shape:AtlasLayout,fault?:'abort'|'second'|'short'){
 const old=Object.getOwnPropertyDescriptor(globalThis,'createImageBitmap')
 const texture={},scratch={},whole={},controller=new AbortController()
 let bound:unknown,dropped=0,closed=0,calls=0,mips=0
 const pending:number[]=[],written:number[]=[],joined:number[][]=[],patches:number[][]=[]
 const source={width:shape.width,height:shape.height} as ImageBitmap
 const gl={
  TEXTURE_2D_ARRAY:1,RGBA8:2,
  TEXTURE_2D:5,READ_FRAMEBUFFER:8,FRAMEBUFFER_COMPLETE:7,
  bindTexture(t:number,value:unknown){if(t===1)bound=value},
  getParameter(){return null},
  createFramebuffer(){return scratch},createTexture(){return whole},
  bindFramebuffer(){},checkFramebufferStatus(){return 7},
  texStorage2D(t:number,l:number,f:number,w:number,h:number){assert.deepEqual([t,l,f,w,h],[5,7,2,50,65])},
  framebufferTextureLayer(){},framebufferTexture2D(){},
  copyTexSubImage2D(...args:number[]){joined.push(args.slice(2))},
  copyTexSubImage3D(...args:number[]){patches.push(args.slice(2))},
  deleteFramebuffer(value:unknown){assert.equal(value,scratch)},
  texParameteri(){},
  texStorage3D(t:number,levels:number,fmt:number,w:number,h:number,d:number){
   assert.deepEqual([t,levels,fmt,w,h,d],[1,shape.mip?12:1,2,shape.width,shape.rows,2])
  },
  texSubImage3D(t:number,l:number,x:number,y:number,z:number,w:number,h:number,d:number){
   assert.equal(bound,texture)
   assert.deepEqual([t,l,x,y,w,h,d],[1,0,0,0,shape.width,shape.rows,1])
   written.push(z)
  },
  generateMipmap(){assert.equal(bound,texture);mips++},
  deleteTexture(value:unknown){if(value===whole)return;assert.equal(value,texture);dropped++}
 } as unknown as GL
 try{
  Object.defineProperty(globalThis,'createImageBitmap',{configurable:true,
   value:async(bitmap:ImageBitmap,x:number,y:number,w:number,h:number,options:ImageBitmapOptions)=>{
    assert.equal(bitmap,source)
    assert.equal(calls,closed)
    assert.deepEqual([x,w,h],[0,shape.width,shape.rows])
    assert.equal(options.premultiplyAlpha,'none')
    assert.equal(options.colorSpaceConversion,'none')
    pending.push(y)
    bound={} // A second upload can change this state during the asynchronous crop.
    if(fault==='abort')controller.abort()
    if(fault==='second'&&calls===1)throw Error('Incomplete image')
    calls++
    return {width:w,height:fault==='short'?h-1:h,close(){closed++}}
   }
  })
  const job=uploadAtlas(gl,texture,source,shape,controller.signal)
  if(fault){
   await assert.rejects(job)
   assert.equal(dropped,1)
   assert.equal(mips,0)
   assert.deepEqual(written,fault==='second'?[0]:[])
  }else{
   assert.equal(await job,texture)
   assert.deepEqual(written,[0,1])
   assert.deepEqual(pending,[0,shape.height-shape.rows])
   assert.equal(dropped,0)
   assert.equal(mips,shape.mip?2:0)
   if(shape.mip){
    assert.deepEqual(joined,[[0,0,0,0,50,36],[0,36,0,7,50,29]])
    assert.equal(patches.length,7)
    for(const [i,rect] of patches.entries()){
     assert.deepEqual(rect,[50*i,2239,0,0,0,Math.max(1,50>>i),Math.max(1,65>>i)])
     assert(rect[1]>shape.height*.5+1&&rect[1]+rect[6]<=shape.rows)
    }
   }
  }
  assert.equal(calls,closed)
 }finally{
  if(old)Object.defineProperty(globalThis,'createImageBitmap',old)
  else Reflect.deleteProperty(globalThis,'createImageBitmap')
 }
}

test('tall maps upload two native strips, rebind the texture and free each crop',async()=>{
 await send(light)
 await send(field)
})
test('an interrupted second half never leaves an incomplete atlas in the camera',async()=>{
 for(const fault of ['abort','second','short'] as const)await send(field,fault)
})
