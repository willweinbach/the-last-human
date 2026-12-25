import {rooms,seeded,type Vec,type Room} from '../../shared/site.ts'
import {Model} from './geometry.ts'
import {X,Y,Z,nX,nY,nZ,TAU,O,mul,offset,fillet,bezier,catenary,deg,unit,cross,basis,two} from './frame.ts'
import type {Circuit} from '../../shared/level.ts'
import * as M from './material.ts'
import * as K from './sitekit.ts'
import {cords} from './racks.ts'
import {deck} from './envelope.ts'
/** Suspended ladder trays. Cable bundles continue through fire collars at the wall. */
export function tray(b:Model,p:Vec,L:number,w=.5,a=0,style=0) {
 const rnd=seeded(Math.round(L*1006+p[2]*296+p[0]*48))
 b.at(p,a,()=>{
  for(const k of [-1,1]){
   const x=k*w*.5
   b.box([x,.061,0],[.014,.136,L],M.zinc,.002)
   for(const y of [0,.123])b.box([x,y,0],[.048,.016,L],M.aluminum,.002)
   for(let z=-L/2+.16;z<L/2;z+=.24)b.near(7,()=>b.face([x,.063,z],.002,.06,M.rubber))
  }
  const n=Math.round(L/.274)
  for(let i=0;i<n;i++){
   const z=(i+.5)*L/n-L/2
   b.box([0,0,z],[w,.021,.046],M.zinc,.003)
  }
  const t=Math.ceil(L/2.48)
  for(let i=0;i<t;i++){
   const z=(i+.5)*L/t-L/2
   b.box([0,-.026,z],[w+.16,.042,.044],M.zinc,.005)
   for(const k of [-1,1]){
    const x=k*(w/2+.048)
    b.cylinder([x,-.07,z],[x,deck[b.room]-p[1],z],.007,M.aluminum,6)
    b.cylinder([x,-.062,z],[x,-.047,z],.018,M.patina,6)
    b.box([x,.16,z],[.024,.019,.053],M.darkSteel,.002)
   }
  }
  const num=Math.floor(w/.035)
  for(let i=0;i<num;i++){
   const R=.016+.006*rnd(),phase=rnd()*4.24
   const path:Vec[]=[]
   const count=Math.floor(L/.56)
   for(let j=0;j<=count;j++){
    const z=j/count*L-L/2
    const x=(i-(num-1)/2)*.033+.005*Math.sin(2*z+phase)
    path.push([x,.029+.006*Math.sin(1.8*z+phase),z])
   }
   const tone=i%6===2?3:style===0?(i<4?4:1):style===1?2:i%3===2?7:4
   b.cable(path,R,cords[tone],6)
  }
  if(L>3.5)b.near(13,()=>{
   for(let i=0;i<Math.floor(L/3);i++){
    const z=-L/2+1+3*i,x=(rnd()-.5)*w
    b.cable(bezier([x,.029,z-.045],[x+.04,-.64,z-.048],[x-.35,-.46,z-1],[x-.068,.06,z-.865],12),.0065,cords[style===0?3:0],5)
   }
  })
 })
}
export function pipe(b:Model,p:Vec,r:number,L:number,m:M.Paint,a=0,clad=true){
 b.at(p,a,()=>{
  b.cylinder([0,0,-L/2],[0,0,L/2],r,m,r>.1?18:12,false)
  const n=Math.ceil(L/2.42)
  for(let i=0;i<n;i++){
   const z=(i+.5)*L/n-L/2
   const c=clad?M.zinc:M.darkSteel
   b.cylinder([0,0,z-.028],[0,0,z+.028],r+.008,c,14)
   if(clad){
    b.cylinder([0,r,z],[0,Math.max(deck[b.room]-p[1],r+.1),z],.009,M.zinc,6)
    b.box([0,r+.023,z],[.039,.062,.042],M.patina,.004)
   }
   if(i%2===0&&r>.057)b.cylinder([0,0,z+.162],[0,0,z+.263],r+.0015,K.line,14,false)
  }
 })
}
export function vent(b:Model,p:Vec,L:number,w=.68,h=.46,yaw=0) {
 b.at(p,yaw,()=>{
  const n=Math.round(L/1.24)
  b.box(O,[w,h,L],M.zinc,.009)
  for(let i=0;i<=n;i++){
   const z=-L/2+i*L/n
   b.box([0,0,z],[w+.043,h+.049,.044],M.patina,.003)
   if(i%3===2)b.at([0,-h/2-.017,z-.563],0,()=>K.grille(b,O,w*.7,.52),Math.PI/2)
   if(i%2===1)for(const side of [-1,1])b.box([side*(w/2+.029),.232,z],[.017,.95,.044],M.zinc)
  }
 })
}
export function camera(b:Model,p:Vec,id:string,yaw=0) {
 const y=deck[b.room]
 const r=y-p[1]
 b.at(p,yaw,()=>{
  b.cylinder([0,.116,0],[0,r,0],.034,M.darkSteel,10)
  b.cylinder([0,.153,0],[0,.21,0],.114,M.ivory,18)
  b.cylinder([0,.092,0],[0,.155,0],.08,K.graphite,18)
  b.act(O,{type:'camera',id,baseAngle:yaw},()=>b.at(O,0,()=>{
   b.box([0,0,-.04],[.19,.168,.341],M.service,.024)
   b.box([0,.085,0],[.213,.031,.371],M.ivory,.014)
   b.box([0,0,.142],[.164,.13,.026],M.abs,.01)
   b.lathe([0,0,.14],[0,0,.185],[[0,.071],[.27,.062],[.5,.06],[.92,.057],[1,.052]],M.darkSteel,16)
   b.sphere([0,0,.184],[.047,.047,.013],M.optic,12,6)
   b.disc([0,0,.197],Z,.012,M.monitor,12)
   b.disc([-.063,.052,.156],Z,.006,M.faultLED,10)
   b.text([0,.088,.186],.123,.013,'KESTREL',K.char,'micro')
   b.cable([[0,.124,0],[.07,.081,-.224],[0,-.045,-.299],[0,0,-.194]],.009,M.rubber,6,.045)
  },.32))
 })
}
/** Mechanical rotor. Sits in its own draw so that RPM really responds to agent load. */
export function exhaust(b:Model,p:Vec,R:number,id:string,angle=0,rate=13){
 b.at(p,angle,()=>{
  b.box([0,0,-.068],[2.15*R,2.15*R,.132],M.patina,.01)
  b.disc([0,0,.004],Z,R,M.obsidian,36)
  b.act(O,{type:'fan',id,axis:'z',rate},()=>{
   b.cylinder([0,0,.007],[0,0,.078],.235*R,M.darkSteel,16)
   for(let j=0;j<7;j++){
    b.at(O,0,()=>{
     b.at([.53*R,0,.032],0,()=>b.box(O,[R*.737,R*.22,.016],M.patina,.006),.2,.18)
    },0,j*TAU/7)
   }
  })
  b.disc([0,0,.08],Z,.16*R,M.spun,16)
  for(let j=1;j<=6;j++){
   const p:Vec[]=[]
   for(let k=0;k<=32;k++)p.push([j/6*R*Math.cos(k*TAU/32),j/6*R*Math.sin(k*TAU/32),.103])
   b.tube(p,.004,M.zinc,4)
  }
  for(let a=0;a<4;a++)b.at(O,0,()=>b.box([0,0,.112],[R*2,.009,.008],K.graphite),0,a*TAU/8)
 })
}
