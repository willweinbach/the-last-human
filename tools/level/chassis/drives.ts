/** Different generations of 19-inch tray and storage-server hardware. */
import type {Model} from '../geometry.ts'
import {Z} from '../frame.ts'
import * as M from '../material.ts'
import {U,center,sides,lip,barrel,guide,elastomer,polish,grip,cap,ear,lightPipe} from './hardware.ts'
import {register,elevated} from './register.ts'

const upright=M.area('servers','#ecebea',.414,.304)
const drawer=M.photograph('sledFront','#dcdee0',.433,.329)
const drawerDark=M.tint(drawer,'#c2c9cf')
const medium=M.surface('#24252a',.493,.204,'toughCase')
const receiver=M.surface('#4b5259',.399,.58,'iron')
const lever=M.surface('#a5a29e',.334,.661,'swirls')
const teal=M.surface('#244750',.432,.074,'abs')
const blue=M.surface('#263849',.416,.107,'toughCase')
const orange=M.surface('#c15d1c',.468,.063,'enamel')
const bright=M.bright('#92ea6a',2.35,'blink')
const busy=M.bright('#89c7ec',1.73,'chase')
const idle=M.bright('#dfa847',1.61,'idle')
const signal=[bright,bright,busy,M.pilot]
type Dice=()=>number

/** Original 4K image has unequal 2U heights. Using fifths here misregisters
 * both the blank inserts and the live activity windows. */
const rows=[1,154,305,442,579,718]
const first=[49,201,346,486,625]
const cols=[215,269,323,377,431,484,537,590,644,697,750,804,858,911,965,1018,1072,1125,1178,1230]
export function drives(b:Model,low:number,which:number,rnd:Dice){
 const t=center(low,2),z=.015
 const before=rows[which],after=rows[which+1]
 const {x,y,rise,slice}=register(b,t,2*U-.0013,z,upright,before,after)
 const at=(v:number)=>y(before+(after-before)*v)
 // A folded service port shutter and status window replace the repeated
 // inventory sticker and printed cabinet position in the supplied field.
 b.box([x(132),at(.845),z+.00106],[.054,.019,.002],barrel,0,31)
 b.face([x(132),at(.795),z+.00233],.042,.0022,guide)
 b.box([x(1204),at(.096),z+.00094],[.019,.0148,.0018],receiver,0,31)
 const lamp=rnd()<.8?M.pilot:idle
 lightPipe(b,x(1204),at(.096),z+.0019,lamp,.0033,.0032)
 const loose=rnd()<.031?Math.floor(rnd()*19):-1
 b.bake(0,()=>{
  for(let j=0;j<19;j++){
   const a=cols[j]+2,d=cols[j+1]-2,mid=x((a+d)*.5)
   const plug=which===2&&j<4
   const lift=plug?.0015:.0062+.00074*rnd()+(loose===j?.017:0)
   // SFF units sit on edge. Rectify the unequal raster rows to the
   // measured 69.85 mm drive body plus a thin moulding on each side.
   const height=.07078,base=t-.04291,front=slice(a,first[which],d,after-2)
   elevated(b,[mid,base+height*.5,z+lift],x(d)-x(a),height,lift,guide,front)
   if(plug)continue
   const fy=base+height*(1-10/(after-2-first[which]))
   b.box([mid,fy,z+lift+.00126],[.0111,.00368,.0026],medium,0,23)
   if(rnd()<.22&&loose!==j)b.face([mid-.0041,fy,z+lift+.00279],.00208,.00204,signal[Math.floor(4*rnd())])
  }
  for(const s of sides){
   const u=.23245*s
   b.box([u,t,z+.0133],[.009,.043,.009],grip,.0015)
   for(const v of sides){
    b.box([u,t+v*.021,z+.006],[.012,.009,.014],barrel,0,31)
    cap(b,u,t+v*.0369,z,lip,true,.0045)
   }
  }
  rise(66,before+14,96,before+45,.0032,medium)
  for(const u of [113,130])b.disc([x(u),at(.197),z+.00046],Z,.00181,u===113?lamp:rnd()<.68?busy:M.monitor,7)
  for(const u of [123,165])if(rnd()<.74)b.face([x(u),at(.372),z+.0004],.0031,.0016,rnd()<.8?bright:idle)
 })
}
const oldH=[2,160,316,470,623]
const oldX=[66,454,843],oldLock=[367,752,1143]
const oldY=[[48,114],[203,269],[358,424],[512,577]]
/** Older large-format six-cassette cage. The fifth row in the photograph
 * stops short of a complete bay, so its UVs are never sampled. */
export function legacy(b:Model,low:number,which:number,rnd:Dice){
 const t=center(low,2),z=.0158
 const start=oldH[which],end=oldH[which+1]
 const {x,y,rise,slice}=register(b,t,2*U-.00145,z,M.storage,start,end)
 b.bake(0,()=>{
  for(let j=0;j<3;j++)for(const row of oldY[which]){
   const a=oldX[j],u=oldLock[j],L=.0057+.00071*rnd()
   rise(a,row-29,a+368,row+30,L,barrel)
   // The mechanical catch includes the pressed surround. Its separate
   // surfaces reuse the exact same cut of the parent panel, avoiding a
   // second printed latch beside the moving metal at oblique angles.
   const arm={...slice(u-12,row-19,u+47,row+19),metal:.61,rough:.36}
   rise(u-12,row-19,u+47,row+19,L+.00192,lever,arm)
   rise(u-6,row-13,u+5,row+13,L+.00258,orange)
   if(rnd()<.63)lightPipe(b,x(a+34),y(row+19),z+L,rnd()<.12?idle:bright,.0034,.0018)
  }
 })
 for(const s of sides)for(const v of sides)ear(b,s*.2322,t+v*.0222,z)
}
const twelve=[[2,84,159,239],[241,323,397,478],[481,563,637,717]]
const four=[58,352,645,939]
/** Modern 12-drive drawer, each carrier retained by its own spring catch. */
export function drawers(b:Model,low:number,which:number,rnd:Dice,darker=false){
 const t=center(low,2),z=.017
 const band=twelve[which]
 const {x,y,rise}=register(b,t,2*U-.00168,z,darker?drawerDark:drawer,band[0],band[3])
 const open=rnd()<.046?Math.floor(rnd()*12):-1
 b.bake(0,()=>{
  for(let i=0;i<3;i++)for(let j=0;j<4;j++){
   const a=four[j],v=band[i]+4
   const lift=.005+rnd()*.00067+(open===i*4+j?.018:0)
   rise(a,v,a+285,band[i+1]-3,lift,elastomer)
   const m=y((v+band[i+1]-3)*.5),p=z+lift
   // The release and spring are different materials, seated together.
   rise(a+254,v+15,a+279,v+51,lift+.00129,darker?blue:teal)
   rise(a+198,v+10,a+254,v+57,lift+.0028,lever)
   b.face([x(a+202),m,p+.0031],.0017,.0072,polish)
   if(rnd()<.43&&open!==i*4+j)b.face([x(a+27),m+.007,p+.00053],.0026,.00127,rnd()<.9?busy:idle)
  }
 })
 for(const s of sides)for(const v of sides)ear(b,s*.2319,t+.0331*v,z)
}
