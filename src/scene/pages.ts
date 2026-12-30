/**
 * Each frame draws from a fully resident material bank. A small, asynchronous
 * visibility pass requests the missing native detail. A late or unavailable
 * texture never stalls movement and cannot replace a different surface.
 */
import {PageThread} from './page-thread.ts'
import {probeDue,ProbeFence,UploadWindow} from './page-view.ts'
import type {Matrix4} from 'three'
import type {Visibility} from './visibility.ts'
import {Program,Target} from './gpu.ts'
import {filtering,handle,required,type Quality,type GL} from './assets.ts'
import {PagePlan,area,pageW,pageH,entryPages,decodePage,urlFor,temporaryPageError,type Catalog,type DecodeGate} from './paging.ts'
import {SURFACE_CAPACITY} from '../../shared/surface-id.ts'
import {WINDOW} from '../../shared/level.ts'
import stage from './site.vert?raw'
import request from './request.frag?raw'

type Load={id:number;color:ImageBitmap;finish:ImageBitmap}
const nil=new Float32Array(4)
function close(p:Load){p.color.close();p.finish.close()}

export class PagePool{
 gl:GL;plan:PagePlan;size:number
 program:Program;index:WebGLTexture;arrays:WebGLTexture[]
 staging:WebGLTexture;copy:WebGLFramebuffer
 demand:Target;read:WebGLBuffer
 private probe=new ProbeFence()
 pending=new Set<number>();ready:Load[]=[]
 fault=new Set<number>()
 private retryAt?:Map<number,number>
 private ahead:number[]=[]
 private admit?:DecodeGate
 private nextWarm=0
 private opening=false
 private filling=new Set<number>()
 stream=new AbortController()
 observed=-Infinity
 private thread?:PageThread
 last=new Float32Array(16)
 private leaves=0
 private pixelWidth=0
 private pixelHeight=0
 bytes:Uint8Array<ArrayBuffer>
 uploads=0;pulls=0;transferred=0;rendered=0
 private transfers=new UploadWindow()
 aging=false
 constructor(gl:GL,q:Quality,catalog:Catalog){
  this.gl=gl
  this.plan=new PagePlan(q==='high'?72:q==='standard'?44:18,catalog)
  this.size=q==='high'?1024:q==='standard'?768:512
  this.program=new Program(gl,stage,request)
  this.index=handle(gl)
  gl.bindTexture(gl.TEXTURE_2D,this.index)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RG8UI,area,SURFACE_CAPACITY)
  // Integer page tables require point samples. Zero means no corresponding
  // page is resident, including every layer in the first frame.
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,area,SURFACE_CAPACITY,gl.RG_INTEGER,gl.UNSIGNED_BYTE,this.plan.table)
  this.arrays=[0,1].map(()=>{
   const t=handle(gl),target=gl.TEXTURE_2D_ARRAY
   gl.bindTexture(target,t)
   gl.texStorage3D(target,3,gl.RGBA8,pageW,pageH,this.plan.capacity)
   gl.texParameteri(target,gl.TEXTURE_MAX_LEVEL,2)
   filtering(gl,target,true,false,4)
   return t
  })
  this.copy=required(gl.createFramebuffer(),'material transfer')
  this.staging=handle(gl)
  gl.bindTexture(gl.TEXTURE_2D,this.staging)
  gl.texStorage2D(gl.TEXTURE_2D,3,gl.RGBA8,pageW,pageH)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,2)
  filtering(gl,gl.TEXTURE_2D,true,false)
  this.demand=new Target(gl,q==='compact'?156:256,q==='compact'?104:154,false,true)
  this.bytes=new Uint8Array(this.demand.w*this.demand.h*4)
  this.read=required(gl.createBuffer(),'surface requests')
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,this.read)
  // readPixels writes on the GPU. Avoid a CPU shadow that this write
  // would immediately invalidate on ANGLE. The fenced copy stays explicit.
  gl.bufferData(gl.PIXEL_PACK_BUFFER,this.bytes.length,gl.STREAM_COPY)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
  if(q==='high'&&catalog.length&&typeof Worker!=='undefined'&&new URLSearchParams(globalThis.location?.search).get('pageWorker')!=='0')
   this.thread=new PageThread()
 }
 bind(p:Program){
  p.sampler('uAddress',13,this.index)
  p.sampler('uNative',14,this.arrays[0],this.gl.TEXTURE_2D_ARRAY)
  p.sampler('uRelief',15,this.arrays[1],this.gl.TEXTURE_2D_ARRAY)
  p.f('uResident',this.size)
 }
 feedback(visibility:Visibility,clip:Matrix4,stock:WebGLTexture,w:number,h:number,force=false,leaves=0){
  const {gl,demand,program:p}=this,now=performance.now()
  if(this.probe.pending)return false
  // The same projection matrix can cover a new surface or raster.
  const changed=leaves!==this.leaves||w!==this.pixelWidth||h!==this.pixelHeight
  if(!force&&!probeDue(now-this.observed,changed,this.last,clip.elements,this.size===1024&&this.probe.pressured(now)))return false
  this.leaves=leaves;this.pixelWidth=w;this.pixelHeight=h
  this.observed=now
  this.last.set(clip.elements)
  demand.bind()
  p.bind()
  gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.disable(gl.BLEND)
  gl.clearBufferfv(gl.COLOR,0,nil);gl.clear(gl.DEPTH_BUFFER_BIT)
  p.sampler('uStock',16,stock)
  p.matrix('uClip',clip)
  p.xy('uScale',demand.w/w,demand.h/h)
  p.f('uSize',this.size)
  const old=visibility.triangles
  p.i('uWet',0)
  let prevPose:Matrix4|undefined
  const bindPose=(_:unknown,pose:Matrix4)=>{if(pose!==prevPose){p.matrix('uWorld',pose);prevPose=pose}}
  if(visibility.hasRecorded)visibility.replay(bindPose)
  else visibility.draw(0,bindPose)
  if(this.plan.catalog[WINDOW]){
   // Keep full RGB feedback from equipment seen through glass. Test
   // against those depths but include the reverse of the weather face.
   p.i('uWet',1)
   gl.colorMask(false,false,false,true);gl.depthMask(false);gl.disable(gl.CULL_FACE)
   prevPose=undefined
   visibility.draw(1,bindPose)
   gl.colorMask(true,true,true,true);gl.depthMask(true);gl.enable(gl.CULL_FACE)
  }
  this.rendered+=visibility.triangles-old
  // Read only after a fence has signalled on a subsequent animation frame.
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,this.read)
  gl.readPixels(0,0,demand.w,demand.h,gl.RGBA,gl.UNSIGNED_BYTE,0)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
  gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT])
  return true
 }
 beginDraw(w:number,h:number,dt:number){
  this.gl.activeTexture(this.gl.TEXTURE0)
  return this.frame(2,false,w===this.pixelWidth&&h===this.pixelHeight?dt:0)
 }
 endDraw(read:boolean,interactive:boolean){
  if(read||interactive&&this.size===1024)this.probe.submit(this.gl,read)
 }
 private collect(){
  if(!this.probe.collect(this.gl,this.read,this.bytes))return
  this.plan.retainTurns=this.thread?.streaming??false
  this.plan.observe(this.bytes)
  // A UHD first view can already need dozens of pages. Fetch those
  // before using spare slots for surfaces along the initial approach.
  if(this.plan.probing===1&&this.size===1024&&this.canPrefetch()){
   this.ahead=entryPages(this.plan.catalog,this.opening)
  }
  for(let i=this.ready.length-1;i>=0;i--){
   const p=this.ready[i]
   if(!this.accepts(p.id)){
    this.release(p.id);close(p);this.ready.splice(i,1)
   }
  }
  this.request()
 }
 private accepts(id:number){
  return this.plan.wanted.has(id)||(this.filling.has(id)&&this.plan.slots.length<this.plan.capacity)
 }
 private release(id:number){this.pending.delete(id);this.filling.delete(id)}
 private retryDue(now:number){
  if(this.retryAt?.size)for(const [id,at] of this.retryAt)
   if(now>=at&&this.plan.wanted.has(id)&&!this.pending.has(id))return true
  return false
 }
 private request(){
  if(this.stream.signal.aborted)return
  const cap=this.opening?(this.admit?1:2):this.size>=768?6:3
  // After two sheets of detail are resident, let small patches share
  // one pending request in a crowded view. A turn can replace most of
  // that queue by the next probe. Restore full speed after two probes.
  const moving=!this.opening&&this.thread?.streaming&&this.plan.slots.length>=2*area&&
   this.plan.order.length>=area&&performance.now()-this.observed<320
  for(const key of this.plan.order){
   if(this.pending.size>=cap)break
   if(this.plan.current.has(key)||this.pending.has(key)||this.fault.has(key))continue
   const at=this.retryAt?.get(key)
   if(at!==undefined&&at>performance.now())continue
   // 120 weighted samples cover about 0.3% of the 256 × 154 probe.
   if(moving&&this.pending.size&&this.plan.score[key]<120)break
   this.pending.add(key)
   void this.fetch(key)
  }
  // Never enqueue background transfers ahead of an observed need.
  if(!this.ahead.length||this.plan.order.some(id=>!this.plan.current.has(id))||!this.canPrefetch())return
  while(this.ahead.length&&this.pending.size<cap&&this.pending.size+this.plan.slots.length<this.plan.capacity){
   const id=this.ahead.shift()!
   if(this.plan.current.has(id)||this.pending.has(id)||this.fault.has(id)||this.retryAt?.has(id))continue
   this.pending.add(id);this.filling.add(id)
   void this.fetch(id)
  }
 }
 private async fetch(id:number){
  const {signal}=this.stream
  let temporary=false
  try{
   const url=urlFor(this.plan.catalog,id),low=this.opening||this.filling.has(id)
   const job=!low&&this.thread?.read(id,url)
   let reply=job?await job:undefined
   if(!reply){
    if(signal.aborted||!this.accepts(id))return
    const bounded=typeof AbortSignal.any==='function'&&typeof AbortSignal.timeout==='function'
     ?AbortSignal.any([signal,AbortSignal.timeout(10_000)]):signal
    temporary=true
    const r=await fetch(url,{signal:bounded,priority:low?'low':'auto'})
    if(!r.ok){temporary=temporaryPageError(r);throw Error('Page '+id+' is unavailable')}
    reply={id,raw:await r.arrayBuffer()}
    temporary=false
   }
   if('unavailable' in reply){temporary=!!reply.temporary;throw Error('Page '+id+' is unavailable')}
   this.retryAt?.delete(id)
   this.pulls++
   let page:Load
   if('raw' in reply){
    this.transferred+=reply.raw.byteLength
    if(!this.accepts(id)||signal.aborted)return
    page={id,...await decodePage(reply.raw,this.admit)}
   }else{
    this.transferred+=reply.bytes
    page=reply
   }
   if(!this.accepts(id)||signal.aborted){close(page);return}
   this.ready.push(page)
  }catch{
   // One delayed retry only while wanted. Never reserve a slot for a
   // cooldown, or retry speculative, corrupt or missing image data.
   if(!signal.aborted&&this.plan.wanted.has(id)){
    if(temporary&&!this.retryAt?.has(id))(this.retryAt??=new Map()).set(id,performance.now()+1200)
    else {this.retryAt?.delete(id);this.fault.add(id)}
   }
  }finally{
   if(!this.ready.some(x=>x.id===id)){
    this.release(id)
    if(!this.opening)this.request()
   }
  }
 }
 // Build mipmaps only for the new tile. Regenerating the whole array would
 // rewrite hundreds of megabytes on a walk past closely spaced shelves.
 private put(slot:number,page:Load){
  const {gl}=this
  gl.activeTexture(gl.TEXTURE0)
  gl.bindFramebuffer(gl.FRAMEBUFFER,this.copy)
  gl.bindTexture(gl.TEXTURE_2D,this.staging)
  for(let i=0;i<2;i++){
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,i?page.finish:page.color)
   gl.generateMipmap(gl.TEXTURE_2D)
   gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.arrays[i])
   for(let mip=0;mip<3;mip++){
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.staging,mip)
    gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY,mip,0,0,slot,0,0,pageW>>mip,pageH>>mip)
   }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  this.uploads++
 }
 private canPrefetch(){
  const link=(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection
  return !link?.saveData&&!['slow-2g','2g','3g'].includes(link?.effectiveType??'')
 }
 // A direct UHD entry can use spare setup time for the central door
 // cells. The base image queue still owns all six decoder slots.
 prime(admit:DecodeGate){
  if(this.size!==1024||this.plan.probing||!this.canPrefetch())return
  this.admit=admit
  this.ahead=entryPages(this.plan.catalog,false).slice(0,8)
  this.opening=true
  this.request()
 }
 // Consume the first, already issued visibility fence while the movie
 // plays. Never draw an additional frame or advance the game clock.
 warm(now:number){
  if(this.size!==1024||this.plan.probing>1||now<this.nextWarm||!this.busy||!this.canPrefetch())return
  if(this.admit&&!this.ready.length)return
  this.nextWarm=now+(this.admit?90:125)
  this.frame(1,true)
 }
 frame(max=2,opening=false,dt=0){
  if(this.stream.signal.aborted)return false
  const enter=this.opening&&!opening
  this.opening=opening
  if(enter&&this.admit){this.admit=undefined;this.ahead.length=0}
  this.collect()
  const now=performance.now()
  if(enter||this.retryAt?.size&&this.retryDue(now))this.request()
  if(this.size===1024?this.probe.deferNativeDraw(now,dt):this.probe.deferDraw(now,this.observed,dt))return false
  if(this.ready.length>1){
   const priority=(p:Load)=>this.plan.wanted.has(p.id)?this.plan.score[p.id]:0
   this.ready.sort((a,b)=>priority(b)-priority(a))
  }
  max=this.transfers.limit(this.uploads,max)
  while(this.ready.length&&max-->0){
   const p=this.ready.shift()!
   const slot=this.plan.slotFor(p.id,now,this.filling.has(p.id))
   if(slot>=0)this.put(slot,p)
   close(p);this.release(p.id);this.request()
  }
  this.aging=this.plan.advance(now)
  if(this.plan.modified){
   const {gl}=this
   gl.activeTexture(gl.TEXTURE0)
   gl.bindTexture(gl.TEXTURE_2D,this.index)
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,area,SURFACE_CAPACITY,gl.RG_INTEGER,gl.UNSIGNED_BYTE,this.plan.table)
   this.plan.modified=false
  }
  return true
 }
 get busy(){return this.aging||this.probe.pending||this.pending.size>0||this.retryDue(Infinity)}
 stats(){
  const {plan}=this
  return {probes:plan.probing,pages:plan.slots.length,drawn:this.rendered,wanted:plan.order.length,
   visible:plan.order.filter(key=>plan.current.has(key)).length,pulls:this.pulls,bytes:this.transferred,
   uploads:this.uploads,failed:this.fault.size,busy:this.busy,
   decodedByWorker:this.thread?.decoded??0,buffersByWorker:this.thread?.buffers??0}
 }
 dispose(){
  const {gl}=this
  this.stream.abort()
  this.retryAt?.clear()
  this.thread?.dispose()
  for(const item of this.ready)close(item)
  this.ready.length=0
  this.probe.dispose(gl)
  gl.deleteBuffer(this.read)
  gl.deleteFramebuffer(this.copy)
  for(const item of [this.index,...this.arrays,this.staging])gl.deleteTexture(item)
  this.demand.dispose()
  this.program.dispose()
 }
}
