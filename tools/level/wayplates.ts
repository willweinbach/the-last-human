// Data hall hardware. Fasteners are shared across the seven sets.
import {seeded,type Vec} from '../../shared/site.ts'
import type {Model} from './geometry.ts'
import {X,Z,bezier} from './frame.ts'
import * as M from './material.ts'
import * as K from './sitekit.ts'
import {field,breakerBank} from './chassis/distribution.ts'
import {intake,grille as registerGrille} from './chassis/returns.ts'
import {formed} from './chassis/formed.ts'
import {button,cap,lock,barrel,grip,lip,guide,stainless,elastomer,sides} from './chassis/hardware.ts'
import {environmental} from './chassis/cladding.ts'
import {gridRepeater} from './interlock/votes.ts'
import {manifold} from './chassis/hydraulics.ts'
import {rectifier,reserve} from './chassis/power.ts'
const ink=M.surface('#282b2e',.426,.31,'machineSatin')
const trim=M.surface('#91979b',.31,.77,'swirls')
const block=M.surface('#49545b',.566,.48,'iron')
const pressed=M.surface('#4c5052',.467,.49,'casting')
export function domeScrew(b:Model,p:Vec,r=.006,angle=0,paint=M.ferrule){
 const [x,y,z]=p,seat=z+Math.min(.00083,r*.167)
 b.cylinder([x,y,z-.00068],[x,y,seat],r*1.23,M.darkSteel,10,false)
 b.disc([x,y,seat],Z,r*1.23,M.darkSteel,10)
 button(b,[x,y,seat-.00007],r,z+r*.622-seat+.00007,paint,angle,true)
}

function pullShield(b:Model,x:number,variant:number){
 const q=1.326
 formed(b,[x,q,.072],.073,.274,.025,.015,.0024,guide)
 formed(b,[x,q,.079],.066,.265,.0082,.012,.0029,pressed)
 formed(b,[x,q+.018,.0812],.042,.194,.0029,.015,.0018,barrel)
 const a=bezier([x,q-.059,.078],[x,q-.059,.119],[x,q-.034,.117],[x,q+.014,.117],7)
 const c=bezier(a.at(-1)!,[x,q+.053,.117],[x,q+.093,.12],[x,q+.093,.078],7)
 b.tube([...a,...c.slice(1)],.0125,grip,12)
 for(const v of [-.059,.093]){
  b.cylinder([x,q+v,.078],[x,q+v,.09],.016,lip,12)
 }
 lock(b,[x,q-.105,.0795],.012,variant%2===1?-.06:.21)
 for(const v of sides)cap(b,x+.025*v,q+.11,.079,stainless,true,.0046)
}

/** A tilted cabinet work light. The diffuser sits ahead of the deepest
 * connector so its light can reach the front of the equipment below. */
function inspectionLamp(b:Model,y:number,z:number,w:number,color:string,power:number,paired=false){
 const width=w-.036
 for(const d of sides){
  const x=d*(w*.5-.008)
  b.box([x,y+.006,(.055+z)*.5],[.013,.017,z-.047],pressed,.0027)
  b.box([x,y+.002,z],[.018,.02,.025],ink,.0024)
  cap(b,x,y+.002,z+.0125,trim,true,.0036)
 }
 b.at([0,y,z],0,()=>{
  b.box([0,.002,0],[w-.016,.014,.038],ink,.0026)
  b.box([0,-.0045,.0003],[width+.009,.005,.03],M.aluminum,.0012)
  if(paired){
   // Two 337 mm service modules share the carrier. Their diffusers point
   // into the wells and the leading return keeps glare out of the aisle.
   for(const d of sides){
    b.box([d*.1685,-.007,.0005],[.314,.005,.023],M.bright(color,1.79,'work'),.0014)
    b.box([d*.1685,-.007,.015],[.336,.01,.004],barrel,.001)
   }
   b.light([0,-.0104,0],[0,-1,0],color,power,[.642,.023],.864,'work',X)
  }else{
   b.box([0,-.007,.0005],[width,.005,.023],M.bright(color,2.78,'house'),.0014)
   b.light([0,-.0104,0],[0,-1,0],color,power,[width,.023],1.74,'house',X)
  }
 },.292)
}

function weatherCap(b:Model,center:boolean,index:number){
 const y=2.301
 const hood=M.photograph('rackStile','#adadb4',.486,.334)
 formed(b,[0,y,.152],1.033,.067,.136,.006,.0022,M.portion(hood,.067,.34,.88,.034),ink,3)
 b.box([0,y-.029,.147],[1.025,.013,.024],barrel,.0027)
 for(const s of sides){
  const x=s*.459
  b.box([x,y-.01,.094],[.023,.06,.095],ink,.003)
  cap(b,s*.49,y,.152,trim,true,.006)
  if(center){
   const u=s*.363
   formed(b,[u,y+.004,.157],.126,.028,.0058,.007,.0018,guide)
   formed(b,[u,y+.004,.159],.105,.012,.003,.005,.0013,M.bright('#dd6944',1.32,'alert'),ink)
   for(let i=-4;i<=4;i++)b.face([u+i*.011,y+.004,.1593],.0014,.011,ink)
   b.light([u,y+.004,.161],[0,.236,.972],'#f47452',.32,[.103,.012],.91,'alert',X)
  }
 }
 const temp=index===1||index===2?'#f4eada':'#e0ebf8'
 const patch=index===0||index===3||index===6
 inspectionLamp(b,2.26,patch?.242:.218,.493,temp,2.78)
}
export function endcap(b:Model,sign:number,k:number,facing:number){
 const index=sign<0?(k===1?(facing>0?0:2):k===0?4:6):(k===1?(facing>0?1:3):k===0?5:7)
 const edge=-sign*facing
 // The player shoulder must clear the inspection guard and exposed plug boots.
 b.solid([0,1.158,.115],[1.065,2.24,.23])
 const w=1.004,h=1.567,center=1.474
 const skin=index%3===0?M.photograph('baySkin','#cccccc',.438,.4):M.photograph('bayPerforated','#e7e7e7',.504,.484)
 // Leave 1.2 mm at the neighbouring heads. A pair of compressed
 // isolation strips seats each half of the shroud on the side channels.
 b.box([0,1.175,.00175],[1.105,2.35,.0395],M.cast,.006)
 for(const s of sides)for(const half of sides){
  b.box([s*.4925,1.181+half*.557,-.0193],[.019,.905,.0026],elastomer,0,15)
 }
 b.box([0,1.169,.022],[1.075,2.271,.019],ink,.003)
 b.box([0,center,.035],[w+.018,h+.018,.026],M.darkSteel,.006)
 b.face([0,center,.049],w,h,M.portion(skin,0,.027+(index%5)*.018,1,h*9/(w*16)))
 const rubbed=M.photograph('caseScratch','#f6f7fc',.48,.319)
 formed(b,[0,1.458,.066],w,.193,.018,.008,.003,M.portion(rubbed,.02,.185+.063*(index%4),.96,.351),block)
 b.box([0,1.548,.067],[w-.052,.005,.006],ink,0,31)
 b.box([0,1.369,.067],[w-.052,.007,.006],ink,0,31)
 for(let s of [-1,1]){
  const x=s*.485
  b.box([x,center,.05],[.037,h-.017,.017],pressed,.005)
  for(const t of [.73,1.38,1.546,2.224])domeScrew(b,[x,t,.059],.0072,x+t*.23,trim)
 }
 ends(b,index,edge)
 for(const side of [-1,1]){
  const x=side*.529
  b.box([x,1.193,.039],[.046,2.304,.044],M.tint(ink,'#14161a'),.004)
  b.box([x+.01*side,1.18,.063],[.004,2.244,.004],trim)
  for(const v of [.228,.646,1.455,2.146]){
   b.box([x,v,.065],[.036,.124,.017],M.cast,.004)
   b.cylinder([x-side*.012,v-.051,.077],[x-side*.012,v+.051,.077],.0068,M.ferrule,11)
   for(const d of sides)b.cylinder([x-side*.012,v+.043*d,.077],[x-side*.012,v+.021*d,.077],.0091,pressed,10)
   b.cylinder([x-side*.012,v-.018,.077],[x-side*.012,v+.018,.077],.0092,guide,10)
   for(const i of [-1,1])K.bolt(b,[x+.007*side,v+.035*i,.074],.0047,M.patina)
  }
 }
 intake(b,index)
 if(index%3===1)inspectionLamp(b,.639,.188,.703,'#f7efe2',.61,true)
 pullShield(b,edge*.372,index)
 const u=-edge*.236
 formed(b,[u,1.457,.071],.307,.164,.0065,.009,.0019,pressed)
 environmental(b,u,1.457,.082,.268,(index*5+1)%16)
 for(const s of sides)for(const d of sides)cap(b,u+s*.144,1.457+d*.069,.071,stainless,true,.0051)
 for(let i=0;i<3;i++){
  const x=u-edge*(.16+.016*i)
  b.disc([x,1.501,.06648],Z,.0057,guide,10)
  b.disc([x,1.501,.06691],Z,.00382,i===0?M.pilot:i===1?M.status:M.seal,10)
 }
 b.box([0,1.359,.085],[.376,.015,.074],barrel,.003)
 inspectionLamp(b,1.353,.209,.358,'#d5e3ef',2.33)
 weatherCap(b,k===1,index)
}
/** Individual layouts. The two service aisles contain different generations
 * of network distribution, coolant return and rectifier assemblies. */
function ends(b:Model,no:number,edge:number){
 const rnd=seeded(61671+no)
 const trimBox=(x:number,y:number,w:number,h:number)=>{
  b.box([x,y,.056],[w+.031,h+.029,.017],M.rubber,.008)
  b.box([x,y,.065],[w+.018,h+.017,.014],pressed,.005)
  for(const s of sides)for(const d of sides)cap(b,x+s*(w+.007)*.5,y+d*(h+.006)*.5,.072,trim,false,.0052)
 }
 const grille=(x:number,y:number,w:number,h:number,cross=false)=>{
  trimBox(x,y,w,h)
  registerGrille(b,x,y,w,h,cross,no)
 }
 if(no===0||no===3||no===6){
  trimBox(-.175,1.902,.501,.596)
  field(b,no,rnd)
  grille(.339,1.902,.184,.596)
 }else if(no===1||no===5){
  trimBox(0,1.902,.852,.596)
  if(no===1)gridRepeater(b)
  else manifold(b,no)
 }else if(no===2){
  for(let i=0;i<3;i++){
   const y=1.692+i*.206
   trimBox(0,y,.848,.162)
   breakerBank(b,i,y)
  }
 }else{
  grille(0,1.891,.817,.528,true)
 }
 if(no%2===0){
  grille(-edge*.092,1.012,.579,.489,no===0)
 }else{
  for(const y of [.882,1.126]){
   const x=edge*.031
   trimBox(x,y,.457,.185)
   if(y>1.1)rectifier(b,y,.171,no,.0771,x,.448,.0721)
   else reserve(b,y,.172,2,.0771,x,.448,.0721)
  }
 }
}
