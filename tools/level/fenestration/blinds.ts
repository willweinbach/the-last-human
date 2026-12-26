/** Half-raised, two-inch aluminium venetian blinds. Slats have their own
 * curved, closed section. The paired ladder cords carry every tilted slat. */
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {O} from '../frame.ts'
import {section,fixing} from './profiles.ts'

const blade=M.surface('#b5b8b7',.463,.228,'titan',6.48)
const rolled=M.surface('#a6aaa9',.367,.633,'aluminum')
const cord=M.surface('#717573',.783,.016,'nylon',24)
const anchor=M.surface('#ced2d1',.48,.091,'abs')
const rod=M.surface('#b1b9ba',.255,.127,'plexi')
const blindWidth=.0508,drop=.044,gauge=.0002032
function bladeArc():[number,number][]{
 const edge:[number,number][]=[]
 for(let k=-3;k<=3;k++){
  const x=k/3
  edge.push([-.0022*x*x,.5*blindWidth*x])
 }
 return [...edge,...edge.slice().reverse().map(([y,z]):[number,number]=>[y-gauge,z])]
}
const arc=bladeArc()

export function venetian(b:Model,x:number,head:number,clear:number,coverage:number,id:number){
 const length=clear-.0127,half=length*.5
 const depth=.154,rail=head-.0394,top=rail-.0478
 const f=Math.min(1,Math.max(0,coverage))
 const n=Math.max(3,Math.round((head-1.02)*f/drop)-3)
 const low=top-(n-1)*drop-.038
 const turn=-.473-.083*Math.cos(id*1.7412)
 const dy=-.0262*Math.sin(turn),dz=.0262*Math.cos(turn)
 b.at([x,0,depth],0,()=>{
  // Rolled head channel, opposing box brackets and a central carrier
  // toe into the inner return of the transom.
  section(b,[0,rail,0],length-.00635,[
   [-.01905,-.028575],[-.01905,.026],[-.0164,.028575],[.0164,.028575],
   [.01905,.026],[.01905,.022],[.016,.022],[.016,-.022],[.01905,-.022],[.01905,-.028575]
  ],rolled,M.patina)
  for(const side of [-1,1]){
   const u=side*(half-.014)
   b.box([u,rail,-.03495],[.032,.044,.01275],M.zinc,.00089)
   b.box([u,rail+.0205,.0003],[.032,.003,.057],M.zinc)
   b.box([u,rail-.0205,.0003],[.032,.003,.057],M.zinc)
   b.box([u,rail,.0303],[.032,.042,.00345],anchor,.0011)
   fixing(b,[u,rail+.008,.03204],.0027,side*1.43)
  }
  b.box([0,rail,-.03495],[.039,.036,.01275],M.patina,.0014)
  b.bake(0,()=>{
   for(let j=0;j<n;j++){
    const y=top-j*drop,angle=turn+.0021*Math.cos(.273*j+id)
    b.at([0,y,0],0,()=>section(b,O,length,arc,blade,rolled),angle)
   }
   // Inner and outer cords are at the ends of the same tilt chord. The
   // 1.4 mm braided bridge below each slat is actually tied to both.
   for(const q of [-.408,0,.408]){
    const u=q*length
    for(const sign of [-1,1]){
     b.tube([[u,rail-.01905,sign*dz],[u,low+.0143,sign*dz]],.0007,cord,6)
    }
    for(let j=0;j<n;j++){
     const y=top-j*drop-.00331
     b.cylinder([u,y-dy,-dz],[u,y+dy,dz],.00059,cord,5,false)
    }
   }
  })
  // Bottom load bar with separate end caps.
  section(b,[0,low,0],length-.009,[
   [-.01429,-.0163],[-.01429,.0163],[-.0105,.01905],[.0105,.01905],
   [.01429,.0159],[.01429,-.0159],[.0105,-.01905],[-.0105,-.01905]
  ],rolled,anchor)
  for(const s of [-1,1]){
   b.box([s*(half-.00225),low,0],[.0045,.0285,.0379],anchor,.0012)
   for(const q of [-.408,0,.408])b.box([length*q,low+.0134,.0188*s],[.0047,.006,.0115],anchor,.0011)
  }
  // An acrylic tilt wand is hooked to the projecting gearbox.
  const u=(id%3===2?1:-1)*(half-.073),a=rail-.017,v=.046
  b.box([u,rail-.009,.039],[.027,.019,.021],anchor,.0023)
  b.tube([[u,a-.001,v],[u,a-.023,v],[u+.008,a-.029,v],[u+.015,a-.024,v],[u+.015,a-.012,v]],.00145,rolled,7,.0037,true)
  b.lathe([u+.007,a-.028,v],[u+.007,a-.789,v],[[0,.0031],[.016,.0053],[.028,.0034],[.91,.0034],[.953,.0061],[.993,.0061],[1,.0041]],rod,12)
 })
}
