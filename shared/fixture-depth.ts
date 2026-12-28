/** Static visibility from each emitter's optical centre, independent of
 * the diffuse bake. Hemioctahedral 160² tiles, up to 512 lamps, one
 * depth comparison texture. A scanline resets at every tile boundary.
 * Packed as two delta planes to avoid a second transfer or fetch. */
import {unpackCorners} from './corner-light.ts'
export const lampSide=160, across=24
const tag=0x3130444c // LD01
export function packFixtureDepth(depth:Uint16Array,count:number){
 if(!count||count>512||depth.length!==count*lampSide**2)throw Error('Invalid fixture field')
 const n=depth.length,result=new Uint8Array(n*2+4)
 new DataView(result.buffer).setUint32(0,tag,true)
 let before=0
 for(let i=0;i<n;i++){
  if(i%lampSide===0)before=0
  const next=depth[i],delta=next-before
  result[4+i]=delta;result[4+n+i]=delta>>8;before=next
 }
 return result
}
export function lightPackage(payload:Uint8Array<ArrayBuffer>,vertices:number,lamps:number){
 const start=4+4*vertices
 if(payload.length<=start)return {corners:unpackCorners(payload,vertices)}
 const n=lamps*lampSide**2
 if(lamps<1||lamps>512||payload.length!==start+4+n*2||
    new DataView(payload.buffer,payload.byteOffset+start,4).getUint32(0,true)!==tag)
  throw Error('Invalid fixture depth layout')
 const corners=unpackCorners(payload.subarray(0,start),vertices)
 const width=across*lampSide,height=Math.ceil(lamps/across)*lampSide
 const depth=new Uint16Array(width*height)
 let j=start+4
 for(let id=0;id<lamps;id++){
  const tile=(id%across)*lampSide+Math.floor(id/across)*lampSide*width
  for(let y=0;y<lampSide;y++){
   let prior=0,k=tile+y*width
   for(let x=0;x<lampSide;x++,k++,j++){
    prior=(prior+payload[j]+(payload[n+j]<<8))&65535
    depth[k]=prior
   }
  }
 }
 return {corners,depth}
}

