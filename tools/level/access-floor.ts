import type {Vec} from '../../shared/site.ts'
import type {Model} from './geometry.ts'
import {O,TAU,unit} from './frame.ts'
import {patch} from './suspension/metal.ts'
import * as M from './material.ts'

/** 600 mm raised access module. All exposed hardware seats below the
 * running plane, including the centre drive for the damper. The top sheet
 * maps one continuous cut of galvanized stock across all four hole fields. */
const zinc=M.surface('#b0b4b2',.411,.634,'zinc')
const rim=M.surface('#e5e0d7',.315,.686,'swirls',7.23)
const damper=M.surface('#484e51',.509,.21,'ventDust',3.8)
const expander=M.surface('#292a30',.722,0,'grip',5.16)
const countersink=M.surface('#555d66',.438,.65,'steel',9.82)
const socket=M.surface('#363a3e',.548,.47,'iron',14.38)
const pair=[-1,1],half=.29865,edge=half-.00064,thickness=.0033
const segments=16,quarter=segments/4
// The throat area is measured on the polygon, not the nominal circle.
const throat=Math.sqrt(half*half/(576*segments*.5*Math.sin(TAU/segments)))
const ring=Array.from({length:segments},(_,i)=>{
 const a=TAU*(i/segments+.125),x=Math.cos(a),y=Math.sin(a)
 return {x,y,bore:unit([-x,-y,.39]),base:unit([-x,-y,.055])}
})
export const pressurePanel=(i:number,j:number)=>i===3&&(j===5||j===14||j===23||j===38)||i===6&&(j===6||j===19||j===28||j===37)

type Finish=(x:number,y:number)=>[number,number]

/** Four corners and four fans per perforation. Put the burnish on the
 * tapered wall only. The shared upper edge picks up a narrow highlight. */
function punched(b:Model,steel:M.Paint,uv:Finish){
 const {s,style}=b.patchData(steel),cut=b.patchData(rim).style,N=b.frame.n
 const r=throat+.00044
 const directions=ring.map(p=>({...p,base:b.frame.axis(p.base),bore:b.frame.axis(p.bore)}))
 s.reserve(576*(4+3*segments),576*(4+3*segments)*3)
 for(const i of pair)for(const j of pair)for(let row=0;row<12;row++)for(let col=0;col<12;col++){
  const x=.143*i+(col-5.5)*.02,y=.143*j+(row-5.5)*.02
  const corners=s.vertices
  for(const a of [0,1,2,3]){
   const X=x+(a===0||a===3?.01:-.01),Y=y+(a<2?.01:-.01)
   s.put(b.frame.world([X,Y,0]),N,...uv(X,Y),style)
  }
  const first=s.vertices
  for(const p of directions){
   const X=x+p.x*r,Y=y+p.y*r,q=b.frame.world([X,Y,0])
   const u=x*rim.repeat,v=-y*rim.repeat
   s.put(q,N,...uv(X,Y),style)
   s.put(q,p.bore,u+p.x*throat*rim.repeat,v-p.y*throat*rim.repeat,cut)
   const t=(throat-thickness)*rim.repeat
   s.put(b.frame.world([x+p.x*throat,y+p.y*throat,-thickness]),p.base,u+p.x*t,v-p.y*t,cut)
  }
  for(let k=0;k<segments;k++){
   const a=first+3*k,c=first+3*((k+1)%segments),h=Math.floor(k/quarter)
   const left=corners+h,right=corners+(h+1)%4
   s.tri(k%quarter<quarter/2?left:right,c,a)
   if(k%quarter===quarter/2)s.tri(left,right,a)
   s.quad(a+1,c+1,c+2,a+2)
  }
 }
}

const square=(x:number,y:number,rx:number,ry=rx)=>Math.min(rx/Math.abs(x),ry/Math.abs(y))
/** The screw and the drive have separate cut seats. Both use actual
 * recess walls and floors. Dimensions in metres in the horizontal sheet. */
function seat(b:Model,x:number,y:number,wide:boolean,phase:number,steel:M.Paint,uv:Finish){
 const n=48,R=wide?.0127:.00643
 const {s,style}=b.patchData(steel)
 const N=b.frame.n
 const disc=Array.from({length:n},(_,i)=>{
  const a=i*TAU/n
  return [Math.cos(a),Math.sin(a)]
 })
 const pos=(u:number,v:number,r:number,h:number):Vec=>b.frame.world([x+u*r,y+v*r,h])
 const bridge=(k:number)=>{
  for(let i=0;i<n;i++){
   const a=k+i*2,c=k+((i+1)%n)*2
   s.quad(a,c,c+1,a+1)
  }
 }
 s.reserve(2*n,6*n)
 const start=s.vertices
 for(const [u,v] of disc){
  for(const r of [square(u,v,wide?.023:.012),R])
   s.put(pos(u,v,r,0),N,...uv(x+u*r,y+v*r),style)
 }
 bridge(start)
 const lip=(m:M.Paint,r:number,z:number,t:number,h:number)=>{
  const mark=b.patchData(m).style
  s.reserve((n+1)*2,6*n)
  for(let i=0;i<=n;i++){
   const [u,v]=disc[i%n],k=s.vertices
   const normal=b.frame.axis(unit([u*(h-z),v*(h-z),r-t]))
   const a=i/n*TAU*r*m.repeat
   s.put(pos(u,v,r,z),normal,a,0,mark)
   s.put(pos(u,v,t,h),normal,a,Math.hypot(t-r,h-z)*m.repeat,mark)
   if(i)s.quad(k-2,k,k+1,k-1)
  }
 }
 if(wide){
  lip(steel,R,0,.01232,-.00033)
  lip(countersink,.01232,-.00033,.01232,-.00168)
  lip(socket,.01232,-.00168,.0104,-.00168)
  lip(countersink,.0104,-.00168,.0104,-.00058)
  lip(rim,.0104,-.00058,.01002,-.0002)
 }else{
  lip(steel,R,0,.00619,-.00021)
  lip(countersink,.00619,-.00021,.00619,-.00054)
  lip(socket,.00619,-.00054,.006,-.00073)
  lip(rim,.006,-.00073,.006,-.00029)
  lip(rim,.006,-.00029,.00583,-.00012)
 }
 const head=b.patchData(rim).style,cap=wide?.01002:.00583,H=wide?-.0002:-.00012
 const slotX=.00618,slotY=slotX*Math.tan(TAU/24)
 const rotation=phase*TAU/n
 const q=s.vertices
 s.reserve(2*n,6*n)
 for(let i=0;i<n;i++){
  const [u,v]=disc[(i+phase)%n],[a,c]=disc[i]
  // The slot corners lie exactly on the +/-15 degree rays. The
  // six walls of the socket take a 4 mm key across the flats.
  const r=wide?square(a,c,slotX,slotY):.00218/Math.cos((i%8-4)*TAU/n)
  for(const t of [cap,r])s.put(pos(u,v,t,H),N,u*t*rim.repeat,-v*t*rim.repeat,head)
 }
 bridge(q)
 const corners:[number,number][]=wide?[[slotX,slotY],[-slotX,slotY],[-slotX,-slotY],[slotX,-slotY]]:
  Array.from({length:6},(_,k)=>disc[k*8].map(d=>d*.00218/Math.cos(TAU/12)) as [number,number])
 const bevel=wide?.00019:.00018,floor=wide?-.00286:-.00241
 b.at([x,y,0],0,()=>{
  const bottom=b.patchData(socket).style
  const centre=s.vertices
  s.reserve(corners.length+1,3*corners.length)
  s.put(b.frame.world([0,0,floor]),N,0,0,bottom)
  const mx=1-bevel/(wide?slotX:.00218),my=1-bevel/(wide?slotY:.00218)
  for(const [px,py] of corners)s.put(b.frame.world([px*mx,py*my,floor]),N,px*mx*socket.repeat,-py*my*socket.repeat,bottom)
  corners.forEach(([ax,ay],k)=>{
   const d=(k+1)%corners.length,[bx,by]=corners[d]
   s.tri(centre,centre+k+1,centre+d+1)
   const l=Math.hypot(bx-ax,by-ay)
   const wall=(m:M.Paint,top:number,h:number,ease:boolean)=>patch(b,m,1,1,(u,v)=>{
    const f=ease?v:1
    return [(ax+(bx-ax)*u)*(1+(mx-1)*f),(ay+(by-ay)*u)*(1+(my-1)*f),top-h*v]
   },[l*m.repeat,Math.hypot(h,ease?bevel:0)*m.repeat])
   wall(rim,H,bevel,true)
   wall(socket,H-bevel,H-bevel-floor,false)
  })
 },0,rotation)
}

function tray(b:Model,variant:number){
 const slot=variant%3
 // Every blade has a round spindle spanning the gap between two folded
 // rails. The adjoining fins share its height and angle and clear the tray.
 for(const i of pair){
  b.box([i*.2675,0,-.02065],[.009,.578,.0347],M.darkSteel,.00038)
  b.box([i*.2961,0,-.02065],[.0048,.5874,.0347],M.darkSteel,.00064)
  b.box([0,i*.292,-.02065],[.5874,.006,.0347],M.darkSteel,.00044)
  b.box([i*.2798,0,-.039],[.0377,.5973,.002],expander,.00036)
  b.box([0,i*.28,-.039],[.5219,.0373,.002],expander,.00036)
 }
 // One folded fin section sweeps between the bearing faces. The curled
 // trailing lip bears on a short link. All eighteen pivots share one pitch.
 const blade=[
  [-15.3,-1.32],[-15.3,.21],[-14.99,.66],[-2.92,.66],[-2.14,1.25],[-1.24,2.14],[0,2.48],
  [1.24,2.14],[2.14,1.25],[2.92,.66],[14.99,.66],[15.3,.21],[15.3,-1.32],
  [14.99,-1.57],[14.18,-1.57],[13.75,-.66],[2.92,-.66],[2.14,-1.25],[1.24,-2.14],
  [0,-2.48],[-1.24,-2.14],[-2.14,-1.25],[-2.92,-.66],[-13.75,-.66],
  [-14.18,-1.57],[-14.99,-1.57],[-15.3,-1.32]
 ]
 const angle=.63+.15*slot,c=Math.cos(angle),d=Math.sin(angle)
 const at=-.0146*c+.00157*d,end=-.0206-.0146*d-.00157*c
 for(let j=0;j<18;j++){
  const y=(j-8.5)*.031
  b.at([0,y,-.0206],0,()=>{
   let arc=.01*(j%7)
   for(let h=1;h<blade.length;h++){
    const [a,t]=blade[h-1],[f,g]=blade[h]
    const length=.001*Math.hypot(f-a,g-t)
    patch(b,damper,1,1,(u,v)=>[(2*u-1)*.263,.001*(a+(f-a)*v),.001*(t+(g-t)*v)],
     (p,u,v)=>[p[0]*damper.repeat,(arc+length*v)*damper.repeat])
    arc+=length
   }
  },angle)
  b.at([0,y+at,end],0,()=>{
   // Match the sloped return exactly at the top of each link.
   for(const side of pair){
    patch(b,countersink,1,1,(u,v)=>[(2*u-1)*.0017,side*.00025,
     side*.00025*d/c*(1-v)-(.03555+end)*v],[.0034*countersink.repeat,(.03555+end)*countersink.repeat],side<0)
    patch(b,countersink,1,1,(u,v)=>[side*.0017,(2*u-1)*.00025,
     (2*u-1)*.00025*d/c*(1-v)-(.03555+end)*v],[.0005*countersink.repeat,(.03555+end)*countersink.repeat],side>0)
   }
  })
 }
 // The centre spindle slips between the two middle vanes. The lower
 // tie bar stays entirely below the blade sweep in all three positions.
 b.cylinder([0,0,-.03555],[0,0,-.0072],.00186,M.darkSteel,16,false)
 b.cylinder([0,0,-.0072],[0,0,-.00286],.0048,M.darkSteel,24,false)
 b.box([0,at,-.03655],[.009,.553,.002],countersink,.00034)
}

export function airflow(b:Model,x:number,z:number,variant:number){
 b.at([x,0,z],0,()=>{
  const steel=M.tint(zinc,variant%3===1?'#b3b9bb':variant%3===0?'#c1c5c3':'#a1abae')
  const uv:Finish=(u,v)=>[(u+.026*(variant%5-2))*steel.repeat,(-v+.031*(variant%7-3))*steel.repeat]
  const land=(x0:number,x1:number,y0:number,y1:number)=>patch(b,steel,1,1,
   (u,v)=>[x0+(x1-x0)*u,y0+(y1-y0)*v,0],p=>uv(p[0],p[1]))
  for(const i of pair){
   const left=Math.min(i*.263,i*edge),right=Math.max(i*.263,i*edge)
   land(left,right,-.266,.266)
   land(-.263,.263,i>0?.263:-edge,i>0?edge:-.263)
   land(i>0?.023:-.263,i>0?.263:-.023,-.023,.023)
   land(-.023,.023,i>0?.023:-.263,i>0?.263:-.023)
   for(const j of pair){
    const u=.278*i,v=.278*j
    land(left,right,j>0?.290:-edge,j>0?edge:-.290)
    land(left,u-.012,v-.012,v+.012)
    land(u+.012,right,v-.012,v+.012)
    seat(b,u,v,false,(5*variant+(i+1)*3+(j+1)*5)%48,steel,uv)
   }
  }
  seat(b,0,0,true,(21+variant*7)%48,steel,uv)
  // Fold the four long edges down into the perimeter frame.
  for(let k=0;k<4;k++)b.at(O,0,()=>{
   const border=(a:number,t:number,c:number,h:number)=>patch(b,steel,1,1,
    (u,v)=>[(a+(c-a)*v)*(2*u-1),-(a+(c-a)*v),t+(h-t)*v],
    [2*a*steel.repeat,Math.hypot(c-a,h-t)*steel.repeat],true)
   border(edge,0,half-.00018,-.00018)
   border(half-.00018,-.00018,half,-.00064)
   border(half,-.00064,half,-thickness)
  },0,k*TAU/4)
  punched(b,steel,uv)
  tray(b,variant)
 },-Math.PI/2)
}
