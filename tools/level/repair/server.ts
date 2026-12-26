import type {Model} from '../geometry.ts'
import {X,Z,nX,TAU,O} from '../frame.ts'
import * as M from '../material.ts'
import {mined,edge,cast,resin,oxide,soot,wet,pcb,pan,sides,lower} from './stock.ts'
import {pressed,bezel,slots as ventHoles} from './press.ts'
import {circle,press,round,type Path} from '../formed.ts'
import {fabric} from '../humans/shape.ts'
import type {Vec} from '../../../shared/site.ts'
import {media} from './carriers.ts'
import {bays} from './blower.ts'
import {boards} from './boards.ts'

const coat=M.surface('#273340',.429,.284,'enamel',7.7)
const clips=M.surface('#6d8795',.396,.067,'abs')
const slots=M.photograph('repairDrive','#d3dae2',.509,.356)
const shell=M.surface('#d8d9db',.397,.731,'trayPolish')

function face(b:Model){
 media(b)
 b.box([0,.0385,.05665],[.424,.070,.0031],pcb,.00044)
 b.plane([0,.0385,.05506],[-.422,0,0],[0,.069,0],M.portion(M.photograph('repairMask','#c2d4cf',.44,.102),.009,.264,.944,.275))
 // Side latches clamp a short folded top rail against the upper drive cage.
 pressed(b,[0,.074,.21862],.4354,.02404,.0148,.00245,coat,wet,.00122,4,cast)
 for(const s of sides){
  b.face([s*.108,.075,.21872],.138,.0145,M.portion(slots,.013,.45,.969,.169))
  bezel(b,[s*.108,.075,.21964],.142,.0173,.00104,.00196,.0014,wet,3)
  b.cylinder([s*.197,.075,.2185],[s*.197,.075,.2215],.00539,edge,14)
  b.disc([s*.197,.075,.2216],Z,.00414,resin,12)
  for(let j=0;j<2;j++){
   const u=(.010+j*.016)*s
   b.box([u,.075,.21891],[.0139,.0061,.00135],mined,.00043)
   b.face([u,.075,.21965],.0125,.00483,soot)
   b.face([u,.074,.21972],.0104,.00121,clips)
  }
  // The narrow flange folds back onto the case wall. The two holes remain
  // open, and the inside of each bore has a separate worn silver edge.
  const mount=s*.23002
  b.box([s*.22017,.0442,.198],[.00234,.0851,.0281],coat,.00058)
  b.box([mount,.0442,.212],[.022,.0416,.0034],coat,.00039)
  for(const t of sides){
   const y=.0442+t*.0318
   for(const face of sides)b.at([mount,y,.212],face<0?Math.PI:0,()=>{
    const outline=round(0,0,.022,.022,.00036,2)
    press(b,outline,[circle(0,0,.00427,20)],.0017,.0017,coat,edge,.00017,.00038)
   })
   b.box([mount,y+t*.0113,.212],[.022,.00061,.0034],coat,.00021)
   b.box([mount+s*.0107,y,.212],[.00064,.022,.00342],coat,.00021)
   b.box([mount-s*.0107,y,.212],[.00064,.022,.00342],coat,.00021)
   pan(b,[s*.22135,y,.193],s>0?X:nX,.00318,cast)
  }
 }
}

const railHeight=.08754,lipHeight=.0072,thickness=.001
export const coverSeat=railHeight-lipHeight
const mounts=[-.182,-.088,.057,.164]
const silverSkin=M.photograph('repairSide','#e7e7e4',.453,.602)
const standoff=M.surface('#bec3c4',.298,.675,'swirls',6.2)
function side(b:Model,s:number){
 // Tapered silver guide studs keep the detached unit clear of the slides.
 b.at([s*.219,.04395,-.0045],s*TAU/4,()=>{
  const m=M.portion(silverSkin,s>0?.983:.017,.183,-s*.966,.576)
  pressed(b,[0,0,0],.432,.0849,.0015,.00356,m,mined,.00063,5,M.portion(m,.007,.291,.986,.446))
  for(const t of sides){
   const y=.03355*t
   pressed(b,[s*.01874,y,.00091],.325,.00418,.00091,.00184,cast,edge,.00036,3)
  }
  // Two folded lines run through a formed channel, interrupted at each
  // mounting point. A light-catching rolled reveal distinguishes the rail.
  for(const k of [-1,0,1]){
   const x=s*(.133*k+.0055)
   b.disc([x,0,.00006],Z,.0086,edge,20)
   b.lathe([x,0,.0001],[x,0,.00665],[[0,.00721],[.23,.00622],[.3,.00343],[.68,.00343],[.74,.00586],[1,.00546]],standoff,16)
   b.disc([x,0,.00672],Z,.00221,oxide,6)
  }
  for(const t of sides){
   const x=s*(t*.066+.006)
   b.box([x,0,.00058],[.0983,.0088,.00116],edge,.00054)
   b.face([x,0,.00121],.0946,.0058,M.portion(silverSkin,.547,.331,.397,.045))
  }
  const v=s*.1795
  b.face([v,.005,.00007],.050,.0316,soot)
  ventHoles(b,[v,.005,.00099],3,4,.050,.0316,.0124,.0039,.00086,cast,edge,true)
 })
 b.at([s*.216,railHeight,0],0,()=>{
  const bores=mounts.map(z=>circle(0,-z,.00133,12))
  press(b,round(0,.0045,.006,.432,.00165),bores,0,.00114,mined,edge,.00029,.0001)
 },-TAU/4)
 for(const z of mounts)pan(b,[s*.219,.021,z],s<0?nX:X,.0024,edge)
}
function shellStock(b:Model){
 b.box([0,.00075,-.0047],[.438,.0015,.4316],mined,.00029)
 for(const s of sides){
  side(b,s)
  b.at([s*.1301,.0567,-.22137],Math.PI,()=>{
   pressed(b,[0,0,0],.1742,.0604,.0019,.0022,M.portion(silverSkin,.043,.151,.913,.648),shell,.0007,3,shell)
   b.face([0,0,.00009],.1561,.04475,M.portion(slots,.015,.216,.965,.441))
   bezel(b,[0,0,.00114],.158,.047,.00114,.00218,.00164,edge)
  })
  b.box([s*.1925,.014,-.2205],[.0478,.025,.00166],edge,.00038)
  b.box([s*.106,.0051,-.2205],[.126,.0072,.00154],edge,.00036)
  // The four vertical rails leave the rear I/O openings clear.
  b.box([s*.106,.00926,-.21927],[.1246,.00098,.00163],oxide)
  b.box([s*.106,.0261,-.21927],[.1246,.00078,.00163],oxide)
  for(const x of [.046,.119,.1366,.1683]){
   b.box([s*x,.01772,-.21927],[.0005,.0153,.00163],cast)
  }
 }
 b.box([0,.0866,-.2181],[.426,.0016,.0042],cast,.00038)
}
export function chassis(b:Model){
 shellStock(b)
 face(b)
 boards(b)
 bays(b)
}
export function server(b:Model){
 b.at([-.101,0,0],-.014,()=>chassis(b))
}
/** Sheet lanced inward over the two processor bays. The returned edge of
 * each vent sits below the rack's height limit with room to clear the fin
 * banks and bundled leads when this cover is refitted. */
function lid(b:Model){
 const panel=M.portion(M.photograph('repairCover','#e3e4e5',.448,.619),.329,.004,.576,.992)
 const stock=round(0,.0045,.441,.429,.00385)
 const openings:Path[]=[]
 for(const s of sides){
  // Put a flat parallel to the long side of the cover. This avoids thin
  // coincident triangles along the row of mounting holes.
  for(const z of mounts)openings.push(circle(s*.216,-z,.00154,24).filter((_,i)=>i%2===1))
  for(const x of [s*.0885,s*.1395])for(let j=0;j<9;j++){
   const y=.095+(j-4)*.0145,w=.040,h=.0083,r=.0011
   openings.push(round(x,y,w,h,r,2))
   const blade=(u:number,v:number,d:number):Vec=>{
    const side=Math.abs(2*u-1)
    const arch=Math.min(1,(1-side)*3.73)
    const edge=(v===1?r:v===0?r*.41:0)
    const roll=.00417*arch*(1-v)**1.3
    return [x+(u-.5)*(w-2*edge),y+(v-.5)*(h-.00153)+.000765,-roll-d]
   }
   const crop=M.portion(panel,.329+.576*((x-w/2)/.441+.5),.004+.992*(.5-(y-.0045+h/2)/.429),w*.576/.441,h*.992/.429)
   fabric(b,8,3,(u,v)=>blade(u,v,0),crop)
   fabric(b,8,3,(u,v)=>blade(u,v,thickness),shell,false,true)
   fabric(b,8,1,(u,v)=>blade(u,0,thickness*v),cast,false,true)
  }
  // Rolled stiffening lines over the straight returns.
  pressed(b,[s*.181,0,.00025],.0058,.352,.00025,.0028,shell,mined,.00011,3)
 }
 press(b,stock,openings,0,thickness/2,panel,mined,.00036,.00008)
 // Centre the metric repeat on the underside. The half-precision finish
 // then retains even the narrow triangles where the vent die curves.
 const u=(.441-.00062)*shell.repeat,v=(.429-.00062)*shell.repeat*16/9
 const inside=M.portion(shell,-u/2,-v/2,u,v)
 b.at(O,Math.PI,()=>press(b,stock,openings,thickness,thickness/2,inside,edge,.00031,.00008))
}
export function topCover(b:Model){
 b.at([0,lipHeight+thickness,0],0,()=>lid(b),-TAU/4)
 // End the returns ahead of the rack ears.
 for(const s of sides)b.box([s*.22,lipHeight*.5,-.0185],[thickness,lipHeight,.399],mined,.00031)
}
export function cover(b:Model){
 b.at([-.144,lower,0],.032,()=>topCover(b))
}
