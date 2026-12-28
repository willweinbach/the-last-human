/** Service-side partitions. Each bay is assembled from a replaceable impact skirt,
 * two folded-steel cassettes and a vented ceiling return. */
import type {Room,Vec} from '../../shared/site.ts'
import type {Model} from './geometry.ts'
import {X,Y,Z,O,nY} from './frame.ts'
import * as M from './material.ts'
import * as K from './sitekit.ts'
import {distributionDoor,riser} from './wall-fittings.ts'
import {domeScrew} from './wayplates.ts'
const jamb=M.surface('#888e91',.49,.53,'zinc')
const returnEdge=M.surface('#67707a',.46,.46,'swirls')
const marine=M.surface('#26303a',.55,.28,'machineSatin')
export function partition(b:Model,r:Room,width:number,H:number){
 const n=Math.max(1,Math.round(width/1.09)),w=width/n
 const tone=r==='archive'?'#7c9dab':r==='compute'?'#d9dbdc':'#e7e6e2'
 const x0=-width/2
 const waist=1.04,cap=Math.min(H-.093,3.08)
 const wall=M.portion(M.photograph('wallService',tone,.49,.23),.044,.042,.912,.914)
 const clean=M.photograph('serviceWing',r==='compute'?'#a9abad':r==='archive'?'#73919d':'#d5d4d1',.489,.149)
 const guard=M.portion(M.photograph('wallGuard',r==='archive'?'#75818a':'#b7c2c9',.617,.24),.04,.029,.92,.939)
 const foot=M.photograph('serviceKick',r==='archive'?'#718390':'#abb5bb',.641,.112)
 const bay=(i:number)=>x0+w*(i+.5)
 const jitter=[.0,.0028,.0013,.0035,.0002]
 for(let i=0;i<n;i++){
  const x=bay(i),side=x-w/2,face=.124+jitter[i%jitter.length]
  const z=face-.014
  const upper=(i+n)%4===1?clean:wall
  const lower=(i+2*n)%5===1?M.portion(foot,(i%3)*.15,.022,.629,.957):guard
  const access=(r==='spine'?i===n-1: i%7===3)&&w>.73
  b.box([x,waist/2,.101],[w-.013,waist-.011,.032],jamb,.004)
  const outlet=!access&&r!=='spine'&&i%5===0
  const skirt=()=>b.face([x,waist*.5+.04,.118],w-.018,waist-.092,lower)
  // A socket casts a shadow only a few millimetres deep. Keep the
  // extra light samples on its own removable panel.
  if(outlet)b.bake(6.5,skirt)
  else skirt()
  b.box([x,(waist+cap)/2,z],[w-.008,cap-waist-.009,.027],M.patina,.003)
  b.face([x,(waist+cap)/2,face+.001],w-.014,cap-waist-.017,upper)
  if(H>cap+.02){
   b.box([x,(H+cap)/2,.101],[w-.009,H-cap-.013,.031],M.patina,.004)
   b.face([x,(H+cap)/2,.118],w-.016,H-cap-.017,M.portion(upper,.044,.363,.912,.591))
  }
  if(i>0){
   b.box([side,cap*.5,.099],[.011,cap,.016],M.rubber)
   b.box([side+.007,cap*.5,.124],[.004,cap-.008,.005],returnEdge)
  }
  b.near(11,()=>{
   for(const dy of [.183,.93,1.144,cap-.084])for(const s of [-1,1]){
    const X=x+s*(w/2-.032)
    domeScrew(b,[X,dy,dy<1?.119:face+.0012],.0056,s*.56*i+dy)
   }
  })
  if(access){
   const a=Math.min(w*.737,.68)
   distributionDoor(b,x,1.913,face+.002,a,i,cap-.021)
  }else if(n>3&&i===1){
   riser(b,x,face+.002,waist+.035,cap-.021,n)
  }else if(outlet)K.outlet(b,[x,.42,.137])
 }
 b.box([0,.059,.122],[width,.117,.049],M.darkSteel,.004)
 b.box([0,.076,.147],[width,.052,.029],M.rubber,.005)
 b.box([0,.972,.119],[width,.053,.035],M.patina,.004)
 b.box([0,waist,.127],[width,.069,.061],marine,.006)
 b.box([0,waist+.019,.158],[width,.01,.004],M.aluminum)
 b.box([0,cap,.116],[width,.041,.076],returnEdge,.003)
 b.box([0,H-.085,.149],[width,.154,.105],marine,.004)
 if(H>cap+.44){
  const line=cap+.169
  for(let k=0;k<3;k++){
   const y=line+.069*k
   b.cylinder([x0,y,.163],[-x0,y,.163],.021,k===2?K.rust:M.aluminum,10,false)
  }
  for(let j=0;j<n;j+=2){
   b.box([bay(j),line+.069,.186],[.037,.257,.021],M.patina,.003)
   K.bolt(b,[bay(j),line-.047,.197],.007)
  }
 }
}
