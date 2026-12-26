/** All placements are in site metres. The central aisle in Operations and
 * the southern walk around the office island remain open to pedestrians. */
import type {Model} from '../geometry.ts'
import {type Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {X,O} from '../frame.ts'
import {cabinet,matting,returnGlass} from './services.ts'
import {counter,galley,table} from './break.ts'
import {files,filesUnit,lining,lockers} from './filing.ts'
import {phones} from './voice.ts'
import {stack,pen,flask,pencilCup} from './traces.ts'
import {lamp} from './terminal.ts'
import {gunmetal,blue} from './furniture.ts'

const east=Math.PI/2,west=-east,south=0,north=Math.PI
const haze=M.surface('#667579',.683,.211,'enamel')
const grey=M.surface('#7e8581',.471,.241,'enamel')

/** Two rows of headsets share the power and wipe-down counter. */
function headsetBay(b:Model,p:Vec,yaw:number,n:number,start:number){
 const width=.321*n
 b.at(p,yaw,()=>{
  counter(b,[0,0,.533],0,Math.ceil(width/.559)+1,false,b.room==='ops'?haze:grey)
  phones(b,[0,1.613,.281],0,n,start)
  const x=width/2-.217
  for(const s of [-1,1]){
   b.box([x*s,1.535,.231],[.079,1.43,.052],M.zinc,.003)
   b.box([x*s,2.218,.309],[.076,.045,.176],gunmetal,.003)
   b.cylinder([x*s,.931,.246],[x*s,1.607,.246],.014,M.conduit,9)
   for(const y of [1.071,1.232])b.cylinder([x*s,y,.246],[x*s,y+.019,.246],.019,M.ferrule,7)
  }
  b.box([0,2.226,.359],[width+.114,.052,.316],M.darkSteel,.005)
  b.box([0,2.199,.467],[width-.02,.009,.037],M.bright('#eef6fc',3.1,'work'))
  b.light([0,2.172,.464],[0,-.934,-.363],'#ebedfb',4.16,[width-.04,.055],1.657,'work',X)
  b.at([-.31,.902,.66],.124,()=>{
   b.box([0,.013,0],[.256,.026,.16],M.wipe,.007)
   b.box([.026,.031,.018],[.191,.018,.149],M.wipe,.005)
  })
  stack(b,[.372,.902,.612],-.074,start%4,.017)
  pen(b,[.393,.922,.634],.411)
  pencilCup(b,[.784,.902,.487])
 })
}
export function office(b:Model){
 b.room='staff'
 b.part('office / service entrance',()=>{
  matting(b,[-4.417,0,6.61],west,2.163,1.817)
  matting(b,[-8.41,0,12.181],north,1.612,1.188)
  lining(b,[-3,0,2.593],west,4.416,2.752)
  lining(b,[-3,0,10.657],west,4.254,2.756,true)
  lockers(b,[-3.527,0,2.487],west,9)
  b.part(b.name+' · headsets',()=>headsetBay(b,[-3,0,10.63],west,8,2))
  lining(b,[-5.108,0,13.2],north,3.644,2.68)
  cabinet(b,[-5.964,0,12.586],north,'power',4)
  cabinet(b,[-5.013,0,12.586],north,'shut',5)
 })
 b.part('office / call storage',()=>{
  lining(b,[-8.745,0,0],south,10.784,2.877,true)
  filesUnit(b,[-11.829,0,.485],south,3,6,true)
  cabinet(b,[-9.491,0,.571],south,'data',6)
  cabinet(b,[-8.683,0,.571],south,'cool',3)
  b.part(b.name+' · headsets',()=>headsetBay(b,[-5.945,0,0],south,7,14))
 })
 b.part('office / break room',()=>{
  galley(b)
  b.part(b.name+' · lunch table',()=>table(b,[-17.492,0,4.781],.054))
  counter(b,[-20.495,0,5.788],east,6,false,grey)
  b.at([-20.426,.902,6.356],east,()=>files(b,O,[6,4,5,1,2,3],114))
  stack(b,[-20.384,.902,5.166],east+.147,1,.043)
  stack(b,[-20.372,.902,5.551],east-.051,3,.03)
  flask(b,[-20.38,.902,6.819],gunmetal)
  matting(b,[-18.616,0,1.549],0,2.678,.947)
 })
 b.part('office / records alcove',()=>{
  returnGlass(b)
  lining(b,[-18.14,0,13.2],north,4.819,2.822,true)
  filesUnit(b,[-18.015,0,12.676],north,4,3)
  lining(b,[-12.567,0,13.2],north,4.859,2.619)
  lockers(b,[-13.383,0,12.634],north,6,true)
  cabinet(b,[-11.141,0,12.572],north,'cool',5)
 })
}

export function operations(b:Model){
 b.room='ops'
 b.part('operations / headset returns',()=>{
  matting(b,[0,0,-14.535],north,2.304,1.765)
  for(const s of [-1,1])b.part(b.name+' · '+s,()=>{
   lining(b,[s*4.376,0,-13.2],north,5.38,3.081)
   headsetBay(b,[s*3.616,0,-13.2],north,6,s<0?4:8)
   cabinet(b,[s*5.727,0,-13.815],north,s>0?'shut':'data',s<0?9:12)
   cabinet(b,[s*6.586,0,-13.815],north,'cool',s<0?6:3)
  })
 })
 for(const s of [-1,1])b.part('operations / comms '+s,()=>{
  const yaw=s<0?east:west
  lining(b,[s*11.4,0,-18.681],yaw,9.671,3.063)
  for(const j of [-1,1])b.part(b.name+' · '+j,()=>{
   const z=-18.677+j*3.033
   cabinet(b,[s*10.764,0,z-.771],yaw,j===1?'data':'cool',15+j+2*s)
   cabinet(b,[s*10.764,0,z+.045],yaw,j===1?'shut':'data',8+j+s)
   cabinet(b,[s*10.764,0,z+.947],yaw,j===1?'cool':'power',23-j-3*s)
  })
  counter(b,[s*10.821,0,-18.54],yaw,5,false,haze)
  b.at([s*10.821,.902,-18.54],yaw,()=>{
   files(b,[-1.233,0,.09],[3,4,5,0,1,6,7,2],733+s)
   stack(b,[-.448,0,.102],-.14,2,.051)
   stack(b,[-.192,0,.074],.061,s>0?3:0,.018)
   // The .902 m layout datum sits 0.5 mm above the .9015 m worktop.
   lamp(b,[.911,0,-.031],-1.106,blue,2.38,false,.0005)
   flask(b,[.122,0,.047],M.patina)
  })
 })
 b.part('operations / north perimeter',()=>{
  for(const s of [-1,1])b.part(b.name+' · '+s,()=>{
   counter(b,[s*7.411,0,-23.542],south,7,false,gunmetal)
   b.at([s*7.411,.902,-23.542],0,()=>{
    files(b,[-1.257,0,.137],[8,9,10,13,14,4,7],25+s)
    stack(b,[-.756,0,.068],.101,s<0?2:3,.058)
    files(b,[.801,0,.11],[4,3,7,6,9,12,10,11],81+s)
    pencilCup(b,[.546,0,.049])
   })
  })
 })
}
