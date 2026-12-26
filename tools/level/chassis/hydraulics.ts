/** End service module. Keep pipework mounted between the stainless backing
 * and the recessed polycarbonate door. */
import type {Model} from '../geometry.ts'
import {Z,bezier} from '../frame.ts'
import * as M from '../material.ts'
import {cap,sides,guide,barrel,lip,zinc,stainless} from './hardware.ts'
import {mount} from './cooling.ts'
const back=M.photograph('cduBacking','#bdc4c6',.479,.63)
const dial=M.portion(M.photograph('gaugeFace','#e2e2df',.587,.06),.2,0,.6,1)
const red=M.surface('#8d261d',.428,.077,'abs')
const blue=M.surface('#2a5282',.453,.089,'abs')
const ferrule=M.surface('#b3a28c',.277,.785,'swirls')
const warm=M.surface('#958275',.424,.674,'annealed')
const graphite=M.surface('#343234',.495,.19,'grip')
const conduit=M.surface('#c7bdae',.477,.717,'copperBraid',25)
const bezel=M.surface('#9c9a95',.341,.738,'titan')

function meter(b:Model,y:number,res:number){
 b.at([0,y,.073],0,()=>{
  b.cylinder([0,0,0],[0,0,.019],.0223,warm,6)
  b.cylinder([0,0,.019],[0,0,.061],.053,barrel,32)
  b.lathe([0,0,.058],[0,0,.071],[[0,.053],[.4,.0555],[.8,.0555],[1,.0522]],bezel,36,false)
  b.disc([0,0,.0709],Z,.0522,bezel,36)
  b.disc([0,0,.0712],Z,.0486,guide,36)
  b.disc([0,0,.0715],Z,.04645,dial,36)
  b.at([0,0,.0732],0,()=>{
   b.box([0,.011,.0004],[.0017,.046,.0016],M.blackInk,0,31)
   b.box([0,-.0098,.0007],[.005,.007,.002],red,0,31)
  },0,(5-res)*.432)
  b.cylinder([0,0,.0718],[0,0,.0762],.0041,barrel,12)
  b.disc([0,0,.07635],Z,.0021,stainless,12)
  b.disc([0,0,.0773],Z,.0474,M.clear,36)
 })
}
export function manifold(b:Model,kind:number){
 const ys=kind===1?[1.67,1.823,1.976,2.129]:[1.703,1.908,2.11]
 b.face([0,1.902,.0726],.852,.596,M.portion(back,.098,0,.804,1))
 for(const s of sides){
  const x=s*.161
  b.cylinder([x,1.627,.115],[x,2.176,.115],.0254,ferrule,16)
  for(const y of [1.645,2.159]){
   b.cylinder([x,y,.073],[x,y,.115],.0229,warm,14,false)
   b.cylinder([x,y,.073],[x,y,.088],.0287,lip,6,false)
  }
  for(let i=0;i<ys.length-1;i++)mount(b,x,(ys[i]+ys[i+1])*.5,.115,.0254,.0726)
  for(const y of ys){
   b.lathe([x,y-.021,.115],[x,y+.021,.115],[[0,.025],[.075,.031],[.925,.031],[1,.025]],warm,16,false)
   b.cylinder([x,y,.115],[x+s*.073,y,.115],.0198,ferrule,12,false)
   b.lathe([x+s*.062,y,.115],[x+s*.092,y,.115],[[0,.0191],[.14,.0242],[.86,.0242],[1,.0169]],warm,6,false)
   b.cylinder([x+s*.091,y,.115],[x+s*.118,y,.115],.0174,s<0?red:blue,12,false,.0156)
   b.cylinder([x+s*.117,y,.115],[x+s*.133,y,.115],.0161,lip,12,false,.0097)
   const v=y+.0048
   b.cable(bezier([x+s*.132,y,.115],[s*.353,y,.115],[s*.38,v-.035,.134],[s*.38,v,.092],8),.0102,conduit,8)
   b.cylinder([s*.38,v,.073],[s*.38,v,.092],.017,graphite,8)
  }
 }
 const read=kind===1?[3.6,3.15,4.87]:[5.3,4.58]
 for(let i=0;i<read.length;i++)meter(b,1.902+(i-(read.length-1)*.5)*.178,read[i])
 b.face([0,1.902,.169],.859,.592,M.clear)
 for(const i of sides){
  b.box([i*.439,1.902,.124],[.024,.64,.132],barrel,.004)
  b.box([0,1.902+i*.309,.124],[.863,.02,.132],barrel,.003)
  b.box([i*.427,1.902,.175],[.008,.594,.015],guide,0,31)
  b.box([0,1.902+i*.296,.175],[.85,.007,.015],guide,0,31)
  for(const h of [1.619,1.902,2.178])cap(b,i*.438,h,.19,zinc,false,.0051)
 }
}
