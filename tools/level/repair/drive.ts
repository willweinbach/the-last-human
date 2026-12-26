/** T10. Shared nominal six-lobe envelope, in metres, for the loose
 * fasteners and the matching ESD driver. Representational CAD profile. */
import type {Model} from '../geometry.ts'
import type {Paint} from '../material.ts'
import {nZ,TAU} from '../frame.ts'
import {fabric} from '../humans/shape.ts'

export const facets=72
export function star(angle:number,key=false){
 const q=.5+.5*Math.cos(angle*6)
 // Tighten the tips slightly while keeping the root and crest dimensions.
 const crest=q*(.81+.19*q)
 return .001008+.000392*crest-(key?.00005:0)
}

/** Machine the tip and shaft together. The first 0.1 mm is a narrow
 * lead chamfer, followed by a parallel 2.08 mm engagement length. */
export function driverTip(b:Model,m:Paint){
 const shapes=[[-.07497,-.000067,0],[-.07487,0,0],[-.07279,0,0],
  [-.07237,0,.27],[-.07183,0,.87],[-.0716,0,1]]
 const at=(a:number,j:number)=>{
  const [z,offset,f]=shapes[j]
  const r=(star(a,true)+offset)*(1-f)+.0015*f
  return [r*Math.cos(a),r*Math.sin(a),z] as [number,number,number]
 }
 fabric(b,facets,shapes.length-1,(u,v)=>at(TAU*u,Math.round(v*(shapes.length-1))),m,true)
 const {s,style}=b.patchData(m),k=s.vertices,n=b.frame.axis(nZ)
 s.reserve(facets+1,facets*3)
 s.put(b.frame.world([0,0,shapes[0][0]]),n,0,0,style)
 for(let j=0;j<facets;j++){
  const p=at(TAU*j/facets,0)
  s.put(b.frame.world(p),n,p[0]*m.repeat,-p[1]*m.repeat,style)
  s.tri(k,k+1+(j+1)%facets,k+j+1)
 }
}
