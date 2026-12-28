/** Register flat manufactured surfaces against their actual photographed
 * aspect. All instruments and transport shells retain independent geometry. */
import {facing,type Model} from '../geometry.ts'
import * as M from '../material.ts'
import {sides,nickel,grip,slate} from './common.ts'
import {Z,unit} from '../frame.ts'

export const masked=M.photograph('repairMask','#b8cdb9',.406,.219)
const pdu=M.photograph('vaultFeed','#ededea',.472,.276)
const back=M.photograph('vaultBack','#ebe6e2',.447,.298)
export function surfaceCrop(m:M.Paint,w:number,h:number,aspect:number,cx=.5,cy=.5){
 const r=w/(h*aspect)
 const du=Math.min(1,r),dv=Math.min(1,1/r)
 return M.portion(m,Math.max(0,Math.min(1-du,cx-.5*du)),Math.max(0,Math.min(1-dv,cy-.5*dv)),du,dv)
}
export function faceFit(m:M.Paint,w:number,h:number,cx=.5,cy=.5){
 // Keep the working surfaces inside the factory identification strips.
 if(m===M.busbar){
  const r=.61*(9/16)*h/w
  return M.portion(m,.194,cy-r*.5,.61,r)
 }
 if(m===M.ports){
  const du=Math.min(.729,w/(h*16/9)),dv=du*(16/9)*h/w
  return M.portion(m,0,Math.max(0,Math.min(1-dv,cy-dv*.5)),du,dv)
 }
 return surfaceCrop(m,w,h,16/9,cx,cy)
}
export function power(w:number,h:number){
 return surfaceCrop(pdu,w,h,16/9)
}
// Nine real rows with slightly different flange heights. Keep the socket
// groups on the centers of their mechanical bays, regardless of source row.
const fold=[0,63,126,189,250,309,370,429,481,530]
export function rearFace(index:number){
 const k=index%9
 return M.portion(back,.005,(fold[k]+1)/530,.99,(fold[k+1]-fold[k]-2)/530)
}
export function feeds(b:Model,mid:number){
 const h=.496
 b.box([0,mid,.002],[.495,h,.021],slate)
 for(let i=0;i<3;i++){
  const y=mid+(i-1)*h/3
  b.box([0,y,.014],[.488,.162,.016],M.lacquer)
  b.face([0,y,.0224],.476,.158,power(.476,.158))
  for(const t of sides){
   const x=t*.224
   b.box([x,y,.023],[.016,.111,.015],nickel,.003)
   b.box([x,y,.033],[.011,.067,.024],grip,.003)
  }
  b.disc([.192,y-.043,.023],Z,.0035,i===0?M.pilot:M.status,9)
 }
}

// The native exposure contains four complete paired carriers and a cropped
// pair. Coordinates are normalized to the 1000-unit inspection contact sheet.
// Return the rails behind the carriers so the photographed shadow line lands
// below the divided face, with each handle sitting on its own moulded frame.
const carriers=[[6,26,117,209,224],[224,242,333,424,440],[440,457,548,636,653],[653,670,762,846,864]]
const columns=[[54,282,292,321,340],[358,582,594,623,644],[664,886,897,927,949]]
// Pressed tab with a textured, narrower crown and a bevel following the
// outer lip. The hidden heel is open where it meets the carrier.
function tab(b:Model,x:number,y:number,z:number,w:number,h:number){
 const {s,style}=b.patchData(M.amber)
 const F=s.vertices
 // Unroll each return off its own crown edge. The back corner has
 // two UVs, so the orange coating keeps its pitch around all four sides.
 const A=w*.5,C=h*.5,a=A-.00068,c=C-.00115
 const du=a+Math.hypot(.0039,A-a),dv=c+Math.hypot(.0039,C-c)
 const repeat=M.amber.repeat
 s.reserve(12,30)
 for(const row of [0,1,2]){
  const top=row===0
  const xScale=top?a:row===1?A:du
  const yScale=top?c:row===1?dv:C
  for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   const n=b.frame.axis(unit([u*.45,v*.29,top?1:.094]))
   s.put(b.frame.world([x+u*(top?a:A),y+v*(top?c:C),z+(top?.0039:0)]),n,
    .43+u*xScale*repeat,.63-v*yScale*repeat,style)
  }
 }
 for(let i=0;i<4;i++){
  const a=F+i,k=F+(i+1)%4,d=i%2?8:4
  s.quad(a+d,k+d,k,a)
 }
 s.quad(F,F+1,F+2,F+3)
}
export function driveBank(b:Model,x:number,y:number,z:number,w:number,h:number,rows:number,phase=0){
 const u=w/1000,step=h/rows
 const back=z-.01
 b.box([x,y,back],[w,h,.0177],slate,0,31)
 for(let j=0;j<rows;j++){
  const cuts=carriers[(j+phase)%4],t=y+h*.5-j*step
  const center=t-step*.5,top=cuts[0],span=cuts[4]-top
  b.face([x,center,facing(back+.0177/2,z)],w,step-.0007,M.portion(M.storage,0,top/1000,1,span/1000))
  for(let k=0;k<2;k++){
   const start=cuts[k+1],height=cuts[k+2]-start-4
   const mid=t-(start+height*.5-top)*step/span,hh=height*step/span
   for(const [left,tabX,plate,right,last] of columns){
    const xx=(n:number)=>x+(n-500)*u
    const cx=xx((left+last)*.5),ww=(last-left)*u
    b.box([cx,mid,z+.0017],[ww,hh,.0036],M.abs,0,15)
    b.face([cx,mid,z+.0035],ww,hh,M.portion(M.storage,left/1000,start/1000,(last-left)/1000,height/1000))
    // The pull is wider at its shoe. Keep the inset on the spring catch
    // and the textured orange button in the same local registration.
    const button=xx((tabX+plate)/2),pull=xx((plate+right)/2)
    tab(b,button,mid,z+.00336,(plate-tabX)*u,hh*.51)
    b.box([pull,mid,z+.0051],[(right-plate)*u,hh*.88,.0036],nickel,0,15)
    b.face([pull,mid,z+.0069],(right-plate)*u,hh*.88,M.portion(M.storage,plate/1000,(start+.06*height)/1000,(right-plate)/1000,.88*height/1000))
    b.box([xx(left+34),mid-hh*.32,z+.0047],[64*u,hh*.124,.0026],grip,0,31)
    if((phase+left+j*3+k)%5<2){
     const lensX=xx(left+31),lensY=mid+hh*.204
     b.disc([lensX,lensY,z+.00368],Z,.00258,M.obsidian,8)
     b.disc([lensX,lensY,z+.00394],Z,.00127,(left+k)%3?M.pilot:M.status,7)
    }
   }
  }
 }
}
