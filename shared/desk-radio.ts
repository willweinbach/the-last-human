import type {Vec} from './site.ts'
import {agents,stations} from './site.ts'

// The pressed desk unit faces the operator. Use this transform for the
// model, the mouse ray, the centre reticle and the channel keys.
export const deskRadio={
 center:[1.156,.841,.336] as Vec,pitch:-1.24,width:.369,height:.198,
 keyX:-.056,keyY:.042,pitchY:.045
}
const {center:[x,y,z],pitch,width,height,keyX,keyY,pitchY}=deskRadio
const c=Math.cos(pitch),s=Math.sin(pitch)
export const radioPoint:Vec=[x,y,stations.launch.p[2]+z]
export function deskHit(eye:Vec,dir:Vec,touch=false){
 const dx=eye[0]-radioPoint[0],dy=eye[1]-radioPoint[1],dz=eye[2]-radioPoint[2]
 if(dz<.055||Math.hypot(dx,dz)>2.42)return
 const facing=s*dir[1]-c*dir[2]
 if(facing<=.04)return
 // Intersect the legend layer, not the surrounding desk or radio rack.
 const distance=(c*dz-s*dy-.016)/facing
 if(distance<=0)return
 const u=dx+dir[0]*distance,v=c*(dy+dir[1]*distance)+s*(dz+dir[2]*distance)
 const margin=touch?.056:.019
 if(Math.abs(u)>width/2+margin||Math.abs(v)>height/2+margin)return
 const i=Math.round((keyY-v)/pitchY)
 const channel=Math.abs(u-keyX)<.028&&Math.abs(keyY-pitchY*i-v)<.018?agents[i]:undefined
 return {channel}
}

