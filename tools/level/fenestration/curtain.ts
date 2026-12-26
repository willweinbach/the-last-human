/** Captured curtain wall. A 63.5 mm sightline conceals the tongue,
 * pressure carrier and 25.4 mm sealed unit. +Z faces into the room. */
import type {Model} from '../geometry.ts'
import type {Vec,Room} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {O,TAU,mul} from '../frame.ts'
import {section} from './profiles.ts'

const inside=M.tint(M.clear,'#87abbc')
const cover=M.surface('#454e56',.396,.587,'aluminum',1.32)
const extrusion=M.surface('#3b4146',.429,.462,'machineSatin',1.824)
const gum=M.surface('#1c1f21',.702,.026,'rubberBoot')
const captive=M.surface('#8e989b',.415,.677,'swirls',2.207)
const spacer=M.surface('#989b95',.491,.425,'zinc')
const throat=M.surface('#24272a',.715,.136,'lead')
export const sight=.0635
// Match the calibrated field of the 3840 x 2160 rain plate in both renderers.
const width=.55,high=width*9/16
const front=.11265
const slot=.0175

/** Split the weather face at metre-based UV boundaries. The special
 * weather bank has normalized UVs, whereas the primary material bank
 * wraps. These cuts keep matching scale on tall lites in Cycles. */
function rainPane(b:Model,x:number,y:number,w:number,h:number,depth:number){
 const frame=b.frame,p=frame.world([x,y,depth])
 const U=(p[0]+p[2])/width+.077,V=-p[1]/high+.691
 const sign=(frame.u[0]+frame.u[2])>0?1:-1
 const u0=U-w/(2*width),u1=U+w/(2*width),v0=V-h/(2*high),v1=V+h/(2*high)
 for(let i=Math.floor(u0);i<u1;i++)for(let j=Math.floor(v0);j<v1;j++){
  const a=Math.max(i,u0),d=Math.min(i+1,u1),c=Math.max(j,v0),f=Math.min(j+1,v1)
  const tw=(d-a)*width,th=(f-c)*high
  if(tw<1e-6||th<1e-6)continue
  const q:M.Paint={...M.rain,local:true,uv:[(sign>0?d:a)-i,c-j,-sign*(d-a),f-c]}
  const center:Vec=[x+sign*((a+d)*.5-U)*width,y-((c+f)*.5-V)*high,depth]
  b.plane(center,[-tw,0,0],[0,th,0],q)
 }
}
export function lite(b:Model,x:number,y:number,w:number,h:number){
 // Five sides of the assembly use the clean glass shader. The remaining
 // exposed face receives rain. Only two refraction surfaces cross a ray.
 b.box([x,y,-.0127],[w,h,.0254],inside,0,31)
 rainPane(b,x,y,w,h,-.0254)
}
/** The long webs of a die extrusion stay continuous through the corner.
 * Close both ends at cut length so the profiles work at grazing angles. */
export function member(b:Model,x:number,y:number,length:number,vertical=false){
 b.at([x,y,0],0,()=>{
  section(b,O,length,[
   [-.03175,.007],[.03175,.007],[.03175,.0202],[.0305,.0202],[.0305,.0246],[.03175,.0246],
   [.03175,.1084],[.0307,.111],[.0285,front],[-.0285,front],[-.0307,.111],[-.03175,.1084],
   [-.03175,.0246],[-.0305,.0246],[-.0305,.0202],[-.03175,.0202]
  ],extrusion,cover)
  // Insulating bridge, pressure plate and removable cover.
  b.box([0,0,-.01265],[length,.026,.0393],throat)
  b.box([0,0,-.0361],[length,.062,.0076],captive)
  section(b,O,length,[
   [-.03175,-.0399],[-.03175,-.0742],[-.0303,-.07695],[-.0277,-.07785],
   [.0277,-.07785],[.0303,-.07695],[.03175,-.0742],[.03175,-.0399]
  ],cover,extrusion)
  for(const hand of [-1,1]){
   const t=(v:number)=>hand*v
   // EPDM wedges have a small finger visible on the inside glass edge.
   section(b,O,length,[[t(.021),0],[t(.0353),0],[t(.037),.0016],[t(.034),.0037],
    [t(.031),.007],[t(.021),.007]],gum,gum)
   b.box([0,t(.026),-.02885],[length,.015,.0069],gum)
   b.box([0,t(.01525),-.0127],[length,.0045,.0254],spacer)
  }
  if(!vertical){
   // Weep outlets are routed to the exterior side below the short cap.
   for(const d of [-1,1])b.at([d*(length*.5-.093),-.03176,-.055],0,()=>{
    b.face(O,.024,.007,M.obsidian)
   },Math.PI/2)
  }
 },0,vertical?-Math.PI*.5:0)
}
export function bay(b:Model,a:number,d:number,bottom:number,top:number,split:number){
 const x=(a+d)/2,w=d-a
 if(split>bottom&&split<top){
  member(b,x,split,w-sight)
  lite(b,x,(bottom+split)/2,w-2*slot,split-bottom-2*slot)
  lite(b,x,(top+split)/2,w-2*slot,top-split-2*slot)
 }else lite(b,x,(bottom+top)/2,w-2*slot,top-bottom-2*slot)
}
export function base(b:Model,x:number,w:number,sill:number,r:Room,skin:M.Paint){
 const top=sill-sight/2
 b.box([x,top/2,r==='plant'?0:-.004],[w,top,r==='plant'?.23:.222],r==='plant'?M.concrete:skin)
 b.box([x,.0515,.115],[w,.103,.016],M.ebony)
 b.box([x,.104,.116],[w,.004,.017],M.patina)
 // The plant plinth stops short of the overhead downfeed terminations.
 const lip=r==='plant'?.153:.195
 section(b,[x,top,0],w,[
  [-.003,.108],[-.033,.108],[-.033,lip-.007],[-.031,lip-.002],
  [-.027,lip],[-.019,lip],[-.015,lip-.001],[-.011,lip-.005],[-.003,.126]
 ],r==='plant'?M.patina:M.service,captive)
 b.box([x,top-.0015,.11245],[w,.003,.033],gum)
 // Folded flashing projects only outside the plane of the facade.
 section(b,[x,top,0],w,[
  [-.018,-.176],[-.011,-.176],[-.002,-.061],[0,-.061],[-.009,-.181],[-.018,-.181]
 ],captive,spacer)
}

/** Distant environment. The old tree plate sat 610 mm from the glass and
 * visibly followed the player. Keep a metric sky centred around the site.
 * The render far plane is 94 m. Each sector is fully behind its own wall. */
export function horizon(b:Model,r:Room){
 const rIndex=['lobby','ops','staff','plant'].indexOf(r)
 const heading=[2,0,3,1][rIndex]
 if(heading===undefined)return
 const {s,style}=b.patchData(M.sectorSky)
 const radius=64.2+.07*rIndex
 const steps=24
 const elevations=[
  [-1.550,.983],[-1.31,.982],[-1.11,.981],[-.93,.979],[-.76,.977],[-.580,.972],[-.430,.961],
  [-.28,.941],[-.20,.916],[-.15,.882],[-.10,.842],[-.05,.797],[0,.744],[.05,.689],[.1,.634],
  [.15,.579],[.20,.524],[.25,.469],[.3,.414],[.36,.348],[.43,.271],[.49,.209],
  [.62,.094],[.77,.052],[.99,.033],[1.21,.024],[1.43,.018],[1.550,.011]
 ]
 // The eye remains inside the hemisphere. The two outer quadrants cover
 // grazing incidence even when standing against the far jamb.
 for(let part=heading-1;part<=heading+1;part++){
  const j=s.vertices,n=steps+1
  s.reserve(n*elevations.length,6*steps*(elevations.length-1))
  for(const [k,[angle,v]] of elevations.entries()){
   const c=Math.cos(angle),y=Math.sin(angle)
   for(let i=0;i<n;i++){
    const f=i/steps,a=(part-.5+f)*TAU*.25
    const D:Vec=[Math.sin(a)*c,y,-Math.cos(a)*c],P=mul(D,radius)
    P[1]+=1.38
    s.put(P,mul(D,-1),.013+.974*(part%2===0?f:1-f),v,style)
    if(k>0&&i<steps){
     const a=j+(k-1)*n+i
     s.quad(a,a+1,a+n+1,a+n)
    }
   }
  }
 }
}
