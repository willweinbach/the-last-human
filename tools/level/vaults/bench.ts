import {type Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {O,Y,TAU,bezier,cross,sub,unit} from '../frame.ts'
import {button} from '../chassis/hardware.ts'
import {faceFit} from './faces.ts'
import {nickel,slate,pin,grip} from './common.ts'

const strap=M.surface('#fdffff',.702,.041,'wristStrap')
const olefin=M.surface('#185583',.516,.153,'lead')
const resin=M.surface('#114f7f',.439,.09,'abs')
const tool=M.surface('#af2629',.422,.07,'grip')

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
function driver(b:Model){
 b.at([.143,.892,.184],1.076,()=>{
  b.cylinder([0,0,-.087],[0,0,-.08],.009,tool,16)
  b.cylinder([0,0,-.081],[0,0,-.074],.0067,M.abs,12)
  b.lathe([0,0,-.075],[0,0,.012],[[0,.008],[.17,.0087],[.62,.006],[.94,.007],[1,.0053]],grip,12)
  for(let i=0;i<6;i++)b.at(O,0,()=>{
   b.box([0,.006,-.034],[.0021,.002,.044],tool,.00092)
  },0,i*TAU/6)
  b.cylinder([0,0,.009],[0,0,.018],.005,slate,8)
  b.cylinder([0,0,.018],[0,0,.077],.002,M.ferrule,10)
  b.cylinder([0,0,.077],[0,0,.081],.002,M.darkSteel,6,false,.0013)
  for(const a of [0,Math.PI/2])b.at([0,0,.082],0,()=>b.box(O,[.001,.0029,.0031],M.darkSteel),0,a)
 })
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
 b.disc([0,.009,0],[0,-1,0],.04,silvery,56)
 b.disc([0,.01112,0],Y,.042,faceFit(M.area('induction','#a2a4a5',.459,.592),1,1),56)
 const {s,style}=b.patchData(silvery),n=56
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
// M4 × 10 mm, 0.7 mm pitch. A single helix joins the root to the
// narrow crest on each pass. A recessed socket photograph wraps the head.
function looseScrew(b:Model,angle:number){
 b.cylinder([0,0,-.006],[0,0,.004],.00159,M.darkSteel,14)
 const {s,style}=b.patchData(pin),n=12,N=n*13
 const thread=[[.00158,0,-.57],[.002,.00026,-.35],[.002,.00039,.35],[.00158,.0007,.57]]
 s.reserve((N+1)*4,N*18)
 for(let i=0;i<=N;i++){
  const c=Math.cos(TAU*i/n),d=Math.sin(TAU*i/n)
  for(const [r,z,t] of thread){
   s.put(b.frame.world([r*c,r*d,-.006+.0007*i/n+z]),
    b.frame.axis(unit([c,d,t])),i/n*.011*pin.repeat,.3-z*pin.repeat,style)
  }
  const p=s.vertices-4
  if(i)for(let k=0;k<3;k++)s.quad(p-4+k,p+k,p+k+1,p-3+k)
 }
 b.disc([0,0,.004],[0,0,-1],.0038,pin,16)
 button(b,[0,0,.004],.0038,.0022,pin,angle,false)
}
function parts(b:Model){
 b.at([.143,.883,.291],-.224,()=>{
  tray(b)
  const loose=[[-.015,-.013,.64],[.004,.005,-.921],[.017,-.014,2.13],[-.013,.021,-1.21]]
  const pitch=Math.atan2(.0038-.002,.00945)
  const y=.01112+.0038*Math.cos(pitch)-.004*Math.sin(pitch)
  for(const [x,z,a] of loose)b.at([x,y,z],a,()=>looseScrew(b,a),-pitch)
 })
}
const silvery=M.surface('#b1b6b6',.47,.532,'swirls')
export function repairs(b:Model){
 strapLead(b)
 driver(b)
 parts(b)
}

