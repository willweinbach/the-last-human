import {seeded,type Vec} from '../../shared/site.ts'
import type {Model} from './geometry.ts'
import * as M from './material.ts'
import {cords,cable,switches,rise} from './looms.ts'
import {compute,accelerator,liquid,powerBay} from './carriers.ts'
import {cabinet,aperture,cabinetHeight as H} from './chassis/enclosure.ts'
import {sides} from './chassis/hardware.ts'
import {tapeBank} from './chassis/archive.ts'
export {cords,cable}
const loom=M.area('rackback','#c1cfd9',.41,.35)
export type Type='data'|'gpu'|'switch'|'storage'|'patch'|'liquid'|'legacy'|'fiber'|'power'
export function rack(b:Model,p:Vec,yaw:number,n:number,code:string,style:Type='data',width=.665){
 const rnd=seeded(4037*n+code.charCodeAt(0)*885)
 const w=width-.007,d=1.095
 const front=d/2,back=b.room!=='spine'
 b.at(p,yaw,()=>{
  // Cables and couplers sit forward of the frame, in the walking aisle.
  const reach=style==='switch'||style==='fiber'?.166:style==='patch'||style==='liquid'?.12:.052
  b.solid([0,H/2,reach*.5],[width,H,d+.11+reach])
  const {coat,variant}=cabinet(b,n,code,style,w,d)
  b.at([0,0,front],0,()=>{
   const covered=['power','gpu','storage','data'].includes(style)&&n%3===2
   aperture(b,w,n,style,coat,variant,covered)
   b.bake(.86,()=>{
    if(style==='patch'||style==='switch'||style==='fiber')switches(b,rnd,n,style)
    else if(style==='gpu')accelerator(b,rnd,n,code.charCodeAt(0))
    else if(style==='liquid')liquid(b,rnd,n)
    else if(style==='power')powerBay(b,n)
    else if(style==='storage')tapeBank(b,rnd)
    else compute(b,rnd,n,code,style==='legacy')
   })
  })
  if(back)b.at([0,0,-front],Math.PI,()=>{
   if(n%4===1||n%5===2)switches(b,rnd,n,'patch')
   else{
    for(const v of [.668,1.669])b.face([0,v,.024],.514,1.0,loom)
    for(const sign of sides)for(let i=0;i<5;i++){
     const x=sign*(.207+.011*i)
     b.cable([[x,.151,.044],[x+.004,.4,.061],[x,1.121,.052],[x-.006,1.8,.064],[x,2.18,.049]],.007,cords[(i%2)+(sign<0?4:0)],6)
    }
    for(const x of [-.233,.233])for(let i=0;i<4;i++)b.box([x,.433+.455*i,.072],[.079,.023,.005],M.loomTape)
   }
   // Leave both service channels and the vertical trunks unobstructed.
   const rail=w*.5-.294
   for(const i of sides)b.box([i*(.294+rail*.5),1.16,.017],[rail,2.286,.083],coat,.006)
   b.box([0,2.206,.066],[w,.025,.043],M.ebony,.004)
  })
  rise(b,n,w,code,style,H,rnd)
 })
}
