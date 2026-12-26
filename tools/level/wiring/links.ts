/** Captive leads with distinct plug construction and physically seated ends. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {jacket,flex,optic,lens,sheath,busy,slow,jacketFilm,brush,clamp,plate,manager,type Rand} from './stock.ts'
import {jumper} from './route.ts'
import {Z} from '../frame.ts'
import {applianceNose} from './terminals.ts'
import {formed} from '../chassis/formed.ts'

export type Lead='LC'|'RJ'|'IEC'
const relief={LC:.018,RJ:.023,IEC:.036}
export const outer={LC:.00155,RJ:.00283,IEC:.0042}
export const sections={LC:8,RJ:10,IEC:8}
const bare=M.surface('#c5c0b1',.432,.619,'steel')
const green=M.surface('#66afa8',.411,.031,'abs')
const black=M.surface('#252629',.618,.031,'rubberBoot',22)
const band=M.surface('#d8d3c4',.628,.013,'vinyl',24)
// The collar ends in the same section and radius as the outgoing wire.
// This closes the outer edge even when viewed directly down the boot.
// Where fitted, the pale vinyl band sits flush with the two molded halves.
function boot(b:Model,p:Vec,start:Vec,lead:Lead,film:M.Paint,marker:boolean,r:number){
 const [x,y,z]=p,l=start[2]-z,n=sections[lead]
 if(lead==='IEC'){
  b.lathe([x,y,z+.0221],start,[
   [0,.00662],[.175,.00628],[.229,.00691],[.398,.00604],
   [.516,.00649],[.653,.00567],[.797,.00605],[.956,.00518],[1,r],
  ],film,n,false)
  return
 }
 const fiber=lead==='LC'
 const from=fiber?.00875:.01176
 const a=fiber?.00381:.00492,c=r+(fiber?.00055:.00066)
 if(!marker){
  b.lathe([x,y,z+from],start,[[0,a],[.291,a-.00019],[.937,c],[1,r]],film,n,false)
  return
 }
 const at=[x,y,z+l-.0048] as Vec,tip=[x,y,z+l-.00127] as Vec
 const radial=(t:number)=>a+(c-a)*(t-z-from)/((l-from)*.938)
 const ra=radial(at[2]),rb=radial(tip[2])
 b.cylinder([x,y,z+from],at,a,film,n,false,ra)
 b.cylinder(at,tip,ra,band,n,false,rb)
 b.lathe(tip,start,[[0,rb],[.51,c],[1,r]],film,n,false)
}
export function plug(b:Model,p:Vec,lead:Lead,color:number,pair=0,lower=false,marker=false,r=outer[lead]):Vec{
 const [x,y,z]=p,l=relief[lead]
 const start:Vec=[x,y,z+l]
 const tire=lead==='IEC'?black:flex[color]
 const skin=jacket[color]
 if(lead==='LC'){
  // A duplex uniboot has two independent noses and one round outgoing cord.
  b.box([x,y,z+.00245],[.01412,.0113,.005],optic[pair],.00057)
  b.box([x,y,z+.00705],[.01255,.00825,.00425],pair?green:optic[0],.00051)
  for(const side of [-1,1]){
   b.box([x+.00323*side,y+.00448,z+.0064],[.0022,.00142,.008],M.putty,0,23)
  }
  b.box([x,y+.00398,z+.01148],[.00887,.00216,.0033],M.putty,0,31)
 }else if(lead==='IEC'){
  // C13 appliance connectors stand on their short side in each PSU.
  applianceNose(b,p,clamp)
  formed(b,[x,y,z+.02225],.019,.0257,.0161,.00267,.00105,M.abs,clamp,2)
  b.box([x,y+.0135,z+.0119],[.00755,.0021,.012],marker?jacket[2]:sheath,0,27)
 }else{
  const sign=lower?-1:1
  b.box([x,y,z+.00232],[.01174,.00885,.006],lens,0,31)
  formed(b,[x,y,z+.01238],.0119,.01055,.00714,.00181,.00058,skin,skin,2)
  // The latch is on the outside edge of the double-height jack bank.
  b.at([x,y+sign*.00562,z+.00685],0,()=>{
   b.box([0,0,0],[.0042,.00135,.01155],lens,0,31)
  },-sign*.157)
  b.box([x,y+sign*.0063,z+.0129],[.006,.00233,.0036],skin,0,31)
  b.face([x-.00452,y+sign*.00336,z+.01244],.0013,.0008,bare)
  b.face([x+.00554,y+sign*.0063,z+.00045],.00255,.00192,marker?slow:busy)
 }
 boot(b,p,start,lead,tire,marker,r)
 return start
}

/** Inset a lined pass-through into the steel side channel. A fastening tab
 * bridges the cord bank without cutting the jackets. The open slit is deep
 * enough to hide the turn into the covered rear of the manager. */
export function saddle(b:Model,side:number,y:number,n:number){
 const x=side*manager
 for(const s of [-1,1]){
  b.box([x+s*.02365,y,.05035],[.0031,.023,.0927],plate,0,15)
  b.box([x+s*.0228,y,.0987],[.0048,.024,.004],clamp,0,31)
  b.box([x,y+s*.009,.0987],[.0408,.006,.004],clamp,0,28)
  b.disc([x+s*.0228,y,.10076],Z,.00184,M.darkSteel,8)
  b.disc([x+s*.0228,y,.10088],Z,.00082,M.obsidian,6)
 }
 b.box([x,y,.09957],[.0408,.012,.0025],brush,0,48)
 for(const s of [-1,1])b.box([x,y+s*.00685,.1014],[.046,.00212,.00164],M.loomTape,0,31)
 return (i:number):Vec=>[x+side*(i-(n-1)/2)*.0112,y,.09908]
}

/** A collection of leads is dressed inside out. Increase the radius and
 * outboard height of each outer lead, so its inner neighbour fits beneath. */
export function terminate(b:Model,start:Vec,end:Vec,lead:Lead,color:number,order:number,slack:number){
 const radius=lead==='IEC'?.041:lead==='LC'?.02:.028
 const span=Math.hypot(start[0]-end[0],start[1]-end[1])
 const reach=Math.min(.104,.413*span+.005+slack)+order*.0065
 const sag=(.001+(.099+slack*3.73)*span)*(1+order*.027)
 const path=jumper(start,end,radius,reach,sag)
 b.cable(path,outer[lead],jacketFilm(color,outer[lead]),sections[lead])
}

/** Keep the generic connection available to equipment outside the patch rows. */
export function link(b:Model,p:Vec,target:Vec,shade:number,rnd:Rand,r=.00354,d=.09,boot=0,tag=false){
 const lead:Lead=boot===2?'IEC':boot===1?'LC':'RJ'
 const start=plug(b,p,lead,shade,0,false,tag,r)
 b.cable(jumper(start,target,Math.max(.021,r*8),d*.8,.01+.003*rnd()),r,jacketFilm(shade,r),sections[lead])
}
