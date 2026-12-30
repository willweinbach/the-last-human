import assert from 'node:assert/strict'
import {test} from 'node:test'
import {LEVEL_VERSION,STRIDE,DISPLAY,type LevelIndex} from '../shared/level.ts'
import {sheets} from '../shared/library.ts'
import {plates} from '../shared/plates.ts'
import {markEntry,pendingEntry} from '../src/play/checkpoint.ts'
import {openScene} from '../src/scene/open-scene.ts'
import {fetchPhone,phoneAsset,readPhonePack} from '../src/scene/phone-pack.ts'
import {planVisibility} from '../src/scene/visibility.ts'
import {acquire,fullLimit,smallScene} from '../src/scene/webgpu/device.ts'
import {pixelsOf,Raster,softwareVertices} from '../src/scene/software-raster.ts'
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

for (const mode of ['desktop','touch','no preference','device rejected','unavailable']) {
  test('choose a WebGPU device before committing to a scene download, '+mode,async t=>{
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator')
    t.after(()=>{
      if(descriptor)Object.defineProperty(globalThis,'navigator',descriptor)
      else Reflect.deleteProperty(globalThis,'navigator')
    })
    const adapters:(string|undefined)[]=[],limits:(number|undefined)[]=[]
    const gpu={
      getPreferredCanvasFormat:()=>'bgra8unorm',
      async requestAdapter(opts:GPURequestAdapterOptions) {
        adapters.push(opts.powerPreference)
        if (mode==='unavailable'||(mode==='no preference'&&opts.powerPreference)) return null
        return {
          limits:{maxBufferSize:fullLimit,maxTextureDimension2D:8192},
          async requestDevice({requiredLimits}:{requiredLimits:{maxBufferSize?:number}}) {
            limits.push(requiredLimits.maxBufferSize)
            if(mode==='device rejected'&&requiredLimits.maxBufferSize)throw Error('Device denied')
            return {}
          }
        }
      }
    }
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{gpu}})
    const device=await acquire('high',mode==='touch')
    assert.deepEqual(adapters,mode==='touch'?[undefined]:mode==='desktop'?['high-performance']:['high-performance',undefined])
    if (mode==='unavailable')return assert.equal(device,undefined)
    assert(device)
    assert.equal(device.small,mode==='device rejected'||mode==='touch')
    assert.deepEqual(limits,mode==='device rejected'?[fullLimit,undefined]:mode==='touch'?[undefined]:[fullLimit])
  })
}

for (const mode of ['hybrid','emulation only','touch','light']) {
  test('skip emulated WebGPU without overlooking usable hardware, '+mode,async t=>{
    const original=Object.getOwnPropertyDescriptor(globalThis,'navigator')
    t.after(()=>{
      if (original) Object.defineProperty(globalThis,'navigator',original)
      else Reflect.deleteProperty(globalThis,'navigator')
    })
    const preferences:(string|undefined)[]=[]
    let allocated=0
    const gpu={
      getPreferredCanvasFormat:()=>'bgra8unorm',
      async requestAdapter(options:GPURequestAdapterOptions) {
        preferences.push(options.powerPreference)
        const emulated=preferences.length===1||mode==='emulation only'
        return {
          info:{isFallbackAdapter:emulated},
          limits:{maxBufferSize:fullLimit,maxTextureDimension2D:8192},
          async requestDevice() {
            allocated++
            return {}
          }
        }
      }
    }
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:{gpu}})
    const active=await acquire(mode==='light'?'compact':'high',mode==='touch')
    assert.deepEqual(preferences,mode==='touch'?[undefined]:mode==='light'?[undefined,'high-performance']:['high-performance',undefined])
    assert.equal(allocated,mode==='hybrid'||mode==='light'?1:0)
    assert.equal(active?.small,allocated?mode==='light':undefined)
  })
}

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
  const scene=await openScene(()=>{},undefined,'/assets/phone.bin','webgpu')
  assert.deepEqual(calls,['/assets/phone.bin','/surfaces/manifest.json'])
  assert.equal(scene.level.manifest,level.manifest)
  const lettering=phoneAsset(scene.phone!,'/site/lettering.webp')
  assert.equal(lettering.type,'image/webp')
  assert.equal(lettering.size,3)
  assert.throws(()=>phoneAsset(scene.phone!,'/missing'))
  for(const payload of [archive.slice(0,3),archive.slice(0,-1),Uint8Array.from([...archive,0])])
    await assert.rejects(readPhonePack(new Blob([payload])))
  archive[0]^=1
  await assert.rejects(openScene(()=>{},undefined,'/assets/phone.bin','webgpu'),/Unrecognized/)
  assert.equal(calls.length,3)
  archive[0]^=1
  const preload=fetchPhone('/assets/phone.bin')
  assert.equal(calls.length,4)
  assert.equal((await openScene(()=>{},undefined,await preload,'webgpu')).level.manifest,level.manifest)
  assert.deepEqual(calls.slice(3),['/assets/phone.bin','/surfaces/manifest.json'])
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
  assert.equal(planVisibility(out,'webgpu').pages,undefined)
})

test('software closes authored tile gaps once and preserves ordinary geometry and UV data',()=>{
  const bytes=new Uint8Array(STRIDE*3)
  const raw=new DataView(bytes.buffer)
  bytes[31]=0
  bytes[STRIDE+31]=7
  bytes[2*STRIDE+31]=255
  bytes[2*STRIDE+15]=DISPLAY
  raw.setUint16(16,0x3c00,true)
  raw.setUint16(18,0xc000,true)
  raw.setUint16(2*STRIDE+16,65535,true)
  const p=softwareVertices(bytes)
  assert.deepEqual([p[0],p[2],p[8],p[10],p[16],p[18]],[-.00135,-.00135,.002,.002,0,0].map(Math.fround))
  assert.deepEqual([p[4],p[5],p[20],p[21]],[1,-2,1,0])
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

test('software scanlines match pixel-center coverage on long diagonals, verticals and clipped edges',()=>{
  const width=52,height=30
  const image={width,height,data:new Uint8ClampedArray(width*height*4)} as ImageData
  const raster=new Raster(image)
  const point=(x:number,y:number)=>({x:2*x/width-1,y:1-2*y/height,u:0,v:0,w:1})
  for (const [ax,ay,bx,by,cx,cy] of [
    [-50,-6,56,20,55,18],[3,28,45,28,10,2],[40,3,2,3,40,29],
    [.5,.5,.5,29.5,51.5,29.5],[23,-51,-8,88,62,23],[90,2,100,25,110,2]
  ]) {
    raster.clear()
    raster.triangle(point(ax,ay),point(bx,by),point(cx,cy))
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const side=(x1:number,y1:number,x2:number,y2:number)=>
        (x2-x1)*(y+.5-y1)-(y2-y1)*(x+.5-x1)<=0
      const hit=side(ax,ay,bx,by)&&side(bx,by,cx,cy)&&side(cx,cy,ax,ay)
      assert.equal(image.data[(y*width+x)*4]===255,hit,`(${x}, ${y}) near ${ax}, ${ay}`)
    }
  }
})

test('hidden surface removal keeps perspective, tint, edge wrapping and translucent layers',()=>{
  const texture=pixelsOf({width:3,height:2,data:new Uint8ClampedArray([
    37,91,16,255,130,118,207,255,48,23,42,255,
    49,99,112,255,71,12,126,255,241,36,47,255
  ])} as ImageData)
  const glass=pixelsOf({width:1,height:1,data:new Uint8ClampedArray([77,79,121,122])} as ImageData)
  assert(texture.opaque && !glass.opaque)
  function draw(repeat:boolean,optimized:boolean){
    const pixels=new Uint8ClampedArray(37*29*4)
    const target=new Raster({width:37,height:29,data:pixels})
    target.clear()
    target.image={...texture,opaque:optimized}
    target.repeat=repeat
    target.red=210
    target.green=199
    target.blue=167
    const a={x:-1.5,y:-1,w:1,u:-.871,v:-1.232}
    const b={x:1.25,y:-1,w:1.519,u:2.717,v:.543}
    const c={x:-.1,y:1,w:.593,u:1.173,v:2.153}
    target.triangle({...a,w:2},{...b,w:2},{...c,w:1.7})
    target.triangle(a,b,c)
    target.triangle({...a,w:-.12},b,{...c,y:.1})
    target.image=glass
    target.opacity=.42
    target.triangle({...a,w:.28},b,c)
    target.finish()
    return pixels
  }
  for (const repeat of [false,true]) assert.deepEqual(draw(repeat,true),draw(repeat,false))
})

test('a returned worker buffer receives a fresh frame without carrying over stale depth or pixels',()=>{
  const width=8,height=8
  const data=new Uint8ClampedArray(width*height*4)
  const target=new Raster({width,height,data})
  const a={x:-1,y:-1,w:1,u:0,v:0}
  const draw=(w:number)=>target.triangle({...a,w},{...a,x:1,w},{...a,x:0,y:1,w})
  const center=(width*4+4)*4
  target.clear()
  draw(1)
  assert.equal(data[center],255)
  const returned=structuredClone(data,{transfer:[data.buffer]})
  assert.equal(data.byteLength,0)
  target.clear(returned)
  target.red=83
  draw(2)
  assert.equal(returned[center],83)
  assert.equal(returned[width*7*4],8)
})
