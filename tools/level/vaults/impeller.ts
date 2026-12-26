/** Swept, twisted, closed composite blades. The UVs are measured over
 * the chord and span in metres. All nine blades share the fan's surface
 * batch and the same rigid shaft transform as the drive hub. */
import {type Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {TAU,sub,cross,unit,mul,dot} from '../frame.ts'
import * as M from '../material.ts'

const resin=M.surface('#44484c',.378,.21,'toughCase')
const scoured=M.surface('#7b7975',.39,.29,'swirls')
const rubber=M.surface('#2b2b2b',.581,.018,'grip')

export function impeller(b:Model,s:number){
 const {s:seg,style:coat}=b.patchData(resin)
 const cap=b.patchData(rubber).style,edge=b.patchData(scoured).style
 const nr=18,nc=12,blades=9
 seg.reserve(blades*2*(nr+1)*(nc+1)+blades*8*(nr+nc),blades*12*(nr*nc+nr+nc))
 for(let k=0;k<blades;k++){
  const phase=k*TAU/blades
  const centre=b.frame.world([0,0,0])
  const U=b.frame.axis([Math.cos(phase),Math.sin(phase),0])
  // Incline the projection toward the root chord. The two fans have
  // opposite twists and therefore opposite projection angles.
  const V=b.frame.axis([-.90475*Math.sin(phase),.90475*Math.cos(phase),-s*.42594])
  const at=(r:number,c:number,front:number):Vec=>{
   const t=c*2-1
   // Higher incidence near the root, broad swept tip and a slight curl
   // over the last 9 mm at the shroud. Maximum radius below 314 mm.
   const R=.081+.228*r-.0023*t*t*r+.0034*r**7
   const angle=phase-s*(.17*r+.244*r*r)+t*(.212+.093*Math.sin(r*2.11))
   const z=.005-s*t*(.029-.013*r)+(.009+.004*r)*(1-t*t)+.017*r**12+front*(.0054-.003*r)
   return b.frame.world([R*Math.cos(angle),R*Math.sin(angle),z])
  }
  // Concentrate stations along the tight rise where the mould curls
  // over the rim. Share the exact same samples with the tip wall.
  const radius=(a:number)=>a*(1.335-.335*a)
  for(const face of [1,-1]){
   for(let i=0;i<=nr;i++)for(let j=0;j<=nc;j++){
    const r=radius(i/nr),c=j/nc
    const p=at(r,c,face)
    const A=sub(at(r+.002,c,face),at(r-.002,c,face))
    const B=sub(at(r,c+.002,face),at(r,c-.002,face))
    const n=mul(unit(cross(A,B)),face)
    // The chord widens toward the tip. Project the mould finish
    // in the blade frame so the outer grain does not widen with it.
    const d=sub(p,centre)
    seg.put(p,n,dot(d,U)*resin.repeat+k*.12,dot(d,V)*resin.repeat,coat)
    if(i&&j){
     const h=seg.vertices-1,t=h-nc-1
     if(face===1)seg.quad(t-1,h-1,h,t)
     else seg.quad(t,h,h-1,t-1)
    }
   }
  }
  // Walk the four edges counterclockwise as seen looking into the fan.
  for(let i=0;i<4;i++){
   const n=i%2?nc:nr
   const wall=(a:number,face:number)=>at(i===0?radius(a):i===1?1:i===2?radius(1-a):0,i===0?0:i===1?a:i===2?1:1-a,face)
   const sideNormal=(a:number)=>unit(cross(sub(wall(a,-1),wall(a,1)),sub(wall(a+.0004,1),wall(a-.0004,1))))
   let arc=0
   for(let j=0;j<n;j++){
    const u=j/n,v=(j+1)/n
    const A=wall(u,1),B=wall(u,-1),C=wall(v,-1),D=wall(v,1)
    const near=sideNormal(u),far=sideNormal(v),first=seg.vertices
    const m=i===1?cap:i===2&&k===1?edge:coat
    const pitch=(m===cap?rubber:m===edge?scoured:resin).repeat
    // Each ruled edge unrolls exactly in axial height and projected
    // length. Preserve the shear at a twisted root instead of flattening
    // both boundary curves to the same horizontal line.
    const u0=arc*pitch,span=sub(D,A),dz=dot(span,b.frame.n)
    arc+=Math.sqrt(Math.max(0,dot(span,span)-dz*dz))
    const height=(p:Vec)=>dot(sub(p,centre),b.frame.n)*pitch
    seg.put(A,near,u0,height(A),m);seg.put(B,near,u0,height(B),m)
    seg.put(C,far,arc*pitch,height(C),m);seg.put(D,far,arc*pitch,height(D),m)
    seg.quad(first,first+1,first+2,first+3)
   }
  }
 }
}
