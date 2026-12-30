import {clockRegion,detailLayout,drawDetail,updateInstruments} from './instrument-detail.ts'
import {atlasLayout,uploadAtlas,type AtlasLayers} from './atlas-layers.ts'
import {startupImage} from '../../shared/startup-image.ts'
import type {VisibilityPlan} from './visibility.ts'
import {isPrint,sheetID,surfaceID,encodedBus,SURFACE_CAPACITY} from '../../shared/surface-id.ts'
import {nearestInstrument,type Viewpoint} from './focus.ts'
import {registry,type Catalog,type DecodeGate} from './paging.ts'
import {finishIndex} from '../../shared/finish.ts'
import {lightPackage} from '../../shared/fixture-depth.ts'
import {readScene,unpackBody} from './stream.ts'
import {fetchPhone,phoneAsset,readPhonePack,type PhoneFiles} from './phone-pack.ts'
import {type LevelIndex,STRIDE,WINDOW} from '../../shared/level.ts'
import {PRINT,plates} from '../../shared/plates.ts'
import {scans,sheets,type Sheet} from '../../shared/library.ts'
import {SCREEN_W,SCREEN_H,drawScreenBank,panelState} from '../../shared/readout.ts'
import {remaining} from '../../shared/story/core.ts'
import {stationNames} from '../../shared/site.ts'
import {type Story} from '../../shared/story/protocol.ts'
export type GL=WebGL2RenderingContext
export type Quality='compact'|'standard'|'high'
export type Progress=(n:number,stage:string)=>void
export type Bundle={level:LevelIndex;vertices:Uint8Array;indices:Uint32Array;corners:Uint8Array;depth?:Uint16Array<ArrayBuffer>;used:Set<number>;inventory?:unknown;visibilityPlan?:VisibilityPlan;phone?:PhoneFiles}
export type ImageSources=Pick<Bundle,'used'|'inventory'|'phone'>&{fullRate?:Promise<void>}
export async function fetchLocal(path:string,signal?:AbortSignal){
 const r=await fetch(path,{signal})
 if(!r.ok)throw Error('Asset unavailable  '+path+' ('+r.status+')')
 return r
}
function schemaMatches(schema:string,all:readonly string[]){
 return typeof schema==='string'&&schema.length>0&&schema.split(',').every((item,n)=>item===all[n])
}
// The index is independent of both binary streams. An unavailable index
// selects the same full-image fallback and should never trigger a retry.
function inventory(signal?:AbortSignal){
 return fetch('/surfaces/manifest.json',{signal}).then(r=>r.json()).catch(()=>null)
}
export function includeFinishes(used:Set<number>){
 for(const id of [...used])used.add(finishIndex(id))
 for(const name of ['vinyl','screen','glass','rain','grime','pigment','frost','optical','charcoal','swirls','fingerprint','scuff','ventDust','floorWear'] as Sheet[])used.add(sheetID(sheets.indexOf(name)))
}

export type EntryImages=Pick<Bundle,'used'|'inventory'>&{stage:string}
// The published catalog is only a scheduling hint. The scene decoder
// still determines the complete set and verifies the paired lighting.
export function entryImages(index:unknown):EntryImages|undefined{
 if(!index||typeof index!=='object'||!('entry' in index))return
 const {entry}=index
 if(!entry||typeof entry!=='object'||!('stage' in entry)||!('ids' in entry)||
  typeof entry.stage!=='string'||!/^[0-9a-f]{16}$/.test(entry.stage)||
  !Array.isArray(entry.ids)||!entry.ids.length||entry.ids.length>SURFACE_CAPACITY||
  entry.ids.some((id:unknown)=>typeof id!=='number'||!Number.isInteger(id)||id<0||id>=SURFACE_CAPACITY))return
 const used=new Set<number>(entry.ids)
 // A color array cannot have zero layers, even during a stale hint.
 if(used.size!==entry.ids.length||!sheets.some((_,i)=>used.has(sheetID(i))))return
 // A missing proxy normally selects a full photograph. Only make that
 // expensive decision after the real scene has confirmed it is needed.
 try{
  const catalog=registry(index,used)
  for(const id of used)if(isPrint(id)&&!catalog[id])return
 }catch{return}
 return {stage:entry.stage,used,inventory:index}
}
export async function building(report?:(fraction:number)=>void,early?:(images:EntryImages)=>void,archive?:string|Blob):Promise<Bundle>{
 const controller=new AbortController()
 const {signal}=controller
 // Never fall through to the desktop allocation after a phone download
 // or decoder error. Retry uses exactly the same bounded input.
 const phone=archive?await readPhonePack(typeof archive==='string'?await fetchPhone(archive,signal):archive):undefined
 const source=async(path:string)=>phone?new Response(phoneAsset(phone,path)):fetchLocal(path,signal)
 const [{level,vertices,indices},extra,index]=await Promise.all([
  source('/site/kestrel.lh').then(r=>readScene(r,report)),
  source('/site/corners.lh').then(unpackBody).then(body=>new Response(body).arrayBuffer()),
  inventory(signal).then(index=>{
   if(early){
    const entry=entryImages(index)
    if(entry)early(entry)
   }
   return index
  })
 ]).catch(error=>{controller.abort();throw error})
 if(extra.byteLength<8)throw Error('Incomplete light package')
 const lightID=Array.from(new Uint8Array(extra,0,8),v=>v.toString(16).padStart(2,'0')).join('')
 if(!schemaMatches(level.schema,sheets)||typeof level.prints!=='string'||!level.prints||level.manifest!==lightID)throw Error('The light and building versions differ. Reload the game.')
 const {corners,depth}=lightPackage(new Uint8Array(extra,8),level.nVerts,level.lamps?.length??0)
 const used=new Set<number>()
 // Working sets built against a previous printing can differ in index
 // order. Map by image identity and reject any absent *visible* source.
 if(!schemaMatches(level.prints,plates)){
  const current=new Map<string,number>(plates.map((x,i)=>[x,i+PRINT]))
  const order=level.prints.split(',')
  const lookup=order.map(id=>current.get(id))
  for(let j=15;j<vertices.length;j+=STRIDE){
   const raw=surfaceID(vertices[j],vertices[j+15])
   if(!isPrint(raw))continue
   const next=lookup[raw-PRINT]
   if(next===undefined)throw Error('Unavailable installed face '+order[raw-PRINT])
   vertices[j]=next
   vertices[j+15]=encodedBus(next,vertices[j+15]&31)
  }
  level.prints=plates.join(',')
 }
 const wetView=new DataView(vertices.buffer,vertices.byteOffset,vertices.byteLength)
 const present=new Uint8Array(SURFACE_CAPACITY)
 for(let j=15;j<vertices.length;j+=STRIDE){
  const id=surfaceID(vertices[j],vertices[j+15])
  if(id===WINDOW){
   // Match the film's fixed rain positions. Keep 60,000 integer steps
   // per repeat with space for the offsets on both sides of each cut.
   const k=j-15,x=wetView.getFloat32(k,true)+wetView.getFloat32(k+8,true),y=-wetView.getFloat32(k+4,true)
   const a=Math.sin((x+.25*y)*2.8),b=Math.sin((y-.25*x)*5.5)
   const u=wetView.getUint16(k+16,true)/65535,v=wetView.getUint16(k+18,true)/65535
   wetView.setUint16(k+16,Math.round(2700+60000*(u-.0045*a+.009*b)),true)
   wetView.setUint16(k+18,Math.round(2700+60000*(v+.032*a+.004*b)),true)
  }
  if(!present[id]){present[id]=1;used.add(id)}
 }
 includeFinishes(used)
 return {level,vertices,indices,corners,depth,inventory:index,used,phone}
}
export function required<T>(o:T|null|undefined,what:string):T{
 if(o===null||o===undefined)throw Error('Allocation failed for '+what)
 return o
}
export function handle(gl:GL){return required(gl.createTexture(),'texture')}
export function filtering(gl:GL,t:number,mip:boolean,repeat=false,aniso=0){
 gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
 gl.texParameteri(t,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
 gl.texParameteri(t,gl.TEXTURE_WRAP_S,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE)
 gl.texParameteri(t,gl.TEXTURE_WRAP_T,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE)
 if(aniso>0){
  const e=gl.getExtension('EXT_texture_filter_anisotropic')
  if(e)gl.texParameterf(t,e.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(aniso,gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
 }
}
async function decode(file:Blob,size?:number,ink=false){
 const options:ImageBitmapOptions={premultiplyAlpha:ink?'premultiply':'none',colorSpaceConversion:'none',imageOrientation:'none'}
 if(size)Object.assign(options,{resizeWidth:size,resizeHeight:size,resizeQuality:'high'})
 const image=await createImageBitmap(file,options)
 if(size&&(image.width!==size||image.height!==size)){
  const c=document.createElement('canvas');c.width=c.height=size
  const p=c.getContext('2d')!;p.drawImage(image,0,0,size,size)
  image.close();return createImageBitmap(c)
 }
 return image
}
export async function bitmap(path:string,size?:number){
 return decode(await (await fetchLocal(path)).blob(),size)
}

// The early inventory path has already checked visibility, memory and data
// saver in startEarly. A second batch of small compressed images can travel
// while the first is decoding. Leave compact, retry and slow devices alone.
export function surfaceTransfers(q:Quality,source:ImageSources,cores:number){
 return q!=='compact'&&source.fullRate&&cores>=6?24:12
}

// Let the next transfers proceed while six images are decoding. Only
// compressed Blobs wait for a slot. Keep the limit shared by the large
// lightmaps, the material arrays, and any proxy fallback.
export class PictureQueue{
 images?:Record<string,string>
 phone?:PhoneFiles
 controller=new AbortController()
 free=6
 waiting:Array<()=>void>=[]
 constructor(fullRate?:Promise<void>,phone?:PhoneFiles){
  if(phone){this.phone=phone;this.free=2;return}
  // Hold back four slots only while the scene worker needs CPU time.
  // Keep the ordinary transfer window full and preserve FIFO admission.
  if(!fullRate)return
  this.free=2
  void fullRate.then(()=>{for(let i=0;i<4;i++)this.give()})
 }
 private give(){
  const next=this.waiting.shift()
  if(next)next()
  else this.free++
 }
 async admit<T>(job:()=>Promise<T>){
  if(this.free)this.free--
  else await new Promise<void>(ready=>this.waiting.push(ready))
  try{
   if(this.controller.signal.aborted)throw this.controller.signal.reason
   return await job()
  }finally{this.give()}
 }
 async use<T>(path:string,size:number|undefined,upload:(img:ImageBitmap)=>T|Promise<T>,fallback?:string):Promise<T>{
  const {signal}=this.controller
  let img:ImageBitmap|undefined
  try{
   const tag=this.images?.[path]
   const url=typeof tag==='string'&&/^[a-f0-9]{15}$/.test(tag)&&startupImage(path)?path+'?v='+tag:path
   const file=this.phone?phoneAsset(this.phone,path):await (await fetchLocal(url,signal)).blob()
   return await this.admit(async()=>{
    // Preserve the ink colour in lower mip levels. The shader recovers
    // straight colour from coverage only after the footprint is filtered.
    img=await decode(file,this.phone?undefined:size,path==='/site/lettering.webp')
    try{
     if(signal.aborted)throw signal.reason
     if(size&&(img.width!==size||img.height!==size))throw Error('Wrong surface dimensions')
     const result=upload(img)
     // Hold the source until an oversized atlas has uploaded both halves.
     return result instanceof Promise?await result:result
    }finally{img.close()}
   })
  }catch(error){
   if(!img&&fallback&&!signal.aborted)return this.use(fallback,size,upload)
   throw error
  }
 }
}

function flat(gl:GL,queue:PictureQueue,url:string,mips=true,repeat=false,aniso=0,maps?:AtlasLayers){
 return queue.use(url,undefined,img=>{
  if(maps){
   const shape=atlasLayout(img.width,img.height,gl.getParameter(gl.MAX_TEXTURE_SIZE),mips)
   if(shape){
    maps[mips?'field':'light']=shape
    return uploadAtlas(gl,handle(gl),img,shape,queue.controller.signal)
   }
  }
  const tex=handle(gl)
  try{
   gl.bindTexture(gl.TEXTURE_2D,tex)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,img)
   filtering(gl,gl.TEXTURE_2D,mips,repeat,aniso)
   if(mips)gl.generateMipmap(gl.TEXTURE_2D)
   return tex
  }catch(error){gl.deleteTexture(tex);throw error}
 })
}
export type Textures={maps:AtlasLayers;catalog:Catalog;stack:WebGLTexture[];layers:Float32Array;ids:Float32Array;displays:MonitorPair;photoIDs:Float32Array}
function banks(gl:GL,q:Quality,used:Set<number>,catalog:Catalog,queue:PictureQueue){
 const active=sheets.filter((n,i)=>used.has(sheetID(i)))
 const layers=new Float32Array(SURFACE_CAPACITY).fill(0),ids=new Float32Array(SURFACE_CAPACITY).fill(0)
 const plans=[q==='high'?1024:q==='standard'?768:512,q==='compact'?256:512]
 const textures=plans.map((size,k)=>{
  const tex=handle(gl),t=gl.TEXTURE_2D_ARRAY
  gl.bindTexture(t,tex)
  gl.texStorage3D(t,1+Math.floor(Math.log2(size)),gl.RGBA8,size,size,active.length)
  filtering(gl,t,true,true,q==='high'?(k?3:6):q==='standard'?3:1)
  return tex
 })
 const items:Array<()=>Promise<void>>=[]
 for(const [j,name] of active.entries()){
  const sheet=sheetID(sheets.indexOf(name))
  layers[sheet]=scans[name][3]?255/187:1
  ids[sheet]=j
  for(const [k,size] of plans.entries()){
   const url='/materials/'+name+(k?'.detail':'.color')+'.webp'
   items.push(()=>queue.use(url,size,img=>{
    gl.bindTexture(gl.TEXTURE_2D_ARRAY,textures[k])
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,j,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,img)
   }))
  }
 }
 // One mip chain per photograph avoids cross-bleed across separate pieces of equipment.
 const photos=plates.filter((n,i)=>used.has(PRINT+i))
 const photoIDs=new Float32Array(plates.length)
 const size=q==='high'?1024:q==='standard'?768:512
 const page=handle(gl),t=gl.TEXTURE_2D_ARRAY
 gl.bindTexture(t,page)
 gl.texStorage3D(t,1+Math.floor(Math.log2(size)),gl.RGBA8,size,size,Math.max(1,photos.length))
 filtering(gl,t,true,false,q==='high'?8:4)
 for(const [slot,name] of photos.entries()){
  photoIDs[plates.indexOf(name)]=slot
  const id=PRINT+plates.indexOf(name)
  // Physical forms share the same native plates in the room, probe and lens.
  const entry=catalog[id]
  const proxy=entry?'/surfaces/'+name+'/base.webp?v='+entry.revision:null
  const fallback='/plates/'+name+'.webp'
  items.push(()=>queue.use(proxy??fallback,size,img=>{
   gl.bindTexture(t,page)
   gl.texSubImage3D(t,0,0,0,slot,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,img)
  },proxy?fallback:undefined))
 }
 return {items,textures,layers,ids,page,photoIDs}
}
class MonitorPair{
 canvas:HTMLCanvasElement[]=[]
 textures:WebGLTexture[]=[]
 gl:GL
 private seconds=-1
 private status=''
 private playback=''
 private scratch?:CanvasRenderingContext2D
 private slowTransfers=0
 private get pixels(){return this.slowTransfers>=2}
 private cycle=-1
 private background=''
 private deferred=false
 detail?:HTMLCanvasElement
 selected=-1
 private resident=-1
 scale=0
 ratioX=1;ratioY=1
 get layout(){return detailLayout(this.selected)}
 constructor(gl:GL,q:Quality,native:boolean){
  this.gl=gl
  if(q!=='compact'&&gl.getParameter(gl.MAX_TEXTURE_SIZE)>=4096){
   this.scale=native&&q==='high'?6:q==='high'?4:3
   this.detail=document.createElement('canvas')
   this.detail.width=SCREEN_W*this.scale
   this.detail.height=SCREEN_H*this.scale
  }
  for(let i=0;i<2;i++){
   const c=document.createElement('canvas');c.width=SCREEN_W*4;c.height=SCREEN_H*4
   this.canvas.push(c)
   const tex=handle(gl)
   this.textures.push(tex)
   gl.bindTexture(gl.TEXTURE_2D,tex)
   const width=i===0?Math.max(c.width,this.detail?.width??0):c.width
   const height=i===0?c.height+(this.detail?.height??0):c.height
   if(i===0){this.ratioX=c.width/width;this.ratioY=c.height/height}
   gl.texStorage2D(gl.TEXTURE_2D,1+Math.floor(Math.log2(Math.max(width,height))),gl.RGBA8,width,height)
   filtering(gl,gl.TEXTURE_2D,true,false,4)
  }
 }
 private put=(x:number,y:number,source:HTMLCanvasElement|ImageData)=>{
  const gl=this.gl
  gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,source)
 }
 private upload(ctx:CanvasRenderingContext2D,y:number){
  // Direct canvas transfers are almost free on some drivers but block
  // for a full frame on others. Only stage the latter through ImageData.
  const c=ctx.canvas
  if(this.pixels)this.put(0,y,ctx.getImageData(0,0,c.width,c.height))
  else{
   const start=performance.now()
   this.put(0,y,c)
   // One slow first upload may just be a new canvas warming up. Sample
   // both banks during the loading frame before switching transfer paths.
   this.slowTransfers=performance.now()-start>6?this.slowTransfers+1:0
   // A 2D context keeps its initial readback hint. Switch backing stores
   // once, before the next repaint. Both banks and the close-up are
   // repainted from scratch. The old textures remain visible until then.
   if(this.pixels){
    const fresh=(surface:HTMLCanvasElement)=>surface.cloneNode(false) as HTMLCanvasElement
    this.canvas=this.canvas.map(fresh)
    if(this.detail)this.detail=fresh(this.detail)
   }
  }
 }
 private redraw(bank:number,s:Story,time:number,tapeTime?:number){
  const ctx=this.canvas[bank].getContext('2d',{alpha:false,willReadFrequently:this.pixels})!
  drawScreenBank(ctx,s,time,bank,1,tapeTime)
  this.upload(ctx,0)
 }
 update(s:Story,time:number,force=false,tapeTime?:number,eye?:Viewpoint){
  const {gl}=this
  const selected=this.selected=this.detail&&eye?nearestInstrument(eye,this.selected):-1
  const key=panelState(s),seconds=Math.ceil(remaining(s))
  const playback=tapeTime===undefined?'':panelState(s,tapeTime)
  const tick=seconds!==this.seconds,tape=playback!==this.playback
  const full=force||key!==this.status
  const newDetail=full||selected!==this.resident||tape&&stationNames[selected]==='call'
  const near=selected>=0&&(newDetail||tick)
  const changed=full||tick||tape||near
  if(changed){
   this.seconds=seconds;this.status=key;this.playback=playback
   gl.bindTexture(gl.TEXTURE_2D,this.textures[0])
   if(full)this.redraw(0,s,time,tapeTime)
   else if(tick||tape){
    if(!this.scratch){
     const patch=document.createElement('canvas')
     patch.width=SCREEN_W;patch.height=SCREEN_H
     this.scratch=patch.getContext('2d',{alpha:false,willReadFrequently:true})!
    }
    updateInstruments(this.scratch,s,time,tapeTime,tick,tape,this.put)
   }
   const {detail}=this
   if(near&&detail){
    const offset=this.canvas[0].height
    const ctx=detail.getContext('2d',{alpha:false,willReadFrequently:this.pixels})!
    drawDetail(ctx,s,time,this.scale,tapeTime,selected)
    if(this.pixels&&!newDetail){
     const {x,y}=clockRegion(selected,this.scale)
     this.put(x,offset+y,ctx.getImageData(x,y,detail.width-x,detail.height-y))
    }else this.upload(ctx,offset)
   }
   // A change while looking away invalidates the retained detail strip.
   this.resident=selected
   gl.generateMipmap(gl.TEXTURE_2D)
  }

  // Don't stack a second large upload on the same clock tick. Only the
  // decorative animation may wait one frame. State changes are immediate.
  const cycle=Math.floor(time/3),background=s.seed+'/'+s.people.eve.acting+'/'+s.ending
  if(!force&&background===this.background){
   if(cycle===this.cycle)return
   if(changed&&!this.deferred){this.deferred=true;return}
  }
  this.deferred=false;this.cycle=cycle;this.background=background
  gl.bindTexture(gl.TEXTURE_2D,this.textures[1])
  this.redraw(1,s,time)
  gl.generateMipmap(gl.TEXTURE_2D)
 }
}
export async function prepare(gl:GL,q:Quality,b:ImageSources,on:Progress,native=false,prime?:(catalog:Catalog,admit:DecodeGate)=>void,controller?:AbortController):Promise<Textures>{
 if(controller?.signal.aborted)throw controller.signal.reason
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
 gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
 const index=b.inventory===undefined?await inventory(controller?.signal):b.inventory
 let catalog:Catalog=[]
 if(index)try{catalog=registry(index,b.used)}catch{ /* No usable page catalog. */ }
 const queue=new PictureQueue(b.fullRate)
 if(controller){
  if(controller.signal.aborted)throw controller.signal.reason
  queue.controller=controller
 }
 if(catalog.length)queue.images=index?.images
 const {items,textures,layers,ids,page,photoIDs}=banks(gl,q,b.used,catalog,queue)
 const extra:WebGLTexture[]=[]
 const maps:AtlasLayers={}
 const supplementary=[
  ()=>flat(gl,queue,'/site/lettering.webp',true,false,4),
  ()=>flat(gl,queue,q==='compact'?'/site/irradiance-half.webp':'/site/irradiance.webp',false,false,0,maps),
  ()=>flat(gl,queue,'/materials/forest.sky.webp',true,true),
  ()=>flat(gl,queue,'/site/gloss.webp',true,false,0,maps),
  ()=>flat(gl,queue,b.used.has(117)&&q!=='compact'?'/instruments/relay.webp':'/instruments/studio.webp',true,false,3)
 ]
 items.unshift(...supplementary.map((read,slot)=>async()=>{extra[slot]=await read()}))
 const n=items.length
 let done=0,idx=0
 async function run(){
  while(idx<n&&!queue.controller.signal.aborted){
   const i=idx++
   await items[i]()
   done++;on(.16+.71*done/n,'Loading physical surfaces')
  }
 }
 const work=Array.from({length:surfaceTransfers(q,b,navigator.hardwareConcurrency)},run)
 try{
  prime?.(catalog,job=>queue.admit(job))
  await Promise.all(work)
  if(queue.controller.signal.aborted)throw queue.controller.signal.reason
 }catch(error){
  // A failed load must not keep decoding or uploading into a retry.
  queue.controller.abort()
  await Promise.allSettled(work)
  for(const t of [...textures,page,...extra])if(t)gl.deleteTexture(t)
  throw error
 }
 for(const texture of [...textures,page]){
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
 }
 const [labels,light,sky,gloss,cast]=extra
 const displays=new MonitorPair(gl,q,native)
 return {maps,catalog,stack:[...textures,labels,light,sky,...displays.textures,gloss,page,cast],layers,ids,displays,photoIDs}
}
