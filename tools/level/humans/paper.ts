import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {Y,TAU,bezier} from '../frame.ts'
import {mould,fabric,seam,perimeter} from './shape.ts'
import {form,paper,kraft,print} from './traces.ts'

const twill=M.surface('#747a7b',.804,.037,'fabric')
const waxed=M.surface('#f2eddb',.548,.032,'packing')
const midnight=M.surface('#22292e',.448,.057,'abs')
const film=M.surface('#303235',.302,.043,'foil')

/** Under the desk, the liner sags between its rolled corners. Light hits
 * the inside surface through the opening and the flipped outside hem. */
export function bin(b:Model,p:Vec,yaw:number,loose=false){
 b.at(p,yaw,()=>{
  b.solid([0,.191,0],[.358,.382,.26])
  mould(b,[[0,.286,.192],[.008,.296,.203],[.358,.355,.253],[.363,.365,.261],[.377,.366,.262],[.381,.358,.254]],midnight,22,.259,false)
  b.box([0,.008,0],[.272,.009,.181],M.rubber,.003)
  seam(b,[.368,.364,.262],.0028,midnight,22,.25)
  const bag:(u:number,v:number)=>Vec=(u,v)=>{
   const drape=.015*Math.sin(TAU*3*u)+.008*Math.cos(TAU*7*u)
   const pleat=.008*Math.sin(TAU*18*u)
   const dims=[
    [.009,.247,.177],
    [.238,.317+pleat,.225+pleat],
    [.357,.343+pleat,.241+pleat],
    [.383,.355,.255],
    [.387,.375,.272],
    [.347+drape,.384+pleat,.277+pleat],
    [.318+drape,.385+pleat,.276+pleat],
   ]
   const [y,w,d]=dims[Math.round(v*6)]
   return perimeter([y,w,d],u,.25)
  }
  fabric(b,64,6,bag,film,true,true)
  if(!loose)return
  const fold=(u:number,v:number):Vec=>[
   (u-.5)*.145+.064-.031*v,
   .297+.09756*Math.sin(Math.PI*v*.893)+.005*Math.cos(u*15)*(v-.5)+.026*(u-.5)*v,
   .023+.217*v+.01*Math.cos(8*u+3*v)]
  // The inked side faces up. Match its reversed winding with the matching
  // UV orientation so the discarded maintenance sheet reads correctly.
  const sheet=form(0),[u,v,w,h]=sheet.uv!
  fabric(b,9,18,fold,M.portion(sheet,u,v+h,w,-h),false,true)
  fabric(b,9,18,fold,paper)
  // Fold each discarded form over itself. Opposing creases touch at the
  // centre, from the bin floor to the left corner of the overhanging page.
  const ops=b.room==='ops'
  for(let j=0;j<5;j++){
   const phase=j*2.06+(ops?1.2:0)
   const pleats=(u:number,v:number):Vec=>{
    const k=Math.round(v*7),a=u-.5
    const edge=Math.sin(phase+k*3.1)
    const pinch=1-Math.min(1,Math.abs(a)*2)
    const ridge=[.63,.22,1,.68,.29,0,.21,.77][k]
    const y=.5+((j%2?1-ridge:ridge)-.5)*pinch+.29*(1-pinch)*Math.sin(phase+u*7+k*2.3)
    const curl=j===4&&k>5?(k-5)*(.036+.019*Math.cos(phase+u*5)):0
    return [
     -.0085+a*((j===0?.144:.182)+.033*Math.cos(phase))+.019*Math.sin(phase+v*4)*(1-pinch),
     .0125+.0564*(j+y)+curl,
     .075-.021*k+a*(.017*edge+.016*Math.sin(phase))
    ]
   }
   fabric(b,10,7,pleats,form((j+(ops?3:1))%4))
   fabric(b,10,7,pleats,j===1?kraft:paper,false,true)
  }
 })
}

export function tissues(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  b.box([0,.043,0],[.227,.086,.113],twill,.003)
  b.box([0,.078,0],[.229,.021,.116],waxed,.002)
  b.box([0,.0886,0],[.15,.002,.029],midnight,.0006)
  b.box([0,.0894,.002],[.136,.0015,.015],M.wipe)
  for(const s of [-1,1]){
   b.box([s*.114,.038,0],[.002,.059,.104],waxed)
   b.tube([[s*.114,.066,-.051],[s*.114,.044,0],[s*.114,.066,.051]],.00086,M.tape,4)
  }
  const pull=(u:number,v:number):Vec=>{
   const x=(u-.5)*(.107+v*.057)
   return [x,.09+v*(.084+.007*Math.sin(u*14))-.031*v*v*u,
    .002+.009*v*Math.cos(19*u+3*v)+.048*v*v*(u-.71)]
  }
  for(const flip of [true,false])fabric(b,23,8,pull,M.wipe,false,flip)
 })
}

/** Open pad. Each loop crosses a pair of punch holes at the spine. */
export function notebook(b:Model,p:Vec,yaw:number,right=M.portion(print('shiftSlip'),.019,0,.96,.762),left=form(2)){
 b.at(p,yaw,()=>{
  const L=.147,H=.207
  for(const side of [-1,1]){
   const x=side*(L/2+.003)
   b.box([x,.002,0],[L+.001,.004,H+.006],M.lanyard,.001)
   b.box([x,.008,0],[L,.009,H],paper,.001)
   fabric(b,12,4,(u,v)=>{
    const f=side>0?u:1-u
    return [x+(u-.5)*L,.0129+.005*(1-f)**8+.0006*Math.sin(17*f+v)*f,(.5-v)*H]
   },side>0?right:left)
   for(let j=0;j<18;j++){
    // Solve the two different crossing phases of the helical wire and
    // the curved upper page. The spine is higher than the outer corners.
    let a=side>0?.65:Math.PI-.65,x=0,z=0,y=0
    for(let i=0;i<5;i++){
     x=.0084*Math.cos(a);z=.011*(j+a/TAU)-.099
     const f=(Math.abs(x)-.003)/L,v=.5-z/H
     y=.0129+.005*(1-f)**8+.0006*Math.sin(17*f+v)*f
     const angle=Math.asin((y-.011)/.0098)
     a=side>0?angle:Math.PI-angle
    }
    b.disc([x,y+.00026,z],Y,.00168,M.tint(paper,'#40352b'),9)
   }
  }
  const coil:Vec[]=[]
  for(let j=0;j<=18*12;j++){
   const a=j*TAU/12
   coil.push([.0084*Math.cos(a),.011+.0098*Math.sin(a),j*.011/12-.099])
  }
  b.tube(coil,.00061,M.ferrule,6)
  b.tube(bezier([.119,.016,-.099],[.153,.018,-.077],[.16,.012,.053],[.132,.004,.109],11),.00121,M.lanyard,5)
 })
}
