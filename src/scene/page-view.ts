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
