/** Recessed screw heads shared by the contactors and the two yoke straps.
 * Dimensions below are fractions of head radius. Keep the existing driver
 * axis, seat height and maximum crown height on the travelling lever. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {Z,nZ,TAU,unit,cross,sub} from '../frame.ts'
import {patch} from '../suspension/metal.ts'
import {turned} from './formed.ts'

const washer=M.surface('#747b7c',.421,.718,'iron',11)
const head=M.surface('#c4c5bc',.352,.757,'swirls',12)
const recess=M.surface('#666966',.445,.56,'aluminum',15)
const cold=M.surface('#272825',.589,.34,'iron',16)
const n=32

/** Terminate a turned or milled face in its own frame. A world-aligned
 * disc would not match the rim after a screw is rotated to its final angle. */
function cap(b:Model,z:number,r:number,m:M.Paint,count:number,back=false){
 const {s,style}=b.patchData(m),j=s.vertices,normal=b.frame.axis(back?nZ:Z)
 s.reserve(count+1,count*3)
 s.put(b.frame.world([0,0,z]),normal,0,0,style)
 for(let k=0;k<count;k++){
  const t=TAU*k/count,x=r*Math.cos(t),y=r*Math.sin(t)
  s.put(b.frame.world([x,y,z]),normal,x*m.repeat,-y*m.repeat,style)
  const a=j+k+1,c=j+(k+1)%count+1
  if(back)s.tri(j,c,a)
  else s.tri(j,a,c)
 }
}

/** A quarter of a cruciform punch. Match its corners to perimeter samples
 * one and four. The smaller footprint at the bottom gives the bit its taper. */
function punch(i:number,arm:number,half:number,z:number):Vec{
 const step=i%8
 const x=step===0||step===1?arm:step>=4?half:half/Math.tan(TAU*step/n)
 const y=step===0?0:step<=4?half:step===7?arm:half/Math.tan(TAU*(8-step)/n)
 switch(Math.floor(i/8)%4){
  case 0:return [x,y,z]
  case 1:return [-y,x,z]
  case 2:return [-x,-y,z]
  default:return [y,-x,z]
 }
}

export function clampScrew(b:Model,p:Vec,r:number,angle:number){
 b.at(p,0,()=>{
  const seat=Math.min(.00083,r*.167)
  turned(b,[0,0,-.00068],[0,0,seat],[[0,1.23*r],[.78,1.23*r],[1,1.163*r]],washer,n,false)
  cap(b,seat,1.163*r,washer,n)
  turned(b,[0,0,seat],[0,0,.576*r],[[0,r],[.55,r],[.822,.947*r],[1,.803*r]],head,n,false)
  const {s,style}=b.patchData(head)
  const wall=b.patchData(recess).style,base=b.patchData(cold).style
  const point=([x,y,z]:Vec)=>b.frame.world([x*r,y*r,z*r])
  const key=angle*.15%1
  function top(pos:Vec){
   const normal=unit([.306*pos[0],.306*pos[1],1])
   s.put(point(pos),b.frame.axis(normal),pos[0]*r*head.repeat+key,-pos[1]*r*head.repeat,style)
  }
  const start=s.vertices
  s.reserve(n*2+12*7,6*n+12*9)
  for(let i=0;i<n;i++){
   const x=Math.cos(TAU*i/n),y=Math.sin(TAU*i/n)
   top([x*.803,y*.803,.576])
   top(punch(i,.613,.157,.622))
   const j=start+2*i,k=start+2*((i+1)%n)
   // At the leading corner of each arm, cut across the outer
   // radius. The other diagonal grazes the straight edge of the slot.
   if(i%8===1)s.quad(k,k+1,j+1,j)
   else s.quad(j,k,k+1,j+1)
  }
  // Hard normals at the twelve cutting edges. The slot walls use depth
  // for V, preserving the surface grain down to the root of the recess.
  const mouth=(i:number)=>punch(i,.613,.157,.622)
  const root=(i:number)=>punch(i,.396,.092,.235)
  for(let i=0;i<n;i+=8)for(const [a,c] of [[i+1,i+4],[i+4,i+7],[i+7,i+9]]){
   const A=mouth(a),B=mouth(c),C=root(c),D=root(a)
   const N=b.frame.axis(unit(cross(sub(B,A),sub(D,A))))
   const j=s.vertices,h=A[0]===B[0]?1:0
   for(const q of [A,B,C,D])s.put(point(q),N,q[h]*r*recess.repeat,-q[2]*r*recess.repeat,wall)
   s.quad(j,j+1,j+2,j+3)
   for(const q of [D,C,[0,0,.235] as Vec])s.put(point(q),b.frame.n,q[0]*r*cold.repeat,-q[1]*r*cold.repeat,base)
   s.tri(j+4,j+5,j+6)
  }
 },0,angle)
}

/** A forged hex, cut with a conical tool. The top of each wrench flat
 * meets the turning in an arc. Keep the six sides planar. */
export function hexHead(b:Model,p:Vec,r:number,h:number,m:M.Paint,yaw=0){
 b.at(p,yaw,()=>{
  const turnedRadius=.789*r,apothem=r*Math.cos(TAU/12)
  const scale=m.repeat
  for(let i=0;i<6;i++){
   const angle=(u:number)=>(i+u)*TAU/6
   const size=(u:number)=>apothem/Math.cos((u-.5)*TAU/6)
   const edge=(u:number)=>h-(size(u)-turnedRadius)*.62
   // Project each flat on its own tangent. Derive the bevel UVs from
   // face position so the brushed finish follows the cone across flats.
   patch(b,m,8,1,(u,v)=>[size(u)*Math.cos(angle(u)),size(u)*Math.sin(angle(u)),v*edge(u)],
    (p,u)=>[scale*size(u)*Math.sin((u-.5)*TAU/6),-scale*p[2]])
   patch(b,m,8,1,(u,v)=>{
    const radius=size(u)*(1-v)+turnedRadius*v
    return [radius*Math.cos(angle(u)),radius*Math.sin(angle(u)),h-(radius-turnedRadius)*.62]
   },p=>[p[0]*scale,-p[1]*scale])
  }
  cap(b,h,turnedRadius,m,48)
  if(yaw)cap(b,0,r,m,6,true)
 })
}

/** The stud end projects through the nut. Its washer reaches back to
 * the bearing plate, two millimetres behind the original stud datum. */
export function bearingStud(b:Model,p:Vec,r:number,metal:M.Paint){
 b.at(p,0,()=>{
  turned(b,[0,0,-.002],[0,0,r*.16],[[0,1.42*r],[.08,1.44*r],[.88,1.44*r],[1,1.4*r]],washer,52,false)
  cap(b,r*.16,r*1.4,washer,52)
  hexHead(b,[0,0,.16*r],r,.68*r,metal)
  turned(b,[0,0,r*.84],[0,0,r],[[0,.536*r],[.56,.536*r],[.95,.475*r],[1,.449*r]],M.ferrule,40,false)
  cap(b,r,.449*r,M.ferrule,40)
 })
}
