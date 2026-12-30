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

/** Retain the same probe budget for changes in the scene and the lens. */
export function probeDue(elapsed:number,changed:boolean,last:Float32Array,clip:ArrayLike<number>){
 if(elapsed<146)return false
 if(changed||elapsed>=1340)return true
 for(let j=0;j<16;j++)if(Math.abs(last[j]-clip[j])>=.012)return true
 return false
}

const clock=()=>performance.now()

/** A signalled fence covers the probe, but the CPU copy on Metal can
 * still wait behind newer renders. Only after measuring a slow copy,
 * give an already backlogged GPU one refresh to drain. Keep the probe
 * and poll it as usual on the next tick. */
export class ProbeFence{
 private sync:WebGLSync|null=null
 private misses=0
 private deferred=false
 private slowUntil=-Infinity
 get pending(){return this.sync!==null}
 submit(gl:WebGL2RenderingContext){
  if(this.sync)return
  this.misses=0
  this.deferred=false
  this.sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 }
 dispose(gl:WebGL2RenderingContext){
  if(this.sync)gl.deleteSync(this.sync)
  this.sync=null
 }
 collect(gl:WebGL2RenderingContext,read:WebGLBuffer,bytes:Uint8Array<ArrayBuffer>,now=clock){
  if(!this.sync)return false
  const status=gl.clientWaitSync(this.sync,0,0)
  if(status===gl.TIMEOUT_EXPIRED){this.misses++;return false}
  this.dispose(gl)
  if(status===gl.WAIT_FAILED)return false
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,read)
  const start=now()
  try{gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,bytes)}
  finally{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)}
  const end=now()
  // Half a 60 Hz frame lost to one copy. Forget it after a few probes.
  if(end-start>=8)this.slowUntil=end+680
  return true
 }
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
