/** Shared rack datum and installation hardware. All dimensions are metres.
 * The 19-inch mounting surface is independent of the host cabinet width. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {Z} from '../frame.ts'
export const U=.04445, bottom=1.172-22.5*U, faceWidth=.4826, boltX=.23256
export const center=(first:number,count:number)=>bottom+(first+count*.5)*U
export const sides=[-1,1] as const
export const lip=M.surface('#757b81',.383,.69,'swirls')
export const zinc=M.surface('#969ca2',.373,.71,'aluminum')
export const barrel=M.surface('#35383a',.348,.55,'iron')
export const washer=M.surface('#2d3135',.51,.32,'charcoal')
export const flake=M.surface('#9c9b97',.29,.79,'annealed')
export const guide=M.surface('#212426',.65,.06,'lead')
export const grip=M.surface('#2c3032',.392,.15,'grip')
export const polish=M.surface('#3d4247',.299,.48,'swirls')
export const tool=M.surface('#131517',.826,.15,'fingerprint')
export const elastomer=M.surface('#191a1b',.72,.016,'rubberBoot')
export const tire=M.surface('#292929',.555,.027,'rubberBoot')
export const stainless=M.surface('#9d9c97',.349,.72,'titan')

const pressed=new WeakMap<M.Paint,M.Paint>()
function headMaterial(m:M.Paint){
 let alloy=pressed.get(m)
 if(!alloy){
  const rgb=M.colorInt(m.color)
  const channel=(v:number)=>Math.min(255,Math.round((v&255)*1.28+12)).toString(16).padStart(2,'0')
  alloy=M.photograph('rackScrews','#'+channel(rgb>>16)+channel(rgb>>8)+channel(rgb),m.rough+.035,m.metal*.93)
  pressed.set(m,alloy)
 }
 return alloy
}
/** A forged button with a lit shoulder. The 4K plate is projected across
 * the entire curved head and rotates with the tightening angle. Each ring
 * is shared by its neighbours, including at the UV seam. */
export function button(b:Model,p:Vec,r:number,h:number,metal:M.Paint,angle:number,phillips:boolean){
 const {s,style}=b.patchData(headMaterial(metal))
 const n=r>.006?12:r>.004?10:9
 const ax=phillips?.2614:.73453,ay=.4967
 const base=s.vertices,top=base+2*n
 s.reserve(n*2+1,9*n)
 const dome=h>r*.5
 for(let i=0;i<n;i++){
  const theta=i*Math.PI*2/n,c=Math.cos(theta),d=Math.sin(theta)
  const x=Math.cos(theta+angle)*.223,y=-Math.sin(theta+angle)*.396
  const k=dome?.726:.809
  s.put(b.frame.world([p[0]+c*r,p[1]+d*r,p[2]]),b.frame.axis([c*.943,d*.943,.333]),ax+x,ay+y,style)
  s.put(b.frame.world([p[0]+k*c*r,p[1]+k*d*r,p[2]+h*.925]),b.frame.axis([c*.268,d*.268,.963]),ax+x*k,ay+y*k,style)
  const j=base+2*i,m=base+2*((i+1)%n)
  s.quad(j,m,m+1,j+1)
  s.tri(j+1,m+1,top)
 }
 s.put(b.frame.world([p[0],p[1],p[2]+h]),b.frame.n,ax,ay,style)
}
export function cap(b:Model,x:number,y:number,z:number,mat=lip,flat=false,r=.0057){
 const angle=x*229+y*197+z*61
 button(b,[x,y,z-.000035],r*1.035,(flat?.23:.34)*r+.000035,mat,angle,Math.sin(x*1257+y*1285)>.44)
}
/** Captive screw in a slotted ear. The visible conical spring washer
 * tapers from the panel to the screw. The inner edge sits under the head. */
export function ear(b:Model,x:number,y:number,z:number,r=.0053){
 const {s,style}=b.patchData(washer)
 const n=10,start=s.vertices
 s.reserve(n*2,n*6)
 for(let i=0;i<n;i++){
  const a=i*Math.PI*2/n,c=Math.cos(a),d=Math.sin(a)
  const N=b.frame.axis([c*.338,d*.338,.941])
  for(let k=0;k<2;k++){
   const R=r*(k?.847:1.24)
   s.put(b.frame.world([x+R*c,y+R*d,z+(k?.00071:-.000035)]),N,.5+c*R*washer.repeat,.5-d*R*washer.repeat,style)
  }
  const h=start+2*i,j=start+2*((i+1)%n)
  s.quad(h,j,j+1,h+1)
 }
 cap(b,x,y,z+.00034,Math.sin((x+y)*989)>.46?stainless:lip,true,r)
}
export function ears(b:Model,y:number,units:number,z:number){
 for(const s of sides){
  const x=s*boltX
  const h=(units*.5-.5)*U
  ear(b,x,y-h,z)
  if(units>1)ear(b,x,y+h,z)
 }
}
/** Through-bore head and two formed ears. A separate bridge picks up the light. */
export function pull(b:Model,x:number,y:number,z:number,h:number,w:number,d:number,mat=grip){
 for(const s of sides){
  b.box([x,y+s*(h*.5-w*.57),z+d*.4],[w*1.22,w*1.37,d*.85],barrel,0,31)
 }
 b.box([x,y,z+d*.8],[w,h,d*.4],mat,Math.min(w*.17,.002))
}
const tumbler=M.surface('#949790',.362,.632,'annealed')
/** Disc-tumbler insert in a fixed polished bezel. Split the ring at the
 * four slot corners so the front of the keyway remains open in profile.
 * The two opposing internal wards sit below the face of the plug. */
export function lock(b:Model,p:Vec,r:number,phase=0){
 const segments=20,w=.123,h=.547
 b.at(p,0,()=>{
  b.cylinder([0,0,-.00055],[0,0,.00114],r*1.17,washer,segments,false,r*1.145)
  b.disc([0,0,.00114],Z,r*1.145,polish,segments)
  b.cylinder([0,0,.00112],[0,0,.00191],r*1.056,stainless,segments,false,r*.975)
  b.disc([0,0,.00191],Z,r*.975,lip,segments)
  b.disc([0,0,.00197],Z,r*.86,tool,segments)
  for(const d of sides){
   b.box([d*r*.105,d*r*.186,.002275],[r*.093,.225*r,.00056],barrel,0,31)
  }
  const {s,style}=b.patchData(tumbler),wall=b.patchData(barrel)
  const corner=Math.atan2(h,w),turn=Math.PI-2*corner
  const start=s.vertices
  s.reserve(segments*6,segments*18)
  for(let i=0;i<segments;i++){
   const j=i%10
   const phi=(i>=10?Math.PI:0)+(j<2?corner+j*turn*.5:Math.PI-corner+(j-2)*corner*.25)
   const x=Math.cos(phi),y=Math.sin(phi),q=Math.min(w/Math.abs(x),h/Math.abs(y))
   const seat=(a:number,t:number,z:number,N:Vec,side=false)=>{
    const m=side?barrel:tumbler
    s.put(b.frame.world([x*a*r,y*a*r,z]),b.frame.axis(N),.475+x*t*r*m.repeat,.6-y*t*r*m.repeat,side?wall.style:style)
   }
   seat(.806,.908,.00196,[x*.962,y*.962,.272])
   seat(.747,.772,.00297,[x*.338,y*.338,.941])
   seat(.747,.772,.00297,Z)
   seat(q,q,.00297,Z)
   const n:Vec=j<2?[0,i>=10?1:-1,0]:[i>=10?-1:1,0,0]
   seat(q,q,.00297,n,true)
   seat(q,.67*q,.00195,n,true)
   const a=start+i*6,k=start+(i+1)%segments*6
   for(let u=0;u<6;u+=2)s.quad(a+u,k+u,k+u+1,a+u+1)
  }
 },0,phase)
}
/** Blanked metal U space. Ventilation apertures sit behind the folded return. */
export function blank(b:Model,low:number,count:number,material=barrel,open=true){
 const h=U*count-.00153,y=center(low,count)
 b.box([0,y,.011],[faceWidth,h,.017],material,0,31)
 for(let k=0;k<count;k++){
  const t=center(low+k,1)
  if(open){
   b.face([0,t,.0198],.429,.032,M.meshWire)
   for(let i=-2;i<=2;i++)b.box([i*.087,t,.021],[.005,.032,.003],barrel,0,19)
  }else b.face([0,t-.013,.0198],.422,.0015,polish)
 }
 ears(b,y,count,.0195)
}
export function lightPipe(b:Model,x:number,y:number,z:number,m:M.Paint,w=.0036,h=.0026){
 b.face([x,y,z+.00032],w+.0022,h+.0017,tool)
 b.face([x,y,z+.00059],w,h,m)
}
