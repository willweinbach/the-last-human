import {type Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {O,Y,TAU,bezier,cross,sub,unit} from '../frame.ts'
import {dishY,screwY,screwTilt,looseScrew} from './fastener.ts'
import {faceFit} from './faces.ts'
import {nickel,slate,pin,grip} from './common.ts'

const strap=M.surface('#fdffff',.702,.041,'wristStrap')
const olefin=M.surface('#185583',.516,.153,'lead')
const resin=M.surface('#114f7f',.439,.09,'abs')
const tool=M.surface('#a92726',.453,.05,'abs',15)
const overmould=M.surface('#39383a',.581,.015,'rubberBoot',24)

/** A compressed, slightly uneven textile loop with a different inside weave.
 * The parameter is distance around the wrist. Cross section is about 2 mm. */
function band(b:Model){
 const {s:seg,style:outside}=b.patchData(strap)
 const inside=b.patchData(M.tint(strap,'#acaeb0')).style
 const n=36
 seg.reserve(16*n,24*n)
 function loop(a:number,k:number):Vec{
  const r=k>=2?1:0
  const t=k%2
  return b.frame.world([
   (.032-.002*r)*Math.cos(a)+.0015*Math.sin(a*2.0),
   .00025+t*(.019+.0017*Math.cos(a-.3)),
   (.019-.002*r)*Math.sin(a)+.00071*Math.sin(3*a+.4)
  ])
 }
 for(let j=0;j<n;j++){
  const a=j*TAU/n,d=(j+1)*TAU/n
  for(const [p,q] of [[0,1],[1,3],[3,2],[2,0]]){
   const mat=p===3?inside:outside
   const A=loop(a,p),B=loop(a,q),C=loop(d,q),D=loop(d,p)
   const norm=(t:number)=>unit(cross(sub(loop(t,q),loop(t,p)),sub(loop(t+.001,p),loop(t-.001,p))))
   const i=seg.vertices,u=j*4/n,v=(j+1)*4/n,w=p%2===q%2?.05:.48
   seg.put(A,norm(a),u,0,mat);seg.put(B,norm(a),u,w,mat)
   seg.put(C,norm(d),v,w,mat);seg.put(D,norm(d),v,0,mat)
   seg.quad(i,i+1,i+2,i+3)
  }
 }
}
function strapLead(b:Model){
 b.at([.273,.883,.313],-.18,()=>{
  band(b)
  b.box([0,.011,-.019],[.023,.022,.007],resin,.002)
  b.box([0,.012,-.014],[.021,.018,.003],pin,.001)
  b.cylinder([0,.011,-.021],[0,.011,-.026],.0066,M.ferrule,12)
  b.cylinder([0,.011,-.026],[0,.011,-.037],.007,resin,12)
  b.cylinder([0,.011,-.037],[0,.011,-.046],.0058,olefin,9,false,.0028)
  for(let j=0;j<4;j++)b.box([-.028,.004+j*.004,.004],[.009,.0015,.014],M.darkSteel,.00042)
  const coil:Vec[]=[]
  // Single continuous strand, with the helix resting on the conductive mat.
  const turns=19.5
  for(let j=0;j<=turns*22;j++){
   const f=j/(turns*22)
   const t=Math.PI+TAU*turns*f,r=.0056
   coil.push([-.018*Math.sin(Math.PI*1.26*f)+r*Math.cos(t),.00722+r*Math.sin(t),-.086-.089*f])
  }
  const snap:Vec=[-.008,.009,-.241]
  const last=coil.at(-1)!
  const cord=[...bezier([0,.011,-.045],[0,.011,-.069],[-.0046,.0192,-.0845],coil[0],26),
    ...coil.slice(1,-1),...bezier(last,[last[0]+.0004,.022,-.1769],[.017,.012,-.226],snap,31)]
  b.cable(cord,.00156,olefin,7)
  const [x,_,z]=snap
  b.cylinder([x,.0002,z],[x,.0045,z],.011,nickel,14)
  b.cylinder([x,.0045,z],[x,.012,z],.0086,resin,14)
  b.disc([x,.0121,z],Y,.0046,pin,12)
 })
}
// A two-component grip. The insert is recessed into the overmould,
// with a shallow radius on each side of the six thumb lands.
function handle(b:Model){
 const path=[
  [-75,6.61,0],[-74.8,6.93,0],[-74,7.52,0],[-72,8,0],[-67,8.47,0],
  [-61,8.69,0],[-56,8.62,0],[-53,8.49,.61],[-51,8.35,1],[-46,7.91,1],
  [-37,7.12,1],[-29,6.52,1],[-22,6.27,1],[-16,6.21,1],[-13,6.27,.58],
  [-11,6.37,0],[-7,6.78,0],[-1,7.98,0],[2,8.64,0],[4,8.94,0],
  [5.3,9,0],[6.7,9,0],[7.5,8.89,0],[8.1,8.62,0],[9.6,7.69,0],
  [11.5,6.24,0],[12,5.35,0]
 ]
 const n=72
 const radius=(j:number,i:number)=>{
  const [,r,t]=path[j],d=Math.abs((i+n+6)%12-6)
  return .001*(r-t*(d===0?.28:d===1?.239:d===2?.037:0))
 }
 const {s,style}=b.patchData(overmould),inset=b.patchData(tool).style
 const stride=n+1,grid:(()=>number)[]=[]
 s.reserve(path.length*stride+4*6*7*2,6*n*(path.length-1))
 for(let j=0;j<path.length;j++){
  const lo=Math.max(0,j-1),hi=Math.min(j+1,path.length-1)
  for(let i=0;i<=n;i++){
   const a=TAU*i/n,c=Math.cos(a),d=Math.sin(a),r=radius(j,i)
   const slope=(radius(hi,i)-radius(lo,i))*1000/(path[hi][0]-path[lo][0])
   const across=(radius(j,i+1)-radius(j,i-1))*n/(2*TAU*r)
   const normal=unit([c+across*d,d-across*c,-slope])
   const p=b.frame.world([r*c,r*d,.001*path[j][0]]),v=b.frame.axis(normal)
   const h=s.vertices
   s.put(p,v,i/n,-.024*path[j][0],style)
   let red=-1
   grid.push(()=>{
    if(red<0){
     red=s.vertices
     s.put(p,v,i/n,-.024*path[j][0],inset)
    }
    return red
   })
   if(i&&j&&!(j>=8&&j<=14&&(i%12===0||i%12===1)))s.quad(h-n-2,h-n-1,h,h-1)
  }
 }
 // Duplicate vertices only at the second material path. Each face has a
 // single photographic layer even at the rounded termination.
 for(let j=8;j<=14;j++)for(let i=1;i<=n;i++)if(i%12===0||i%12===1){
  const h=j*stride+i
  s.quad(grid[h-stride-1](),grid[h-stride](),grid[h](),grid[h-1]())
 }
}
function driver(b:Model){
 b.at([.143,.892,.184],1.076,()=>{
  b.lathe([0,0,-.087],[0,0,-.08],[
   [0,.0066],[.051,.00739],[.137,.00812],[.24,.00865],[.395,.00896],
   [.52,.009],[.759,.009],[.894,.00883],[.967,.00843],[1,.00787]
  ],tool,56)
  b.cylinder([0,0,-.081],[0,0,-.074],.0067,M.abs,40)
  handle(b)
  b.lathe([0,0,.0118],[0,0,.018],[
   [0,.00543],[.29,.00504],[.788,.005],[.936,.00486],[1,.00445]
  ],slate,48)
  b.cylinder([0,0,.018],[0,0,.01855],.00282,M.darkSteel,40,true,.00259)
  b.lathe([0,0,.01845],[0,0,.077],[[0,.002],[.974,.002],[.996,.00179],[1,.00152]],M.ferrule,32)
  // Ground 2.5 mm hex key. Keep 0.02 mm clearance at the flats.
  const R=.00248/Math.sqrt(3),tip=M.surface('#646871',.383,.731,'titan',16)
  b.cylinder([0,0,.077],[0,0,.0833],R,tip,6,false)
  b.cylinder([0,0,.0833],[0,0,.08355],R,tip,6,true,R-.00014)
 })
}
const loose=[[-.015,-.013,.64],[.004,.005,-.921],[.017,-.014,2.13],[-.013,.021,-1.21]]

/** A 0.75 mm radial pitch lets the shared transport resolve the
 * small occluders at their actual contact points. The entire surface
 * has an unmodified alloy tint, also used for Cycles. */
function bedding(b:Model,n:number){
 const surface=faceFit(M.area('induction','#a2a4a5',.459,.592),1,1)
 const {s,style}=b.patchData(surface)
 const rings=46,origin=s.vertices
 const N=b.frame.axis(Y)
 const put=(x:number,z:number)=>{
  s.put(b.frame.world([x,dishY,z]),N,.5+.5625*x/.084,.5+z/.084,style)
 }
 s.reserve(1+n*rings,3*n*(2*rings-1))
 put(0,0)
 for(let j=1;j<=rings;j++){
  const r=j<=38?.00075*(j+2):.030+.0015*(j-38)
  const start=s.vertices
  for(let i=0;i<n;i++){
   const a=TAU*i/n
   put(r*Math.cos(a),-r*Math.sin(a))
   const h=start+i,k=start+(i+1)%n
   if(j===1)s.tri(origin,h,k)
   else s.quad(h-n,h,k,k-n)
  }
 }
}
function tray(b:Model){
 // One continuous section through the drawn bowl and over the rolled
 // return. The inner wall faces the hardware and catches the task lamp.
 const profile=[
  [.04,.009],[.043,.0092],[.046,.0101],[.048,.0118],[.0498,.0146],
  [.0527,.022],[.0538,.0234],[.0548,.0237],[.055,.0247],
  [.05465,.02555],[.05385,.0259],[.05295,.0256],[.05245,.0249],
  [.05175,.0226],[.04855,.0152],[.047,.0132],[.045,.0119],[.042,.01112]
 ]
 b.lathe(O,[0,.009,0],[[0,.028],[.11,.03],[.73,.03],[1,.027]],grip,44)
 const n=144
 b.disc([0,.009,0],[0,-1,0],.04,silvery,n)
 bedding(b,n)
 const {s,style}=b.patchData(silvery)
 s.reserve((n+1)*profile.length,n*6*(profile.length-1))
 let arc=0
 for(let j=0;j<profile.length;j++){
  const [r,y]=profile[j]
  const [u,v]=profile[Math.max(0,j-1)],[w,z]=profile[Math.min(profile.length-1,j+1)]
  arc+=Math.hypot(r-u,y-v)
  const p=s.vertices
  for(let i=0;i<=n;i++){
   const c=Math.cos(TAU*i/n),d=-Math.sin(TAU*i/n)
   const normal=b.frame.axis(unit([c*(z-v),u-w,d*(z-v)]))
   s.put(b.frame.world([r*c,y,r*d]),normal,i/n*TAU*.049*silvery.repeat,.5-arc*silvery.repeat,style)
   if(j&&i)s.quad(p-n-2+i,p-n-1+i,p+i,p-1+i)
  }
 }
}
function parts(b:Model){
 b.at([.143,.883,.291],-.224,()=>{
  tray(b)
  for(const [x,z,a] of loose)b.at([x,screwY,z],a,()=>looseScrew(b,a),screwTilt)
 })
}
const silvery=M.surface('#b1b6b6',.47,.532,'swirls')
export function repairs(b:Model){
 strapLead(b)
 driver(b)
 parts(b)
}

