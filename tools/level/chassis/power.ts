import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {Z} from '../frame.ts'
import {formed} from './formed.ts'
import {U,center,blank,sides,lip,barrel,guide,stainless,polish,grip,cap,ear,lightPipe} from './hardware.ts'
import {register} from './register.ts'
const shell=M.photograph('powerModule','#cacecf',.425,.391)
const anodized=M.surface('#717679',.36,.689,'aluminum')
const latch=M.surface('#b3b1a3',.449,.381,'grip')
const controller=M.surface('#383838',.402,.113,'toughCase')
const alert=M.bright('#dfa864',1.67,'idle')
const network=M.portion(M.photograph('portBank','#b7b8b8',.331,.625),.009,.03,.151,.283)
const trace=M.bright('#71b894',.847,'server')
const storage=M.bright('#9fdabd',1.127,'server')
const old=[2,121,241,361,479,599,718]
/** Rectifier carrier. The field consists of five full bays, a narrow
 * auxiliary fan bay and a separately removable control strip. */
export function rectifier(b:Model,y:number,height:number,series:number,z=.014,cx=0,w=.4826,base=.004){
 const origin=series%2===0?3:364
 const {x,y:v,rise}=register(b,y,height-.0017,z,shell,origin,origin+353,cx,w,base)
 for(const a of [96,302,506,704,900]){
  rise(a,origin+4,a+191,origin+276,.00635,guide)
  const u=x(a+98),t=v(origin+249)
  for(let i=0;i<9;i++){
   const row=v(origin+11+22*i)
   for(const d of sides)b.plane([u+d*.0144,row,z+.00697],[.0254,0,0],[0,.00088,-.0011],polish)
  }
  b.box([u,t,z+.008],[.022,.012,.004],anodized,0,31)
  cap(b,u,t,z+.01,stainless,false,.00425)
 }
 rise(1099,origin+5,1196,origin+276,.0031,barrel)
 rise(93,origin+282,1198,origin+347,.0039,anodized)
 const active=series%4!==1
 const window=x(772),t=v(origin+316)
 formed(b,[window,t,z+.00521],.147,height*.14,.00144,.002,.00108,M.monitor,polish)
 for(let i=0;i<16;i++){
  const lit=active&&i<6+series%11
  const diode=i>=14?alert:i%3===1?trace:storage
  b.face([window+(i-7.5)*.0069,t,z+.00532],.0039,.0057,lit?diode:controller)
 }
 b.face([x(348),v(origin+317),z+.0043],.0159,.013,network)
 lightPipe(b,x(185),v(origin+318),z+.004,active?trace:M.monitor,.0022,.0022)
 for(const s of sides)for(const j of [84,273])ear(b,cx+s*w*.4787,v(origin+j),z)
}
/** Older latching PSU. The front field supplies the folded aperture array.
 * An independent strip covers the vendor serial and warning graphics. */
export function reserve(b:Model,cy:number,h:number,which:number,z=.014,cx=0,w=.4826,base=.004){
 const top=old[which],end=old[which+1]
 const {x,y,rise}=register(b,cy,h-.00155,z,M.PDU,top,end,cx,w,base)
 const v=(f:number)=>y(top+(end-top)*f)
 for(const s of sides){
  const u=x(s<0?89:1193)
  b.box([u,cy,z+.005],[.014,h*.72,.011],barrel,0,31)
  b.box([u,v(.598),z+.013],[.011,h*.266,.007],latch,.0014)
  for(const t of sides)cap(b,cx+w*.465*s,cy+h*.392*t,z,lip,true,.0047)
 }
 b.box([x(341),v(.157),z+.0019],[w*.363,h*.164,.0039],barrel,0,31)
 for(let i=0;i<3;i++)lightPipe(b,x(158+32*i),v(.159),z+.00401,(i===0?M.pilot:i===1&&which===2?alert:M.monitor))
 b.box([x(1131),v(.155),z+.00186],[.032,h*.207,.0041],barrel,0,31)
 cap(b,x(1131),v(.155),z+.00391,polish,true,.0044)
 b.box([cx,v(.129),z+.004],[.021,h*.162,.008],guide,0,31)
 b.box([cx,v(.133),z+.009],[.018,h*.076,.0031],polish,0,31)
 if(which===2){
  rise(722,top+25,990,top+105,.0049,controller)
  b.face([x(855),v(.417),z+.0054],w*.148,h*.281,M.screens(1+4*(Math.abs(Math.floor(17*cy+cx*123))%4),.62))
  for(let i=0;i<4;i++)rise(747+i*58,top+85,787+i*58,top+98,.0079,grip)
 }
}
/** Two-unit removable power cartridges. The CNC slots on the two
 * mounting ears and the eighth latch sit outside the nominal 1/8 grid. */
const pack=M.photograph('rectifierSlim','#c9c9ca',.377,.491)
const bays=[84,256,399,540,680,820,954,1089,1209]
const knobs=[169,327,469,610,749,886,1021,1147]
export function battery(b:Model,y:number,h:number,lot:number){
 const z=.016,top=[2,244,485][lot%3]
 const {x,y:v,rise,slice}=register(b,y,h-.00127,z,pack,top,top+232)
 for(let i=0;i<8;i++){
  const lift=.0036+Math.sin(lot+i*3.4)*.00033
  const a=bays[i]+2,e=bays[i+1]-3,k=knobs[i]
  rise(a,top+13,e,top+225,lift,barrel)
  const part=slice(k-20.6,top+148,k+20.6,top+188)
  const t=v(top+168)
  b.cylinder([x(k),t,z+lift-.0002],[x(k),t,z+lift+.0026],.0077,lip,10,false,.0073)
  b.disc([x(k),t,z+lift+.0026],Z,.00731,part,10)
  const q=.5*(x(a)+x(e))
  for(const j of [41,57,73]){
   b.plane([q,v(top+j),z+lift+.00051],[.033,0,0],[0,.00082,-.0008],polish)
  }
 }
 for(const s of sides)for(const v of sides)ear(b,s*.2326,y+v*(h*.411),z)
}

/** Maintains the published centre/height interface used by the other halls.
 * The 11U version interleaves 3U and 2U appliances in one pitch budget. */
export function powerStack(b:Model,mid:number,h=.496,batch=0){
 const i=Math.abs(Math.round(mid*61)+batch)%6
 const normal=h/11
 if(i%2===0){
  reserve(b,mid-4*normal,3*normal,i)
  rectifier(b,mid-normal,3*normal,i+1)
  battery(b,mid+1.5*normal,2*normal,i)
  rectifier(b,mid+4*normal,3*normal,i)
 }else{
  rectifier(b,mid-4*normal,3*normal,i)
  reserve(b,mid-1*normal,3*normal,0)
  rectifier(b,mid+2*normal,3*normal,i+1)
  battery(b,mid+4.5*normal,2*normal,i)
 }
}
export function powerBay(b:Model,n:number){
 for(let i=0;i<4;i++)powerStack(b,center(i*11,11),11*U,n)
 blank(b,44,1,n%2===1?guide:barrel)
}
