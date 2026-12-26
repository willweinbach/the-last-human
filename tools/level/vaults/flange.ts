/** Stamped aluminium flange with three sector windows. Model the front
 * and rear tools separately so the web and the drum show through both.
 * Local positive Z faces the operator. */
import {Vector2} from 'three'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {circle,press,round,type Path} from '../formed.ts'
import {Z,O,TAU} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import {grip,nickel,coal,pin,sides} from './common.ts'
import {faceFit} from './faces.ts'

const cut=M.surface('#abaaa1',.33,.717,'swirls')
const edge=M.surface('#bebeb8',.24,.773,'aluminum')
const fix=M.surface('#696765',.38,.687,'casting')
const tape=M.surface('#583a29',.465,.204,'magneticOxide')
const tapeEnd=faceFit(M.area('oxideWind','#553526',.461,.122),1,1)
const witness=M.surface('#c6a580',.593,.102,'vinyl')

function window(angle:number,r:number){
 const out:Path=[]
 const at=(q:number,a:number)=>new Vector2(r*q*Math.cos(a+angle),r*q*Math.sin(a+angle))
 const blend=(b:Vector2,c:Vector2)=>{
  const a=out.at(-1)!
  for(let i=1;i<=6;i++){
   const s=i/6,t=1-s
   out.push(new Vector2(t*t*a.x+2*s*t*b.x+s*s*c.x,t*t*a.y+2*s*t*b.y+s*s*c.y))
  }
 }
 // Rounded punch entry at the thick hub and a curved shoulder under the rim.
 for(let i=0;i<=10;i++)out.push(at(.378,-.333+.666*i/10))
 const inner=at(.378,.641),outer=at(.921,.865)
 blend(inner,inner.clone().lerp(outer,.183))
 out.push(outer.clone().lerp(inner,.171))
 blend(outer,at(.921,.757))
 for(let i=1;i<=23;i++)out.push(at(.921,.757-1.514*i/23))
 const l=at(.921,-.865),q=at(.378,-.641)
 blend(l,l.clone().lerp(q,.171))
 out.push(q.clone().lerp(l,.183))
 blend(q,out[0])
 out.pop()
 return out
}

function flange(b:Model,z:number,r:number,alloy:M.Paint){
 const cutouts=[circle(0,0,.066,32)]
 for(let j=0;j<3;j++){
  const a=Math.PI/2+TAU*j/3
  cutouts.push(window(a+TAU/6,r))
  cutouts.push(circle(.098*Math.cos(a),.098*Math.sin(a),.0048,14))
 }
 const rim=circle(0,0,r,120)
 press(b,rim,cutouts,z+.006,.0047,alloy,cut,.00125,.00084)
 // The return is a continuation of the same 6 mm stock. Keep the two
 // cutting contours coincident at the die land and deburr the rear as well.
 b.at([0,0,z],Math.PI,()=>{
  const mirror=(path:Path)=>path.map(p=>new Vector2(-p.x,p.y))
  press(b,mirror(rim),cutouts.map(mirror),0,.0013,alloy,cut,.0005,.00047)
 })
}

export function spool(b:Model,r:number,pack:number,phase:number,alloy:M.Paint){
 b.at(O,0,()=>{
  // 59 mm web with 2.5 mm axial running clearance on each side.
  flange(b,.032,r,alloy)
  b.at(O,Math.PI,()=>flange(b,.032,r,alloy))
  b.cylinder([0,0,-.0295],[0,0,.0295],pack,tape,112,false)
  b.disc([0,0,.0295],Z,pack,tapeEnd,112)
  b.disc([0,0,-.0295],[0,0,-1],pack,tapeEnd,112)
  // The compression plate supports both covers, through the hub bore.
  b.cylinder([0,0,-.042],[0,0,.041],.064,fix,56)
  for(let i=0;i<3;i++)b.at(O,0,()=>{
   b.cylinder([0,.098,.0292],[0,.098,.039],.0043,nickel,16)
   b.cylinder([0,.098,-.039],[0,.098,-.0292],.0043,nickel,16)
   b.cylinder([0,.098,.038],[0,.098,.0393],.0091,fix,24)
   domeScrew(b,[0,.098,.0394],.0075,.45*i)
   // Witness tape on a single spoke gives the eye a speed reference.
   if(!i){
    b.at([0,.229,.038],0,()=>{
     press(b,round(0,0,.039,.067,.0015),[],.00041,.0004,witness,witness,.00014)
     b.face([0,.014,.00063],.0387,.027,M.redPaint)
    },0,-.054)
   }
  },0,i*TAU/3)
  // Turned centre retainer and removable, relieved hand key.
  b.lathe([0,0,.038],[0,0,.084],[
   [0,.085],[.081,.087],[.147,.086],[.197,.081],[.227,.079],[.766,.079],[.87,.077],[1,.071]
  ],M.darkSteel,56)
  b.cylinder([0,0,.084],[0,0,.0855],.067,edge,56)
  b.disc([0,0,.08564],Z,.063,faceFit(M.spun,1,1),56)
  b.lathe([0,0,.0856],[0,0,.097],[[0,.044],[.5,.044],[.76,.043],[1,.039]],grip,40)
  b.cylinder([0,0,.097],[0,0,.0982],.033,coal,40)
  const slot=round(0,0,.006,.051,.0028,5)
  press(b,round(0,0,.021,.076,.008,7),[slot],.112,.014,pin,nickel,.0016,.00085)
  for(const t of sides)domeScrew(b,[0,.031*t,.112],.0033,.1*t)
 },0,phase)
}
