import {stations,stationNames} from '../../shared/site.ts'

export type Viewpoint={x:number;y:number;z:number;yaw:number;pitch:number}
/** A second draw of the closest instrument, on top of its always-available
 * bank. Its address is chosen on the CPU. No extra fragment sampler. */
export function nearestInstrument(view:Viewpoint,previous=-1){
 const {x,y,z,yaw,pitch}=view
 const fx=Math.sin(yaw)*Math.cos(pitch),fy=Math.sin(pitch),fz=-Math.cos(yaw)*Math.cos(pitch)
 let best=2.75**2,chosen=-1
 for(let i=0;i<stationNames.length;i++){
  const [u,v,w]=stations[stationNames[i]].p
  const dx=u-x,dy=v-y,dz=w-z
  const r2=dx*dx+dy*dy+dz*dz
  if(r2>10.25)continue
  const ahead=dx*fx+dy*fy+dz*fz
  if(ahead<-.29)continue
  // A little hysteresis at the two consoles facing one another avoids
  // switching textures on every footfall when walking the middle line.
  const score=r2-.54*Math.max(ahead,0)**2-(i===previous?.48:0)
  if(score<best){best=score;chosen=i}
 }
 return chosen
}
