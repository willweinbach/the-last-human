/** Tooling for the row of three-pole starters. The viewing aperture is
 * open: an insert sits between the ivory guides on the dark coil carrier. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {TAU,offset} from '../frame.ts'
import {pair} from './hardware.ts'
import {form,turned} from './formed.ts'

const resin=M.surface('#d3d3c9',.397,.053,'consoleCream',5.3)
const phenolic=M.surface('#b9bbb5',.501,.037,'abs',9)
const carrier=M.surface('#3b4144',.544,.11,'toughCase',9)
const shutter=M.surface('#93afc6',.414,.034,'abs',11)
const guide=M.surface('#617f9e',.394,.057,'toughCase',12)
const button=M.surface('#7291af',.363,.041,'keycap')
const spring=M.surface('#9d9384',.332,.705,'swirls',13)
const pilot=M.surface('#303638',.563,.12,'lead',12)
const sleeve=M.surface('#dddcd4',.563,.021,'vinyl',10)
const endcap=M.surface('#838480',.449,.291,'iron',10)

/** XY outline, Z depth. Keep the grain on the different shoulders out of
 * register even when a whole row of parts came from the same mould. */
function mould(b:Model,x:number,y:number,w:number,h:number,back:number,front:number,m:M.Paint,r:number,lip:number){
 const [u,v]=b.frame.p
 b.at([-u,-v,back],0,()=>form(b,[x+u,(front-back)*.5,-y-v],[w,front-back,h],m,r,lip,
  {steps:r>.0013?4:2,facets:lip>.0005?2:1,omitBottom:back>.044&&back<=.08867}),Math.PI/2)
}

const N=20
/** Continuous moulded return. The same tool forms the outside of the shell
 * and the inside of the opening. Each corner ends tangent to both edges. */
function rolledEdge(b:Model,width:number,height:number,offset:number,r:number,lip:number,front:number,back:number,inner=false){
 const {s,style}=b.patchData(resin)
 const sign=inner?-1:1,a=width*.5-r,d=height*.5-r
 function contour(k:number){
  const theta=Math.max(k,0)*Math.PI/4,c=Math.cos(theta),f=Math.sin(theta)
  const radius=r-sign*lip*(1-c),z=k===-1?back:front-lip*(1-f)
  return Array.from({length:N},(_,i)=>{
   const q=Math.floor(i/5),t=(q+i%5/4)*TAU/4,u=Math.cos(t),v=Math.sin(t)
   const x=(q===0||q===3?a:-a)+u*radius,y=offset+(q<2?d:-d)+v*radius
   const normal:Vec=[sign*c*u,sign*c*v,f]
   return {x,y,z,normal}
  })
 }
 const arc=[0],rim=contour(0)
 for(let i=0;i<N;i++){
  const a=rim[i],c=rim[(i+1)%N]
  arc.push(arc[i]+Math.hypot(a.x-c.x,a.y-c.y))
 }
 s.reserve(4*(N+1),18*N)
 for(let k=-1;k<=2;k++){
  const row=contour(k)
  const travel=k===-1?0:front-back-lip+lip*k*Math.PI/4
  for(let i=0;i<=N;i++){
   const {x,y,z,normal}=row[i%N],j=s.vertices
   s.put(b.frame.world([x,y,z]),b.frame.axis(normal),(arc[i]-.5*arc[N])*resin.repeat,-travel*resin.repeat,style)
   if(i&&k>=0){
    if(inner)s.quad(j-N-2,j-1,j,j-N-1)
    else s.quad(j-N-2,j-N-1,j,j-1)
   }
  }
 }
 return contour(2)
}

function shroud(b:Model,width:number,height:number,offset:number,w:number,h:number){
 const outer=rolledEdge(b,width,height,0,.00192,.00062,.0922,.0878)
 const hole=rolledEdge(b,w,h,offset,.00136,.00062,.0922,.0878,true)
 const {s,style}=b.patchData(resin),base=s.vertices
 const phase=(.283*b.frame.p[0]+.435*b.frame.p[2])%1-.5
 s.reserve(2*N,6*N)
 for(let i=0;i<N;i++){
  for(const {x,y,z} of [outer[i],hole[i]])s.put(b.frame.world([x,y,z]),b.frame.n,phase+x*resin.repeat,-y*resin.repeat,style)
  const a=base+i*2,c=base+2*((i+1)%N)
  s.quad(a,c,c+1,a+1)
 }
}

/** Split guide, shoe and position indicator. The exposed crossbar on the
 * upper edge slides in a real gap under the two cream capture fingers. */
function armature(b:Model,w:number,h:number){
 const half=h*.5
 mould(b,0,0,w-.00018,h-.00018,.0878,.08867,carrier,.00155,.00032)
 mould(b,0,-.0004,.0202,.029,.0885,.0923,M.abs,.0012,.00046)
 mould(b,0,.0005,.0134,.026,.0922,.0943,pilot,.001,.00039)
 for(const s of pair){
  // The moulded side channels are deeper than the central carriage.
  mould(b,s*.01335,.0005,.00463,.0225,.08825,.0957,shutter,.00088,.00041)
  mould(b,s*.01291,.01666,.00379,.0104,.08827,.0975,resin,.00082,.00043)
  mould(b,s*.01291,.02104,.00705,.00461,.0922,.0988,resin,.00096,.00058)
  mould(b,s*.00669,.01536,.00437,.00838,.0882,.09644,resin,.00064,.00031)
  b.box([s*.00628,.0008,.09585],[.00276,.02171,.00333],spring,.00033)
 }
 mould(b,0,.01833,.01785,.00773,.08825,.0968,resin,.00087,.00041)
 mould(b,0,.00983,.0113,.00169,.0942,.09786,guide,.00054,.00024)
 mould(b,0,-.00056,.01887,.01449,.09424,.09954,guide,.00117,.00063)
 mould(b,0,-.00055,.01004,.01238,.09943,.10064,button,.00128,.00042)
 for(const s of pair){
  mould(b,s*.00787,-.00013,.00484,.01738,.09761,.103,guide,.00103,.00066)
  b.box([s*.0101,-.01319,.094],[.0029,.00335,.0082],carrier,.00048)
 }
 // The pale lower keeper clips onto a deeper return of the guide.
 mould(b,0,-half+.00555,w-.00064,.01088,.08814,.10148,guide,.00102,.00042)
 mould(b,0,-half+.00552,w,.01104,.10135,.103,shutter,.00124,.00055)
}

/** The saddle clears the DIN rail's two curled edges. The shell parting
 * line follows the depth of the terminal, including both visible sides. */
export function starterBody(b:Model,shell:number,height:number,span:number,offset:number,windowW:number,windowH:number){
 const half=height*.5
 for(const s of pair){
  b.box([0,s*(half+.01835)*.5,.027],[shell-.005,half-.01835,.01],carrier,.0016)
 }
 mould(b,0,0,shell-.002,height-.002,.0318,.044,carrier,.0025,.001)
 mould(b,0,0,shell+.001,height,.0438,.0702,phenolic,.00215,.001)
 mould(b,0,0,shell-.00065,height-.00092,.0699,.07114,carrier,.00145,.00044)
 mould(b,0,0,shell,height,.07096,.0878,resin,.00185,.00068)
 for(const s of pair){
  for(const t of pair){
   // Captive ramp and latch tongue on each side of the contact cover.
   b.box([s*(shell*.5-.0001),t*.025,.0756],[.00068,.0093,.00902],phenolic,.00028)
   b.box([s*(shell*.5+.00004),t*.025,.07131],[.00086,.0051,.00186],carrier,.00018)
  }
 }
 shroud(b,windowW*2,span,offset,windowW,windowH)
 b.at([0,offset,0],0,()=>armature(b,windowW,windowH))
}

/** Ferrule shoulder, insulating collar and rolled wire sleeve are concentric
 * with the exiting cable. The auxiliary conductor has its own smaller boot. */
export function termination(b:Model,a:Vec,c:Vec,d:Vec,e:Vec,m:M.Paint,aux:boolean){
 const r=aux?.0051:.0068,k=aux?.004:.0056,t=aux?.0038:.0052
 const axis:Vec=[0,Math.sign(c[1]-a[1]),0]
 const crimp=offset(a,axis,.00202)
 turned(b,a,crimp,[[0,r],[.85,r],[1,.968*r]],endcap,24,false)
 b.disc(crimp,axis,r*.968,endcap,24)
 turned(b,crimp,c,[[0,r*.947],[.18,r*.912],[.79,r*.912],[.88,r],[1,r*.947]],pilot,24,false)
 b.disc(c,axis,r*.947,endcap,24)
 turned(b,c,d,[[0,k],[.19,k],[.32,k*.949],[.87,k*.949],[1,k*.916]],m,24,false)
 b.disc(d,axis,k*.916,m,24)
 turned(b,d,e,[[0,t*.934],[.035,t],[.96,t],[1,t*.949]],sleeve,24,false)
 b.disc(e,axis,t*.949,sleeve,24)
}

/** The terminal cover is one pressing. Project each opening to the long
 * edge of the cover, sharing the end returns with the two outside poles.
 * Unwrap the bore wall independently so the grain follows its depth. */
export function wellRow(b:Model,step:number,sign:number){
 const n=40,r=.00645,depth=.0034,lip=.00043
 const half=step/2,width=4*step,h=half-lip
 const rim=rolledEdge(b,width,step,0,.00116,lip,0,-depth)
 const {s,style}=b.patchData(resin),inside=b.patchData(phenolic).style
 const [ox,oy]=b.frame.p,phase=(ox*resin.repeat)%1-.5,shift=(oy*resin.repeat)%1-.5
 s.reserve(4*(4*n+2*(n+1)),4*24*n)
 for(let k=0;k<4;k++){
  const x=(k-1.5)*step,start=s.vertices
  for(let i=0;i<n;i++){
   const theta=TAU*i/n,c=Math.cos(theta),t=Math.sin(theta)
   const q=Math.floor(i/10),j=i%10
   const corner=k===0&&c<0||k===3&&c>0
   const limit=corner?h:half
   const projected=Math.min(limit/Math.abs(c),h/Math.abs(t))
   let X=x+projected*c,Y=projected*t
   if(corner&&j>=3&&j<=7){
    const pt=rim[q*5+j-3]
    X=pt.x;Y=pt.y
   }else if(j===5)X=x+Math.sign(c)*limit
   s.put(b.frame.world([X,Y,0]),b.frame.n,phase+X*resin.repeat,shift-Y*resin.repeat,style)
   for(let j=0;j<=2;j++){
    const angle=j*Math.PI/4,sn=Math.sin(angle)
    const radius=r+lip*(1-sn),z=lip*(Math.cos(angle)-1)
    const normal=b.frame.axis([-c*sn,-t*sn,Math.cos(angle)])
    const uv=r+lip*(1-angle)
    s.put(b.frame.world([x+radius*c,radius*t,z]),normal,phase+(x+uv*c)*resin.repeat,shift-uv*t*resin.repeat,style)
   }
   for(let j=0;j<3;j++){
    const a=start+4*i+j,d=start+4*((i+1)%n)+j
    s.quad(a,d,d+1,a+1)
   }
  }
  for(let i=0;i<=n;i++){
   const theta=TAU*i/n,c=Math.cos(theta),t=Math.sin(theta),a=s.vertices
   const normal=b.frame.axis([-c,-t,0])
   for(const z of [-lip,-depth])s.put(b.frame.world([x+r*c,r*t,z]),normal,(theta-Math.PI)*r*phenolic.repeat,-z*phenolic.repeat,inside)
   if(i)s.quad(a-2,a,a+1,a-1)
  }
 }
 mould(b,0,sign*(half+.00219),width,.00438,-depth,-.0001,resin,.00104,.00041)
}
