/** Duplex receptacle on a surface utility channel. All offsets are relative
 * to the mating plane of the appliance plugs built by individual rooms. */
import {Vector2} from 'three'
import type {Model} from './geometry.ts'
import {Z,TAU} from './frame.ts'
import * as M from './material.ts'
import {press,round} from './formed.ts'
const resin=M.surface('#d6d2c8',.413,.018,'abs')
const spacer=M.surface('#383c41',.661,.036,'rubberBoot')
const sleeve=M.surface('#77736a',.529,.012,'pigment')
const rim=M.surface('#d9d4c8',.357,.031,'keycap')
// Arcs stop at a flat moulding on the two short edges of each plug.
function mould(x:number,r:number){
 const t=Math.acos(.01346/.01665),a=[]
 for(const s of [0,1])for(let i=0;i<=9;i++){
  const v=t+s*Math.PI+i*(Math.PI-2*t)/9
  a.push(new Vector2(x+r*Math.cos(v),r*Math.sin(v)))
 }
 return a
}
export function duplex(b:Model){
 b.box([0,0,-.0039],[.108,.064,.035],M.patina,.0022)
 b.box([0,0,.01355],[.1128,.06815,.002],spacer,.00076)
 const pair=[-.0202,.0202]
 press(b,round(0,0,.1143,.06985,.0035),pair.map(x=>mould(x,.01718)),.0184,.0056,
  M.photograph('outletFace','#f5f5f4',.435,.018),resin,.00183,.00031)
 for(const x of pair){
  // Face is turned 90 degrees with the plate. Ground contact on the right.
  const key=round(x+.00743,0,.00565,.00547,.00247,3)
  const slots=[round(x-.0044,-.00635,.0067,.00175,.00036,2),round(x-.0044,.00635,.0083,.00175,.00036,2),key]
  press(b,mould(x,.01665),slots,.022,.0083,M.photograph('outletMould','#efeeeb',.392,.022),rim,.00052,.00023)
  b.disc([x,0,.01394],Z,.01312,M.obsidian,18)
  b.near(5,()=>{
   for(const k of [-1,1])b.box([x-.0044,k*.00696,.01563],[.0056,.00034,.0032],M.brass)
   b.cylinder([x+.00755,0,.014],[x+.00755,0,.0162],.0024,sleeve,12)
   b.disc([x+.00755,0,.0163],Z,.0018,M.voidMat,12)
  })
 }
 b.disc([0,0,.01856],Z,.00359,sleeve,16)
 b.lathe([0,0,.01859],[0,0,.01992],[[0,.00311],[.52,.00293],[1,.00245]],resin,14)
 b.at([0,0,.01998],0,()=>b.face([0,0,0],.00476,.00064,M.darkSteel),0,TAU*.072)
}
