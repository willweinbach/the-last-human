import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {restraint} from './bindings.ts'
import * as M from '../material.ts'
import {jacketFilm,brush,clamp,datum,bank,U,plate,manager,type Rand} from './stock.ts'

/** Concealed returns. The bundles emerge vertically through the lips of
 * recessed end boxes. A common centreline drift avoids self-intersection. */
export function vertical(b:Model,side:number,colors:number[],start=datum+.012,end=datum+45*U-.012,phase=0){
 if(!colors.length)return
 const x=side*manager
 const straps=Array.from({length:4},(_,j)=>({y:datum+(1+j)*bank,face:0}))
  .filter(({y})=>y>=start+.024&&y<=end-.024)
 if(!straps.length&&end-start>=.05)straps.push({y:(start+end)*.5,face:0})
 for(const y of [start,end]){
  const s=y===start?1:-1
  b.box([x,y,.0516],[.0496,.023,.0952],clamp,0,s===1?27:23)
  // An open end box has a brush insert on the cable side. The return
  // stops at the insert instead of disappearing into the metal cover.
  b.box([x,y+s*.00885,.069],[.0436,.0053,.0445],brush,0,s===1?4:8)
  for(const side of [-1,1]){
   b.box([x+side*.0233,y+s*.00955,.069],[.003,.0039,.0445],clamp,0,s===1?4:8)
  }
  b.box([x,y+s*.00955,.025375],[.0496,.0039,.04275],clamp,0,s===1?4:8)
  b.box([x,y+s*.00955,.095225],[.0496,.0039,.00795],clamp,0,s===1?4:8)
  b.box([x,y,.0998],[.046,.014,.003],clamp,0,31)
 }
 for(let i=0;i<colors.length;i++){
  const z=.057+(i%3)*.0124
  const u=x+side*(Math.floor(i/3)-1)*.0126
  const route:Vec[]=[]
  const samples=8
  for(let j=0;j<=samples;j++){
   const t=j/samples
   route.push([u+.0017*Math.sin(9.9*t+side+phase)+.00081*Math.sin(7*t+i),
    start+.009+t*(end-start-.018),z+.002*Math.sin(13*t+phase)+.00074*Math.cos(4*t+i)])
  }
  // Fit each cloth band to the local envelope of the bundle. Account for
  // both edges of the strap, especially on the shoulder of a bent run.
  for(const strap of straps)for(const y of [strap.y-.009,strap.y+.009]){
   const t=(y-start-.009)*samples/(end-start-.018),j=Math.floor(t)
   const a=route[j],f=route[j+1]
   strap.face=Math.max(strap.face,a[2]+(t-j)*(f[2]-a[2])+.00494)
  }
  b.cable(route,.00494,jacketFilm(colors[i],.00494),7)
 }
 for(const {y,face} of straps){
  for(const sign of [-1,1]){
   b.box([x+.02365*sign,y,.0425],[.0031,.024,.077],plate,0,31)
  }
  restraint(b,x,y,face,side)
 }
}

const punch=M.surface('#22252a',.37,.57,'mesh')
const seal=M.surface('#313135',.73,.015,'rubberBoot',15)
const zinc=M.surface('#9a9fa6',.409,.751,'swirls')
function gland(b:Model,x:number,y:number,z:number,r:number){
 const a:Vec=[x,y,z]
 b.lathe(a,[x,y+.013,z],[[0,r+.009],[.91,r+.009],[1,r+.005]],M.ferrule,6,false)
 b.lathe([x,y+.012,z],[x,y+.027,z],[[0,r+.0046],[.82,r+.0025],[1,r]],seal,8,false)
 b.lathe([x,y+.009,z],[x,y+.015,z],[[0,r+.0066],[.79,r+.0066],[1,r+.00345]],zinc,9,false)
 return [x,y+.024,z] as Vec
}
/** A shared compressible strain relief at the top of each drop pack.
 * The returns sit on ladder shoulders at world X 2.190 and 2.322.
 * Leave the brush gap down to the deck of the ladder completely clear. */
export function header(b:Model,center:number,width:number){
 const z=-.033
 // The housing is open underneath. A deep brush bed closes this opening
 // around the cables without a metal face crossing the incoming jackets.
 b.box([center,3.056,z],[width,.0319,.141],M.darkSteel,0,55)
 b.box([center,3.0455,z],[width-.012,.0144,.1226],brush,0,59)
 for(const side of [-1,1]){
  b.box([center+side*(width*.5-.003),3.0458,z],[.006,.0126,.1226],zinc,0,56)
 }
 for(const v of [-1,1]){
  b.box([center,3.03315,z+v*.066],[width,.0137,.0094],zinc,0,59)
  for(const s of [-1,1]){
   const x=center+s*(width*.5-.0075)
   b.box([x,3.038,z+v*.056],[.0075,.0051,.0075],M.aluminum,0,59)
  }
 }
}
// Ease the bundle sideways between parallel glands. The derivative in
// both horizontal axes is zero at the ends. Fractional variation in the
// middle keeps the load on each trunk without a kink at the comb.
function trunk(a:Vec,f:Vec,bow:number,tension:number){
 const p=[a]
 for(let j=1;j<10;j++){
  const t=j/10,k=Math.PI*t,u=(1-Math.cos(k))*.5
  p.push([
   a[0]+(f[0]-a[0])*u+bow*Math.sin(k)**2,
   a[1]+(f[1]-a[1])*t,
   a[2]+(f[2]-a[2])*u+tension*Math.sin(k)**2,
  ])
 }
 p.push(f)
 return p
}
// A free half-hoop between two straight flexible tails. Keep the crown
// circular so even the smallest exposed service cable has breathing room.
function arch(a:Vec,f:Vec,y:number){
 const r=.5*Math.hypot(f[0]-a[0],f[2]-a[2]),p=[a]
 for(let j=0;j<=18;j++){
  const t=j*Math.PI/18,u=(1-Math.cos(t))*.5
  p.push([a[0]+(f[0]-a[0])*u,y+r*Math.sin(t),a[2]+(f[2]-a[2])*u])
 }
 p.push(f)
 return p
}
/** Cable glands are centered in the replaceable roof insert. Each drop has
 * its own lane into the ladder brushway. World X = ±(2.223 - local Z).
 * The matching comb is outside the tray rungs at |X| 2.215..2.295. */
export function rise(b:Model,seed:number,w:number,title:string,kind:string,H:number,rnd:Rand){
 const heavy=kind==='liquid'||kind==='gpu'
 b.box([0,H-.012,0],[w-.127,.058,.904],punch,.005)
 const p=title.charCodeAt(0)+seed
 const total=5+(p%5)
 const palette=kind==='fiber'?[3,9,8,3,4,3]:heavy?[4,5,4,3,0,4]:[4,5,0,1,2,3]
 const pitch=.059
 const offset=(rnd()-.5)*.028
 const front=(rnd()-.5)*.084
 const lateral=(rnd()-.5)*.024
 if(b.room==='spine')header(b,offset,(total-1)*pitch+.081)
 for(let j=0;j<total;j++){
  const col=palette[(p+j)%palette.length]
  const x=(j-(total-1)*.5)*pitch
  const z=(j%2===0?.123:-.135)+front+.012*(rnd()-.5)
  const tx=x+offset,tz=-(j%2===0?.022:.046)
  const fin:Vec=[tx,3.05,tz]
  const r=(j<2&&heavy?.0177:.00925)+.0022*rnd()
  const a=gland(b,x,H+.016,z,r)
  const pts=trunk(a,fin,lateral+(rnd()-.5)*.003,(rnd()-.5)*.012)
  b.cable(pts,r,jacketFilm(col,r),7)
  if(j%4===0)b.lathe(pts[1],pts[2],[[0,r*.931],[.025,r+.00074],[.975,r+.00074],[1,r*.931]],j===0?M.labelWhite:M.loomTape,7,false)
 }
 if(seed%4===1){
  // Exposed maintenance jumper between two adjacent top-entry glands.
  const z=.277
  const a=gland(b,-.128,H+.016,z,.0056)
  const f=gland(b,.107,H+.016,z+.067,.0056)
  const path=arch(a,f,H+.108+.093*rnd())
  b.cable(path,.0056,jacketFilm(p%3?3:4,.0056),7)
 }
}
