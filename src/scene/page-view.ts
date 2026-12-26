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
