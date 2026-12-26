import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {U,center,blank,sides,lip,barrel,guide,stainless,elastomer,polish,grip,cap,ear,ears,lightPipe,pull} from './hardware.ts'
import {register} from './register.ts'
import {stator} from './stator.ts'
import {rectifier,reserve} from './power.ts'
import {drives,legacy,drawers} from './drives.ts'
type Dice=()=>number
const punched=M.area('accelerators','#dededa',.446,.351)
const graphite=M.photograph('bladeMesh','#ededed',.422,.34)
const rotor=M.photograph('vaultGpuA','#c7cbcc',.398,.492)
const nickel=M.photograph('vaultGpuB','#bfbebb',.389,.483)
const wear=M.surface('#6b6e72',.334,.614,'swirls')
const key=M.surface('#393d42',.406,.329,'fingerprint')
const warm=M.bright('#e9ac61',1.65,'idle')
const inspect=M.bright('#87b8df',1.68,'chase')
const lamp=(rnd:Dice)=>rnd()<.08?warm:rnd()<.5?inspect:M.pilot

/** One family of a bank, with one unit of air blank or cable access
 * between groups. The gaps do not recur at the same height down a row. */
export function compute(b:Model,rnd:Dice,n:number,code:string,old=false){
 const lot=n+code.charCodeAt(0)*7
 let shelf=0
 const recess=lot%5
 for(let group=0;group<5;group++){
  const vacuum=group===recess
  const variant=(lot+group*3)%7
  const p=old?variant<5?'archive':'drawer':variant<4?'drive':variant===6?'archive':'drawer'
  if(vacuum||group===0&&n%4===0){
   rectifier(b,center(shelf,3),3*U,group+lot)
   reserve(b,center(shelf+3,3),3*U,group%2===0?2:3)
   if(vacuum&&n%2===0)blank(b,shelf+6,2,barrel,true)
   else if(old)legacy(b,shelf+6,(group+n)%4,rnd)
   else drawers(b,shelf+6,lot%3,rnd,lot%2===0)
   shelf+=8
  }else{
   for(let i=0;i<4;i++){
    if(i===0&&variant===1&&n%3===1)blank(b,shelf,2,guide)
    else if(p==='drive')drives(b,shelf,(i+group+lot)%5,rnd)
    else if(p==='archive')legacy(b,shelf,(i+n)%4,rnd)
    else drawers(b,shelf,(i+group)%3,rnd,lot%3===0)
    shelf+=2
   }
  }
  if(group===0||group<4&&group!==recess){
   blank(b,shelf,1,grip,group%2===0)
   shelf++
  }
 }
 if(shelf<45)blank(b,shelf,45-shelf,barrel)
}

function firstGeneration(b:Model,first:number,rnd:Dice,serial:number){
 const y=center(first,3),z=.017
 const top=serial%2===0?3:363
 const {x,y:v,rise}=register(b,y,3*U-.0015,z,punched,top,top+352)
 // The two bezels differ. Their release bars are both gripped at the sides.
 for(const s of sides){
  const u=.229*s
  pull(b,u,y,z,.076,.011,.024,wear)
  for(const d of sides)cap(b,u,y+.053*d,z,lip,true,.00442)
 }
 for(const u of [213,1069]){
  b.box([x(u),v(top+319),z+.0017],[.055,.015,.0035],barrel,0,31)
  for(let i=-2;i<=2;i++)b.face([x(u)+.0075*i,v(top+319),z+.0038],.0028,.0086,guide)
 }
 rise(578,top+131,702,top+210,.004,barrel)
 b.box([0,y,z+.006],[.017,.006,.0043],polish,0,31)
 lightPipe(b,x(393),v(top+321),z+.00058,lamp(rnd),.0056,.0026)
}

function sleds(b:Model,low:number,rnd:Dice,serial:number){
 const z=.0168,t=center(low,3),origin=serial%2===0?4:369
 const {x,y}=register(b,t,3*U-.002,z,graphite,origin,origin+345)
 const left=[87,374,646,926],right=[362,636,914,1200]
 for(let i=0;i<4;i++){
  const a=left[i],r=right[i],u=x(.5*(a+r))
  const lift=.005+.00078*rnd()
  stator(b,graphite,x,y,a,origin+5,r,origin+341,z,lift,i)
  const h=y(origin+321)
  for(const s of sides)b.box([u+s*.04,h,z+lift+.003],[.008,.011,.008],barrel,0,31)
  b.box([u,h,z+lift+.0082],[.083,.008,.006],wear,0,31)
  b.face([u,h+.0037,z+lift+.0115],.081,.0011,stainless)
  if(rnd()<.7)lightPipe(b,u-.041,t+.052,z+lift+.00062,lamp(rnd))
 }
 ears(b,t,3,z)
}
function highDensity(b:Model,low:number,rnd:Dice,alt:boolean){
 const z=.0165,t=center(low,5)
 const {x,y,rise}=register(b,t,5*U-.00175,z,alt?nickel:rotor)
 if(alt){
  for(let i=0;i<2;i++)for(let k=0;k<2;k++){
   const left=i*557+96,v=16+k*98
   rise(left,v,left+540,v+86,.0058,elastomer)
   b.box([x(left+500),y(v+44),z+.00844],[.0035,.0145,.0056],lip,0,31)
   if(rnd()<.46)lightPipe(b,x(left+41),y(v+32),z+.006,lamp(rnd))
  }
  for(let k=0;k<4;k++){
   const edges=[215,348,473,596,717]
   const a=edges[k],d=edges[k+1]-5
   rise(61,a,1222,d,.0035,barrel)
   for(const s of sides)cap(b,s*.2148,y((a+d)*.5),z+.0035,lip,true,.00433)
  }
  for(const s of sides)for(const h of [-.102,-.052,.052,.102])ear(b,s*.232,t+h,z)
 }else{
  // Two uninterrupted strips retain all four fans. The screws at a
  // shared seam bear on the strip, clear of either removable grille.
  const retainer=.00585
  rise(67,4,1215,49,retainer,barrel)
  rise(67,565,1215,613,retainer,barrel)
  for(const u of [89,359,640,921,1191]){
   for(const v of [29,587])cap(b,x(u),y(v),z+retainer,lip,true,.0049)
  }
  for(let j=0;j<4;j++){
   const a=81+j*281,h=.0053+.0006*rnd()
   rise(a,49,a+273,565,h,guide)
   b.box([x(a+136),y(582),z+retainer+.0039],[.044,.008,.008],key,0,31)
  }
  for(let j=0;j<6;j++){
   const a=76+189.5*j
   rise(a,629,a+180,699,.0044,barrel)
   b.box([x(a+154),y(663),z+.0072],[.0091,.0122,.0058],grip,0,31)
   if(rnd()<.71)lightPipe(b,x(a+25),y(641),z+.0047,lamp(rnd),.003,.0018)
  }
  for(const s of sides)for(const v of [97,500])ear(b,s*.23,y(v),z)
 }
}
export function accelerator(b:Model,rnd:Dice,n:number,bank=0){
 // Cabinets installed four positions apart belong to different equipment
 // lots. Include the shipment in the phase so all four families are used.
 const shipment=Math.floor(Math.max(0,n-1)/4)
 const count=(n+bank*7+shipment)%4
 const seam=count===3?1+(n+bank)%3:2+(n+bank)%5
 if(count===0||count===3){
  for(let i=0;i<8;i++)highDensity(b,i*5,rnd,count===3?i>=seam:i===seam)
  rectifier(b,center(40,3),3*U,n)
  blank(b,43,2)
 }else{
  for(let i=0;i<15;i++){
   const low=i*3
   if(i===0||i===9&&count===1)rectifier(b,center(low,3),3*U,i)
   else if(i===14)reserve(b,center(low,3),3*U,2)
   else if(count===1?i<5||i>9:i>8)sleds(b,low,rnd,n+i)
   else firstGeneration(b,low,rnd,n+i)
  }
 }
}
