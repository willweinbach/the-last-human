/** Profiles used by the door and glazing system. +Z is the presentation face
 * and all dimensions are in metres. Cross-sections are sampled by length,
 * independent of how many vertices a corner needs. */
import {ShapeUtils,Vector2} from 'three'
import type {Vec} from '../../../shared/site.ts'
import type {Circuit} from '../../../shared/level.ts'
import type {Model} from '../geometry.ts'
import type {Paint} from '../material.ts'
import * as M from '../material.ts'
import {round,type Path} from '../formed.ts'
import {add,basis,cross,len,mul,sub,unit,X,Z,TAU} from '../frame.ts'

type Profile=[number,number][]

/** Lay the 2160 × 3840 prism sheet transversely. Each insert covers the
 * same physical area of acrylic, including on short hatch guides. */
export function prism(b:Model,p:Vec,w:number,h:number,color:string,emit:number,circuit:Circuit='always'){
 const source={...M.photograph('lampPrism',color,.356,.046),emit,circuit}
 const n=Math.max(1,Math.floor(w/Math.max(.235,h*1.78))),width=w/n
 const v=.883,u=v*(16/9)*h/width
 if(u>.965)throw Error('Prism sheet too narrow')
 for(let i=0;i<n;i++){
  const q=M.portion(source,(1-u)*.5,i%2?.5+v*.5:.5-v*.5,u,i%2?-v:v)
  b.plane(add(p,[(i+.5)*width-w*.5,0,0]),[0,-h,0],[width,0,0],q)
 }
}

/** Shallow drawn end caps use the original blank's planar coordinates.
 * Profile rows are axial distance and outside radius, in metres. Using
 * the lip circumference on the whole cap would pinch the hub texture. */
export function drawnCap(b:Model,p:Vec,axis:Vec,rows:Profile,stock:Paint,n=20){
 const [U,V]=basis(axis),{s,style}=b.patchData(stock)
 s.reserve(rows.length*n,(rows.length-1)*n*6)
 for(let k=0;k<rows.length;k++){
  const [d,r]=rows[k],first=s.vertices
  const [a,u]=rows[Math.max(k-1,0)],[c,v]=rows[Math.min(k+1,rows.length-1)]
  const center=add(p,mul(axis,d))
  for(let j=0;j<n;j++){
   const x=Math.cos(TAU*j/n),y=Math.sin(TAU*j/n)
   const radial=add(mul(U,x),mul(V,y))
   const normal=unit(add(mul(radial,c-a),mul(axis,u-v)))
   s.put(b.frame.world(add(center,mul(radial,r))),b.frame.axis(normal),r*x*stock.repeat,-r*y*stock.repeat,style)
   if(k){
    const i=first+j,t=first+(j+1)%n
    s.quad(i-n,t-n,t,i)
   }
  }
 }
 const [d,r]=rows.at(-1)!
 b.disc(add(p,mul(axis,d)),axis,r,stock,n)
}
/** Extrude a closed y-z section along x. Long flats use the model's
 * irradiance charts, including the angled nosing and threshold lands. */
export function section(b:Model,p:Vec,width:number,shape:Profile,stock:Paint,cap?:Paint){
 if(width<=0||shape.length<3)throw Error('Invalid extrusion '+b.name)
 const rim=shape.map(([y,z])=>new Vector2(y,z))
 if(ShapeUtils.isClockWise(rim))rim.reverse()
 for(const [i,a] of rim.entries()){
  const d=rim[(i+1)%rim.length]
  if(a.distanceToSquared(d)<1e-15)throw Error('Duplicate profile vertex '+b.name)
  b.plane(add(p,[0,(a.x+d.x)/2,(a.y+d.y)/2]),[width,0,0],[0,a.x-d.x,a.y-d.y],stock)
 }
 if(!cap)return
 const {s,style}=b.patchData(cap),tris=ShapeUtils.triangulateShape(rim,[])
 s.reserve(2*rim.length,tris.length*6)
 for(const dir of [-1,1]){
  const j=s.vertices,N=b.frame.axis(mul(X,dir))
  for(const a of rim)s.put(b.frame.world(add(p,[dir*width/2,a.x,a.y])),N,-dir*a.y*cap.repeat,-a.x*cap.repeat,style)
  for(const [a,c,d] of tris)s.tri(j+a,j+(dir>0?c:d),j+(dir>0?d:c))
 }
}

function face(b:Model,rim:Path,x:number,y:number,z:number,w:number,h:number,m:Paint){
 const {s,style}=b.patchData(m),j=s.vertices,N=b.frame.axis(Z)
 const [u,v,du,dv]=m.uv??[0,0,m.local?1:w*m.repeat,m.local?1:h*m.repeat]
 s.reserve(rim.length+1,3*rim.length)
 s.put(b.frame.world([x,y,z]),N,u+du*.5,v+dv*.5,style)
 for(const p of rim)s.put(b.frame.world([p.x,p.y,z]),N,u+du*(.5+(p.x-x)/w),v+dv*(.5-(p.y-y)/h),style)
 for(let i=0;i<rim.length;i++)s.tri(j,j+i+1,j+1+(i+1)%rim.length)
}
/** Draw an injection moulding, stamped cup or flared rim. Reverse z along
 * the stack to expose a concave inside. Rounded corners are tangential to
 * the straight runs. Each ring is [depth, width, height, corner radius]. */
export type Ring=[number,number,number,number]
export function mould(b:Model,x:number,y:number,rings:Ring[],stock:Paint,end?:Paint,steps=3){
 const loops=rings.map(([z,w,h,r])=>round(x,y,w,h,r,steps))
 const n=loops[0].length
 if(loops.some(l=>l.length!==n))throw Error('Mismatched perimeter on '+b.name)
 const {s,style}=b.patchData(stock),d=new Float64Array(n)
 const point=(k:number,i:number):Vec=>[loops[k][i].x,loops[k][i].y,rings[k][0]]
 const nrm=(k:number,i:number):Vec=>{
  const A=point(k,i),C=point(k,(i+n-1)%n),D=point(k,(i+1)%n)
  const u=unit(sub(A,C)),v=unit(sub(D,A))
  const flat=(step:number)=>step%(steps+1)===0
  const tangent=flat(i)?u:flat(i+1)?v:unit(add(u,v))
  const T=sub(point(Math.min(k+1,rings.length-1),i),point(Math.max(k-1,0),i))
  return unit(cross(tangent,T))
 }
 const first=s.vertices
 s.reserve(rings.length*(n+1),6*n*(rings.length-1))
 // Keep U fixed across corresponding vertices in every section. If each
 // lip restarts its own perimeter, a 1 mm taper can drag the texture
 // through several centimetres at the fourth corner. The geometric
 // midpoint of each edge's shortest and longest lengths balances stretch.
 const arc=new Float64Array(n+1)
 for(let i=0;i<n;i++){
  const widths=loops.map(r=>r[i].distanceTo(r[(i+1)%n]))
  arc[i+1]=arc[i]+Math.sqrt(Math.max(...widths)*Math.min(...widths))
 }
 for(let k=0;k<rings.length;k++){
  const start=first+k*(n+1)
  for(let j=0;j<=n;j++){
   const i=j%n,A=point(k,i)
   if(k&&j<n)d[i]+=len(sub(A,point(k-1,i)))
   const t=nrm(k,i)
   s.put(b.frame.world(A),b.frame.axis(t),arc[j]*stock.repeat,-d[i]*stock.repeat,style)
   if(k&&j<n)s.quad(start-n-1+j,start-n+j,start+1+j,start+j)
  }
 }
 if(end){
  const [z,w,h]=rings.at(-1)!
  face(b,loops.at(-1)!,x,y,z,w,h,end)
 }
}
/** Stainless Torx-type oval-head fixings, with a charcoal drive recess
 * and a much brighter chamfer between the head and the pressed countersink. */
export function fixing(b:Model,p:Vec,r:number,rotation=0,m=M.ferrule){
 const {s,style}=b.patchData(m),drive=b.patchData(M.obsidian)
 const [x,y,z]=p,N=b.frame.axis(Z)
 const first=s.vertices
 s.reserve(49,180)
 for(let k=0;k<12;k++){
  const a=rotation+k*TAU/12,u=Math.cos(a),v=Math.sin(a)
  const pos=(a:number,d:number)=>b.frame.world([x+u*a*r,y+v*a*r,z+d*r])
  const f=k%2?.207:.357
  s.put(pos(1,0),b.frame.axis(unit([u*.77,v*.77,1])),r*m.repeat*u,r*m.repeat*v,style)
  s.put(pos(.756,.219),b.frame.axis(unit([u*.42,v*.42,1])),r*m.repeat*u*.756,r*m.repeat*v*.756,style)
  s.put(pos(f,.29),N,r*m.repeat*u*f,r*m.repeat*v*f,style)
 }
 const end=drive.s.vertices
 drive.s.put(b.frame.world(p),N,0,0,drive.style)
 for(let k=0;k<12;k++){
  const a=rotation+k*TAU/12,u=Math.cos(a),v=Math.sin(a),f=k%2?.207:.357
  drive.s.put(b.frame.world([x+u*f*r,y+v*f*r,z+.29*r]),N,u*.2,v*.2,drive.style)
 }
 for(let i=0;i<12;i++){
  const k=(i+1)%12,j=first+3*i,t=first+3*k
  s.quad(j,t,t+1,j+1)
  s.quad(j+1,t+1,t+2,j+2)
  drive.s.tri(end,end+i+1,end+k+1)
 }
}
