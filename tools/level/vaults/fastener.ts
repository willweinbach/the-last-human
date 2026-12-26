/** Turned hardware on the technician's bench. Local +Z runs from the
 * sheared end to the socket. Dimensions here are millimetres. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {TAU,unit,O,nZ} from '../frame.ts'

const wire=M.surface('#c0bfb9',.336,.723,'titan',11)
const seat=M.surface('#b6b5ad',.371,.699,'swirls',13)
const socket=M.photograph('rackScrews','#e6e3dd',.348,.685)
const broach=M.surface('#7e7972',.458,.509,'iron',12)
const stations=48,turns=13,lead=.7,root=1.57,first=-5.88
const helix=TAU*root,step=TAU/stations
const radial=(r:number,a:number,z:number):Vec=>[.001*r*Math.cos(a),.001*r*Math.sin(a),.001*z]

// A 0.1 mm root radius blends into the two 60° flanks. Give the crest
// two short rolled shoulders and a narrow flat instead of a knife edge.
// Each sample is axial position, radius and slope along the thread.
const flank=Math.sqrt(3)
const profile=[
 [0,root,0],[.0875,1.621,flank],[.29625,1.983,flank],
 [.313,2,0],[.387,2,0],[.40375,1.983,-flank],
 [.6125,1.621,-flank],[lead,root,0]
]
const count=profile.length
const pitch=Math.atan2(3.8-2,4.1-(first+.75*lead+profile[3][0]))
const height=3.8*Math.cos(pitch)-4.1*Math.sin(pitch)
export const dishY=.01112,screwY=dishY+.001*height,screwTilt=-pitch

function shank(b:Model){
 const {s,style}=b.patchData(wire),n=stations,N=turns*n
 const meridian=[0],scale=wire.repeat*.001
 for(let j=1;j<count;j++)meridian.push(meridian[j-1]+Math.hypot(profile[j][0]-profile[j-1][0],profile[j][1]-profile[j-1][1]))
 s.reserve((N+1)*count,N*(count-1)*6)
 for(let i=0;i<=N;i++){
  const a=i%stations*step,c=Math.cos(a),d=Math.sin(a),t=i/n
  const u=Math.min(1,Math.min(i,N-i)/(n*.588))
  const roll=u*u*(3-2*u)
  for(let j=0;j<count;j++){
   const [z,r,slope]=profile[j],R=root+(r-root)*roll
   const H=slope*roll*lead/(TAU*R)
   const normal=unit([c-d*H,d+c*H,-slope*roll])
   s.put(b.frame.world(radial(R,a,first+lead*t+z)),b.frame.axis(normal),
    (t-turns/2)*.01121*wire.repeat,-meridian[j]*scale,style)
  }
  const p=s.vertices-count
  if(i)for(let k=0;k<count-1;k++)s.quad(p-count+k,p+k,p+k+1,p-count+k+1)
 }
 // Join the spiral to a circular shoulder on each end. At the seam
 // include the entire rolled-out first and last profile in the fan.
 // Both shoulder strips share their boundary with the helical root.
 const z0=-5.941,z1=3.979
 for(const end of [false,true]){
  const row=s.vertices,y=end?z1:z0
  s.reserve((n+1)*2,(2*n+count)*3)
  for(let i=0;i<=n;i++){
   const a=(i%n)*step,z=first+(i/n+(end?turns:0))*lead
   const normal=b.frame.axis([Math.cos(a),Math.sin(a),0])
   for(const v of end?[z,y]:[y,z])s.put(b.frame.world(radial(root,a,v)),normal,i/n*helix*scale,(y-v)*scale,style)
  }
  const extra=s.vertices
  s.reserve(count-1,0)
  for(let k=end?1:0;k<(end?count:count-1);k++){
   const z=first+(end?turns*lead:0)+profile[k][0]
   s.put(b.frame.world(radial(root,0,z)),b.frame.u,(end?0:helix)*scale,(y-z)*scale,style)
  }
  for(let i=0;i<n;i++){
   const a=row+2*i
   if(!end&&i===n-1){
    s.tri(a,a+2,a+1)
    let prev=a+2
    for(let j=0;j<count;j++){
     const next=j===count-1?a+3:extra+j
     s.tri(a+1,prev,next);prev=next
    }
   }else if(end&&i===0){
    s.tri(a+2,a+3,a+1)
    let prev=a+1
    for(let j=count-1;j>=0;j--){
     const next=j===0?a:extra+j-1
     s.tri(a+2,prev,next);prev=next
    }
   }else s.quad(a,a+2,a+3,a+1)
  }
 }
 // Flat dog point and lightly flared runout, cut on the same spindle.
 const start=s.vertices
 s.reserve(n+1,n*3)
 s.put(b.frame.world([0,0,-.006]),b.frame.axis(nZ),0,0,style)
 for(let i=0;i<n;i++){
  const p=radial(1.37,i*step,-6)
  s.put(b.frame.world(p),b.frame.axis(nZ),p[0]*wire.repeat,p[1]*wire.repeat,style)
  s.tri(start,start+(i+1)%n+1,start+i+1)
 }
 band(b,[[1.37,-6,.28,-.96],[root,z0,.41,-.912]])
 band(b,[[root,z1,1,0],[1.65,4,.31,-.951],[3.71,4,0,-1],[3.774,4.029,.707,-.707],[3.8,4.1,1,0]])
}


function band(b:Model,section:number[][]){
 const {s,style}=b.patchData(seat)
 const n=stations
 s.reserve(n*section.length,6*n*(section.length-1))
 for(const [j,[r,z,l,v]] of section.entries()){
  const p=s.vertices
  for(let i=0;i<n;i++){
   const a=i*step,c=Math.cos(a),d=Math.sin(a)
   const u=.001*r*seat.repeat
   s.put(b.frame.world(radial(r,a,z)),b.frame.axis(unit([l*c,l*d,v])),u*c,-u*d,style)
   if(j){
    const x=p+i,y=p+(i+1)%n
    s.quad(x-n,y-n,y,x)
   }
  }
 }
}

/** Project the photographed fastener over a 4.4 mm dome. Register the
 * six breaks in the burnished ring to the actual broached opening. */
function crown(b:Model){
 const n=stations,sides=n/6,halfFlat=1.25
 const path=[[3.8,4.1,1,0,1],[3.8,4.35,1,0,.96]]
 const lo=Math.acos(3.8/4.4),hi=Math.acos(1.9/4.4)
 for(let j=0;j<=7;j++){
  const t=lo+(hi-lo)*j/7,c=Math.cos(t),d=Math.sin(t)
  path.push([4.4*c,6.2+4.4*(d-Math.sin(hi)),c,d,.938-.342*j/7])
 }
 const {s,style}=b.patchData(socket),dark=b.patchData(broach).style
 const hex=(i:number)=>Math.cos(step*(i%sides-sides/2))
 const depth=4.82
 s.reserve(n*(path.length+3)+1+6*(sides+1)*2,n*6*(path.length+4))
 for(let j=0;j<=path.length+1;j++){
  const row=s.vertices
  for(let i=0;i<n;i++){
   const a=i*step,c=Math.cos(a),d=Math.sin(a),flat=hex(i)
   const [r,z,nr,nz,t]=j<path.length?path[j]:
    j===path.length?[(halfFlat+.118)/flat,6.2,-.25,.968,.448/flat]:
    [halfFlat/flat,6.086,-.836,.549,.406/flat]
   const v=b.frame.axis(unit([nr*c,nr*d,nz]))
   s.put(b.frame.world(radial(r,a,z)),v,.73453+.223*t*c,.4967-.396*t*d,style)
   if(j){
    const u=row+i,w=row+(i+1)%n
    s.quad(u-n,w-n,w,u)
   }
  }
 }
 // The socket is 2.5 mm across the flats. Each wall has its own
 // inward normal, and ends 1.38 mm below the seating face.
 for(let k=0;k<6;k++){
  const a=(k+.5)*TAU/6
  const normal=b.frame.axis([-Math.cos(a),-Math.sin(a),0])
  for(let i=0;i<=sides;i++){
   const j=i+sides*k,r=halfFlat/hex(j),u=halfFlat*Math.tan((i-sides/2)*step)
   const p=s.vertices
   for(const z of [6.086,depth]){
    s.put(b.frame.world(radial(r,j*step,z)),normal,u*.012,(6.086-z)*.012,dark)
   }
   if(i)s.quad(p-2,p,p+1,p-1)
  }
 }
 const base=s.vertices
 s.put(b.frame.world([0,0,.00441]),b.frame.n,.73453,.4967,style)
 for(let i=0;i<n;i++){
  const a=i*step,c=Math.cos(a),d=Math.sin(a),r=halfFlat/hex(i)
  const normal=b.frame.axis(unit([-.31*c,-.31*d,1]))
  s.put(b.frame.world(radial(r,a,depth)),normal,.73453+.058*c*r,.4967-.103*d*r,style)
  s.tri(base,base+i+1,base+(i+1)%n+1)
 }
}
export function looseScrew(b:Model,angle:number){
 shank(b)
 // Index the socket tool independently on the four turned heads.
 b.at(O,0,()=>crown(b),0,Math.round(angle/step)*step)
}

