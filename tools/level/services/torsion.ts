/** Preloaded return spring on the guard pin. Local origin is the middle
 * of the pin. The brass carrier transfers load to a separate moving leaf. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {TAU,offset,two} from '../frame.ts'
import {ferrule} from '../material.ts'
import {stock,patch} from '../suspension/metal.ts'
import {brass} from './hardware.ts'

const revolutions=7, step=.0059/TAU, radius=.022, wire=.00265, reach=.0188
const origin=.1751, length=Math.hypot(step,radius)
const sides=24, steps=72*revolutions

/** The helix has a closed-form frame even at its tangent legs. Keep the UV
 * seam facing the bush and run the steel grain continuously around all seven
 * coils. At the outer turn the maximum chord error is under 24 microns. */
export function winding(b:Model,side:number){
 const {s,style}=stock(b,ferrule)
 const span=(steps+3)*(sides+1),repeat=ferrule.repeat
 s.reserve(span+2*(sides+1),6*(steps+2)*sides+6*sides)
 const u0=side*.319, v0=side*.103-TAU*revolutions*length*repeat*.5
 const turn=(j:number)=>{
  const a=TAU*Math.max(0,Math.min(steps,j))/72
  const leg=j<0?-reach:j>steps?reach:0
  const sin=Math.sin(a),cos=Math.cos(a)
  const p:Vec=[side*(origin+step*(a+leg/radius)),-radius*sin-leg,radius*cos]
  const u:Vec=[0,-sin,cos],v:Vec=[-side*radius/length,-step*cos/length,-step*sin/length]
  const arc=length*(a+leg/radius)
  return {p,u,v,arc}
 }
 for(let j=-1;j<=steps+1;j++){
  const {p,u,v,arc}=turn(j)
  for(let i=0;i<=sides;i++){
   const a=TAU*i/sides
   const n=two([0,0,0],u,-Math.cos(a),v,-Math.sin(a))
   const k=s.vertices
   s.put(b.frame.world(offset(p,n,wire)),b.frame.axis(n),u0+a*wire*repeat,v0+arc*repeat,style)
   if(j>=0&&i>0){
    if(side>0)s.quad(k-sides-2,k-sides-1,k,k-1)
    else s.quad(k-sides-2,k-1,k,k-sides-1)
   }
  }
 }
 for(const end of [-1,1]){
  const {p,u,v,arc}=turn(end<0?-1:steps+1)
  const n=b.frame.axis([side*end*step/length,-end*radius/length,0])
  const c=s.vertices
  s.put(b.frame.world(p),n,u0,v0+arc*repeat,style)
  for(let i=0;i<sides;i++){
   const a=TAU*i/sides,x=-wire*Math.cos(a),y=-wire*Math.sin(a)
   s.put(b.frame.world(two(p,u,x,v,y)),n,u0+x*repeat,v0+(arc+y)*repeat,style)
  }
  for(let i=0;i<sides;i++){
   const j=c+1+i,k=c+1+(i+1)%sides
   if(end*side>0)s.tri(c,j,k)
   else s.tri(c,k,j)
  }
 }
}

/** Two milled stops. Each foot follows six segments of the 96-sided
 * brass carrier. Each shelf bears directly against a straight wire end,
 * leaving the neighbouring turn and the rotating collar clear. */
export function springStops(b:Model,side:number){
 for(const upper of [-1,1]){
  const x0=upper>0?.1716:.2157
  const hand=side*upper
  const part=(u:number,v:number,w:number):Vec=>{
   const a=TAU*(6+6*u)/96
   const relief=Math.max(0,1-6*u)
   const top=radius-wire-.00033*relief*relief
   // Sit on the planes of the turned barrel between its edge samples.
   const local=(6*u-Math.floor(6*u)-.5)*TAU/96
   const seat=.018*Math.cos(TAU/192)/Math.cos(local)
   const r=seat+v*(top/Math.cos(a)-seat)
   return [side*(x0+.0039*w),upper*Math.sin(a)*r,Math.cos(a)*r]
  }
  const xy=(p:Vec):[number,number]=>[p[0]*brass.repeat,p[1]*brass.repeat]
  const yz=(p:Vec):[number,number]=>[p[1]*brass.repeat,p[2]*brass.repeat]
  const zr=(p:Vec):[number,number]=>[p[2]*brass.repeat,p[0]*brass.repeat]
  patch(b,brass,30,1,(u,v)=>part(u,1,v),xy,hand>0)
  for(const end of [0,1]){
   const reverse=hand*(2*end-1)<0
   patch(b,brass,30,1,(u,v)=>part(u,v,end),yz,reverse)
  }
  patch(b,brass,1,1,(u,v)=>part(0,u,v),zr,hand>0)
  // The upturned end keeps the cut tip within the stop. Leave an axial
  // gap of 0.44 mm over the high edge of the obliquely cut wire.
  const root=.018*Math.SQRT1_2
  const edge=[[root,root],[.0213,.0141],[.02205,.01495],[.02205,.02476],
   [.0219,.0253],[.02142,.02545],[.01976,.02545],[.01935,.0251],[radius-wire,radius-wire]]
  const {s,style}=stock(b,brass)
  const pos=(j:number,w:number):Vec=>[side*(x0+.0039*w),upper*edge[j][0],edge[j][1]]
  for(const w of [0,1]){
   const n=b.frame.axis([side*(2*w-1),0,0])
   const k=s.vertices,last=k+edge.length-1
   s.reserve(edge.length,3*(edge.length-2))
   for(let j=0;j<edge.length;j++){
    const p=pos(j,w)
    s.put(b.frame.world(p),n,...yz(p),style)
   }
   for(let i=k;i<last-1;i++){
    if(hand*(2*w-1)>0)s.tri(last,i,i+1)
    else s.tri(last,i+1,i)
   }
  }
  for(let i=0;i<edge.length-1;i++){
   const span=Math.hypot(edge[i+1][0]-edge[i][0],edge[i+1][1]-edge[i][1])
   patch(b,brass,1,1,(u,v)=>two([0,0,0],pos(i,v),1-u,pos(i+1,v),u),
    [span*brass.repeat,.0039*brass.repeat],hand<0)
  }
 }
}
