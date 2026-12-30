import {gateNames,type GateID} from '../../shared/site.ts'
import type {Walking} from '../../shared/walk.ts'

/** An agent can move the doors while the player is standing still.
 * Encode three phases per visible passage. A two-thirds stroke reveals the
 * middle of each panel. Observe again when the leaves stop. */
export function leafPhases(doors:Walking['doors'],visible:ReadonlySet<GateID>){
 let key=0
 for(const id of gateNames){
  key*=3
  if(!visible.has(id))continue
  const {open,target}=doors[id]
  if(open===0||open===1)key+=2*open
  else if(target)key+=open>=2/3?1:0
  else key+=open<=1/3?1:2
 }
 return key
}

/** Door and viewport changes keep priority even on a backed-up renderer. */
export function probeDue(elapsed:number,changed:boolean,last:Float32Array,clip:ArrayLike<number>,pressured=false){
 if(elapsed<146)return false
 if(changed||elapsed>=1340)return true
 if(pressured&&elapsed<400)return false
 for(let j=0;j<16;j++)if(Math.abs(last[j]-clip[j])>=.012)return true
 return false
}

const clock=()=>performance.now()

// Keep two draws in flight under pressure so the GPU can start the
// next frame while the browser reports completion of the first.
const maxDraws=2

/** Metal can block a copy behind commands submitted after the read.
 * Put the fence after the final pass, and keep input and radio running
 * while the renderer drains. Only pace other draws on a deep backlog. */
export class ProbeFence{
 private readonly queue:WebGLSync[]=[]
 private reading=false
 private submitted=-Infinity
 private pressureUntil=-Infinity
 private limitUntil=-Infinity
 private misses=0
 private deferred=false
 private slowUntil=-Infinity
 get pending(){return this.reading}
 pressured(now:number){return now<this.pressureUntil}
 submit(gl:WebGL2RenderingContext,read=true,now=clock()){
  if(this.reading&&read)return
  // A resize or safety draw may bypass a pending fence. A new fence
  // covers the original read and all earlier work, so retire the rest.
  const sample=read||this.reading
  if(sample)this.dispose(gl)
  else if(now>=this.limitUntil){
   if(this.queue.length)this.dispose(gl)
   return
  }
  const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(!sync)return
  if(this.queue.length===maxDraws)gl.deleteSync(this.queue.shift()!)
  this.queue.push(sync)
  this.reading=sample
  this.submitted=now
  this.misses=0
  this.deferred=false
  gl.flush()
 }
 dispose(gl:WebGL2RenderingContext){
  for(const sync of this.queue)gl.deleteSync(sync)
  this.queue.length=0
  this.reading=false
 }
 collect(gl:WebGL2RenderingContext,read:WebGLBuffer,bytes:Uint8Array<ArrayBuffer>,now=clock){
  // Ordinary frame fences never refer to a pixel buffer. A read is
  // always the only element in the queue.
  while(this.queue.length){
   const status=gl.clientWaitSync(this.queue[0],0,0)
   if(status===gl.TIMEOUT_EXPIRED){this.misses++;return false}
   gl.deleteSync(this.queue.shift()!)
   if(!this.reading)continue
   this.reading=false
   if(status===gl.WAIT_FAILED)return false
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,read)
   const start=now()
   try{gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,bytes)}
   finally{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)}
   const end=now()
   if(end-start>=8)this.slowUntil=end+680
   if(end-start>=17)this.pressureUntil=end+3000
   return true
  }
  return false
 }
 // One outstanding sample at a time. Allow a short pipeline on other
 // frames and bound waits even if a driver stops signalling.
 deferNativeDraw(now:number,dt:number){
  if(!this.queue.length||!(dt>0))return false
  const age=now-this.submitted
  if(!this.pending)return this.queue.length>=maxDraws&&now<this.limitUntil&&age<96
  if(age>=40&&age<300)this.pressureUntil=now+3000
  if(age>=96&&age<300)this.limitUntil=now+1250
  return age<146
 }
 // Smaller page banks usually overlap with a draw. Keep their existing
 // one-refresh limit, only after a measured slow copy.
 deferDraw(now:number,issued:number,dt:number){
  if(!this.pending||this.deferred||this.misses<2||now>=this.slowUntil)return false
  // Two polls can be very close together at high refresh rates. Never
  // extend a frame that is already slow, or a single still draw.
  if(now-issued<26||!(dt>0&&dt<.025))return false
  this.deferred=true
  return true
 }
}

/** Each native page uploads two 672 × 572 RGBA planes. Back-to-back
 * pairs can leave enough work in flight to block input for a refresh
 * on Metal. Keep the highest priority page moving on the next frame.
 * Count actual uploads, not requests or evictions. */
export class UploadWindow{
 private last=0
 limit(uploaded:number,max:number){
  const pair=uploaded-this.last>=2
  this.last=uploaded
  // Film warmup and offline stills have their own explicit budgets.
  return max===2&&pair?1:max
 }
}
