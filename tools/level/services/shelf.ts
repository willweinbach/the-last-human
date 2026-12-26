/** Shallow rack rectifier with removable latch, vent vanes and a metered
 * variant. The second and third drawers of the 520-square contact proof
 * correspond to two 336 × 99 mm faces of the portrait original. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {O} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import {pair,satin,gun,navy} from './hardware.ts'

const bezel=M.surface('#383b3e',.423,.181,'abs')
const lever=M.surface('#c7bea8',.394,.189,'consoleCream')
const liner=M.surface('#3a4041',.528,.476,'mesh')

export function rectifier(b:Model,p:Vec,meter:boolean){
 b.at(p,0,()=>{
  const start=meter?174:87,dx=.336/520,dy=dx*16/9
  const place=(u:number,v:number,z:number):Vec=>[(u-260)*dx,(43-v)*dy,z]
  const plate=(l:number,t:number,r:number,d:number,z:number,paint:M.Paint,base=.0045)=>{
   const u=(l+r)*.5,v=(t+d)*.5,w=(r-l)*dx,h=(d-t)*dy
   b.box(place(u,v,(z+base)*.5),[w,h,z-base],paint,.0011)
   b.face(place(u,v,z+.00014),w-.0017,h-.0017,M.portion(M.PDU,l/520,(start+t)/520,(r-l)/520,(d-t)/520))
  }
  b.box([0,0,.002],[.336,.098,.005],bezel,.003)
  b.box([0,.035,.008],[.329,.024,.008],gun,.002)
  b.box([0,-.043,.008],[.329,.009,.008],gun,.002)
  for(const s of pair){
   b.box([s*.149,-.007,.008],[.034,.063,.008],navy,.0012)
   for(const t of pair)domeScrew(b,[s*.157,.037*t,.012],.0049,s*1.53+t*.29)
   // Locking ears and a separate thumb catch.
   const x=s===1?488:32
   plate(x-14,26,x+14,68,.021,lever,.012)
   plate(x-8,38,x+8,55,.025,satin,.021)
  }
  for(const [left,right,n] of (meter?[[55,288,15],[409,467,4]]:[[54,466,27]])){
   const pitch=(right-left)*dx/n
   b.face(place((left+right)*.5,49,.0047),(right-left)*dx,54*dy,liner)
   for(let i=0;i<=n;i++)b.box(place(left+(right-left)*i/n,49,.0095),[pitch*.41,54*dy,.0097],gun,.00077)
  }
  plate(238,5,281,31,.017,bezel,.012)
  b.box([0,.034,.018],[.021,.008,.005],gun,.001)
  if(meter){
   plate(295,19,405,74,.014,bezel)
   plate(304,23,395,54,.016,M.abs,.014)
   for(let j=0;j<4;j++)plate(302+24*j,60,322+24*j,73,.018,gun,.014)
  }
 })
}

/** Recesses two drawers behind the shoulder of the emergency side column. */
export function shutdownShelf(b:Model){
 b.at([0,-.211,.042],0,()=>{
  b.box(O,[.36,.24,.031],M.rubber,.009)
  for(const s of pair){
   rectifier(b,[0,s*.051,.0155],s<0)
   b.box([0,s*.109,.021],[.346,.01,.012],satin,.001)
   for(const k of pair){
    b.cylinder([.16*k,s*.109,.027],[.16*k,s*.109,.046],.0064,gun,12)
    domeScrew(b,[.16*k,s*.109,.0501],.0049,s+k*1.73)
   }
  }
  b.box([0,0,.048],[.348,.232,.004],M.clear,.001)
 })
}
