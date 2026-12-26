import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {bezier} from '../frame.ts'
import {U,center,blank,sides,lip,barrel,guide,stainless,elastomer,polish,cap,lightPipe} from './hardware.ts'
import {register} from './register.ts'
import {formed} from './formed.ts'
import {rectifier} from './power.ts'
const unoccupied=M.photograph('vaultCache','#d6dade',.445,.432)
const feed=M.surface('#ac372a',.477,.045,'rubberBoot')
const ret=M.surface('#22589e',.433,.042,'rubberBoot')
const socket=M.surface('#b6aa98',.372,.749,'swirls')
const hose=M.surface('#d5cdb9',.526,.57,'copperBraid',28)
const insulating=M.surface('#272b2d',.594,.025,'nylon',17)
const polymer=M.surface('#2d302d',.647,.04,'grip')
const flare=M.surface('#958e83',.351,.674,'swirls')
const alloy=M.surface('#a4a7ab',.392,.691,'aluminum')
const crimp=M.surface('#ddd2c2',.377,.778,'zinc')
const bend=M.surface('#ebd1bc',.353,.69,'drawnCopper')

/** EPDM-lined two-screw saddle. Both halves meet at the pipe centre.
 * The anchor terminates at the supporting channel behind the manifold. */
export function mount(b:Model,x:number,t:number,z:number,r:number,wall:number){
 const s=r/.0151
 const W=r+.0026*s,capY=.0088*s
 const foot=z-W
 const n=r>.02?18:12
 b.cylinder([x,t,wall],[x,t,foot+.0012],.007*s,barrel,6,false)
 b.box([x,t,wall+.001],[.024*s,.024*s,.0024],alloy,0,31)
 b.lathe([x,t-capY,z],[x,t+capY,z],[[0,r*.972],[.052,W],[.948,W],[1,r*.972]],polymer,n,false)
 b.lathe([x,t-capY*.806,z],[x,t+capY*.806,z],[[0,W-.00028],[.116,W+.001],[.884,W+.001],[1,W-.00028]],crimp,n,false)
 for(const sign of sides){
  const dx=sign*(W+.0064*s)
  b.box([x+dx,t,z],[.0157*s,.014*s,.0054*s],stainless,0,31)
  b.box([x+dx,t,z+.0001],[.0158*s,.0142*s,.00076*s],elastomer,0,15)
  cap(b,x+dx,t,z+.0027*s,lip,false,.0042*s)
 }
}
/** A coupling seats in a fixed hex boss, with coloured ring and a taper
 * down to the reinforced sleeve. Return the centre of the actual seat. */
function insert(b:Model,x:number,y:number,z:number,color:M.Paint,node:boolean):Vec{
 const l=node?.051:.043
 const stop=z+l
 b.cylinder([x,y,z-.001],[x,y,z+.011],node?.0156:.0146,node?flare:socket,6,false,.01365)
 b.lathe([x,y,z+.01],[x,y,stop-.01],[[0,.0117],[.36,.0129],[.86,.0129],[1,.0108]],alloy,10,false)
 b.cylinder([x,y,z+.013],[x,y,z+.021],.01355,color,10,false,.01302)
 b.lathe([x,y,stop-.011],[x,y,stop],[[0,.01167],[.31,.01141],[1,.0074]],crimp,9,false)
 return [x,y,stop-.00052]
}
export function liquid(b:Model,rnd:()=>number,n:number){
 for(const s of sides){
  const x=s*.258
  b.cylinder([x,.172,.057],[x,2.171,.057],.0151,s<0?socket:stainless,14)
  for(const u of [.26,1.024,1.705,2.109])mount(b,x,u,.057,.0151,.004)
  for(const t of [.182,2.16]){
   b.lathe([x,t-.009,.057],[x,t+.009,.057],[[0,.0149],[.16,.0183],[.84,.0183],[1,.0149]],s<0?feed:ret,10,false)
   b.cylinder([x,t,.004],[x,t,.057],.0146,socket,9,false)
  }
 }
 for(let i=0;i<10;i++){
  const low=i*4+1,y=center(low,4),z=.0185
  const t=i%2?365:2,origin=i%2===0&&n%3===1
  const {x,y:v,rise}=register(b,y,4*U-.00196,z,origin?unoccupied:M.manifold,origin?0:t,origin?720:t+353,0,origin?.349:.4826)
  if(origin){
   rise(65,6,1215,255,.00216,barrel)
   rise(65,497,1215,714,.00284,guide)
   for(let k=0;k<8;k++){
    const a=112+139*k
    rise(a,326,a+101,399,.00385,stainless)
    if(k%3===0)b.box([x(a+50),v(362),z+.00697],[.023,.012,.007],elastomer,0,31)
   }
  }else{
   rise(175,t+39,1105,t+245,.00245,barrel)
   for(let k=0;k<8;k++){
    const a=198+114*k
    rise(a,t+272,a+87,t+316,.0034,polish)
    if(rnd()<.53)b.face([x(a+42),v(t+291),z+.0039],.022,.009,guide)
   }
  }
  for(const s of sides){
   const axis=s<0?96:1186
   const u=origin?s*.205:x(axis),shade=s<0?feed:ret
   if(origin){
    formed(b,[u,y,z+.0054],.063,.173,.019,.005,.002,barrel,polish)
    formed(b,[u,y-.036,z+.0093],.046,.082,.0044,.009,.0018,alloy,guide)
    for(let k=0;k<3;k++)b.face([u,y+.021+k*.005,z+.0059],.024,.0028,elastomer)
    lightPipe(b,u,y+.048,z+.0059,rnd()>.8?M.pilot:M.monitor)
   }else{
    // Match the elbow, nut, knurled sleeve and outlet to their actual
    // projected cuts on each of the two different manufactured fronts.
    rise(axis-46,t+139,axis+45,t+341,.0097,barrel)
    rise(axis-40,t+196,axis+40,t+226,.0126,socket)
    const attach=v(t+55)
    b.tube([[s*.229,attach,.0266],[u+s*.008,attach,.0266],[u+s*.003,attach-.002,.0266],[u,attach-.008,.0266],[u,v(t+146),.0266]],.0057,bend,8)
    b.box([s*.229,y+.049,z+.0058],[.013,.055,.013],stainless,0,31)
   }
   const a=insert(b,u,origin?y-.055:v(t+306),z+(origin?.0091:.00945),shade,true)
   const end=insert(b,s*.258,y+.04,.066,shade,false)
   const depth=.166+.021*rnd()
   const rope=bezier(a,[u,a[1],depth],[end[0],end[1],depth+.016],end,12)
   const sag=.005+.003*Math.sin(n+i*1.5)
   for(let j=1;j<rope.length-1;j++)rope[j][1]-=sag*Math.sin(Math.PI*j/(rope.length-1))**2
   b.cable(rope,.0077,i%4===3?insulating:hose,8)
   for(const dv of [-.067,.067])cap(b,s*.231,y+dv,z+(origin?.0054:dv>0?.0123:0),lip,true,.0041)
  }
 }
 blank(b,0,1)
 rectifier(b,center(41,3),3*U,n)
 blank(b,44,1)
}
