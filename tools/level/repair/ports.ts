/** Rear I/O faces out through the case rails. The coordinate origin of
 * each receptacle is on its mating face. Local +Z points out of the box. */
import {Vector2} from 'three'
import type {Model} from '../geometry.ts'
import {Z} from '../frame.ts'
import {round,circle,press} from '../formed.ts'
import {pressed} from './press.ts'
import {sides,mined,nickel,oxide,edge,resin,soot,cast,strut} from './stock.ts'
import * as M from '../material.ts'

const blue=M.surface('#244f85',.42,.052,'abs')
const green=M.surface('#3f6e5a',.312,.037,'optical')
const honey=M.surface('#a27737',.336,.042,'optical')
const gold=M.surface('#d4ab66',.324,.766,'drawnCopper')
const tin=M.surface('#9ea8af',.371,.636,'aluminum')

function ethernet(b:Model){
 // 8P8C, contact fingers below and space for the retaining tab above.
 const profile=round(0,0,.01664,.015,.00066,2)
 const port=[[-6.07,-5.5],[6.07,-5.5],[6.07,3.14],[3.06,3.14],
  [3.06,4.51],[2.24,4.51],[2.24,5.96],[-2.24,5.96],[-2.24,4.51],
  [-3.06,4.51],[-3.06,3.14],[-6.07,3.14]].map(([x,y])=>new Vector2(x*.001,y*.001))
 // The metal shield rolls over a black moulding. The jacket continues
 // behind the contact well to the soldered edge at the PCB.
 press(b,profile,[round(0,0,.01492,.01368,.00042,2)],0,.00058,mined,nickel,.00016,.00014)
 press(b,profile,[port],-.00058,.01072,resin,tin,.00013,.00017)
 b.box([0,0,-.01765],[.01664,.015,.0127],tin,.00054)
 press(b,port,[],-.01126,.00004,soot,soot,0)
 for(const side of sides){
  pressed(b,[side*.00511,.005,-.00021],.00266,.00189,.00037,.00036,side>0?green:honey,oxide,.00012,2)
  b.box([side*.006,.00389,-.00051],[.00226,.00032,.00014],edge)
 }
 for(let i=0;i<8;i++){
  const x=(i-3.5)*.00102
  strut(b,[x,-.00546,-.00183],[x,-.00304,-.00974],.00039,.00024,gold,0)
 }
}

function usb(b:Model){
 // One folded shell, two blue tongues. The longer contacts come forward
 // and the five additional contacts on each tongue sit one row behind.
 const holes=sides.map(s=>round(0,s*.00365,.01256,.00518,.00042,2))
 press(b,round(0,0,.015,.01542,.00081,3),holes,0,.01004,mined,cast,.00024,.00019)
 b.box([0,0,-.01442],[.015,.01542,.00876],tin,.00048)
 for(const a of sides){
  const y=a*.00365
  b.face([0,y,-.01001],.01256,.00518,soot)
  b.box([0,y-.001,-.00565],[.0111,.00167,.00872],blue,.00022)
  for(const t of sides){
   strut(b,[t*.00323,y+.00258,-.00182],[t*.00323,y+.00219,-.00539],.00109,.00017,nickel,0)
  }
  for(const x of [-.0035,-.001,.001,.0035]){
   b.box([x,y-.000117,-.00453],[.00074,.000112,.00468],gold)
  }
  for(const i of [-2,-1,0,1,2]){
   b.box([i*.002,y-.000118,-.00823],[.00066,.000112,.00184],gold)
  }
 }
}

function video(b:Model){
 // Swaged nickel-plated flange with captive female jackscrews.
 const rim=round(0,0,.03085,.0126,.00156,3)
 b.box([0,0,-.00943],[.0185,.0136,.0135],blue,.00077)
 b.at([0,0,-.00268],Math.PI,()=>press(b,rim,[],0,.00062,edge,tin,.00018))
 press(b,rim,[],-.00148,.00058,nickel,edge,.00024)
 const shape=(w:number,h:number,r:number)=>round(0,0,w,h,r,3).map(p=>new Vector2(p.x*(1+p.y*21),p.y))
 const plug=shape(.01595,.00751,.00152)
 press(b,shape(.01696,.00842,.00181),[plug],.00182,.00330,nickel,tin,.00012,.0001)
 const sockets=[]
 for(let j=-1;j<=1;j++)for(let i=-2;i<=2;i++){
  const x=.00229*(i+(j===0?.25:-.25)),y=.00198*j
  sockets.push(circle(x,y,.000525,8))
  b.disc([x,y,-.00133],Z,.00055,soot,8)
 }
 press(b,plug,sockets,.00139,.00286,blue,blue,.000096,.00011)
 for(const side of sides){
  const x=.0125*side
  press(b,circle(x,0,.00262,6),[circle(x,0,.00124,10)],.00231,.00379,nickel,cast,.00024,.00014)
  b.disc([x,0,-.00145],Z,.00125,oxide,10)
 }
}

export function io(b:Model,s:number){
 for(let i=0;i<4;i++)b.at([s*(.0555+.01785*i),.0175,-.2214],Math.PI,()=>ethernet(b))
 b.at([s*.128,.01782,-.2214],Math.PI,()=>usb(b))
 b.at([s*.15245,.0168,-.22164],Math.PI,()=>video(b))
}
