/** Window and entrance registration for all four exposed elevations. */
import type {Room} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {X,Z} from '../frame.ts'
import {horizon,member,bay,base,sight} from './curtain.ts'
import {venetian} from './blinds.ts'
import {entry} from './entrance.ts'
import {fixing} from './profiles.ts'
import {forecourt} from './forecourt.ts'

const folded=M.surface('#aeb5b7',.456,.515,'steel')
const seam=M.surface('#242723',.735,.018,'rubberBoot')
export function facade(b:Model,r:Room,w:number,h:number,lining:M.Paint){
 const sill=r==='lobby'?.17:r==='plant'?2.43:1
 const head=h-(r==='lobby'?.75:.59),split=head-.42
 const count=Math.round(w/1.9),pitch=w/count,H=head-sill
 const inlet=(i:number)=>i===0?-.5*w+.15875:i===count?.5*w-.15875:pitch*i-.5*w
 b.solid([0,h*.5,0],[w,h,.28],'glass')
 b.part('panorama/'+r,()=>horizon(b,r))
 forecourt(b,r)
 b.part('curtain/'+r,()=>{
  // The perimeter return stops against the adjoining internal lining.
  // Each short sill has its own end cap at the continuous mullions.
  const top=head+sight*.5
  b.box([0,(h+top)/2,0],[w,h-top,.23],r==='lobby'?M.service:M.concrete)
  for(const sign of [-1,1]){
   const x=sign*(w/2-.0635)
   b.box([x,top/2,0],[.127,top,.223],lining)
   b.box([x-sign*.056,top/2,.115],[.014,top,.007],seam)
  }
  const sections=r==='lobby'?2:1
  for(let i=0;i<sections;i++){
   const d=r==='lobby'?i?1:-1:0,outer=w/2-.127
   const span=r==='lobby'?outer-pitch+sight/2:outer*2
   base(b,d*(outer-span/2),span,sill,r,lining)
  }
  for(let i=0;i<=count;i++){
   if(r==='lobby'&&i===count/2)continue
   const x=inlet(i)
   member(b,x,(sill+head)/2,H+sight,true)
   for(const y of [sill+.107,head-.093]){
    b.box([x,y,.11324],[.046,.061,.00118],folded,.0004)
    for(const d of [-1,1])fixing(b,[x,y+d*.019,.11386],.00373,i*.62+y)
   }
  }
  for(let j=0;j<count;j++){
   const a=inlet(j),d=inlet(j+1),span=d-a,x=(a+d)/2
   const central=r==='lobby'&&(j===count/2||j===count/2-1)
   member(b,x,head,span-sight)
   if(!central){
    member(b,x,sill,span-sight)
    bay(b,a,d,sill,head,split)
   }
   if(r==='staff'||(r==='ops'&&j%4===1)){
    const draw=r==='staff'?.45+.43*Math.abs(Math.sin(j)): .42
    venetian(b,x,head-.009,span-sight,draw,j)
   }
   // Each opening has one actual sky emitter outside the pressure plate.
   // Interior rail shadows and slat cut-off follow the installed tilt.
   if(r==='lobby'&&j===count-2)b.light([x,2.934,-.745],Z,'#9ac5f6',6.1,[1.368,.499],6,'always',X)
   else if(r==='lobby'&&j===count-1)b.light([9.789,1.802,-.745],Z,'#9ac5f6',8.4,[.427,2.994],6,'always',X)
   else b.light([x,(sill+head)*.5,-.15],Z,'#9ac5f6',r==='plant'?7.5:31,[span-.091,H-.073],8,'always',X)
  }
  if(r==='lobby')entry(b,pitch,split,head)
 })
}
