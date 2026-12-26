/** Mouldings, pressed shells and flexible paper. All patches share the level's
 * interleaved vertex format and the same measured scan scale as Model. */
import type {Vec} from '../../../shared/site.ts'
import {type Model} from '../geometry.ts'
import * as M from '../material.ts'
import {sub,add,len,mul,unit,cross,TAU} from '../frame.ts'

type Sample=(u:number,v:number)=>Vec
/** A regular patch, oriented so U cross V points out of the surface. */
export function fabric(b:Model,nx:number,ny:number,sample:Sample,m:M.Paint,wrap=false,reverse=false,project?:(p:Vec)=>[number,number]){
 const {s,style}=b.patchData(m)
 const pitch=nx+1
 const points:Vec[]=[]
 const index=s.vertices
 s.reserve(pitch*(ny+1),6*nx*ny)
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)points.push(b.frame.world(sample(i/nx,j/ny)))
 // On scanned material the distances between vertices are physical.
 // Projection plates have their own registration and keep their original UVs.
 const local=!!(m.local||m.uv),[x,y,u,v]=m.uv??[0,0,1,1]
 const U=new Float64Array(nx+1),V=new Float64Array(ny+1)
 if(!local){
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const k=j*pitch+i
   if(i)U[i]+=len(sub(points[k],points[k-1]))*m.repeat/(ny+1)
   if(j)V[j]+=len(sub(points[k],points[k-pitch]))*m.repeat/(nx+1)
  }
  for(let i=1;i<=nx;i++)U[i]+=U[i-1]
  for(let j=1;j<=ny;j++)V[j]+=V[j-1]
 }
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const k=j*pitch+i,f=index+k
  const a=points[i?k-1:wrap?k+nx-1:k],c=points[i<nx?k+1:wrap?k-nx+1:k]
  const d=points[j?k-pitch:k],e=points[j<ny?k+pitch:k]
  const tangent=add(unit(sub(c,points[k])),unit(sub(points[k],a)))
  const bitangent=add(unit(sub(e,points[k])),unit(sub(points[k],d)))
  const N=unit(cross(tangent,bitangent))
  const xy=project?.(sample(i/nx,j/ny))
  const aU=xy?x+u*xy[0]:local?x+u*i/nx:.031+U[i]
  const aV=xy?y+v*xy[1]:local?y+v*(1-j/ny):.037+V[ny]-V[j]
  s.put(points[k],reverse?mul(N,-1):N,aU,aV,style)
  if(i&&j){
   if(reverse)s.quad(f-pitch-1,f-1,f,f-pitch)
   else s.quad(f-pitch-1,f-pitch,f,f-1)
  }
 }
}
// A loft row gives height, full width, depth, lateral and fore/aft offsets.
// Normalized square powers give subtly flattened sides without sharp edges.
export type Row=[number,number,number,number?,number?]
const power=(f:number,n:number)=>Math.sign(f)*Math.abs(Math.abs(f)<1e-10?0:f)**n
export function perimeter(r:Row,k:number,p=.5):Vec{
 const [y,w,d,x=0,z=0]=r,a=TAU*k
 return [x+w*.5*power(Math.cos(a),p),y,z-d*.5*power(Math.sin(a),p)]
}
export function mould(b:Model,rows:Row[],m:M.Paint,n=20,p=.48,close=true){
 const phase=m.local?0:Math.round(n/4)/n
 fabric(b,n,rows.length-1,(u,v)=>perimeter(rows[Math.round(v*(rows.length-1))],u+phase,p),m,true)
 if(!close)return
 for(const top of [false,true]){
  const r=top?rows.at(-1)!:rows[0]
  const [y,w,d,x=0,z=0]=r
  const {s,style}=b.patchData(m),base=s.vertices
  const [offU,offV,du,dv]=m.uv??[0,0,m.local?1:w*m.repeat,m.local?1:d*m.repeat]
  const N=b.frame.axis([0,top?1:-1,0])
  s.reserve(n+1,n*3)
  s.put(b.frame.world([x,y,z]),N,offU+du*.5,offV+dv*.5,style)
  for(let i=0;i<n;i++){
   const pt=perimeter(r,i/n,p)
   s.put(b.frame.world(pt),N,offU+du*(.5+(pt[0]-x)/w),offV+dv*(.5+(pt[2]-z)/d),style)
   if(top)s.tri(base,base+1+i,base+1+(i+1)%n)
   else s.tri(base,base+1+(i+1)%n,base+1+i)
  }
 }
}
export function seam(b:Model,row:Row,r:number,m:M.Paint,n=20,p=.48){
 b.tube(Array.from({length:n+1},(_,i)=>perimeter(row,i/n,p)),r,m,5)
}
export function join(...paths:Vec[][]){
 return paths.flatMap((path,i)=>i?path.slice(1):path)
}

/** Broad injection-moulded trays need interior vertices to sample light
 * under a second shelf. Both skins share the exact rounded grid boundary.
 * The flat cap UVs remain a true planar projection over all triangles. */
export function tray(b:Model,rows:Row[],m:M.Paint,n=14,p=.25){
 const sample=(row:Row,a:number,c:number):Vec=>{
  const [y,w,d,x=0,z=0]=row
  const t=2/p,f=(Math.abs(a)**t+Math.abs(c)**t)**(1/t)
  const r=f===0?0:Math.max(Math.abs(a),Math.abs(c))/f
  return [x+w*.5*a*r,y,z-d*.5*c*r]
 }
 const edge=(u:number,v:number):Vec=>{
  const row=rows[Math.round(v*(rows.length-1))]
  const t=u*8
  if(t<=2)return sample(row,1-t,1)
  if(t<=4)return sample(row,-1,3-t)
  if(t<=6)return sample(row,t-5,-1)
  return sample(row,1,t-7)
 }
 fabric(b,4*n,rows.length-1,edge,m,true)
 for(const top of [true,false]){
  const row=top?rows.at(-1)!:rows[0]
  const [,w,d,x=0,z=0]=row
  const N=b.frame.axis([0,top?1:-1,0])
  const {s,style}=b.patchData(m),start=s.vertices,pitch=n+1
  s.reserve(pitch*pitch,6*n*n)
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const q=sample(row,2*i/n-1,2*j/n-1),k=start+j*pitch+i
   s.put(b.frame.world(q),N,.017+(q[0]-x+w/2)*m.repeat,.053+(q[2]-z+d/2)*m.repeat,style)
   if(i&&j){
    if(top)s.quad(k-pitch-1,k-pitch,k,k-1)
    else s.quad(k-pitch-1,k-1,k,k-pitch)
   }
  }
 }
}

/** Sheet-metal uprights have a constant bend radius along their length.
 * Keep the large flat faces on Model's normal lighting charts, but roll
 * the four returns with independent, physically sized texture coordinates.
 * End caps have their own perpendicular normals and a solid cross section. */
export function rolled(b:Model,p:Vec,size:Vec,m:M.Paint,r:number,verticalGrain=false){
 const [w,h,d]=size,W=w-2*r,D=d-2*r
 if(W<=0||D<=0||m.uv||m.local)throw Error('Check rolled stock dimensions and finish')
 b.at(p,0,()=>{
  if(verticalGrain)b.at([0,0,0],0,()=>b.box([0,0,0],[h,W,d],m,0,51),0,Math.PI/2)
  else b.box([0,0,0],[W,h,d],m,0,60)
  for(const s of [-1,1])b.box([s*(W+r)*.5,0,0],[r,h,D],m,0,s>0?13:14)
  const {s,style}=b.patchData(m),span=m.repeat
  const n=3
  for(let j=0;j<4;j++){
   const x=(j===0||j===3?1:-1)*W*.5,z=(j<=1?-1:1)*D*.5
   const k=s.vertices
   s.reserve((n+1)*4+2,n*12)
   for(const sign of [-1,1]){
    const cy=sign*h*.5,N=b.frame.axis([0,sign,0])
    const start=s.vertices
    s.put(b.frame.world([x,cy,z]),N,.317,.411,style)
    for(let i=0;i<=n;i++){
     const a=(j+i/n)*TAU/4,c=Math.cos(a),t=-Math.sin(a)
     const pt=b.frame.world([x+r*c,cy,z+r*t])
     s.put(pt,N,.317+r*c*span,.411+r*t*span,style)
     s.put(pt,b.frame.axis([c,0,t]),.317+a*r*span,.411-cy*span,style)
     if(i){
      const u=start+2*i
      if(sign>0)s.tri(start,u-1,u+1)
      else s.tri(start,u+1,u-1)
      if(sign>0)s.quad(k+2*i,k+2*i+2,u+2,u)
     }
    }
   }
  }
 })
}
