/** Cast box shells and folded shrouds. The circular corner tangents flow
 * into the long flats, including on the return under each painted edge. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import {TAU,unit} from '../frame.ts'
import * as M from '../material.ts'
import {signs,stock} from './metal.ts'

type Vertex={x:number,y:number,nx:number,ny:number,arc:number}
export function castBox(b:Model,center:Vec,w:number,h:number,d:number,r:number,m:M.Paint,steps=4){
 const [cx,cy,cz]=center
 const W=.5*w-r,H=.5*h-r,depth=.5*d,soft=Math.min(r*.275,.0016,depth*.4)
 const pts:Vertex[]=[]
 for(let j=0;j<4;j++)for(let i=0;i<=steps;i++){
  const t=TAU/4*(j+i/steps),nx=Math.cos(t),ny=Math.sin(t)
  const x=(j===0||j===3?W:-W)+r*nx,y=(j<2?H:-H)+r*ny
  const prev=pts.at(-1)
  pts.push({x,y,nx,ny,arc:prev?prev.arc+Math.hypot(x-prev.x,y-prev.y):0})
 }
 const {s,style}=stock(b,m)
 const n=pts.length
 s.reserve(6*n+6,24*n)
 const loop=[...pts,{...pts[0],arc:pts[n-1].arc+2*H}]
 for(const [j,[along,shift,cap]] of [[-depth,soft,-.82],[-depth+soft,0,0],[depth-soft,0,0],[depth,soft,.82]].entries()){
  for(const [k,v] of loop.entries()){
   const a=s.vertices
   const p=b.frame.world([cx+v.x-v.nx*shift,cy+v.y-v.ny*shift,cz+along])
   const norm=b.frame.axis(unit([v.nx,v.ny,cap]))
   // Center long runs in UV space so the small end bevel survives the
   // half-precision vertex format even on a 5.72 m transverse member.
   s.put(p,norm,v.arc*m.repeat,along*m.repeat,style)
   if(j&&k)s.quad(a-n-2,a-n-1,a,a-1)
  }
 }
 for(const sign of signs){
  const i=s.vertices,N=b.frame.axis([0,0,sign])
  s.put(b.frame.world([cx,cy,cz+sign*depth]),N,.5*w*m.repeat,.5*h*m.repeat,style)
  for(const [k,v]of pts.entries()){
   const x=v.x-v.nx*soft,y=v.y-v.ny*soft
   s.put(b.frame.world([cx+x,cy+y,cz+sign*depth]),N,(x+.5*w)*m.repeat,(.5*h-y)*m.repeat,style)
   if(sign>0)s.tri(i,i+1+k,i+1+(k+1)%n)
   else s.tri(i,i+1+(k+1)%n,i+1+k)
  }
 }
}

/** One bent sheet over the optical housing. Visible thickness, curved
 * returns and a trimmed front apron protect the interchangeable lens. */
export function hood(b:Model,m:M.Paint){
 const path:Vertex[]=[]
 function push(x:number,y:number,nx:number,ny:number){
  const p=path.at(-1)
  path.push({x,y,nx,ny,arc:p?p.arc+Math.hypot(x-p.x,y-p.y):0})
 }
 push(-.085,.037,-1,0)
 for(const side of signs)for(let j=0;j<6;j++){
  const a=TAU*.25*((side<0?2:1)-j/5)
  const nx=Math.cos(a),ny=Math.sin(a)
  push(.074*side+.011*nx,.051+.011*ny,nx,ny)
 }
 push(.085,.037,1,0)
 const {s,style}=stock(b,m)
 const n=path.length
 s.reserve(8*n+8,24*n+12)
 const point=(i:number,face:number,front:number):Vec=>{
  const {x,y,nx,ny}=path[i]
  const z=front>0?.162-(.062-y)*1.29:-.13+(.062-y)*.34
  return b.frame.world([x-face*nx*.0036,y-face*ny*.0036,z])
 }
 for(const face of [0,1]){
  const start=s.vertices
  for(const [i,{nx,ny,arc}] of path.entries()){
   const N=b.frame.axis([nx*(1-2*face),ny*(1-2*face),0])
   s.put(point(i,face,0),N,arc*m.repeat,0,style)
   s.put(point(i,face,1),N,arc*m.repeat,.29*m.repeat,style)
   const j=start+2*i
   if(i)face?s.quad(j-2,j,j+1,j-1):s.quad(j-2,j-1,j+1,j)
  }
 }
 for(const dir of signs){
  const start=s.vertices,N=b.frame.axis([0,0,dir])
  for(const [i,{arc}] of path.entries()){
   s.put(point(i,0,dir),N,arc*m.repeat,0,style)
   s.put(point(i,1,dir),N,arc*m.repeat,.0036*m.repeat,style)
   const j=start+2*i
   if(i)dir>0?s.quad(j-2,j-1,j+1,j):s.quad(j-2,j,j+1,j-1)
  }
 }
 for(const j of [0,n-1]){
  const N=b.frame.axis([0,-1,0]),i=s.vertices
  s.put(point(j,0,0),N,0,0,style);s.put(point(j,1,0),N,.007,0,style)
  s.put(point(j,1,1),N,.007,.54,style);s.put(point(j,0,1),N,0,.54,style)
  j?s.quad(i,i+3,i+2,i+1):s.quad(i,i+1,i+2,i+3)
 }
}

const fluting=M.surface('#2e3034',.494,.208,'grip')
export function focusRing(b:Model,z:number,w:number){
 const {s,style}=stock(b,fluting)
 const n=28*3
 s.reserve((n+1)*2,n*6)
 for(let k=0;k<=n;k++){
  const t=TAU*k/n,u=Math.cos(t),v=Math.sin(t),r=k%3===0?.039:.0409,i=s.vertices
  const shift=k%3===0?0:(k%3===1?-.21:.21)
  const N=b.frame.axis([Math.cos(t+shift),Math.sin(t+shift),0])
  s.put(b.frame.world([r*u,r*v,z]),N,k/n*2.3,0,style)
  s.put(b.frame.world([r*u,r*v,z+w]),N,k/n*2.3,w*fluting.repeat,style)
  if(k)s.quad(i-2,i,i+1,i-1)
 }
}
