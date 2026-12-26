import type {Model} from './geometry.ts'
import type {Vec} from '../../shared/site.ts'
import {TAU,unit} from './frame.ts'
import * as M from './material.ts'
import {button} from './chassis/hardware.ts'

/** A two-hole galvanized saddle. The strip follows the pipe for half a
 * turn, then returns to the actual mounting plane. Heights and radii refer
 * to the back of the strip so both feet can bear directly on the surface. */
const strap=M.surface('#b8bcb8',.355,.696,'zinc',3.02)
const washer=M.surface('#75828f',.36,.78,'steel',8.15)
const cut=M.surface('#c1c3c2',.336,.708,'swirls',4.96)

type Row={x:number;z:number;a:number;half:number;t:number}
export function saddle(b:Model,x:number,y:number,z:number,r:number,face:number,steps:number){
 const turn=.00412,gauge=.00156,roll=.00034,h=.0085
 const points:Row[]=[]
 const row=(x:number,z:number,a:number,half=h,t=gauge)=>points.push({x,z,a,half,t})
 // The quadrant division lands at every original pipe vertex. Between
 // those contacts the strap lies outside the corresponding flat chord.
 for(let j=0;j<=steps;j++){
  const a=TAU*j/(4*steps)
  row(r*Math.sin(a),z+r*Math.cos(a),a)
 }
 for(let j=0;j<=5;j++){
  const a=TAU*j/20
  row(r+turn*(1-Math.cos(a)),face+turn*(1-Math.sin(a)),TAU/4-a)
 }
 const end=r+.0217,ease=.0024
 row(end-ease,face,0)
 for(let j=1;j<=3;j++){
  const a=TAU*j/12
  row(end-ease+ease*Math.sin(a),face,0,h-ease*(1-Math.cos(a)),gauge-(j===3?.00024:0))
 }
 const {s,style}=b.patchData(strap),blade=b.patchData(cut).style
 const u0=((x*7.13+y*3.51)%1-.5)*.37
 for(const side of [-1,1]){
  s.reserve(points.length*12+6,points.length*36+12)
  let u=0
  for(let i=0;i<points.length;i++){
   const p=points[i],c=Math.cos(p.a),d=Math.sin(p.a)
   if(i)u+=Math.hypot(p.x-points[i-1].x,p.z-points[i-1].z)
   const k=s.vertices
   const edge=(n:number,v:number,bevel:number,hand:number)=>{
    const local:Vec=[x+side*(p.x+n*d),y+v,p.z+n*c]
    const normal=b.frame.axis(unit([side*bevel*d,hand,bevel*c]))
    const back=Math.abs(bevel)===1&&!hand
    const mat=back?strap:cut
    const w=back?v:n
    s.put(b.frame.world(local),normal,(u0+side*u)*mat.repeat,w*mat.repeat,back?style:blade)
   }
   const w=p.half
   edge(0,-w,0,-1);edge(p.t-roll,-w,0,-1)
   edge(p.t-roll,-w,.52,-1);edge(p.t,-w+roll,1,-.52)
   edge(p.t,-w+roll,1,0);edge(p.t,w-roll,1,0)
   edge(p.t,w-roll,1,.52);edge(p.t-roll,w,.52,1)
   edge(p.t-roll,w,0,1);edge(0,w,0,1)
   edge(0,w,-1,0);edge(0,-w,-1,0)
   if(i)for(let j=k;j<k+12;j+=2){
    if(side>0)s.quad(j-12,j,j+1,j-11)
    else s.quad(j-12,j-11,j+1,j)
   }
  }
  // A sheared end face closes the folded rim.
  const last=points.at(-1)!,k=s.vertices,n=b.frame.axis([side,0,0]),w=last.half,t=last.t
  for(const [dy,dz] of [[-w,0],[w,0],[w,t-roll],[w-roll,t],[-w+roll,t],[-w,t-roll]])
   s.put(b.frame.world([x+side*end,y+dy,face+dz]),n,dy*cut.repeat,dz*cut.repeat,blade)
  for(let j=k+1;j<k+5;j++){
   if(side>0)s.tri(k,j,j+1)
   else s.tri(k,j+1,j)
  }
  const centre=x+side*(r+.01283)
  const foot=face+gauge,seat=foot+.00105
  // The washer has an exposed annular lip only. Its land is exactly
  // tangent to the shoulder of the photographed fastening.
  b.lathe([centre,y,foot],[centre,y,seat],[[0,.00518],[.22,.00537],[.81,.00537],[1,.00521],[1,.0044]],
   washer,24,false)
  button(b,[centre,y,seat],.0044,.00189,M.ferrule,y*14+x*.87+side*.51,true,24)
 }
}
