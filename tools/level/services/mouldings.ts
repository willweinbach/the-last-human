/** Swept casings for the two machines on the intake counter. A section
 * controls actual height, width, rear and front overhang and corner radius.
 * The long axis may shift while the tool draws the part up from the base. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import type {Paint} from '../material.ts'
import {TAU,len,add,sub,unit,cross} from '../frame.ts'

type Section=[number,number,number,number,number]

export function casing(b:Model,rows:Section[],paint:Paint,cap=paint){
 const steps=10,N=4*(steps+1)
 const angles=Array.from({length:N},(_,k)=>{
  const corner=Math.floor(k/(steps+1)),theta=(corner+k%(steps+1)/steps)*TAU/4
  return {right:corner===0||corner===3,forward:corner<2,x:Math.cos(theta),z:Math.sin(theta)}
 })
 const points=rows.map(([y,w,back,front,r])=>angles.map(({right,forward,x,z}):Vec=>[
  (right?1:-1)*(w/2-r)+r*x,y,(forward?front-r:back+r)+r*z
 ]))
 const last=rows.length-1
 const girth=points[Math.floor(rows.length/2)],arc=[0]
 for(let i=1;i<=N;i++)arc.push(arc[i-1]+len(sub(girth[i%N],girth[i-1])))
 const climb=Array<number>(N).fill(0)
 const {s,style}=b.patchData(paint)
 s.reserve((N+1)*rows.length,N*last*6)
 for(const [j,row] of points.entries())for(let k=0;k<=N;k++){
  const i=k%N,p=row[i],{x,z}=angles[i]
  let normal:Vec
  if(!j||j===last)normal=[0,j?1:-1,0]
  else{
   const along=add(unit(sub(p,points[j-1][i])),unit(sub(points[j+1][i],p)))
   normal=unit(cross(along,[-z,0,x]))
  }
  if(j&&k<N)climb[i]+=len(sub(p,points[j-1][i]))
  const a=s.vertices
  s.put(b.frame.world(p),b.frame.axis(normal),(arc[k]-.5*arc[N])*paint.repeat,(.017-climb[i])*paint.repeat,style)
  if(j&&k)s.quad(a-N-2,a-1,a,a-N-1)
 }
 for(const j of [0,last]){
  const [y,w,back,front]=rows[j],m=j===0?paint:cap
  const {s:face,style:finish}=b.patchData(m),base=face.vertices
  const normal=b.frame.axis([0,j?1:-1,0])
  const [u0,v0,du,dv]=m.uv??[0,0,1,1]
  function sample(p:Vec){
   const [x,,z]=p
   const u=m.local?u0+(.5+x/w)*du:x*m.repeat
   const v=m.local?v0+(z-back)/(front-back)*dv:z*m.repeat
   face.put(b.frame.world(p),normal,u,v,finish)
  }
  face.reserve(N+1,N*3)
  sample([0,y,(back+front)/2])
  for(const [i,p] of points[j].entries()){
   sample(p)
   const a=base+1+i,c=base+1+(i+1)%N
   if(j)face.tri(base,c,a)
   else face.tri(base,a,c)
  }
 }
}
