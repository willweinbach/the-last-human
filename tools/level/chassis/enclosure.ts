/** 45U enclosure. The front face datum is the rail support, not the outer door.
 * All loom clamps can use x ±.238… .292 at z .004. */
import type {Model} from '../geometry.ts'
import type {Type} from '../racks.ts'
import {bezier} from '../frame.ts'
import * as M from '../material.ts'
import {sides,cap,lock,guide,lip,barrel,polish,elastomer,tool,zinc,tire,center} from './hardware.ts'

import {crown,swinghandle,stile,toe} from './cladding.ts'
export const cabinetHeight=2.346
const H=cabinetHeight
const carbon=M.surface('#1b2025',.544,.486,'iron')
const tints=['#363d44','#2e3338','#353a3f','#3b3f42','#343945','#41454e']
const skins=tints.map((tone,i)=>M.surface(tone,.411+.023*(i%4),.314+i*.026,'enamel'))
const lintel=M.surface('#3d4247',.414,.53,'titan')
const compressed=M.surface('#3a3837',.67,.052,'rubberBoot')
const polishedFoot=M.surface('#a69d92',.428,.59,'tripPatina')
const plated=M.surface('#b1a688',.44,.676,'annealed')
const label=M.photograph('baySkin','#bfc3c7',.513,.34)
const vent=M.photograph('bayPerforated','#babbbe',.552,.45)

function sideSkin(b:Model,side:number,w:number,d:number,exposed:boolean,code:number){
 const p=side*(w*.5-.005)
 b.at([p,0,0],side*Math.PI*.5,()=>{
  b.box([0,1.184,-.005],[d-.028,2.203,.012],carbon,0,31)
  for(const t of sides){
   const y=1.181+t*.557
   const mat=code%3===1&&t<0?vent:label
   b.box([0,y,.0018],[d-.071,1.103,.004],barrel,0,15)
   const u=.494*(d-.071)*16/(9*1.103)
   b.face([0,y,.004],d-.071,1.103,M.portion(mat,(1-u)*.5,t===1?0:.503,u,.494))
   if(!exposed)continue
   // The quarter turn is flush so the next cabinet or end module can mate here.
   for(const s of sides){
    const x=s*(d*.5-.055)
    b.box([x,y,.0049],[.025,1.099,.004],lintel,0,31)
    for(const v of [-.501,.485])cap(b,x,y+v,.0069,zinc,true)
   }
   for(const x of [-.09,.09]){
    b.face([x,y+.465,.0043],.118,.048,guide)
    b.box([x,y+.469,.0051],[.106,.027,.003],carbon,0,31)
    b.face([x,y+.459,.0068],.083,.003,polish)
   }
   lock(b,[0,y+.465,.0046],.011,code%2===0?.08:-.17)
   b.box([0,y-.536,.0054],[d-.119,.024,.0036],lintel,0,31)
  }
 })
}

function support(b:Model,x:number,z:number){
 // The lower pads are independent, with a visible threaded shank behind the toe.
 b.cylinder([x,0,z],[x,.012,z],.033,tire,9,false,.031)
 b.disc([x,.012,z],[0,1,0],.031,compressed,9)
 b.cylinder([x,.012,z],[x,.023,z],.023,polishedFoot,6,false,.019)
 b.cylinder([x,.023,z],[x,.055,z],.011,zinc,7,false)
}

export function cabinet(b:Model,n:number,code:string,style:Type,w:number,d:number){
 const variant=n+code.charCodeAt(0)*13+(style==='liquid'?3:0)
 const coat=skins[variant%skins.length]
 const cutEnd=[1,6,7,15,18,20,21,26].includes(n)||b.room!=='spine'
 b.bake(.55,()=>{
  const drawer=style==='storage'?.128:0
  b.box([0,1.186,-.0065-drawer*.5],[w-.044,2.238,d-.023-drawer],carbon,.007)
  for(const s of sides){
   b.box([s*(w*.5-.027),1.189,0],[.049,2.295,d],coat,.004)
   sideSkin(b,s,w,d,cutEnd,variant)
  }
  b.box([0,.073,0],[w-.012,.076,d-.008],coat,.006)
  b.box([0,H-.067,0],[w,.134,d+.018],coat,.006)
 })
 for(const s of sides)for(const v of sides)support(b,s*(w*.5-.046),v*(d*.5-.037))
 return {coat,variant}
}

function door(b:Model,w:number,y:number){
 const a=w*.5-.071
 // Glazing bead and gasket in front of the 4 mm clear sheet.
 for(const s of sides){
  b.box([s*a,y,.067],[.027,2.063,.026],carbon,.003)
  b.box([s*(a-.016),y,.068],[.008,2.053,.009],elastomer,0,31)
  b.box([0,y+s*1.024,.067],[a*2,.018,.025],carbon,.003)
 }
 b.face([0,y,.068],(a-.017)*2,2.036,M.clear)
 for(let k=0;k<4;k++){
  const y0=y-.862+k*.575,x=w*.5-.056
  b.box([x,y0,.073],[.032,.091,.02],barrel,.004)
  b.cylinder([x,y0-.044,.084],[x,y0+.044,.084],.0067,lip,8)
  b.cylinder([x,y0-.022,.084],[x,y0+.022,.084],.0093,carbon,8,false)
  for(const v of sides)cap(b,x+.009,y0+v*.034,.083,zinc,true,.0035)
 }
}

function bond(b:Model,x:number,s:number){
 // Tinned flexible bond, crimped eyes and an insulating shoulder.
 const a=x-s*.011,e=x*.654
 const braid=M.surface('#a69d88',.457,.74,'copperBraid')
 const p=.117
 b.cable(bezier([a,p,.055],[a-s*.009,p-.078,.097],[e+s*.015,p-.058,.088],[e,p,.059],8),.00487,braid,6)
 for(const q of [a,e]){
  b.box([q,p,.039],[.018,.034,.041],barrel,0,31)
  b.box([q,p,.061],[.013,.024,.005],plated,0,31)
  cap(b,q,p+.003,.0635)
 }
}
export function aperture(b:Model,w:number,n:number,style:Type,coat:M.Paint,variant:number,cover:boolean){
 const x=(w*.5+.294)*.5
 const h=(w*.5-.294)
 const y=1.172
 b.box([0,.103,.007],[w-.027,.135,.039],carbon,.005)
 b.box([0,.061,.03],[w-.057,.052,.009],elastomer,0,31)
 toe(b,coat,variant)
 for(const s of sides){
  b.box([x*s,1.154,.019],[h,2.24,.082],coat,.005)
  stile(b,x*s,y,h,variant,s)
  // Vertical rear channel remains behind the flexible loom, never in its path.
  b.box([s*.2605,y,-.0095],[.067,2.014,.027],style==='liquid'?carbon:barrel,0,31)
  b.box([s*.278,y,.00423],[.004,1.988,.00071],lip,0,31)
  b.box([s*.2438,y,.00423],[.003,1.999,.0009],guide,0,31)
  if(!['switch','patch','fiber'].includes(style)){
   for(let i=0;i<45;i++){
    const v=center(i,1)
    // These are exposed accessory mounting sockets outside the equipment ears.
    b.face([s*.265,v,.00437],.0087,.0087,tool)
    b.face([s*.265,v-.0044,.00451],.009,.00112,lip)
   }
  }
  for(const t of [.067,.151,2.192,2.252])cap(b,s*x,t,t<.1||t>2.235?.06:.06041,lip,true,.0044)
  if(!cover&&s===1)for(const y0 of [.407,1.667,2.092]){
   b.box([x,y0,.062],[.028,.079,.008],barrel,0,31)
   b.cylinder([x-.006,y0-.026,.067],[x-.006,y0+.026,.067],.0052,polish,7)
   for(const dir of sides)cap(b,x+.005,y0+dir*.025,.066,zinc,true,.0031)
  }
 }
 for(const v of [.1615,2.183])b.box([0,v,.021],[w-.106,.018,.041],lintel,.002)
 if(cover)door(b,w,y)
 swinghandle(b,-x,style,variant)
 crown(b,w,n,style,coat,variant)
 if(variant%5===2&&!cover)bond(b,x,1)
}
