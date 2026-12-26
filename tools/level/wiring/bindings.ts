/** Double-sided loom restraint formed around the cable envelope. The upper
 * and lower tape edges run around the return as well as across the front. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {pile} from './stock.ts'

const woven=M.surface('#343539',.608,.024,'clothTape')
function band(b:Model,points:Vec[],h:number){
 let distance=0
 for(let i=1;i<points.length;i++){
  const a=points[i-1],c=points[i],dx=c[0]-a[0],dz=c[2]-a[2]
  const length=Math.hypot(dx,dz),inset=.0013/length
  const x=(a[0]+c[0])*.5,y=(a[1]+c[1])*.5,z=(a[2]+c[2])*.5
  const u:Vec=[dx,0,dz],v:Vec=[0,h,0]
  const innerX=dz*inset,innerZ=-dx*inset
  b.plane([x,y,z],u,v,M.portion(pile,distance/.038,.045,length/.038,h/.021375))
  for(const s of [-1,1]){
   b.plane([x+innerX*.5,y+h*s*.5,z+innerZ*.5],u,[s*innerX,0,s*innerZ],woven)
  }
  distance+=length
 }
}
export function restraint(b:Model,x:number,y:number,z:number,side:number){
 const r=.0056,w=.02462,outer=z+.00143
 const paths:Vec[]=[[x-w,y,.078]]
 for(let i=0;i<=4;i++){
  const a=i*Math.PI/8
  paths.push([x-w+r*(1-Math.cos(a)),y,outer-r*(1-Math.sin(a))])
 }
 for(let i=0;i<=4;i++){
  const a=i*Math.PI/8
  paths.push([x+w-r*(1-Math.sin(a)),y,outer-r*(1-Math.cos(a))])
 }
 paths.push([x+w,y,.078])
 band(b,paths,.018)
 // A second layer peels away just before the cut end.
 const start=side>0?.0018:-.019
 const end=side>0?.019:-.0018
 const cover:Vec[]=[[x+start,y,outer+.00135],[x+end,y,outer+.00135]]
 const free:Vec=[x-.002*side,y,outer+.0025]
 if(side>0)cover.unshift(free)
 else cover.push(free)
 band(b,cover,.0176)
 b.box([x+side*.0151,y,outer+.00154],[.0029,.0169,.00075],woven,0,31)
}
