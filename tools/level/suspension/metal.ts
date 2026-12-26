/** Pressed and bent stock. Dimensions are in metres. A custom face uses the
 * same position, normal, material and UV encoding as Model's solids. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {cross,sub,unit,mul} from '../frame.ts'

export const signs=[-1,1] as const
export const rolled=M.surface('#bfc9ce',.367,.714,'aluminum',3.85)
export const zincPlate=M.surface('#b5bfbe',.447,.61,'steel',3.1)
export const anodized=M.surface('#565b61',.488,.59,'titan')
export const epdm=M.surface('#282a2c',.701,.025,'rubberBoot')
export const liner=M.surface('#3b3937',.617,.064,'charcoal')

export function stock(b:Model,m:M.Paint){
 return b.patchData(m)
}

/** A folded strip extruded along Z. Each pair of adjacent profile points
 * bounds a face. The back, which bears on the adjacent sheet, can be omitted. */
export function fold(b:Model,profile:[number,number][],z0:number,z1:number,m:M.Paint){
 const {s,style}=stock(b,m),r=m.repeat
 s.reserve((profile.length-1)*4,(profile.length-1)*6)
 let v=(b.frame.p[2]*.493+b.frame.p[0]*.617+b.frame.p[1]*.174)%1
 for(let j=1;j<profile.length;j++){
  const [x,y]=profile[j-1],[u,w]=profile[j]
  const a=b.frame.world([x,y,z0]),c=b.frame.world([u,w,z0])
  const d=b.frame.world([x,y,z1]),e=b.frame.world([u,w,z1])
  const normal=unit(cross(sub(c,a),sub(d,a)))
  const h=v+Math.hypot(x-u,y-w)*r
  const i=s.vertices
  s.put(a,normal,z0*r,v,style);s.put(c,normal,z0*r,h,style)
  s.put(e,normal,z1*r,h,style);s.put(d,normal,z1*r,v,style)
  s.quad(i,i+1,i+2,i+3)
  v=h
 }
}

/** A sheet section, including rounded or twisted shapes. The custom normal
 * is the local derivative so it follows the actual pitch across a blade. */
export function patch(b:Model,m:M.Paint,nx:number,ny:number,f:(u:number,v:number)=>Vec,
 span:[number,number]|((p:Vec,u:number,v:number)=>[number,number])=[1,1],back=false){
 const {s,style}=stock(b,m)
 const stride=nx+1
 s.reserve(stride*(ny+1),nx*ny*6)
 for(let j=0;j<=ny;j++)for(let k=0;k<=nx;k++){
  const u=k/nx,v=j/ny
  const du=sub(f(Math.min(1,u+.0001),v),f(Math.max(0,u-.0001),v))
  const dv=sub(f(u,Math.min(1,v+.0001)),f(u,Math.max(0,v-.0001)))
  const n=unit(cross(du,dv)),i=s.vertices
  const p=f(u,v)
  const [x,y]=typeof span==='function'?span(p,u,v):[u*span[0],(1-v)*span[1]]
  s.put(b.frame.world(p),b.frame.axis(back?mul(n,-1):n),x,y,style)
  if(k&&j){
   if(back)s.quad(i-stride-1,i-1,i,i-stride)
   else s.quad(i-stride-1,i-stride,i,i-1)
  }
 }
}
