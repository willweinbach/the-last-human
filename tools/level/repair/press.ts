/** Rounded cuts, bends and pressed returns. All dimensions give the outside
 * surface. The die radius and flange depth set the shape of each bend. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,TAU} from '../frame.ts'
import {fabric} from '../humans/shape.ts'
import * as M from '../material.ts'

type Band=[z:number,w:number,h:number,r:number]
const corner=(u:number,n:number,w:number,h:number,r:number,z:number):Vec=>{
 const k=Math.round(u*4*(n+1)),q=Math.floor(k/(n+1))%4,j=k%(n+1)
 const a=(q+j/n)*TAU/4
 return [(q===0||q===3?1:-1)*(w/2-r)+r*Math.cos(a),(q<2?1:-1)*(h/2-r)+r*Math.sin(a),z]
}
export function wall(b:Model,taper:Band[],mat:M.Paint,steps=4,reverse=false){
 fabric(b,4*(steps+1),taper.length-1,(u,v)=>{
  const [z,w,h,r]=taper[Math.round(v*(taper.length-1))]
  return corner(u,steps,w,h,r,z)
 },mat,true,reverse)
}
/** A rectangular photographic layer fitted to the plane of a stamped part.
 * Preserve UV continuity into the small corner sectors without tiling. */
function crop(m:M.Paint,w:number,h:number,t:number,d:number):M.Paint{
 const [u0,v0,du,dv]=m.uv??[0,0,m.local?1:m.repeat*w,m.local?1:m.repeat*h*16/9]
 return M.portion(m,u0,v0+t*dv,du,d*dv)
}
export function face(b:Model,w:number,h:number,r:number,m:M.Paint,n=4){
 const pad=Math.min(w*.48,h*.48,r)
 b.face(O,w,h-2*pad,crop(m,w,h,pad/h,1-2*pad/h))
 // Register the rounded ends back to the same physical plane. Using
 // angular distance as a texture axis pinches the scan at the tangent.
 const tile=crop(m,w,h,0,1)
 for(const s of [-1,1]){
  fabric(b,1,n,(u,v)=>{
   const a=v*TAU/4
   return [(u-.5)*(w-2*pad+2*pad*Math.cos(a)),s*(h/2-pad+pad*Math.sin(a)),0]
  },tile,false,s<0,([x,y])=>[.5+x/w,.5-y/h])
 }
}
/** Plate faces +Z and grows backward from its face. The side band is
 * separate from the face so e.g. a cut metal rim can stay silver. */
export function pressed(b:Model,p:Vec,w:number,h:number,d:number,r:number,front:M.Paint,rim:M.Paint,roll:number,steps=4,back?:M.Paint){
 const bevel=Math.min(.46*d,.78*r,roll)
 const inset=(z:number,v:number):Band=>[z,w-2*v,h-2*v,r-v]
 b.at(p,0,()=>{
  const lip=bevel*.274
  wall(b,[inset(-d,0),inset(-bevel,0),inset(-lip,lip),inset(0,bevel)],rim,steps)
  face(b,w-2*bevel,h-2*bevel,r-bevel,front,steps)
  if(back)b.at([0,0,-d],Math.PI,()=>face(b,w,h,r,back,steps))
 })
}
/** A rolled bezel with an actual through opening. */
export function bezel(b:Model,p:Vec,w:number,h:number,d:number,r:number,border:number,m:M.Paint,n=4){
 const q=Math.min(.34*border,.35*d,.68*r)
 const innerR=Math.max(.00014,r-border)
 const a=w-2*border,c=h-2*border
 b.at(p,0,()=>wall(b,[
  [-d,w,h,r],[-q,w,h,r],[0,w-q*2,h-q*2,r-q],[0,a+q*2,c+q*2,innerR+q],[-q,a,c,innerR],[-d,a,c,innerR]
 ],m,n))
}
/** Pierced elongated slots. A countersunk lip continues into a burnished
 * inner wall. Solid islands lock edge to edge, without an alpha cutout. */
export function slots(b:Model,p:Vec,cols:number,rows:number,w:number,h:number,sw:number,sh:number,d:number,m:M.Paint,wallMat:M.Paint,offset=false){
 const W=w/cols,H=h/rows,r=sh*.462,bevel=Math.min(d*.47,r*.23)
 if(sh>=H||sw>=W||r>=sw*.5)throw Error('Slot die too wide')
 const steps=2,count=4*(steps+1)
 // A square grid and rounded hole share the same corner samples. Repeated
 // perimeter positions are resolved by a short length along each side.
 for(let j=0;j<rows;j++){
  const odd=offset&&j%2===1
  for(let i=0;i<cols-Number(odd);i++){
   const x=p[0]-w/2+(i+(odd?1:.5))*W,y=p[1]+(j+.5)*H-h/2
   b.at([x,y,p[2]],0,()=>{
    fabric(b,count,1,(u,v)=>{
     if(v)return corner(u,steps,sw,sh,r,-bevel)
     const z=0
     const k=Math.round(u*count),q=Math.floor(k/(steps+1))%4,t=k%(steps+1)
     const dx=(q===0||q===3?1:-1)*W/2,dy=(q<2?1:-1)*H/2
     if(t===1)return [dx,dy,z]
     const trimX=sw*.5-r,trimY=sh*.5-r
     return (q+t/2)%2===0?[dx,Math.sign(dy)*trimY,z]:[Math.sign(dx)*trimX,dy,z]
    },m,true)
    wall(b,[[-bevel,sw,sh,r],[-d,sw,sh,r]],wallMat,steps)
   })
  }
  if(odd)for(const k of [-1,1])b.face([p[0]+k*(w/2-W/4),p[1]+(j+.5)*H-h/2,p[2]],W/2,H,m)
 }
}
