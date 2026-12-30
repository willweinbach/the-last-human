import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate as tick} from 'node:timers/promises'
import {prepare,type Bundle,type GL} from '../src/scene/assets.ts'
import {plates,PRINT} from '../shared/plates.ts'
import {sheetID} from '../shared/surface-id.ts'
import {sheets} from '../shared/library.ts'
import {newIncident} from '../shared/story/core.ts'

type RecordTexture={url?:string;layers:string[];deleted?:boolean}
async function fixture(run:(gl:GL,source:Bundle,state:ReturnType<typeof status>)=>Promise<void>,fail=false,images?:Record<string,string>){
 const state=status()
 const originals=new Map<string,PropertyDescriptor|undefined>()
 function mock(name:string,value:unknown){
  originals.set(name,Object.getOwnPropertyDescriptor(globalThis,name))
  Object.defineProperty(globalThis,name,{configurable:true,value})
 }
 let bound:RecordTexture
 const gl=new Proxy({
  createTexture(){
   const t={layers:[]}
   state.textures.push(t)
   return t
  },
  bindTexture(_:number,t:RecordTexture){bound=t},
  deleteTexture(t:RecordTexture){t.deleted=true},
  texImage2D(...args:any[]){bound.url=args.at(-1).url},
  texSubImage3D(...args:any[]){bound.layers[args[4]]=args.at(-1).url},
  getExtension(){return null}
 },{get(target,key){return Reflect.get(target,key)??(()=>{})}}) as unknown as GL
 const source={used:new Set([117,PRINT,PRINT+1,...sheets.slice(0,9).map((_,id)=>sheetID(id))])} as Bundle
 const entries=Object.fromEntries(plates.slice(0,2).map(name=>[name,{portrait:false,hash:'a'.repeat(64)}]))
 mock('document',{createElement:()=>({})})
 mock('fetch',async(url:string,opts?:RequestInit)=>{
  state.paths.push(url)
  if(opts?.signal)state.signal=opts.signal
  const ok=!url.includes('/'+plates[1]+'/base.webp')
  return {ok,status:ok?200:404,blob:async()=>({url}),json:async()=>({version:1,columns:6,rows:4,width:640,height:540,gutter:16,entries,images})}
 })
 mock('createImageBitmap',async({url}:{url:string},opt:ImageBitmapOptions)=>{
  state.live++
  state.peak=Math.max(state.peak,state.live)
  await tick()
  if(fail&&url==='/site/irradiance.webp'){state.live--;throw Error('Incomplete image')}
  return {url,width:opt.resizeWidth,height:opt.resizeHeight,close(){state.live--}}
 })
 try{await run(gl,source,state)}
 finally{
  for(const [key,original] of originals){
   if(original)Object.defineProperty(globalThis,key,original)
   else Reflect.deleteProperty(globalThis,key)
  }
 }
}
function status(){return {live:0,peak:0,textures:[] as RecordTexture[],paths:[] as string[],signal:null as AbortSignal|null}}

test('prefetch keeps six decodes, all texture slots and fallback paths intact',async()=>{
 for(const q of ['high','standard','compact'] as const)await fixture(async(gl,source,s)=>{
  const progress:number[]=[]
  const p=await prepare(gl,q,source,v=>progress.push(v))
  const [color,detail,label,light,sky,,,gloss,photo,cast]=p.stack as RecordTexture[]
  assert.equal(s.live,0);assert.equal(s.peak,6)
  assert(progress.every((v,i)=>!i||v>progress[i-1]))
  assert.equal(progress.length,25)
  assert.deepEqual(color.layers,sheets.slice(0,9).map(name=>'/materials/'+name+'.color.webp'))
  assert.deepEqual(detail.layers,sheets.slice(0,9).map(name=>'/materials/'+name+'.detail.webp'))
  assert.equal(label.url,'/site/lettering.webp')
  assert.equal(light.url,q==='compact'?'/site/irradiance-half.webp':'/site/irradiance.webp')
  assert.equal(sky.url,'/materials/forest.sky.webp')
  assert.equal(gloss.url,'/site/gloss.webp')
  assert.equal(cast.url,q==='compact'?'/instruments/studio.webp':'/instruments/relay.webp')
  assert.deepEqual(photo.layers,['/surfaces/'+plates[0]+'/base.webp?v='+'a'.repeat(15),'/plates/'+plates[1]+'.webp'])
  assert.equal(s.paths.filter(v=>v.startsWith('/plates/')).length,1)
 })
})
test('optional native planes share the six decoder slots and the same catalog',()=>fixture(async(gl,source,s)=>{
 const images:Promise<ImageBitmap>[]=[]
 const p=await prepare(gl,'high',source,()=>{},true,(catalog,admit)=>{
  assert.equal(catalog[PRINT]?.name,plates[0])
  for(let i=0;i<2;i++)images.push(admit(async()=>{
   s.peak=Math.max(s.peak,++s.live)
   await tick()
   s.live--
   return {} as ImageBitmap
  }))
 })
 await Promise.all(images)
 assert.equal(images.length,2)
 assert.equal(s.peak,6)
 assert.equal(s.live,0)
 assert.equal(p.catalog[PRINT]?.name,plates[0])
}))
test('a failed decode drains outstanding transfers and frees texture storage before retry',()=>fixture(async(gl,source,s)=>{
 await assert.rejects(prepare(gl,'high',source,()=>{}),/Incomplete image/)
 assert(s.signal?.aborted)
 assert.equal(s.live,0)
 assert(s.textures.length>=3&&s.textures.every(t=>t.deleted))
},true))
test('a known missing inventory does not cost an extra request',()=>fixture(async(gl,source,s)=>{
 source.inventory=null
 await prepare(gl,'high',source,()=>{})
 assert(!s.paths.includes('/surfaces/manifest.json'))
 assert(s.paths.includes('/plates/'+plates[0]+'.webp'))
 assert(s.paths.includes('/plates/'+plates[1]+'.webp'))
 assert.equal(s.live,0)
}))

test('only valid image revisions affect the request, without touching proxy fallback or raw lighting',async()=>{
 const color='/materials/'+sheets[0]+'.color.webp'
 const detail='/materials/'+sheets[0]+'.detail.webp'
 const ink='/site/lettering.webp',tag='123456789abcdef'
 const table={[color]:tag,[detail]:'bad',[ink]:tag,['/plates/'+plates[1]+'.webp']:tag}
 await fixture(async(gl,source,state)=>{
  await prepare(gl,'high',source,()=>{})
  assert(state.paths.includes(color+'?v='+tag))
  assert(state.paths.includes(ink+'?v='+tag))
  assert(state.paths.includes(detail))
  assert(state.paths.includes('/site/irradiance.webp'))
  assert(state.paths.includes('/plates/'+plates[1]+'.webp'))
 },false,table)
})

test('cancelling a staged scene drains its decodes and removes all of its textures',()=>fixture(async(gl,source,s)=>{
 const stop=new AbortController()
 const loading=prepare(gl,'high',source,()=>stop.abort(),false,undefined,stop)
 await assert.rejects(loading,{name:'AbortError'})
 assert.equal(s.live,0)
 assert(s.textures.length>=3&&s.textures.every(t=>t.deleted))
 assert.equal(s.signal,stop.signal)
}))

test('a cancelled scene cannot start a new inventory or allocate storage after an outstanding read',()=>fixture(async(gl,source,s)=>{
 const stopped=new AbortController()
 stopped.abort()
 await assert.rejects(prepare(gl,'high',source,()=>{},false,undefined,stopped),{name:'AbortError'})
 assert.deepEqual(s.paths,[])
 const reading=new AbortController()
 const pending=prepare(gl,'high',source,()=>{},false,undefined,reading)
 reading.abort()
 await assert.rejects(pending,{name:'AbortError'})
 assert.deepEqual(s.paths,['/surfaces/manifest.json'])
 assert.equal(s.signal,reading.signal)
 assert.equal(s.textures.length,0)
}))

test('overlap keeps two active decodes until geometry arrives and then restores six',()=>fixture(async(gl,source,s)=>{
 let release!:()=>void
 const fullRate=new Promise<void>(resolve=>{release=resolve})
 let uploads=0
 const result=await prepare(gl,'high',{...source,fullRate},()=>{
  uploads++
  if(uploads===4){
   assert.equal(s.peak,2)
   release()
  }
 })
 assert.equal(uploads,25)
 assert.equal(s.peak,6)
 assert.equal(s.live,0)
 assert.equal(result.stack.length,10)
}))

test('an abandoned overlap drains both active and waiting slots without a release',()=>fixture(async(gl,source,s)=>{
 const stop=new AbortController()
 const fullRate=new Promise<void>(()=>{})
 const pending=prepare(gl,'high',{...source,fullRate},()=>stop.abort(),false,undefined,stop)
 await assert.rejects(pending,{name:'AbortError'})
 assert.equal(s.live,0)
 assert.equal(s.peak,2)
 assert(s.textures.length>=3&&s.textures.every(t=>t.deleted))
}))

test('slow display uploads switch both banks and the active detail to readback surfaces only once',async t=>{
 await fixture(async(gl,source)=>{
  const hints:boolean[]=[],reads:boolean[]=[]
  // Browsers ignore new context options once a canvas has its backing store.
  function canvas(){
   let context:unknown
   return {
    width:0,height:0,
    cloneNode(){return Object.assign(canvas(),{width:this.width,height:this.height})},
    getContext(kind:string,{willReadFrequently}:CanvasRenderingContext2DSettings){
     assert.equal(kind,'2d')
     if(!context){
      hints.push(!!willReadFrequently)
      context=new Proxy({canvas:this,getImageData:()=>{reads.push(!!willReadFrequently);return {}}},
       {get:(obj,key)=>Reflect.get(obj,key)??(()=>{})})
     }
     return context
    }
   }
  }
  Object.assign(document,{createElement:canvas})
  gl.getParameter=()=>8192
  const {displays}=await prepare(gl,'high',source,()=>{})
  const story=newIncident(41),eye={x:0,y:1.62,z:2.1,yaw:-Math.PI/2,pitch:0}
  let now=0
  t.mock.method(performance,'now',()=>now)
  // The second slow transfer is bank zero, with a close-up still to paint.
  const costs=[8,1,8,8]
  gl.texSubImage2D=()=>{now+=costs.shift()??0}
  const surfaces=()=>[...displays.canvas,displays.detail!]
  const original=surfaces()
  displays.update(story,0,true,undefined,eye)
  assert.deepEqual(hints,[false,false,false])
  assert.deepEqual(reads,[])
  displays.update(story,1,true,undefined,eye)
  const staged=surfaces()
  for(const [i,c] of staged.entries()){
   assert.notEqual(c,original[i])
   assert.deepEqual([c.width,c.height],[original[i].width,original[i].height])
  }
  for(const time of [2,3])displays.update(story,time,true,undefined,eye)
  assert.deepEqual(hints,[false,false,false,true,true,true])
  assert.deepEqual(reads,Array(8).fill(true))
  for(const [i,c] of surfaces().entries())assert.equal(c,staged[i])
 })
})
