/** Vented end modules. The seven twisted blades are physical geometry and
 * rotate about the hub behind a separate stationary finger guard. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,Z,TAU,cross,unit,mul,sub} from '../frame.ts'
import * as M from '../material.ts'
import {cap,sides,guide,barrel,lip,zinc,stainless,grip} from './hardware.ts'

const rotor=M.photograph('fanRotor','#e1e2df',.403,.139)
const face=M.portion(rotor,.308,.149,.377,.692)
const nylon=M.surface('#282a2d',.406,.127,'toughCase')
const edge=M.surface('#414346',.476,.228,'charcoal')
const housing=M.surface('#676563',.405,.622,'aluminum')

function axial(b:Model){
 const {s:seg,style:front}=b.patchData(rotor)
 const {style:underside}=b.patchData(nylon),{style:trim}=b.patchData(edge)
 const span=6,chord=4,blades=7
 seg.reserve(blades*(2*(span+1)*(chord+1)+8*(span+chord)),12*blades*(span*chord+span+chord))
 for(let i=0;i<blades;i++){
  const phase=i*TAU/blades
  function point(u:number,v:number,side:number):Vec{
   const x=2*v-1
   const a=phase+u*(.46*u-.294)+x*(.311+.055*Math.sin(u*2.8))
   const R=.0362+u*(.0886-.0061*x*x*u*u)
   const z=x*(.0099-.003*u)+.0046*(1-x*x)-.002*u*u+side*(.0015-.0007*u)
   return b.frame.world([Math.cos(a)*R,Math.sin(a)*R,z])
  }
  for(const side of sides)for(let j=0;j<=span;j++)for(let k=0;k<=chord;k++){
   const u=j/span,v=k/chord
   const p=point(u,v,side)
   const du=sub(point(u+.002,v,side),point(u-.002,v,side))
   const dv=sub(point(u,v+.002,side),point(u,v-.002,side))
   const n=mul(unit(cross(du,dv)),side)
   // The photographed hub is cropped separately. Only the flat graphite
   // shoulder on each moulded blade provides the moving surface field.
   if(side===1)seg.put(p,n,.062+u*.17,.613+.141*v+.011*i,front)
   else seg.put(p,n,u*.64+i*.128,v*.476,underside)
   if(!j||!k)continue
   const h=seg.vertices-1,l=h-chord-1
   if(side===1)seg.quad(l-1,h-1,h,l)
   else seg.quad(l,h,h-1,l-1)
  }
  for(let wall=0;wall<4;wall++){
   const steps=wall%2?chord:span
   const rim=(f:number,side:number)=>point(wall===0?f:wall===1?1:wall===2?1-f:0,wall===0?0:wall===1?f:wall===2?1:1-f,side)
   for(let j=0;j<steps;j++){
    const l=j/steps,h=(j+1)/steps
    const a=rim(l,1),b=rim(l,-1),c=rim(h,-1),d=rim(h,1)
    const n=unit(cross(sub(b,a),sub(c,b))),k=seg.vertices
    seg.put(a,n,l,.024,trim);seg.put(b,n,l,0,trim);seg.put(c,n,h,0,trim);seg.put(d,n,h,.024,trim)
    seg.quad(k,k+1,k+2,k+3)
   }
  }
 }
}
/** Form a continuous wire ring. The same radial frame returns at both
 * ends of the weld, so the outline never opens at glancing incidence. */
function hoop(b:Model,r:number,z:number,wire:number,n:number,m:M.Paint,sides=5){
 const {s,style}=b.patchData(m)
 s.reserve((n+1)*(sides+1),6*n*sides)
 for(let i=0;i<=n;i++){
  const a=TAU*i/n,A=Math.cos(a),B=Math.sin(a)
  for(let j=0;j<=sides;j++){
   const p=TAU*j/sides,c=Math.cos(p),d=Math.sin(p),R=r+wire*c
   const q=s.vertices
   s.put(b.frame.world([R*A,R*B,z+d*wire]),b.frame.axis([c*A,c*B,d]),r*a*m.repeat,wire*p*m.repeat,style)
   if(i&&j)s.quad(q-sides-2,q-1,q,q-sides-1)
  }
 }
}
export function airRotor(b:Model,id:number,j:number){
 const key='intake-'+id+'-'+j
 const s=b.frame.n[2]>.5?1:-1
 b.box([0,0,-.026],[.307,.419,.014],barrel,.005)
 b.box([0,0,-.019],[.286,.284,.009],housing,.004)
 b.disc([0,0,-.0141],Z,.132,M.voidMat,72)
 b.cylinder([0,0,-.0144],[0,0,-.0117],.029,barrel,18,false)
 hoop(b,.132,.003,.0052,76,guide,6)
 for(const d of sides)for(let k=0;k<3;k++){
  const y=d*(.16+k*.015)
  b.face([0,y,-.0184],.229,.008,M.meshWire)
  b.plane([0,y+.003,-.017],[.229,0,0],[0,.004,-.002],lip)
 }
 // EC drive setpoints are close but independent. At 24, 30 and 60 fps
 // the seven-blade rotor advances just past 5, 4 and 2 blade pitches.
 // Keep real angular velocity so coast-down works across frame rates.
 const rpm=1040+1.5*id+1.2*j
 b.act(O,{type:'fan',id:key,axis:'z',rate:s*rpm*TAU/60},()=>{
  axial(b)
  b.lathe([0,0,-.012],[0,0,.016],[[0,.041],[.85,.041],[1,.038]],grip,44,false)
  b.disc([0,0,.0161],Z,.038,face,44)
 },id*2.88+j*1.156)
 for(let i=0;i<7;i++){
  const r=.029+i*.016
  hoop(b,r,.026,.00165,42+i*5,zinc)
 }
 for(const d of sides){
  // One rod rises by its own diameter to bridge the other at the hub.
  const bridge:Vec[]=d>0?[[-.017,.017,.03],[-.006,.006,.0353],[.006,-.006,.0353],[.017,-.017,.03]]:[]
  b.tube([[-.128,d*.13,-.01],[-.112,d*.113,.023],[-.093,d*.093,.03],...bridge,[.093,-d*.093,.03],[.112,-d*.113,.023],[.128,-d*.13,-.01]],.0026,stainless,7,.008)
  for(const r of sides){
   const x=.128*r,y=.13*d
   b.cylinder([x,y,-.0146],[x,y,-.008],.0086,guide,9)
   cap(b,x,y,-.008,lip,false,.0055)
   cap(b,.134*r,.181*d,-.019,stainless,false,.0047)
  }
 }
}
